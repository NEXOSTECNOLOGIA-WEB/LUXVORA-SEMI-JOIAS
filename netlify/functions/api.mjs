/* ===================================================================
   API única da loja — POST /api  { acao: '...', ...dados }
   Ações públicas (vitrine) e ações da equipe (exigem login Firebase).
   Toda regra de preço, estoque, cupom e horário é recalculada aqui:
   o navegador nunca decide valores.
   =================================================================== */
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import { fazerBackup } from '../lib/backup.mjs';
import { conciliarPeriodo } from '../lib/conciliacao.mjs';
import { focus, emissorConfigurado, ambiente } from '../lib/nf.mjs';
import { LX, env, fb, falha, json, foto, gravarDiff, dadosDe, lista, equipe, iguais, mp, mpAtivo, aprovarPagamento, cancelarNoServidor, sincronizarOrder, DOMINIO_EMAIL, registrarErro, tokenConta, clienteDaConta, COLS } from '../lib/servidor.mjs';

/* ---------- validação ---------- */
const txt = (v, min, max, nome) => { const s = String(v == null ? '' : v).trim(); if (s.length < min || s.length > max) throw falha(`${nome} inválido.`); return s; };
const opc = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const fone = (v) => { const d = LX.soDigitos(v); if (d.length < 10 || d.length > 13) throw falha('WhatsApp inválido.'); return d; };
const email = (v, obrig) => { const s = opc(v, 120).toLowerCase(); if (!s && !obrig) return ''; if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(s)) throw falha('E-mail inválido.'); return s; };
const dataISO = (v) => { const s = String(v || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw falha('Data inválida.'); return s; };
const hora = (v) => { const s = String(v || ''); if (!/^\d{2}:\d{2}$/.test(s)) throw falha('Horário inválido.'); return s; };
const idSeguro = (v, prefixo) => { const s = String(v || ''); if (!/^[a-z]{2}_[a-z0-9]{6,40}$/i.test(s) || (prefixo && !s.startsWith(prefixo))) throw falha('Identificador inválido.'); return s; };
const urlBase = (req) => env('URL') || new URL(req.url).origin;
const simulado = () => !mpAtivo();
const podeSimular = () => simulado(); // com Mercado Pago ativo nunca se simula pagamento (evita aprovar pedido sem pagar)

function itensValidos(itens) {
  if (!Array.isArray(itens) || !itens.length || itens.length > 30) throw falha('Sacola inválida.');
  return itens.map((i) => ({ produtoId: idSeguro(i.produtoId, 'pr_'), qtd: Math.max(1, Math.min(20, Math.floor(Number(i.qtd) || 1))), tamanho: opc(i.tamanho, 6), preco: i.preco, semEmb: !!i.semEmb }));
}

/* carrega no núcleo só o que a venda precisa, dentro da transação */
async function carregarVenda(t, fs, { itens, cupom, foneCli, data }) {
  const ids = [...new Set(itens.map((i) => i.produtoId))];
  const prods = (await t.getAll(...ids.map((id) => fs.doc('produtos/' + id)))).filter((s) => s.exists).map((s) => s.data());
  if (prods.length !== ids.length) throw falha('Uma das peças não está mais disponível. Atualize a página.', 409);
  const cfg = dadosDe(await t.get(fs.doc('sistema/config'))) || {};
  const seq = dadosDe(await t.get(fs.doc('sistema/seq'))) || { pedido: 1000 };
  const cupons = cupom ? lista(await t.get(fs.collection('cupons').where('codigo', '==', cupom).limit(1))) : [];
  const clientes = foneCli ? lista(await t.get(fs.collection('clientes').where('fone', '==', foneCli).limit(1))) : [];
  const agenda = data ? lista(await t.get(fs.collection('agenda').where('data', '==', data))) : [];
  LX.substituirDb({ config: cfg, seq, produtos: prods, cupons, clientes, agenda }, true);
  return prods;
}
const auditar = (fs, usuario, acao, detalhe) => { const a = { id: LX.uid('au_'), ts: LX.agoraISO(), usuario, acao, detalhe: String(detalhe || '') }; return fs.doc('auditoria/' + a.id).set(a); };
const resumoPedido = (p) => ({ id: p.id, numero: p.numero, total: p.total, subtotal: p.subtotal, desconto: p.desconto, status: p.status, pagamento: { status: p.pagamento.status, metodo: p.pagamento.metodo, parcelas: p.pagamento.parcelas }, entrega: { tipo: p.entrega.tipo, data: p.entrega.data || '', hora: p.entrega.hora || '' }, itens: p.itens.map((i) => ({ nome: i.nome, qtd: i.qtd, tamanho: i.tamanho, preco: i.preco })) });
const MSG_RECUSA = { cc_rejected_insufficient_amount: 'Saldo/limite insuficiente no cartão.', cc_rejected_bad_filled_security_code: 'Código de segurança (CVV) incorreto.', cc_rejected_bad_filled_date: 'Data de validade incorreta.', cc_rejected_bad_filled_other: 'Confira os dados do cartão.', cc_rejected_call_for_authorize: 'O banco pediu autorização: ligue para o seu banco e tente de novo.', cc_rejected_card_disabled: 'Cartão desativado — fale com o seu banco.', cc_rejected_duplicated_payment: 'Pagamento duplicado — você já pagou este valor.', cc_rejected_high_risk: 'Pagamento recusado pela análise de segurança. Tente o Pix.', cc_rejected_max_attempts: 'Limite de tentativas atingido. Tente outro cartão ou o Pix.' };





/* inicia o pagamento no Mercado Pago de um pedido já criado (checkout e link de pagamento) */
async function iniciarPagamento(ped, { metodo, parcelas, cartao, email: mail, nome }, req) {
  const { fs } = fb(); const cli = { email: mail, nome: nome || ped.cliente.nome };
  if (simulado()) return { pedido: resumoPedido(ped), modo: 'teste' };
    const nomeLoja = (LX.config.marca && LX.config.marca.nome) || 'Loja';
    const base = { transaction_amount: ped.total, description: `Pedido #${ped.numero} - ${nomeLoja}`.slice(0, 120), external_reference: ped.id, notification_url: urlBase(req) + '/api/webhook-mp' };
    try {
      if (metodo === 'pix') {
        const pay = await mp('POST', '/v1/payments', Object.assign({}, base, { payment_method_id: 'pix', payer: { email: cli.email, first_name: cli.nome.split(' ')[0] } }), ped.id + '-pix');
        const td = (pay.point_of_interaction && pay.point_of_interaction.transaction_data) || {};
        await fs.doc('pedidos/' + ped.id).set({ pagamento: { mpId: String(pay.id), pixCopiaCola: td.qr_code || '' } }, { merge: true });
        return { pedido: resumoPedido(ped), pix: { qr: td.qr_code || '', qrBase64: td.qr_code_base64 || '', ticket: td.ticket_url || '' } };
      }
      const pay = await mp('POST', '/v1/payments', Object.assign({}, base, { token: String(cartao.token), installments: parcelas, payment_method_id: opc(cartao.payment_method_id, 40), issuer_id: cartao.issuer_id || undefined, payer: { email: email((cartao.payer && cartao.payer.email) || cli.email, true), identification: cartao.payer && cartao.payer.identification ? { type: opc(cartao.payer.identification.type, 10), number: opc(cartao.payer.identification.number, 20) } : undefined } }), ped.id + '-card');
      if (pay.status === 'approved') { const p = await aprovarPagamento(ped.id, pay); return { pedido: resumoPedido(p), cartao: 'aprovado' }; }
      if (pay.status === 'in_process' || pay.status === 'pending') { await fs.doc('pedidos/' + ped.id).set({ pagamento: { mpId: String(pay.id) } }, { merge: true }); return { pedido: resumoPedido(ped), cartao: 'analise' }; }
      await cancelarNoServidor(ped.id, 'cartão recusado (' + (pay.status_detail || pay.status) + ')', 'Mercado Pago');
      throw falha(MSG_RECUSA[pay.status_detail] || 'Pagamento recusado. Confira os dados ou tente o Pix.', 402);
    } catch (e) {
      if (e.status === 402) throw e;
      await cancelarNoServidor(ped.id, 'falha ao iniciar pagamento', 'Sistema').catch(() => {});
      if (metodo === 'pix' && /without key enabled for QR|Financial Identity/i.test(e.mp || '')) {
        const al = { id: 'al_pixsemchave', ts: LX.agoraISO(), tipo: 'pix', usuario: 'Mercado Pago', desc: 'O Pix do site não funciona: a conta Mercado Pago está sem chave Pix cadastrada (app Mercado Pago → Pix → Minhas chaves).', lido: false };
        await fs.doc('alertas/' + al.id).set(al).catch(() => {});
        throw falha('O Pix está temporariamente indisponível. Pague com cartão ou fale com a loja pelo WhatsApp.', 502);
      }
      throw falha(metodo === 'pix' ? 'Não foi possível gerar o Pix agora. Tente novamente em instantes.' : 'Não foi possível processar o cartão agora. Tente novamente ou use o Pix.', 502);
    }
}


/* ---------- tokens de link (pagamento / avaliação) ---------- */
const novoToken = () => crypto.randomBytes(18).toString('hex');
const tokenOk = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };

/* ---------- TOTP (verificação em duas etapas) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32enc = (buf) => { let bits = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); let out = ''; for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; };
const b32dec = (s) => { let bits = ''; for (const c of String(s).replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; bits += v.toString(2).padStart(5, '0'); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
function totp(segredo, passo) { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(passo)); const h = crypto.createHmac('sha1', b32dec(segredo)).update(b).digest(); const o = h[h.length - 1] & 15; return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0'); }
const totpOk = (segredo, codigo) => { const c = String(codigo || '').replace(/\D/g, ''); if (c.length !== 6) return false; const p = Math.floor(Date.now() / 30000); return [-1, 0, 1].some((d) => tokenOk(totp(segredo, p + d), c)); };
const hashCod = (c) => crypto.createHash('sha256').update('lv:' + String(c).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
const SEMANA = 7 * 864e5;
async function liberarSessao(auth, dec) { const u = await auth.getUser(dec.uid); const cl = Object.assign({}, u.customClaims || {}); const ss = (Array.isArray(cl.mfaSessoes) ? cl.mfaSessoes : []).filter((x) => x !== dec.auth_time); ss.push(dec.auth_time); cl.mfaSessoes = ss.slice(-6); await auth.setCustomUserClaims(dec.uid, cl); }

/* dados que a cliente informa no cadastro do site */
function dadosConta(b, novo) {
  const d = { nome: txt(b.nome, 3, 80, 'Nome'), whatsapp: opc(b.whatsapp, 20), aniversario: /^\d{4}-\d{2}-\d{2}$/.test(b.aniversario || '') ? b.aniversario : '', cep: LX.soDigitos(b.cep).slice(0, 8), endereco: opc(b.endereco, 150), numero: opc(b.numero, 12), bairro: opc(b.bairro, 60), complemento: opc(b.complemento, 60), referencia: opc(b.referencia, 120), aro: opc(b.aro, 6), cpf: LX.soDigitos(b.cpf).slice(0, 11), marketing: !!b.marketing };
  d.fone = fone(d.whatsapp);
  if (d.cpf && d.cpf.length !== 11) throw falha('CPF inválido (11 números) — ou deixe em branco.');
  if (novo && !b.consentimento) throw falha('É preciso aceitar a política de privacidade.');
  if (novo) d.consentimento = true;
  return d;
}
async function perfilConta(fs, c) {
  const ps = lista(await fs.collection('pedidos').where('clienteId', '==', c.id).get()).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm))).slice(0, 30);
  const certs = ps.length ? lista(await fs.collection('certificados').where('pedidoId', 'in', ps.slice(0, 10).map((p) => p.id)).get()) : [];
  const av = lista(await fs.collection('avisos').where('clienteId', '==', c.id).get()).filter((a) => a.status === 'aguardando');
  const pub = ['nome', 'whatsapp', 'email', 'aniversario', 'cep', 'endereco', 'numero', 'bairro', 'complemento', 'referencia', 'aro', 'cpf', 'marketing'];
  const perfil = {}; pub.forEach((k) => { perfil[k] = c[k] || (k === 'marketing' ? false : ''); });
  return { cadastro: true, perfil, pedidos: ps.map((p) => Object.assign(resumoPedido(p), { criadoEm: p.criadoEm, certificados: certs.filter((x) => x.pedidoId === p.id).map((x) => x.codigo), nf: p.nf && p.nf.status === 'autorizada' ? { numero: p.nf.numero || '', consolidada: !!p.nf.consolidada, danfeUrl: p.nf.consolidada ? '' : (p.nf.danfeUrl || '') } : null })), avisos: av.map((a) => ({ produtoId: a.produtoId, produto: a.produto })), sacola: ((dadosDe(await fs.doc('sacolas/' + c.id).get()) || {}).itens || []).map((i) => ({ produtoId: i.produtoId, qtd: i.qtd, tamanho: i.tamanho || '' })) };
}

/* conta principal: só ela cria/edita usuários e redefine senhas */
/* log de erros: conta principal ou conta técnica (suporte) */
async function exigirSuporte(req) {
  const eu = await equipe(req); if (eu.tecnico || eu.principal) return eu;
  const { fs } = fb(); const p = lista(await fs.collection('usuarios').where('principal', '==', true).limit(1).get())[0];
  if (p && p.id === eu.id) return eu; throw falha('Somente o suporte técnico ou a administradora principal veem o log de erros.', 403);
}
async function exigirPrincipal(req) {
  const eu = await equipe(req); const { fs } = fb();
  let p = lista(await fs.collection('usuarios').where('principal', '==', true).limit(1).get())[0];
  if (!p) { // instalações antigas: a administradora mais antiga vira a principal
    const donas = lista(await fs.collection('usuarios').where('papel', '==', 'dona').get()).sort((a, b) => String(a.criadoEm || '').localeCompare(String(b.criadoEm || '')));
    p = donas[0]; if (p) await fs.doc('usuarios/' + p.id).set({ principal: true }, { merge: true });
  }
  if (!p || p.id !== eu.id) throw falha('Somente a administradora principal pode gerenciar usuários e senhas.', 403);
  return eu;
}

const ACOES = {
  /* ================= PÚBLICAS (vitrine) ================= */
  async disponibilidade() {
    const { fs } = fb(); const h = LX.hojeISO();
    const cfg = dadosDe(await fs.doc('sistema/config').get()) || {};
    const ag = lista(await fs.collection('agenda').where('data', '>=', h).where('data', '<=', LX.addDias(h, 45)).get());
    LX.substituirDb({ config: cfg, agenda: ag }, true);
    const dias = {}; LX.proximosDiasComHorario(14).forEach((iso) => { dias[iso] = LX.slotsDisponiveis(iso); });
    return { dias };
  },

  async cupom(b) {
    const { fs } = fb(); const cod = opc(b.codigo, 30).toUpperCase().replace(/\s/g, ''); if (!cod) throw falha('Informe o cupom.');
    LX.substituirDb({ cupons: lista(await fs.collection('cupons').where('codigo', '==', cod).limit(1).get()) }, true);
    const v = LX.validarCupom(cod, Math.max(0, Number(b.subtotal) || 0));
    return { ok: v.ok, desconto: v.desconto || 0, msg: v.msg, codigo: v.ok ? v.cupom.codigo : '' };
  },

  /* parcelas da sacola: até quantas vezes a loja assume os juros (depende do custo das peças, que só o servidor conhece) */
  async parcelas(b) {
    const { fs } = fb(); const itens = itensValidos(b.itens); const ids = [...new Set(itens.map((i) => i.produtoId))];
    const prods = (await fs.getAll(...ids.map((id) => fs.doc('produtos/' + id)))).filter((x) => x.exists).map((x) => x.data());
    const cod = opc(b.cupom, 30).toUpperCase().replace(/\s/g, '');
    const cupons = cod ? lista(await fs.collection('cupons').where('codigo', '==', cod).limit(1).get()) : [];
    LX.substituirDb({ config: dadosDe(await fs.doc('sistema/config').get()) || {}, produtos: prods, cupons }, true);
    const sub = itens.reduce((s, i) => { const p = LX.achar('produtos', i.produtoId); return s + (p ? LX.precoAtual(p) * i.qtd : 0); }, 0);
    const v = cod ? LX.validarCupom(cod, sub) : { ok: false }; const base = LX.r2(sub - (v.ok ? v.desconto : 0));
    const rg = LX.regraDoCarrinho(itens.map((i) => ({ produtoId: i.produtoId, qtd: i.qtd })), base, 'online');
    return { base, semJuros: rg.semJuros, vendedorAte: rg.vendedorAte, opcoes: rg.opcoes.map((o) => ({ n: o.n, semJuros: o.semJuros, jurosMP: o.jurosMP, total: o.total, parcela: o.parcela, acrescimo: o.acrescimo })) };
  },

  async checkout(b, req) {
    const { fs } = fb();
    const { cliente: conta } = await clienteDaConta(req); // compra só com cadastro
    const cli = { nome: conta.nome, whatsapp: conta.whatsapp, email: conta.email, aniversario: conta.aniversario || '', consentimento: true };
    const foneCli = conta.fone || fone(conta.whatsapp);
    const itens = itensValidos(b.itens).map((i) => ({ produtoId: i.produtoId, qtd: i.qtd, tamanho: i.tamanho }));
    const tipo = b.entrega && b.entrega.tipo === 'visita' ? 'visita' : 'retirada';
    const entrega = { tipo, endereco: tipo === 'visita' ? txt(b.entrega.endereco || conta.endereco, 5, 150, 'Endereço') : '', bairro: opc(b.entrega.bairro || conta.bairro, 60), data: b.entrega.data ? dataISO(b.entrega.data) : '', hora: b.entrega.hora ? hora(b.entrega.hora) : '', obs: opc(b.entrega.obs, 300) };
    const metodo = b.pagamento && b.pagamento.metodo === 'credito' ? 'credito' : 'pix';
    const cartao = b.cartao || null;
    if (metodo === 'credito' && !simulado() && !(cartao && cartao.token)) throw falha('Dados do cartão ausentes.');
    const parcelas = Math.max(1, Math.min(12, Math.floor(Number((cartao && cartao.installments) || (b.pagamento && b.pagamento.parcelas)) || 1)));
    const cupom = opc(b.cupom, 30).toUpperCase().replace(/\s/g, '');

    const ped = await fs.runTransaction(async (t) => {
      const prods = await carregarVenda(t, fs, { itens, cupom, foneCli, data: entrega.data });
      const cfg = LX.config;
      if (prods.some((p) => p.ativo === false)) throw falha('Uma das peças saiu da vitrine. Atualize a página.', 409);
      if (tipo === 'visita' && !cfg.atendimento.visitas) throw falha('Entrega em casa indisponível no momento.');
      if (tipo === 'retirada' && !cfg.atendimento.retirada) throw falha('Retirada indisponível no momento.');
      if (metodo === 'pix' && !cfg.pagamento.pix) throw falha('Pix indisponível.'); if (metodo === 'credito' && !cfg.pagamento.cartao) throw falha('Cartão indisponível.');
      if (entrega.data && !LX.slotsDisponiveis(entrega.data).includes(entrega.hora)) throw falha('Esse horário acabou de ser reservado. Volte e escolha outro.', 409);
      const antes = foto(LX.db); let p;
      try { p = LX.criarPedido({ origem: 'site', cliente: cli, itens, cupom, entrega, pagamento: { metodo, parcelas } }); } catch (e) { throw falha(e.message, 409); }
      if (b.totalEsperado != null && Math.abs(p.total - Number(b.totalEsperado)) > 0.01) throw falha('Os valores foram atualizados. Revise sua sacola e tente de novo.', 409);
      p.pagamento.email = cli.email; p.contaUid = conta.uid;
      gravarDiff(t, fs, antes, LX.db);
      return JSON.parse(JSON.stringify(p));
    });

    try { await fs.doc('sacolas/' + conta.id).delete(); } catch (e) { /* sem sacola salva */ }
    return iniciarPagamento(ped, { metodo, parcelas, cartao, email: cli.email, nome: cli.nome }, req);
  },

  async status(b) {
    const { fs } = fb(); const p = dadosDe(await fs.doc('pedidos/' + idSeguro(b.id, 'pd_')).get()); if (!p) throw falha('Pedido não encontrado.', 404);
    return { pedido: resumoPedido(p) };
  },

  async simular(b) {
    if (!podeSimular()) throw falha('Simulação desativada.', 403);
    const p = await aprovarPagamento(idSeguro(b.id, 'pd_'), null); if (!p) throw falha('Pedido não encontrado.', 404);
    return { pedido: resumoPedido(p) };
  },

  async acompanhar(b) {
    const { fs } = fb(); const n = Math.floor(Number(LX.soDigitos(b.numero))); const f = LX.soDigitos(b.whatsapp);
    if (!n || f.length < 10) throw falha('Informe o número do pedido e o WhatsApp.');
    const p = lista(await fs.collection('pedidos').where('numero', '==', n).limit(1).get())[0];
    if (!p || LX.soDigitos(p.cliente.whatsapp) !== f) throw falha('Pedido não encontrado. Confira os dados.', 404);
    const certs = lista(await fs.collection('certificados').where('pedidoId', '==', p.id).get()).filter((c) => !c.revogado).map((c) => ({ codigo: c.codigo, produto: c.produto }));
    return { pedido: resumoPedido(p), certificados: certs };
  },

  async agendar(b) {
    const { fs } = fb();
    const d = { nome: txt(b.nome, 3, 80, 'Nome'), whatsapp: opc(b.whatsapp, 20), endereco: txt(b.endereco, 5, 150, 'Endereço'), bairro: opc(b.bairro, 60), obs: opc(b.obs, 300) };
    const f = fone(d.whatsapp); if (!b.consentimento) throw falha('Autorize o contato para confirmarmos.');
    const data = b.data ? dataISO(b.data) : ''; const hr = b.hora ? hora(b.hora) : '';
    await fs.runTransaction(async (t) => {
      const cfg = dadosDe(await t.get(fs.doc('sistema/config'))) || {};
      const clientes = lista(await t.get(fs.collection('clientes').where('fone', '==', f).limit(1)));
      const agenda = data ? lista(await t.get(fs.collection('agenda').where('data', '==', data))) : [];
      LX.substituirDb({ config: cfg, clientes, agenda }, true);
      if (!LX.config.atendimento.visitas) throw falha('Atendimento em casa indisponível no momento.');
      if (data && !LX.slotsDisponiveis(data).includes(hr)) throw falha('Esse horário acabou de ser reservado. Escolha outro.', 409);
      const antes = foto(LX.db);
      const cli = LX.upsertCliente({ nome: d.nome, whatsapp: d.whatsapp, endereco: d.endereco, bairro: d.bairro, consentimento: true, origem: 'site' });
      LX.db.agenda.push({ id: LX.uid('ag_'), criadoEm: LX.agoraISO(), tipo: 'visita', data: data || LX.hojeISO(), hora: hr || 'a combinar', clienteId: cli.id, cliente: cli.nome, whatsapp: cli.whatsapp, endereco: d.endereco, bairro: d.bairro, vendedoraId: '', status: hr ? 'agendado' : 'solicitado', obs: d.obs, origem: 'site' });
      LX.auditar('Visita solicitada pelo site', cli.nome + ' — ' + LX.dataBR(data) + ' ' + hr);
      gravarDiff(t, fs, antes, LX.db);
    });
    return { ok: true };
  },

  async conversa(b) {
    const c = b.conversa || {}; const id = idSeguro(c.id, 'cv_');
    const msgs = (Array.isArray(c.mensagens) ? c.mensagens : []).slice(-80).map((m) => ({ de: m.de === 'cliente' ? 'cliente' : 'vora', txt: opc(m.txt, 500), ts: opc(m.ts, 30) }));
    const doc = { id, criadoEm: opc(c.criadoEm, 30) || LX.agoraISO(), atualizadoEm: LX.agoraISO(), mensagens: msgs, intencoes: (c.intencoes || []).slice(0, 20).map((x) => opc(x, 40)), produtos: (c.produtos || []).slice(0, 20).map((x) => opc(x, 80)), cliente: { nome: opc(c.cliente && c.cliente.nome, 80), whatsapp: opc(c.cliente && c.cliente.whatsapp, 20) } };
    const { fs } = fb(); await fs.doc('conversas/' + id).set(doc); return { ok: true };
  },

  async lead(b) {
    const { fs } = fb(); const nome = txt(b.nome, 2, 80, 'Nome'); const f = fone(b.whatsapp); const motivo = opc(b.motivo, 80);
    await fs.runTransaction(async (t) => {
      LX.substituirDb({ clientes: lista(await t.get(fs.collection('clientes').where('fone', '==', f).limit(1))) }, true);
      const antes = foto(LX.db);
      const cli = LX.upsertCliente({ nome, whatsapp: b.whatsapp, origem: 'Vora', consentimento: true });
      LX.db.leads.push({ id: LX.uid('ld_'), criadoEm: LX.agoraISO(), nome: cli.nome, whatsapp: cli.whatsapp, origem: 'Vora: ' + (motivo || 'contato'), clienteId: cli.id });
      gravarDiff(t, fs, antes, LX.db);
    });
    return { ok: true };
  },

  /* ================= LINK DE PAGAMENTO ================= */
  async 'link.criar'(b, req) {
    await equipe(req, ['pdv', 'pedidos']); const { fs } = fb();
    const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get()); if (!p) throw falha('Venda não encontrada.', 404);
    if (p.status === 'cancelado' || p.pagamento.status !== 'pendente') throw falha('Esta venda não está aguardando pagamento.');
    const link = { token: novoToken(), criadoEm: LX.agoraISO(), expira: new Date(Date.now() + 72 * 36e5).toISOString() };
    await fs.doc('pedidos/' + id).set({ link, linhaTempo: (p.linhaTempo || []).concat([{ ts: LX.agoraISO(), txt: 'Link de pagamento gerado' }]) }, { merge: true });
    return { url: `${urlBase(req)}/?pagar=${id}&t=${link.token}`, expira: link.expira };
  },
  async 'link.ver'(b) {
    const { fs } = fb(); const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get());
    if (!p || !p.link || !tokenOk(p.link.token, b.t)) throw falha('Link inválido.', 404);
    if (p.pagamento.status === 'aprovado') return { pedido: resumoPedido(p), pago: true };
    if (p.status === 'cancelado' || p.link.expira < LX.agoraISO()) throw falha('Este link expirou. Peça um novo para a loja.', 410);
    const cfg = dadosDe(await fs.doc('publico/config').get()) || {};
    LX.substituirDb({ config: dadosDe(await fs.doc('sistema/config').get()) || {} }, true);
    const baseL = LX.r2(p.total - (Number(p.acrescimo) || 0)); const rgL = LX.regraDoCarrinho(p.itens, baseL, 'online');
    return { pedido: resumoPedido(Object.assign({}, p, { total: baseL })), opcoes: rgL.opcoes, cliente: (p.cliente.nome || '').split(' ')[0], email: p.cliente.email || '', loja: (cfg.marca && cfg.marca.nome) || 'LUXVORA', parcelas: { max: (cfg.pagamento && cfg.pagamento.parcelasMax) || 6, semJuros: (cfg.pagamento && cfg.pagamento.parcelasSemJuros) || 3, minima: (cfg.pagamento && cfg.pagamento.parcelaMinima) || 40 } };
  },
  async 'link.pagar'(b, req) {
    const { fs } = fb(); const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get());
    if (!p || !p.link || !tokenOk(p.link.token, b.t)) throw falha('Link inválido.', 404);
    if (p.pagamento.status === 'aprovado') return { pedido: resumoPedido(p), cartao: 'aprovado' };
    if (p.status === 'cancelado' || p.link.expira < LX.agoraISO()) throw falha('Este link expirou. Peça um novo para a loja.', 410);
    const metodo = b.metodo === 'credito' ? 'credito' : 'pix'; const cartao = b.cartao || null;
    if (metodo === 'credito' && !simulado() && !(cartao && cartao.token)) throw falha('Dados do cartão ausentes.');
    const mail = email(b.email || p.cliente.email, !simulado());
    const parcelas = metodo === 'credito' ? Math.max(1, Math.min(12, Math.floor(Number((cartao && cartao.installments) || b.parcelas || 1)) || 1)) : 1;
    LX.substituirDb({ config: dadosDe(await fs.doc('sistema/config').get()) || {} }, true);
    // juros do parcelamento: recalcula o total para o número de parcelas escolhido pela cliente
    const baseP = LX.r2(p.total - (Number(p.acrescimo) || 0)); const rgP = LX.regraDoCarrinho(p.itens, baseP, 'online');
    const acr = metodo === 'credito' ? LX.acrescimoParcelas(baseP, parcelas, rgP.semJuros, 'online') : 0; const novoTotal = LX.r2(baseP + acr);
    const patch = { pagamento: { metodo, parcelas, email: mail, semJuros: parcelas <= rgP.semJuros, jurosCliente: parcelas > rgP.vendedorAte, canal: 'online' } };
    if (novoTotal !== p.total) { patch.total = novoTotal; patch.acrescimo = acr; p.total = novoTotal; p.acrescimo = acr; }
    await fs.doc('pedidos/' + id).set(patch, { merge: true });
    p.pagamento.metodo = metodo; p.pagamento.parcelas = parcelas;
    return iniciarPagamento(p, { metodo, parcelas, cartao, email: mail, nome: p.cliente.nome }, req);
  },

  /* ================= NOTAS FISCAIS (emissão pela API, com o OK da equipe) ================= */
  async 'nf.estado'(b, req) { await equipe(req, ['notas', 'fiscal', 'pedidos']); return { configurado: emissorConfigurado(), ambiente: ambiente(), provedor: 'Focus NFe' }; },
  async 'nf.emitir'(b, req) {
    const eu = await equipe(req, ['notas', 'fiscal']); const { fs } = fb();
    const cfg = dadosDe(await fs.doc('sistema/config').get()) || {};
    let pedidos = []; let consolidada = false; let mes = '';
    if (b.pedidoId) { const p = dadosDe(await fs.doc('pedidos/' + idSeguro(b.pedidoId, 'pd_')).get()); if (!p) throw falha('Venda não encontrada.', 404); pedidos = [p]; }
    else if (/^\d{4}-\d{2}$/.test(String(b.mes || ''))) {
      consolidada = true; mes = b.mes;
      const pagos = lista(await fs.collection('pedidos').where('pagamento.status', '==', 'aprovado').get()).filter((p) => (p.pagamento.pagoEm || p.criadoEm || '').slice(0, 7) === mes && p.status !== 'cancelado');
      const ids = [...new Set(pagos.map((p) => p.clienteId).filter(Boolean))]; const clis = ids.length ? (await fs.getAll(...ids.map((id) => fs.doc('clientes/' + id)))).filter((x) => x.exists).map((x) => x.data()) : [];
      LX.substituirDb({ config: cfg, clientes: clis, pedidos: pagos }, true);
      pedidos = pagos.filter((p) => LX.situacaoNF(p) === 'consolidar');
      if (Array.isArray(b.pedidoIds)) { const so = new Set(b.pedidoIds); pedidos = pedidos.filter((p) => so.has(p.id)); }
    } else throw falha('Informe a venda ou o mês.');
    if (!pedidos.length) throw falha('Nenhuma venda pendente de nota.');
    for (const p of pedidos) { if (p.pagamento.status !== 'aprovado') throw falha(`A venda #${p.numero} ainda não está paga.`); if (p.status === 'cancelado') throw falha(`A venda #${p.numero} foi cancelada.`); if (p.nf && ['autorizada', 'processando'].includes(p.nf.status)) throw falha(`A venda #${p.numero} já tem nota ${p.nf.status === 'processando' ? 'em processamento' : 'autorizada'}.`, 409); }
    const pids = [...new Set(pedidos.flatMap((p) => p.itens.map((i) => i.produtoId)))]; const prods = (await fs.getAll(...pids.map((id) => fs.doc('produtos/' + id)))).filter((x) => x.exists).map((x) => x.data());
    const cids = consolidada ? [] : [pedidos[0].clienteId].filter(Boolean); const clis = cids.length ? (await fs.getAll(...cids.map((id) => fs.doc('clientes/' + id)))).filter((x) => x.exists).map((x) => x.data()) : [];
    LX.substituirDb({ config: cfg, produtos: prods, clientes: clis, pedidos }, true);
    const nf = LX.montarNF(pedidos, { consolidada, mes });
    if (nf.erros.length) throw falha('Corrija antes de emitir: ' + nf.erros.join(' '), 400);
    const ref = 'lx' + (consolidada ? 'm' + mes.replace('-', '') : 'p' + pedidos[0].numero) + 't' + Date.now().toString(36);
    const nota = { id: 'nf_' + ref, ref, tipo: consolidada ? 'consolidada' : 'individual', modelo: nf.modelo, ambiente: ambiente(), mes: consolidada ? mes : (pedidos[0].pagamento.pagoEm || pedidos[0].criadoEm).slice(0, 7), pedidoIds: nf.pedidoIds, clienteId: consolidada ? '' : pedidos[0].clienteId || '', cliente: consolidada ? 'Consumidor final (consolidada)' : pedidos[0].cliente.nome, valor: nf.total, status: 'processando', criadoEm: LX.agoraISO(), por: eu.nome };
    const marcar = async (dados) => { const bt = fs.batch(); nf.pedidoIds.forEach((id) => bt.set(fs.doc('pedidos/' + id), { nf: Object.assign({ notaId: nota.id, consolidada, status: dados.status, numero: dados.numero || '', chave: dados.chave || '', data: (dados.emitidaEm || LX.agoraISO()).slice(0, 10), danfeUrl: dados.danfeUrl || '' }) }, { merge: true })); bt.set(fs.doc('notas/' + nota.id), Object.assign(nota, dados)); await bt.commit(); };
    await marcar({ status: 'processando' }); // trava: evita nota em dobro
    let r; try { r = await focus.emitir(nf.modelo, ref, nf.payload); }
    catch (e) { await marcar({ status: 'erro', mensagem: e.message.slice(0, 400) }); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Nota fiscal — erro', `${nota.cliente} · ${e.message.slice(0, 120)}`); throw e; }
    const dados = Object.assign({}, r, r.status === 'autorizada' ? { emitidaEm: LX.agoraISO() } : {});
    await marcar(dados);
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Nota fiscal ' + (r.status === 'autorizada' ? 'emitida' : r.status), `${nota.tipo} · ${nota.cliente} · ${LX.brl(nota.valor)}${r.numero ? ' · nº ' + r.numero : ''}`);
    return nota;
  },
  async 'nf.status'(b, req) {
    await equipe(req, ['notas', 'fiscal', 'pedidos']); const { fs } = fb();
    const n = dadosDe(await fs.doc('notas/' + String(b.notaId || '').replace(/[^a-z0-9_]/gi, '')).get()); if (!n) throw falha('Nota não encontrada.', 404);
    if (!['processando', 'autorizada'].includes(n.status)) return n;
    const r = await focus.consultar(n.modelo, n.ref); const dados = Object.assign({}, r, r.status === 'autorizada' && !n.emitidaEm ? { emitidaEm: LX.agoraISO() } : {});
    const bt = fs.batch(); bt.set(fs.doc('notas/' + n.id), dados, { merge: true }); (n.pedidoIds || []).forEach((id) => bt.set(fs.doc('pedidos/' + id), { nf: { notaId: n.id, consolidada: n.tipo === 'consolidada', status: r.status, numero: r.numero || '', chave: r.chave || '', data: (dados.emitidaEm || n.emitidaEm || LX.agoraISO()).slice(0, 10), danfeUrl: r.danfeUrl || '' } }, { merge: true })); await bt.commit();
    return Object.assign(n, dados);
  },
  async 'nf.cancelar'(b, req) {
    const eu = await equipe(req, ['notas', 'fiscal']); const { fs } = fb();
    const n = dadosDe(await fs.doc('notas/' + String(b.notaId || '').replace(/[^a-z0-9_]/gi, '')).get()); if (!n) throw falha('Nota não encontrada.', 404);
    const just = txt(b.justificativa, 15, 255, 'Justificativa (mínimo 15 letras)');
    if (n.status === 'autorizada') { const r = await focus.cancelar(n.modelo, n.ref, just); if (r.status !== 'cancelada') throw falha('O cancelamento não foi aceito: ' + (r.mensagem || r.status), 409); }
    const bt = fs.batch(); bt.set(fs.doc('notas/' + n.id), { status: 'cancelada', canceladaEm: LX.agoraISO(), justificativa: just, canceladaPor: eu.nome }, { merge: true }); (n.pedidoIds || []).forEach((id) => bt.set(fs.doc('pedidos/' + id), { nf: { notaId: n.id, status: 'cancelada', numero: n.numero || '', chave: n.chave || '' } }, { merge: true })); await bt.commit();
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Nota fiscal cancelada', `${n.cliente} · nº ${n.numero || '—'} · ${just}`);
    return { ok: true };
  },

  /* ================= AVALIAÇÕES ================= */
  async 'avaliacao.link'(b, req) {
    await equipe(req, ['pedidos', 'entregas', 'pdv']); const { fs } = fb();
    const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get()); if (!p) throw falha('Venda não encontrada.', 404);
    if (p.pagamento.status !== 'aprovado') throw falha('Só vendas pagas podem ser avaliadas.');
    const av = p.avaliacao && p.avaliacao.token ? p.avaliacao : { token: novoToken(), criadoEm: LX.agoraISO() };
    if (!p.avaliacao) await fs.doc('pedidos/' + id).set({ avaliacao: av }, { merge: true });
    return { url: `${urlBase(req)}/?avaliar=${id}&t=${av.token}`, enviada: !!av.enviada };
  },
  async 'avaliacao.ver'(b) {
    const { fs } = fb(); const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get());
    if (!p || !p.avaliacao || !tokenOk(p.avaliacao.token, b.t)) throw falha('Link inválido.', 404);
    return { enviada: !!p.avaliacao.enviada, cliente: (p.cliente.nome || '').split(' ')[0], itens: p.itens.map((i) => ({ produtoId: i.produtoId, nome: i.nome })) };
  },
  async 'avaliacao.enviar'(b) {
    const { fs } = fb(); const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get());
    if (!p || !p.avaliacao || !tokenOk(p.avaliacao.token, b.t)) throw falha('Link inválido.', 404);
    if (p.avaliacao.enviada) throw falha('Esta compra já foi avaliada. Obrigada! 🤍', 409);
    const nota = Math.max(1, Math.min(5, Math.round(Number(b.nota) || 0))); if (!Number(b.nota)) throw falha('Escolha de 1 a 5 estrelas.');
    const texto = opc(b.texto, 600).replace(/<[^>]*>/g, '');
    let foto = '';
    if (b.foto) { const m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.foto)); if (!m) throw falha('Foto inválida.'); const buf = Buffer.from(m[3], 'base64'); if (buf.length > 3 * 1024 * 1024) throw falha('Foto muito grande (máx. 3 MB).'); const chave = LX.uid('ft_') + '.' + (m[2] === 'jpeg' ? 'jpg' : m[2]); await getStore({ name: 'fotos', consistency: 'strong' }).set(chave, buf, { metadata: { tipo: m[1] } }); foto = '/api/foto/' + chave; }
    const partes = String(p.cliente.nome || 'Cliente').trim().split(/\s+/); const nomeExib = b.anonimo ? 'Cliente LUXVORA' : partes[0] + (partes[1] ? ' ' + partes[1][0] + '.' : '');
    const a = { id: LX.uid('rv_'), criadoEm: LX.agoraISO(), pedidoId: id, numero: p.numero, clienteId: p.clienteId || '', nome: nomeExib, nota, texto, foto, produtos: p.itens.map((i) => ({ produtoId: i.produtoId, nome: i.nome })), status: 'pendente' };
    await fs.doc('avaliacoes/' + a.id).set(a);
    await fs.doc('pedidos/' + id).set({ avaliacao: Object.assign({}, p.avaliacao, { enviada: true, nota }) }, { merge: true });
    return { ok: true };
  },

  /* ================= CONCILIAÇÃO COM O MERCADO PAGO ================= */
  async conciliar(b, req) {
    const eu = await equipe(req, ['financeiro', 'caixa']); const { fs } = fb();
    const de = dataISO(b.de); const ate = dataISO(b.ate); if (LX.diasEntre(de, ate) > 62 || ate < de) throw falha('Escolha um período de até 2 meses.');
    if (!mpAtivo()) throw falha('Mercado Pago não está ligado (sem MP_ACCESS_TOKEN).', 400);
    const r = await conciliarPeriodo(de, ate);
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Conciliação Mercado Pago', `${de} a ${ate} · ${r.linhas.length} pagamentos · ${r.corrigidos} corrigido(s)`);
    return r;
  },

  /* ================= MAQUININHA (Mercado Pago Point) e TAP NO CELULAR ================= */
  async 'point.terminais'(b, req) {
    await equipe(req, ['config', 'pdv', 'pedidos']); if (!mpAtivo()) throw falha('Mercado Pago não está ligado (sem MP_ACCESS_TOKEN).', 400);
    const r = await mp('GET', '/terminals/v1/list?limit=50&offset=0');
    return { terminais: ((r.data && r.data.terminals) || r.terminals || []).map((t) => ({ id: t.id, modo: t.operating_mode || '', posId: String(t.pos_id || ''), lojaId: String(t.store_id || ''), caixa: t.external_pos_id || '' })) };
  },
  async 'point.modo'(b, req) {
    const eu = await equipe(req, ['config']); if (!mpAtivo()) throw falha('Mercado Pago não está ligado.', 400);
    const id = String(b.id || ''); if (!/^[A-Za-z0-9_\-]{6,80}$/.test(id)) throw falha('Maquininha inválida.');
    const modo = b.modo === 'STANDALONE' ? 'STANDALONE' : 'PDV';
    await mp('PATCH', '/terminals/v1/setup', { terminals: [{ id, operating_mode: modo }] });
    await auditar(fb().fs, eu.nome, 'Maquininha', `final ${id.slice(-6)} → modo ${modo}`);
    return { ok: true, modo };
  },
  async 'point.cobrar'(b, req) {
    const eu = await equipe(req, ['pdv', 'pedidos']); const { fs } = fb();
    if (!mpAtivo()) throw falha('A maquininha funciona com o Mercado Pago ligado (MP_ACCESS_TOKEN).', 400);
    const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get());
    if (!p) throw falha('Venda não encontrada.', 404);
    if (p.status === 'cancelado') throw falha('Esta venda foi cancelada.');
    if (p.pagamento.status === 'aprovado') throw falha('Esta venda já está paga.');
    const cfg = dadosDe(await fs.doc('sistema/config').get()) || {}; const pt = (cfg.pagamento && cfg.pagamento.point) || {};
    const terminal = String(b.terminal || pt.terminal || ''); if (!/^[A-Za-z0-9_\-]{6,80}$/.test(terminal)) throw falha('Escolha a maquininha em Configurações → Pagamentos.');
    const ant = p.pagamento.point;
    if (ant && ant.orderId && ['created', 'at_terminal'].includes(ant.status)) { try { await mp('POST', '/v1/orders/' + encodeURIComponent(ant.orderId) + '/cancel', null, crypto.randomUUID(), { 'x-allow-cancelable-status': 'at_terminal' }); } catch (e) { /* já expirou ou foi paga */ } }
    const metodo = ['credito', 'debito', 'pix'].includes(b.metodo) ? b.metodo : (['credito', 'debito', 'pix'].includes(p.pagamento.metodo) ? p.pagamento.metodo : 'credito');
    const corpo = { type: 'point', external_reference: p.id, expiration_time: 'PT15M', description: `${(cfg.marca && cfg.marca.nome) || 'LUXVORA'} venda ${p.numero}`.slice(0, 150),
      transactions: { payments: [{ amount: Number(p.total).toFixed(2) }] },
      config: { point: { terminal_id: terminal, print_on_terminal: pt.imprimir ? 'seller_ticket' : 'no_ticket' }, payment_method: { default_type: metodo === 'debito' ? 'debit_card' : metodo === 'pix' ? 'qr' : 'credit_card' } } };
    // parcelado: o valor já vem com o acréscimo calculado pelo sistema; a maquininha não soma juros de novo (custo do lado da loja)
    const nParc = metodo === 'credito' ? Math.max(1, Math.min(12, Number(p.pagamento.parcelas) || 1)) : 1;
    if (nParc > 1) Object.assign(corpo.config.payment_method, { default_installments: nParc, installments_cost: p.pagamento.jurosCliente ? 'buyer' : 'seller' });
    let o;
    try { o = await mp('POST', '/v1/orders', corpo, crypto.randomUUID()); }
    catch (e) { if (nParc > 1 && e.httpStatus === 400) { delete corpo.config.payment_method.default_installments; delete corpo.config.payment_method.installments_cost; o = await mp('POST', '/v1/orders', corpo, crypto.randomUUID()); } else throw e; }
    await fs.doc('pedidos/' + id).update({ 'pagamento.point': { orderId: o.id, terminal, status: o.status || 'created', metodo, criadoEm: LX.agoraISO(), por: eu.nome } });
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Cobrança enviada à maquininha', `#${p.numero} · ${LX.brl(p.total)}`);
    return { ok: true, orderId: o.id, status: o.status || 'created' };
  },
  async 'point.status'(b, req) {
    await equipe(req, ['pdv', 'pedidos']); const { fs } = fb();
    const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get()); if (!p) throw falha('Venda não encontrada.', 404);
    if (p.pagamento.status === 'aprovado') return { status: 'processed', pago: true };
    const ord = p.pagamento.point && p.pagamento.point.orderId; if (!ord) return { status: 'sem_cobranca', pago: false };
    const o = await mp('GET', '/v1/orders/' + encodeURIComponent(ord));
    return sincronizarOrder(o);
  },
  async 'point.cancelar'(b, req) {
    const eu = await equipe(req, ['pdv', 'pedidos']); const { fs } = fb();
    const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get()); if (!p) throw falha('Venda não encontrada.', 404);
    const ord = p.pagamento.point && p.pagamento.point.orderId; if (!ord) return { ok: true };
    try { await mp('POST', '/v1/orders/' + encodeURIComponent(ord) + '/cancel', null, crypto.randomUUID(), { 'x-allow-cancelable-status': 'at_terminal' }); }
    catch (e) { throw falha('Não consegui cancelar — se a cliente já está pagando, cancele na própria maquininha.'); }
    await fs.doc('pedidos/' + id).update({ 'pagamento.point.status': 'cancelando' });
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Cobrança da maquininha cancelada', '#' + p.numero);
    return { ok: true };
  },
  /* Tap (aproximação no celular pelo app do Mercado Pago): acha o pagamento aprovado com o mesmo valor feito depois da venda */
  /* taxas reais: média das vendas aprovadas (90 dias) por forma e nº de parcelas; completa com a tabela de parcelamento do Mercado Pago */
  async 'mp.taxas'(b, req) {
    await equipe(req, ['config']); if (!mpAtivo()) throw falha('Mercado Pago não está ligado (MP_ACCESS_TOKEN).', 400);
    const fim = new Date(); const ini = new Date(Date.now() - 90 * 864e5);
    const grupos = {}; let off = 0;
    for (let pag = 0; pag < 6; pag++) {
      const r = await mp('GET', `/v1/payments/search?sort=date_created&criteria=desc&range=date_created&begin_date=${encodeURIComponent(ini.toISOString())}&end_date=${encodeURIComponent(fim.toISOString())}&status=approved&limit=100&offset=${off}`);
      const rs = r.results || []; rs.forEach((x) => { const tipo = x.payment_type_id === 'credit_card' ? 'credito' : x.payment_type_id === 'debit_card' ? 'debito' : x.payment_method_id === 'pix' || x.payment_type_id === 'bank_transfer' ? 'pix' : null; if (!tipo || !(x.transaction_amount > 0)) return; const k = tipo === 'credito' ? 'c' + (x.installments || 1) : tipo; const fee = (x.fee_details || []).reduce((a, f) => a + (Number(f.amount) || 0), 0); const g = grupos[k] = grupos[k] || { n: 0, fee: 0, val: 0 }; g.n++; g.fee += fee; g.val += x.transaction_amount; });
      if (rs.length < 100) break; off += 100;
    }
    const pctG = (k) => (grupos[k] && grupos[k].val ? Math.round(grupos[k].fee / grupos[k].val * 10000) / 100 : null);
    const taxas = {}; for (let n = 1; n <= 12; n++) { const v = pctG('c' + n); if (v != null) taxas[n] = v; }
    try {
      const t = await mp('GET', '/v1/payment_methods/installments?amount=200&payment_method_id=master'); const pc = ((t && t[0]) || {}).payer_costs || [];
      const base = taxas[1] != null ? taxas[1] : null; pc.forEach((x) => { if (taxas[x.installments] == null && Number(x.installment_rate) > 0 && base != null) taxas[x.installments] = Math.round((base + Number(x.installment_rate)) * 100) / 100; });
    } catch (e) { /* tabela indisponível: fica só a média real */ }
    const metodos = { debito: pctG('debito'), pix: pctG('pix'), credito: taxas[1] != null ? taxas[1] : null };
    const n = Object.values(grupos).reduce((a, g) => a + g.n, 0);
    return { taxas, metodos, vendas: n, msg: n ? `Taxas atualizadas com ${n} pagamento(s) dos últimos 90 dias` : 'Ainda não há pagamentos suficientes — mantidas as taxas estimadas' };
  },
  async 'mp.localizar'(b, req) {
    const eu = await equipe(req, ['pdv', 'pedidos']); const { fs } = fb();
    if (!mpAtivo()) throw falha('Mercado Pago não está ligado (sem MP_ACCESS_TOKEN).', 400);
    const id = idSeguro(b.id, 'pd_'); const p = dadosDe(await fs.doc('pedidos/' + id).get()); if (!p) throw falha('Venda não encontrada.', 404);
    if (p.pagamento.status === 'aprovado') return { pago: true };
    if (p.status === 'cancelado') throw falha('Esta venda foi cancelada.');
    const ini = new Date(new Date(p.criadoEm).getTime() - 10 * 60000).toISOString();
    const r = await mp('GET', `/v1/payments/search?sort=date_created&criteria=asc&range=date_created&begin_date=${encodeURIComponent(ini)}&end_date=NOW&status=approved&limit=50`);
    const cand = (r.results || []).filter((x) => Math.abs(Number(x.transaction_amount) - Number(p.total)) <= 0.01 && !(x.external_reference && x.external_reference !== p.id));
    for (const x of cand) {
      const ja = await fs.collection('pedidos').where('pagamento.mpId', '==', String(x.id)).limit(1).get();
      if (!ja.empty) continue;
      await aprovarPagamento(id, x);
      await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Pagamento Tap vinculado', `#${p.numero} · MP ${x.id}`);
      return { pago: true, mpId: String(x.id) };
    }
    return { pago: false };
  },

  /* ================= VERIFICAÇÃO EM DUAS ETAPAS (semanal) ================= */
  async 'mfa.status'(b, req) {
    const box = {}; const eu = await equipe(req, null, { semMfa: true, dec: box }); const dec = box.v; const { fs, auth } = fb();
    const seg = dadosDe(await fs.doc('segredos/' + eu.id).get()) || {}; const ap = opc(b.aparelho, 40).replace(/[^a-z0-9]/gi, '');
    const exigido = !!(eu.mfaExigido || eu.mfa); const configurado = !!(eu.mfa && seg.ativo);
    if (!exigido) return { exigido: false };
    if (!configurado) return { exigido: true, configurado: false };
    const conf = (seg.aparelhos || {})[ap];
    const valida = Array.isArray(dec.mfaSessoes) && dec.mfaSessoes.includes(dec.auth_time);
    if (valida && (Date.now() - dec.auth_time * 1000 < SEMANA || (conf && conf > Date.now()))) return { exigido: true, configurado: true, valido: true };
    if (ap.length >= 12 && conf && conf > Date.now()) { await liberarSessao(auth, dec); return { exigido: true, configurado: true, valido: true, renovar: true, ate: new Date(conf).toISOString() }; }
    return { exigido: true, configurado: true, valido: false };
  },
  async 'mfa.iniciar'(b, req) {
    const eu = await equipe(req, null, { semMfa: true }); const { fs } = fb();
    const seg = dadosDe(await fs.doc('segredos/' + eu.id).get()) || {}; if (eu.mfa && seg.ativo) throw falha('A verificação já está ativa.');
    const segredo = b32enc(crypto.randomBytes(20));
    await fs.doc('segredos/' + eu.id).set({ pendente: segredo, ativo: false }, { merge: true });
    const loja = 'LUXVORA'; const conta = encodeURIComponent(loja + ':' + eu.usuario);
    return { segredo, url: `otpauth://totp/${conta}?secret=${segredo}&issuer=${loja}&digits=6&period=30` };
  },
  async 'mfa.ativar'(b, req) {
    const box = {}; const eu = await equipe(req, null, { semMfa: true, dec: box }); const { fs, auth } = fb();
    const seg = dadosDe(await fs.doc('segredos/' + eu.id).get()) || {}; if (!seg.pendente) throw falha('Comece a configuração de novo.');
    if (!totpOk(seg.pendente, b.codigo)) throw falha('Código incorreto. Confira a hora do celular e tente de novo.');
    const reservas = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex').toUpperCase().replace(/(.{5})/, '$1-'));
    const ap = opc(b.aparelho, 40).replace(/[^a-z0-9]/gi, ''); const aps = {}; if (ap.length >= 12) aps[ap] = Date.now() + SEMANA;
    await fs.doc('segredos/' + eu.id).set({ segredo: seg.pendente, pendente: null, ativo: true, reservas: reservas.map(hashCod), aparelhos: aps, ativadoEm: LX.agoraISO() });
    await fs.doc('usuarios/' + eu.id).set({ mfa: true }, { merge: true });
    await liberarSessao(auth, box.v); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Verificação em duas etapas ativada', '');
    return { ok: true, reservas };
  },
  async 'mfa.verificar'(b, req) {
    const box = {}; const eu = await equipe(req, null, { semMfa: true, dec: box }); const { fs, auth } = fb();
    const seg = dadosDe(await fs.doc('segredos/' + eu.id).get()) || {}; if (!seg.ativo) throw falha('Verificação não configurada.');
    const cod = String(b.codigo || '').trim(); let ok = totpOk(seg.segredo, cod); let usouReserva = false;
    if (!ok && cod.replace(/[^A-Za-z0-9]/g, '').length === 10) { const h = hashCod(cod); const i = (seg.reservas || []).indexOf(h); if (i >= 0) { ok = true; usouReserva = true; seg.reservas.splice(i, 1); } }
    if (!ok) { await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Código de verificação incorreto', ''); throw falha('Código incorreto.'); }
    const ap = opc(b.aparelho, 40).replace(/[^a-z0-9]/gi, ''); const aps = Object.fromEntries(Object.entries(seg.aparelhos || {}).filter(([, v]) => v > Date.now()).slice(-10)); if (ap.length >= 12) aps[ap] = Date.now() + SEMANA;
    await fs.doc('segredos/' + eu.id).set({ aparelhos: aps, reservas: seg.reservas || [] }, { merge: true });
    await liberarSessao(auth, box.v);
    if (usouReserva) await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Código reserva usado', 'restam ' + (seg.reservas || []).length);
    return { ok: true, restamReservas: (seg.reservas || []).length };
  },
  async 'usuarios.mfa'(b, req) {
    const eu = await exigirPrincipal(req); const { fs, auth } = fb();
    const uid = String(b.uid || ''); const alvo = dadosDe(await fs.doc('usuarios/' + uid).get()); if (!alvo) throw falha('Usuário não encontrado.', 404);
    if (b.resetar) { await fs.doc('segredos/' + uid).delete(); await fs.doc('usuarios/' + uid).set({ mfa: false }, { merge: true }); const u = await auth.getUser(uid); const cl = Object.assign({}, u.customClaims || {}); delete cl.mfaSessoes; await auth.setCustomUserClaims(uid, cl); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Verificação em duas etapas reiniciada', alvo.nome); }
    if (b.exigir != null) { await fs.doc('usuarios/' + uid).set({ mfaExigido: !!b.exigir }, { merge: true }); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, b.exigir ? 'Verificação em duas etapas exigida' : 'Verificação em duas etapas dispensada', alvo.nome); }
    return { ok: true };
  },

  /* ================= CONTA DA CLIENTE (vitrine) ================= */
  /* "Esqueci minha senha" da cliente: o próprio servidor gera o link e manda o e-mail com a marca
     (remetente da LUXVORA, link para luxvora.com.br). Sem RESEND_API_KEY, a vitrine usa o envio padrão. */
  async 'conta.senha'(b, req) {
    const chave = env('RESEND_API_KEY'); if (!chave) return { ok: false, semEnvio: true };
    const email = String(b.email || '').trim().toLowerCase(); if (!/^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$/.test(email)) throw falha('Informe um e-mail válido.');
    const { fs, auth } = fb();
    // limite: 3 pedidos por e-mail a cada 15 minutos (resposta sempre igual, para não revelar quem tem conta)
    const lim = fs.doc('segredos/senha_' + crypto.createHash('sha1').update(email).digest('hex').slice(0, 24));
    const l = dadosDe(await lim.get()) || {}; const agora = Date.now(); const janela = (l.desde && agora - l.desde < 15 * 60000) ? l : { desde: agora, n: 0 };
    if (janela.n >= 3) return { ok: true };
    await lim.set({ desde: janela.desde, n: janela.n + 1 });
    let link; try { link = await auth.generatePasswordResetLink(email); } catch (e) { if (/user-not-found|email-not-found|USER_NOT_FOUND|EMAIL_NOT_FOUND|Unable to create the email action link/.test((e.code || '') + ' ' + (e.message || ''))) return { ok: true }; throw e; }
    const oob = new URL(link).searchParams.get('oobCode'); if (!oob) throw falha('Não foi possível gerar o link.', 500);
    const site = (env('SITE_URL') || 'https://luxvora.com.br').replace(/\/+$/, '');
    const url = `${site}/?mode=resetPassword&oobCode=${encodeURIComponent(oob)}`;
    const html = `<!doctype html><html><body style="margin:0;background:#F8F1EC;font-family:Arial,Helvetica,sans-serif;color:#3B2A24">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8F1EC;padding:28px 12px"><tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:18px;overflow:hidden">
        <tr><td align="center" style="background:#B79B8D;padding:26px"><img src="${site}/assets/marca/logo-email.png" width="170" alt="LUXVORA · Pratas e Semijoias" style="display:block"></td></tr>
        <tr><td style="padding:30px 32px 8px;font-size:15px;line-height:1.6">
          <p style="margin:0 0 14px;font-size:20px;font-family:Georgia,serif">Crie sua nova senha</p>
          <p style="margin:0 0 18px">Recebemos um pedido para criar uma nova senha na sua conta da LUXVORA (${email.replace(/</g, '')}).</p>
          <p style="margin:0 0 22px" align="center"><a href="${url}" style="background:#7E6155;color:#fff;text-decoration:none;padding:14px 26px;border-radius:30px;display:inline-block;letter-spacing:.08em;font-size:13px">CRIAR MINHA NOVA SENHA</a></p>
          <p style="margin:0 0 8px;font-size:13px;color:#7E6155">O link vale por pouco tempo. Se não foi você, é só ignorar este e-mail: sua senha continua a mesma.</p>
        </td></tr>
        <tr><td style="padding:18px 32px 26px;font-size:12px;color:#9A847A;border-top:1px solid #F0E6E0">LUXVORA · Pratas e Semijoias · Sinop/MT · <a href="${site}" style="color:#9A847A">luxvora.com.br</a><br>Dúvidas? É só responder este e-mail.</td></tr>
      </table></td></tr></table></body></html>`;
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env('EMAIL_REMETENTE') || 'LUXVORA <nao-responda@luxvora.com.br>', reply_to: env('EMAIL_RESPOSTA') || 'luxvorapratasesemijoias@gmail.com', to: [email], subject: 'Crie sua nova senha · LUXVORA', html, text: `Crie sua nova senha da LUXVORA: ${url}\nSe não foi você, ignore este e-mail.` }) });
    if (!r.ok) { const t = await r.text().catch(() => ''); throw falha('Falha ao enviar o e-mail (' + r.status + '): ' + t.slice(0, 200), 502); }
    return { ok: true };
  },
  async 'conta.registrar'(b, req) {
    const dec = await tokenConta(req); const { fs, auth } = fb();
    const mail = String(dec.email || '').toLowerCase();
    if (!mail || mail.endsWith('@' + DOMINIO_EMAIL())) throw falha('Use um e-mail pessoal para criar a conta.', 403);
    if ((await fs.doc('usuarios/' + dec.uid).get()).exists) throw falha('Este acesso é da equipe.', 403);
    const d = dadosConta(b, true); d.email = mail; d.uid = dec.uid;
    let c = lista(await fs.collection('clientes').where('uid', '==', dec.uid).limit(1).get())[0];
    if (!c) { const porFone = lista(await fs.collection('clientes').where('fone', '==', d.fone).limit(1).get())[0]; if (porFone) { if (porFone.uid && porFone.uid !== dec.uid) throw falha('Este WhatsApp já tem uma conta. Entre com o e-mail cadastrado ou fale com a loja.', 409); c = porFone; } }
    const agora = LX.agoraISO();
    if (c) await fs.doc('clientes/' + c.id).set(Object.assign(d, { atualizadoEm: agora, contaSite: true }), { merge: true });
    else { c = { id: LX.uid('cl_'), criadoEm: agora, origem: 'Cadastro no site' }; await fs.doc('clientes/' + c.id).set(Object.assign(c, d, { contaSite: true })); }
    await auth.updateUser(dec.uid, { displayName: d.nome }).catch(() => {});
    return perfilConta(fs, Object.assign({}, c, d));
  },
  /* sacola da cliente logada: fica salva no servidor e aparece na gestão (para a vendedora poder ajudar) */
  async 'sacola.salvar'(b, req) {
    const { cliente } = await clienteDaConta(req); const { fs } = fb(); const ref = fs.doc('sacolas/' + cliente.id);
    const brutos = Array.isArray(b.itens) ? b.itens.slice(0, 30) : [];
    if (!brutos.length) { await ref.delete().catch(() => {}); return { ok: true, itens: 0 }; }
    const itens = itensValidos(brutos);
    const docs = await Promise.all([...new Set(itens.map((i) => i.produtoId))].map((id) => fs.doc('catalogo/' + id).get()));
    const cat = Object.fromEntries(docs.filter((d) => d.exists).map((d) => [d.id, d.data()]));
    const its = itens.filter((i) => cat[i.produtoId] && cat[i.produtoId].ativo !== false).map((i) => ({ produtoId: i.produtoId, nome: opc(cat[i.produtoId].nome, 80), qtd: i.qtd, tamanho: i.tamanho, preco: Number(cat[i.produtoId].preco) || 0 }));
    if (!its.length) { await ref.delete().catch(() => {}); return { ok: true, itens: 0 }; }
    const ant = dadosDe(await ref.get()) || {};
    const novo = { id: cliente.id, clienteId: cliente.id, nome: cliente.nome || '', whatsapp: cliente.whatsapp || '', itens: its, total: Math.round(its.reduce((s, i) => s + i.preco * i.qtd, 0) * 100) / 100, criadoEm: ant.criadoEm || LX.agoraISO(), atualizadoEm: LX.agoraISO(), contatadoEm: ant.contatadoEm || '', contatadoPor: ant.contatadoPor || '' };
    await ref.set(novo);
    return { ok: true, itens: its.length };
  },
  async 'conta.perfil'(b, req) {
    const { cliente } = await clienteDaConta(req, false); if (!cliente) return { cadastro: false };
    const { fs } = fb(); return perfilConta(fs, cliente);
  },
  async 'conta.atualizar'(b, req) {
    const { cliente } = await clienteDaConta(req); const { fs } = fb();
    const d = dadosConta(b, false); delete d.consentimento;
    if (d.fone !== cliente.fone) { const outro = lista(await fs.collection('clientes').where('fone', '==', d.fone).limit(1).get())[0]; if (outro && outro.id !== cliente.id) throw falha('Este WhatsApp já está em outro cadastro.', 409); }
    await fs.doc('clientes/' + cliente.id).set(Object.assign(d, { atualizadoEm: LX.agoraISO() }), { merge: true });
    return perfilConta(fs, Object.assign({}, cliente, d));
  },
  async 'conta.excluir'(b, req) {
    const { dec, cliente } = await clienteDaConta(req, false); const { fs, auth } = fb();
    if (cliente) {
      const temPedidos = !(await fs.collection('pedidos').where('clienteId', '==', cliente.id).limit(1).get()).empty;
      if (temPedidos) await fs.doc('clientes/' + cliente.id).set({ nome: 'Cliente removida (LGPD)', whatsapp: '', fone: '', email: '', endereco: '', bairro: '', cep: '', numero: '', complemento: '', referencia: '', aniversario: '', cpf: '', uid: '', contaSite: false, excluidaEm: LX.agoraISO() }, { merge: true });
      else await fs.doc('clientes/' + cliente.id).delete();
      const av = lista(await fs.collection('avisos').where('clienteId', '==', cliente.id).get()); await Promise.all(av.map((a) => fs.doc('avisos/' + a.id).delete()));
      try { await fs.doc('sacolas/' + cliente.id).delete(); } catch (e) { /* */ }
    }
    await auth.deleteUser(dec.uid).catch(() => {});
    return { ok: true };
  },
  /* consulta de CEP (pública): ViaCEP com reserva na BrasilAPI — o navegador nunca fala direto com esses serviços */
  async cep(b) {
    const c = LX.soDigitos(b.cep); if (c.length !== 8) throw falha('CEP com 8 números.');
    const pegar = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    try {
      const d = await pegar(`https://viacep.com.br/ws/${c}/json/`);
      if (d.erro) return { achou: false };
      return { achou: true, cep: c, rua: opc(d.logradouro, 150), bairro: opc(d.bairro, 60), cidade: opc(d.localidade, 60), uf: opc(d.uf, 2) };
    } catch (e) {
      try { const d = await pegar(`https://brasilapi.com.br/api/cep/v2/${c}`); return { achou: true, cep: c, rua: opc(d.street, 150), bairro: opc(d.neighborhood, 60), cidade: opc(d.city, 60), uf: opc(d.state, 2) }; }
      catch (x) { return { achou: false, indisponivel: true }; }
    }
  },
  async aviseme(b, req) {
    const { cliente } = await clienteDaConta(req); const { fs } = fb();
    const pid = idSeguro(b.produtoId, 'pr_'); const p = dadosDe(await fs.doc('catalogo/' + pid).get()); if (!p) throw falha('Peça não encontrada.', 404);
    const ja = lista(await fs.collection('avisos').where('clienteId', '==', cliente.id).get()).find((a) => a.produtoId === pid && a.status === 'aguardando');
    if (ja) return { ok: true, ja: true };
    const a = { id: LX.uid('av_'), criadoEm: LX.agoraISO(), produtoId: pid, produto: p.nome, clienteId: cliente.id, nome: cliente.nome, whatsapp: cliente.whatsapp, status: 'aguardando' };
    await fs.doc('avisos/' + a.id).set(a); return { ok: true };
  },

  /* ================= INSTALAÇÃO (uma única vez) ================= */
  async instalado() {
    const { fs } = fb();
    return { instalado: !(await fs.collection('usuarios').limit(1).get()).empty };
  },
  async instalar(b) {
    const chave = env('CHAVE_INSTALACAO'); if (!chave || chave.length < 12) throw falha('Defina a variável CHAVE_INSTALACAO (12+ caracteres) no Netlify.', 403);
    if (!iguais(String(b.chave || ''), chave)) throw falha('Chave de instalação incorreta.', 403);
    const { fs, auth } = fb();
    if (!(await fs.collection('usuarios').limit(1).get()).empty) throw falha('O sistema já foi instalado. Entre com seu usuário.', 409);
    const nome = txt(b.nome, 3, 80, 'Nome'); const usuario = LX.norm(txt(b.usuario, 3, 30, 'Usuário')); if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw falha('Usuário: 3 a 30 caracteres, sem espaços.');
    const senha = String(b.senha || ''); if (senha.length < 8 || !/[a-z]/i.test(senha) || !/\d/.test(senha)) throw falha('Senha: mínimo 8 caracteres, com letras e números.');
    const u = await auth.createUser({ email: `${usuario}@${DOMINIO_EMAIL()}`, password: senha, displayName: nome });
    const cfgAtual = dadosDe(await fs.doc('sistema/config').get());
    const cfg = LX.normalizar({ config: cfgAtual || {} }).config; if (b.nomeLoja) cfg.marca.nome = opc(b.nomeLoja, 40);
    const batch = fs.batch();
    batch.set(fs.doc('usuarios/' + u.uid), { id: u.uid, criadoEm: LX.agoraISO(), nome, usuario, papel: 'dona', principal: true, mods: LX.TODOS_MODULOS.slice(), verTudo: true, comissao: 0, ativo: true, trocarSenha: false });
    if (!cfgAtual) { batch.set(fs.doc('sistema/config'), cfg); batch.set(fs.doc('publico/config'), LX.configPublica(cfg)); batch.set(fs.doc('sistema/seq'), { pedido: 1000 }); }
    const au = { id: LX.uid('au_'), ts: LX.agoraISO(), usuario: nome, acao: 'Sistema instalado na nuvem', detalhe: 'Conta administradora criada' }; batch.set(fs.doc('auditoria/' + au.id), au);
    await batch.commit();
    return { ok: true, usuario };
  },

  /* ================= EQUIPE (login obrigatório) ================= */
  async venda(b, req) {
    const u = await equipe(req, 'pdv'); const { fs } = fb();
    const podePreco = u.papel === 'dona' || (u.mods || []).includes('config');
    const itens = itensValidos(b.itens).map((i) => ({ produtoId: i.produtoId, qtd: i.qtd, tamanho: i.tamanho, preco: podePreco && i.preco != null ? Math.max(0, Number(i.preco) || 0) : undefined, semEmb: i.semEmb }));
    const cli = { nome: txt(b.cliente && b.cliente.nome, 2, 80, 'Nome da cliente'), whatsapp: opc(b.cliente.whatsapp, 20), email: email(b.cliente.email, false), consentimento: !!b.cliente.consentimento };
    const foneCli = LX.soDigitos(cli.whatsapp);
    const ent = b.entrega || {}; const tipo = ['imediata', 'retirada', 'visita'].includes(ent.tipo) ? ent.tipo : 'imediata';
    const entrega = tipo === 'imediata' ? { tipo } : { tipo, data: dataISO(ent.data), hora: hora(ent.hora), endereco: opc(ent.endereco, 150), bairro: opc(ent.bairro, 60) };
    const metodo = Object.keys(LX.METODOS).includes(b.pagamento && b.pagamento.metodo) ? b.pagamento.metodo : 'pix';
    const ped = await fs.runTransaction(async (t) => {
      await carregarVenda(t, fs, { itens, cupom: opc(b.cupom, 30).toUpperCase(), foneCli: foneCli.length >= 10 ? foneCli : '', data: entrega.data });
      LX.setUsuario({ nome: u.tecnico ? 'Suporte técnico' : u.nome, id: u.id, tecnico: !!u.tecnico });
      const antes = foto(LX.db); let p;
      try { p = LX.criarPedido({ origem: Object.keys({ visita: 1, whatsapp: 1, loja: 1, instagram: 1 }).includes(b.origem) ? b.origem : 'loja', cliente: cli, itens, cupom: opc(b.cupom, 30).toUpperCase(), descontoManual: Math.max(0, Number(b.descontoManual) || 0), entrega, pagamento: { metodo, parcelas: Math.max(1, Math.min(12, Number(b.pagamento.parcelas) || 1)) }, vendedoraId: opc(b.vendedoraId, 60) || (u.tecnico ? '' : u.id), pagoAgora: !!b.pagoAgora, obs: opc(b.obs, 300) }); } catch (e) { throw falha(e.message, 409); }
      gravarDiff(t, fs, antes, LX.db); LX.setUsuario(null);
      return JSON.parse(JSON.stringify(p));
    });
    return { pedido: { id: ped.id, numero: ped.numero } };
  },

  async foto(b, req) {
    await equipe(req, ['produtos', 'estoque', 'config']);
    const m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.dataUrl || ''));
    if (!m) throw falha('Imagem inválida (use JPG, PNG ou WEBP).');
    const buf = Buffer.from(m[3], 'base64'); if (buf.length > 2.5 * 1024 * 1024) throw falha('Imagem muito grande (máx. 2,5 MB).');
    const chave = LX.uid('ft_') + '.' + (m[2] === 'jpeg' ? 'jpg' : m[2]);
    await getStore({ name: 'fotos', consistency: 'strong' }).set(chave, buf, { metadata: { tipo: m[1] } });
    return { url: '/api/foto/' + chave };
  },

  async 'usuarios.criar'(b, req) {
    const eu = await exigirPrincipal(req); const { fs, auth } = fb();
    const nome = txt(b.nome, 3, 80, 'Nome'); const usuario = LX.norm(txt(b.usuario, 3, 30, 'Usuário')); if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw falha('Usuário: 3 a 30 caracteres, sem espaços.');
    const senha = String(b.senha || ''); if (senha.length < 8 || !/[a-z]/i.test(senha) || !/\d/.test(senha)) throw falha('Senha: mínimo 8 caracteres, com letras e números.');
    const papel = Object.keys(LX.PAPEIS).includes(b.papel) ? b.papel : 'vendedora';
    if (papel === 'dona' && eu.papel !== 'dona') throw falha('Só a administradora pode criar outra administradora.', 403);
    if (!(await fs.collection('usuarios').where('usuario', '==', usuario).limit(1).get()).empty) throw falha('Este usuário já existe.', 409);
    const novo = await auth.createUser({ email: `${usuario}@${DOMINIO_EMAIL()}`, password: senha, displayName: nome }).catch((e) => { throw falha(e.code === 'auth/email-already-exists' ? 'Este usuário já existe.' : 'Não foi possível criar o acesso.', 409); });
    const mods = papel === 'dona' ? LX.TODOS_MODULOS.slice() : (Array.isArray(b.mods) ? b.mods.filter((m) => LX.TODOS_MODULOS.includes(m)) : LX.PAPEIS[papel].mods);
    await fs.doc('usuarios/' + novo.uid).set({ id: novo.uid, criadoEm: LX.agoraISO(), tecnico: !!b.tecnico, nome, usuario, papel, mods, verTudo: papel === 'dona' || !!b.verTudo, comissao: Math.max(0, Math.min(50, Number(b.comissao) || 0)), meta: Math.max(0, Math.min(10000000, Number(b.meta) || 0)), whatsapp: opc(b.whatsapp, 20), ativo: true, trocarSenha: true });
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Usuário criado', nome + ' (' + papel + ')');
    return { ok: true, uid: novo.uid, usuario };
  },

  async 'usuarios.atualizar'(b, req) {
    const eu = await exigirPrincipal(req); const { fs, auth } = fb();
    const uid = String(b.uid || ''); const alvo = dadosDe(await fs.doc('usuarios/' + uid).get()); if (!alvo) throw falha('Usuário não encontrado.', 404);
    const proprio = uid === eu.id;
    if (alvo.principal && !proprio) throw falha('A conta principal não pode ser alterada por outra pessoa.', 403);
    const papel = proprio ? alvo.papel : (Object.keys(LX.PAPEIS).includes(b.papel) ? b.papel : alvo.papel);
    const ativo = proprio ? true : b.ativo !== false;
    if ((papel === 'dona' || alvo.papel === 'dona') && eu.papel !== 'dona') throw falha('Só a administradora altera administradoras.', 403);
    if (alvo.papel === 'dona' && (papel !== 'dona' || !ativo)) { const donas = lista(await fs.collection('usuarios').where('papel', '==', 'dona').where('ativo', '==', true).get()); if (donas.length <= 1) throw falha('É preciso manter ao menos uma administradora ativa.'); }
    const upd = { nome: txt(b.nome, 3, 80, 'Nome'), papel, ativo, mods: papel === 'dona' ? LX.TODOS_MODULOS.slice() : (Array.isArray(b.mods) ? b.mods.filter((m) => LX.TODOS_MODULOS.includes(m)) : alvo.mods), verTudo: papel === 'dona' || !!b.verTudo, comissao: Math.max(0, Math.min(50, Number(b.comissao) || 0)), meta: Math.max(0, Math.min(10000000, Number(b.meta) || 0)), whatsapp: opc(b.whatsapp, 20), tecnico: !!b.tecnico, atualizadoEm: LX.agoraISO() };
    await fs.doc('usuarios/' + uid).set(upd, { merge: true });
    await auth.updateUser(uid, { displayName: upd.nome, disabled: !ativo }); if (!ativo) await auth.revokeRefreshTokens(uid);
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Usuário editado', upd.nome + ' — ' + papel + (ativo ? '' : ' (desativado)'));
    return { ok: true };
  },

  async 'usuarios.senha'(b, req) {
    const eu = await exigirPrincipal(req); const { fs, auth } = fb();
    const uid = String(b.uid || ''); const alvo = dadosDe(await fs.doc('usuarios/' + uid).get()); if (!alvo) throw falha('Usuário não encontrado.', 404);
    if (alvo.papel === 'dona' && eu.papel !== 'dona') throw falha('Sem permissão.', 403);
    const senha = String(b.senha || ''); if (senha.length < 8 || !/[a-z]/i.test(senha) || !/\d/.test(senha)) throw falha('Senha fraca.');
    await auth.updateUser(uid, { password: senha }); await auth.revokeRefreshTokens(uid);
    await fs.doc('usuarios/' + uid).set({ trocarSenha: true }, { merge: true });
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Senha redefinida', alvo.nome);
    return { ok: true };
  },

  async 'usuarios.excluir'(b, req) {
    const eu = await exigirPrincipal(req); const { fs, auth } = fb();
    const uid = String(b.uid || ''); const alvo = dadosDe(await fs.doc('usuarios/' + uid).get()); if (!alvo) throw falha('Usuário não encontrado.', 404);
    if (uid === eu.id || alvo.principal) throw falha('A conta principal não pode ser excluída.', 403);
    if (alvo.ativo !== false) throw falha('Desative o usuário antes de excluir.');
    await auth.deleteUser(uid).catch((e) => { if (e.code !== 'auth/user-not-found') throw e; });
    await fs.doc('usuarios/' + uid).delete();
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Usuário excluído', alvo.nome + ' (@' + alvo.usuario + ')');
    return { ok: true };
  },
  async 'usuarios.sessoes'(b, req) {
    const eu = await exigirPrincipal(req); const { fs, auth } = fb();
    const uid = String(b.uid || ''); const alvo = dadosDe(await fs.doc('usuarios/' + uid).get()); if (!alvo) throw falha('Usuário não encontrado.', 404);
    await auth.revokeRefreshTokens(uid); await fs.doc('usuarios/' + uid).set({ aparelhos: [] }, { merge: true });
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Sessões encerradas', alvo.nome); return { ok: true };
  },
  async 'clientes.excluir'(b, req) {
    const eu = await equipe(req, 'clientes'); if (eu.papel !== 'dona') throw falha('Só a administradora exclui clientes.', 403);
    const { fs, auth } = fb(); const id = idSeguro(b.id, 'cl_'); const c = dadosDe(await fs.doc('clientes/' + id).get()); if (!c) throw falha('Cliente não encontrada.', 404);
    if (c.uid) await auth.deleteUser(c.uid).catch(() => {});
    const av = lista(await fs.collection('avisos').where('clienteId', '==', id).get()); await Promise.all(av.map((a) => fs.doc('avisos/' + a.id).delete()));
    await fs.doc('clientes/' + id).delete();
    await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Cliente excluída', c.nome); return { ok: true };
  },
  /* registra o aparelho a cada login e avisa as administradoras quando é um aparelho novo */
  async acesso(b, req) {
    const eu = await equipe(req); const { fs } = fb();
    const id = opc(b.aparelho, 40).replace(/[^a-z0-9_-]/gi, ''); if (id.length < 12) return { ok: true };
    const desc = opc(b.desc, 80); const ap = Array.isArray(eu.aparelhos) ? eu.aparelhos.slice(0, 15) : []; const agora = LX.agoraISO();
    const ja = ap.find((a) => a.id === id); let novo = false;
    if (ja) ja.ultimo = agora; else { novo = ap.length > 0; ap.unshift({ id, desc, primeiro: agora, ultimo: agora }); }
    await fs.doc('usuarios/' + eu.id).set({ aparelhos: ap.slice(0, 15), ultimoAcesso: agora }, { merge: true });
    if (novo) {
      const al = { id: LX.uid('al_'), ts: agora, tipo: 'aparelho', usuario: eu.nome, usuarioId: eu.id, desc, lido: false };
      await fs.doc('alertas/' + al.id).set(al); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Acesso de aparelho novo', desc);
    }
    return { ok: true, novo };
  },
  /* backups (feitos toda semana automaticamente e sob demanda) */
  async 'backup.agora'(b, req) { const eu = await exigirPrincipal(req); const r = await fazerBackup('manual'); const { fs } = fb(); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Backup feito', r.chave); return r; },
  async 'backup.listar'(b, req) {
    await exigirPrincipal(req); const st = getStore({ name: 'backups', consistency: 'strong' });
    const { blobs } = await st.list(); return { backups: blobs.map((x) => x.key).sort().reverse() };
  },
  async 'backup.baixar'(b, req) {
    const eu = await exigirPrincipal(req); const chave = String(b.chave || ''); if (!/^backup-[0-9TZ:.-]+(-manual|-auto)?\.json$/.test(chave)) throw falha('Backup inválido.');
    const st = getStore({ name: 'backups', consistency: 'strong' }); const txt = await st.get(chave); if (!txt) throw falha('Backup não encontrado.', 404);
    const { fs } = fb(); await auditar(fs, eu.tecnico ? 'Suporte técnico' : eu.nome, 'Backup baixado', chave); return { chave, conteudo: txt };
  },

  async perfil(b, req) {
    const eu = await equipe(req); const { fs } = fb(); const upd = {};
    if (b.nome != null) upd.nome = txt(b.nome, 3, 80, 'Nome'); if (b.whatsapp != null) upd.whatsapp = opc(b.whatsapp, 20); if (b.senhaTrocada) upd.trocarSenha = false;
    await fs.doc('usuarios/' + eu.id).set(upd, { merge: true });
    return { ok: true };
  },
  /* ---------- log de erros do sistema ---------- */
  async 'erros.registrar'(b, req) {
    const origem = ['vitrine', 'gestao'].includes(b.origem) ? b.origem : 'navegador';
    let usuario = String(b.usuario || '').slice(0, 60);
    try { const eu = await equipe(req); usuario = eu.tecnico ? 'Suporte técnico' : eu.nome; } catch (e) { /* cliente da vitrine ou sem login */ }
    await registrarErro({ origem, mensagem: b.mensagem, stack: b.stack, local: b.local, tela: b.tela, usuario: usuario || (origem === 'vitrine' ? 'Cliente (vitrine)' : ''), navegador: req.headers.get('user-agent') || '', versao: b.versao, dados: b.dados });
    return { ok: true };
  },
  async 'erros.listar'(b, req) {
    await exigirSuporte(req); const { fs } = fb();
    const dias = Math.max(1, Math.min(90, Number(b.dias) || 30)); const desde = LX.addDias(LX.hojeISO(), -dias + 1);
    const l = lista(await fs.collection('errosSistema').where('dia', '>=', desde).get()).sort((a, b2) => String(b2.ultimoEm).localeCompare(String(a.ultimoEm)));
    return { erros: l.slice(0, 500) };
  },
  async 'erros.resolver'(b, req) {
    const eu = await exigirSuporte(req); const { fs } = fb(); const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map((x) => String(x || '')).filter((x) => /^[\w-]{5,60}$/.test(x)).slice(0, 200);
    const bt = fs.batch(); ids.forEach((id) => bt.set(fs.doc('errosSistema/' + id), { status: b.reabrir ? 'aberto' : 'resolvido', resolvidoEm: b.reabrir ? null : LX.agoraISO(), resolvidoPor: eu.tecnico ? 'Suporte técnico' : eu.nome }, { merge: true })); await bt.commit();
    return { ok: true, n: ids.length };
  },
  async 'erros.limpar'(b, req) {
    await exigirSuporte(req); const { fs } = fb();
    const l = lista(await fs.collection('errosSistema').where('status', '==', 'resolvido').get()); const bt = fs.batch(); l.slice(0, 450).forEach((x) => bt.delete(fs.doc('errosSistema/' + x.id))); await bt.commit();
    return { ok: true, n: Math.min(450, l.length) };
  }

};

export default async (req) => {
  if (req.method !== 'POST') return json({ erro: 'Método não permitido' }, 405);
  let body;
  try { const t = await req.text(); if (t.length > 4500000) return json({ erro: 'Requisição muito grande.' }, 413); body = JSON.parse(t || '{}'); } catch (e) { return json({ erro: 'Requisição inválida.' }, 400); }
  const fn = Object.prototype.hasOwnProperty.call(ACOES, body.acao) ? ACOES[body.acao] : null;
  if (!fn) return json({ erro: 'Ação desconhecida.' }, 400);
  try { return json(await fn(body, req)); }
  catch (e) {
    const st = e.status || 500; if (st >= 500) { console.error('[api]', body.acao, e); await registrarErro({ origem: 'servidor', acao: body.acao, mensagem: e.message, stack: e.stack, local: 'api:' + body.acao, dados: JSON.stringify(Object.keys(body || {})) }); }
    return json({ erro: st >= 500 && !e.interno && st !== 502 ? 'Erro interno. Tente novamente.' : e.message }, st);
  } finally { LX.setUsuario(null); }
};

export const config = { path: '/api', method: 'POST', rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
