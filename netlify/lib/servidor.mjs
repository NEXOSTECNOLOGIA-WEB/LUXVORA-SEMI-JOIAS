/* ===================================================================
   Base do servidor: Firebase Admin, núcleo de regras (o mesmo core.js
   da vitrine/gestão), gravação por diferença e Mercado Pago.
   =================================================================== */
import './pre.mjs';
import admin from 'firebase-admin';
import crypto from 'node:crypto';
import '../../public/assets/core.js';

export const LX = globalThis.LX;
LX.usarAdaptador({ salvar() {} }); // no servidor quem grava é gravarDiff()

export const env = (k) => {
  try { if (globalThis.Netlify && Netlify.env) { const v = Netlify.env.get(k); if (v != null) return v; } } catch (e) { /* */ }
  return process.env[k] || '';
};
export const DOMINIO_EMAIL = () => env('DOMINIO_EMAIL') || 'equipe.ydsemijoias.app';

export function fb() {
  if (globalThis.__TESTE_FB) return globalThis.__TESTE_FB; // usado só nos testes automáticos
  if (!admin.apps.length) {
    const bruto = (env('FIREBASE_PRIVATE_KEY') || '').replace(/\\n/g, '\n');
    // tolera colagens com sobras (ex.: 'private_key": "' antes ou '",' depois)
    const achado = bruto.match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/);
    const pk = achado ? achado[0] + '\n' : bruto;
    if (!pk || !env('FIREBASE_PROJECT_ID') || !env('FIREBASE_CLIENT_EMAIL')) throw falha('Servidor sem credenciais do Firebase (variáveis do Netlify).', 500, true);
    admin.initializeApp({ credential: admin.credential.cert({ projectId: env('FIREBASE_PROJECT_ID'), clientEmail: env('FIREBASE_CLIENT_EMAIL'), privateKey: pk }) });
    admin.firestore().settings({ ignoreUndefinedProperties: true });
  }
  return { fs: admin.firestore(), auth: admin.auth(), FieldValue: admin.firestore.FieldValue };
}

export function falha(msg, status = 400, interno = false) { const e = new Error(msg); e.status = status; e.interno = interno; return e; }
export const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

/* ---------- gravação por diferença ---------- */
export const COLS = ['usuarios', 'produtos', 'fornecedores', 'clientes', 'pedidos', 'agenda', 'lancamentos', 'movimentos', 'cupons', 'certificados', 'posts', 'conversas', 'auditoria', 'leads', 'compras', 'avisos', 'alertas', 'avaliacoes', 'fechamentos', 'depoimentos', 'sacolas', 'fechamentosMes', 'notas'];
export const idDe = (c, x) => (c === 'certificados' ? (x.id || x.codigo) : x.id);
const limpo = (x) => JSON.parse(JSON.stringify(x));
export function foto(d) {
  const m = {}; COLS.forEach((c) => { m[c] = new Map((d[c] || []).map((x) => [idDe(c, x), JSON.stringify(x)])); });
  m.config = JSON.stringify(d.config); m.seq = JSON.stringify(d.seq); return m;
}
export function gravarDiff(t, fs, antes, d) {
  let n = 0;
  COLS.forEach((c) => (d[c] || []).forEach((x) => {
    const id = idDe(c, x); if (!id) return;
    if (antes[c].get(id) !== JSON.stringify(x)) {
      t.set(fs.collection(c).doc(String(id)), limpo(x)); n++;
      if (c === 'produtos') t.set(fs.collection('catalogo').doc(String(id)), limpo(LX.paraCatalogo(x)));
    }
  }));
  if (JSON.stringify(d.config) !== antes.config) { t.set(fs.doc('sistema/config'), limpo(d.config)); t.set(fs.doc('publico/config'), limpo(LX.configPublica(d.config))); }
  if (JSON.stringify(d.seq) !== antes.seq) t.set(fs.doc('sistema/seq'), limpo(d.seq));
  return n;
}
export const dadosDe = (snap) => (snap && snap.exists ? snap.data() : null);
export const lista = (qs) => qs.docs.map((d) => d.data());

/* ---------- autenticação da equipe ---------- */
export async function equipe(req, mod, opc = {}) {
  const h = req.headers.get('authorization') || ''; const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) throw falha('Faça login novamente.', 401);
  const { auth, fs } = fb(); let dec;
  try { dec = await auth.verifyIdToken(tok, true); } catch (e) { throw falha('Sessão expirada. Entre novamente.', 401); }
  const u = dadosDe(await fs.doc('usuarios/' + dec.uid).get());
  if (!u || !u.ativo) throw falha('Acesso negado.', 403);
  // verificação em duas etapas: a sessão precisa ter sido confirmada com o código
  if (u.mfa && !opc.semMfa && !(Array.isArray(dec.mfaSessoes) && dec.mfaSessoes.includes(dec.auth_time))) throw falha('Confirme o código de verificação para continuar.', 401);
  if (opc.dec) opc.dec.v = dec;
  const mods = Array.isArray(mod) ? mod : (mod ? [mod] : []);
  if (mods.length && u.papel !== 'dona' && !mods.some((m) => (u.mods || []).includes(m))) throw falha('Você não tem permissão para esta ação.', 403);
  return Object.assign({}, u, { id: dec.uid });
}
export function iguais(a, b) { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

/* ---------- Mercado Pago ---------- */
export const mpAtivo = () => !!env('MP_ACCESS_TOKEN');
export async function mp(metodo, caminho, corpo, idem, extra) {
  const r = await fetch('https://api.mercadopago.com' + caminho, {
    method: metodo,
    headers: Object.assign({ Authorization: 'Bearer ' + env('MP_ACCESS_TOKEN'), 'Content-Type': 'application/json' }, idem ? { 'X-Idempotency-Key': idem } : {}, extra || {}),
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('Mercado Pago', r.status, JSON.stringify(j).slice(0, 500)); const e = falha('Mercado Pago recusou a operação.', 502); e.httpStatus = r.status; e.mp = String(j.message || '') + ' ' + JSON.stringify(j.cause || ''); throw e; }
  return j;
}
const METODO_MP = { bank_transfer: 'pix', pix: 'pix', credit_card: 'credito', debit_card: 'debito', account_money: 'link', ticket: 'link' };
export const metodoDe = (pay) => METODO_MP[(pay && (pay.payment_type_id || pay.payment_method_id)) || ''] || 'pix';

/* aprovar pagamento (usado pelo checkout com cartão, pelo webhook e pelo modo teste) */
export async function aprovarPagamento(pedidoId, pay) {
  const { fs } = fb();
  return fs.runTransaction(async (t) => {
    const p = dadosDe(await t.get(fs.doc('pedidos/' + pedidoId))); if (!p) return null;
    if (p.pagamento && p.pagamento.status === 'aprovado') return p;
    const cfg = dadosDe(await t.get(fs.doc('sistema/config'))) || {};
    const certs = lista(await t.get(fs.collection('certificados').where('pedidoId', '==', pedidoId)));
    LX.substituirDb({ config: cfg, pedidos: [p], certificados: certs }, true); LX.setUsuario({ nome: pay ? 'Mercado Pago' : 'Modo teste' });
    const antes = foto(LX.db); const ped = LX.achar('pedidos', pedidoId);
    if (ped.status === 'cancelado') {
      ped.linhaTempo.push({ ts: LX.agoraISO(), txt: 'ATENÇÃO: pagamento aprovado depois do cancelamento — verificar estorno no Mercado Pago (id ' + (pay && pay.id) + ')' });
      LX.auditar('Pagamento após cancelamento', '#' + ped.numero);
    } else {
      LX.pagarPedido(pedidoId, metodoDe(pay) || ped.pagamento.metodo, (pay && pay.installments) || ped.pagamento.parcelas || 1);
      if (pay) {
        ped.pagamento.mpId = String(pay.id);
        const taxa = Math.round((pay.fee_details || []).reduce((s, f) => s + (Number(f.amount) || 0), 0) * 100) / 100;
        if (pay.fee_details) {
          ped.pagamento.taxa = taxa; ped.pagamento.taxaEstimada = false;
          const lc = LX.db.lancamentos.find((l) => l.pedidoId === pedidoId && l.categoria === 'Taxas de pagamento');
          if (lc) { if (taxa > 0) lc.valor = taxa; else LX.db.lancamentos.splice(LX.db.lancamentos.indexOf(lc), 1); }
          else if (taxa > 0) LX.db.lancamentos.push({ id: LX.uid('lc_'), criadoEm: LX.agoraISO(), tipo: 'despesa', categoria: 'Taxas de pagamento', descricao: 'Taxa Mercado Pago — pedido #' + ped.numero, valor: taxa, data: LX.hojeISO(), status: 'pago', pedidoId, auto: true });
        }
      }
    }
    gravarDiff(t, fs, antes, LX.db); LX.setUsuario(null);
    return LX.achar('pedidos', pedidoId);
  });
}
export async function cancelarNoServidor(pedidoId, motivo, quem) {
  const { fs } = fb();
  return fs.runTransaction(async (t) => {
    const p = dadosDe(await t.get(fs.doc('pedidos/' + pedidoId))); if (!p || p.status === 'cancelado') return p;
    const ids = [...new Set(p.itens.map((i) => i.produtoId))];
    const prods = (await t.getAll(...ids.map((id) => fs.doc('produtos/' + id)))).filter((s) => s.exists).map((s) => s.data());
    const certs = lista(await t.get(fs.collection('certificados').where('pedidoId', '==', pedidoId)));
    const ags = lista(await t.get(fs.collection('agenda').where('pedidoId', '==', pedidoId)));
    LX.substituirDb({ pedidos: [p], produtos: prods, certificados: certs, agenda: ags }, true); LX.setUsuario({ nome: quem || 'Mercado Pago' });
    const antes = foto(LX.db); LX.cancelarPedido(pedidoId, motivo);
    gravarDiff(t, fs, antes, LX.db); LX.setUsuario(null);
    return LX.achar('pedidos', pedidoId);
  });
}

/* ---------- conta da cliente (vitrine) ---------- */
export async function tokenConta(req) {
  const h = req.headers.get('authorization') || ''; const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) throw falha('Entre na sua conta para continuar.', 401);
  const { auth } = fb(); try { return await auth.verifyIdToken(tok, true); } catch (e) { throw falha('Sua sessão expirou. Entre novamente.', 401); }
}
export async function clienteDaConta(req, obrigatorio = true) {
  const dec = await tokenConta(req); const { fs } = fb();
  const c = lista(await fs.collection('clientes').where('uid', '==', dec.uid).limit(1).get())[0] || null;
  if (!c && obrigatorio) throw falha('Complete seu cadastro para continuar.', 428);
  return { dec, cliente: c };
}

/* ---------- Maquininha Point (API de Orders): confere a order no Mercado Pago e aprova a venda ---------- */
const TIPO_POINT = { credit_card: 'credit_card', debit_card: 'debit_card', qr: 'bank_transfer', prepaid_card: 'debit_card' };
export async function sincronizarOrder(order) {
  const { fs } = fb();
  const pedidoId = String((order && order.external_reference) || ''); if (!/^pd_[a-z0-9]+$/i.test(pedidoId)) return { ignorado: 'sem pedido' };
  const ref = fs.doc('pedidos/' + pedidoId); const p = dadosDe(await ref.get()); if (!p) return { ignorado: 'pedido inexistente' };
  const pg = ((order.transactions && order.transactions.payments) || [])[0] || {};
  const atual = (p.pagamento && p.pagamento.point) || {};
  if (atual.orderId && atual.orderId !== order.id && p.pagamento.status !== 'aprovado' && order.status !== 'processed') return { status: order.status, pago: false, antiga: true };
  await ref.update({ 'pagamento.point': Object.assign({}, atual, { orderId: order.id, status: order.status, detalhe: order.status_detail || pg.status_detail || '', atualizadoEm: LX.agoraISO() }) });
  if (order.status !== 'processed' || !['processed', 'accredited', 'approved'].includes(String(pg.status || pg.status_detail || 'processed'))) return { status: order.status, detalhe: order.status_detail || '', pago: p.pagamento.status === 'aprovado' };
  const valor = Number(pg.paid_amount || pg.amount || order.total_paid_amount || 0);
  if (Math.abs(valor - Number(p.total)) > 0.01) { console.error('[point] valor divergente', pedidoId, valor, p.total); return { status: order.status, pago: false, alerta: 'valor divergente' }; }
  let pay = null;
  const refPg = String(pg.reference_id || '');
  if (/^\d{6,}$/.test(refPg)) { try { pay = await mp('GET', '/v1/payments/' + refPg); } catch (e) { pay = null; } }
  if (!pay) { const pm = pg.payment_method || {}; pay = { id: refPg || pg.id || order.id, installments: Number(pm.installments) || 1, payment_type_id: TIPO_POINT[pm.type] || 'credit_card', payment_method_id: pm.id || '' }; }
  await aprovarPagamento(pedidoId, pay);
  return { status: 'processed', pago: true };
}

/* ---------- log de erros do sistema (coleção errosSistema: só o servidor lê e grava) ----------
   Agrupa o mesmo erro no mesmo dia num documento só (com contagem), para não lotar o banco. */
const corta = (s, n) => String(s == null ? '' : s).slice(0, n);
export async function registrarErro(e) {
  try {
    const { fs, FieldValue } = fb();
    const msg = corta(e.mensagem, 500) || 'Erro sem mensagem';
    const origem = corta(e.origem, 40) || 'servidor';
    const dia = LX.hojeISO();
    const chave = crypto.createHash('sha1').update(origem + '|' + msg + '|' + corta(e.local, 200)).digest('hex').slice(0, 16);
    const ref = fs.doc('errosSistema/' + dia + '_' + chave); const agora = LX.agoraISO();
    const ult = { ultimoEm: agora, vezes: FieldValue.increment(1), stack: corta(e.stack, 4000), usuario: corta(e.usuario, 80), navegador: corta(e.navegador, 300), tela: corta(e.tela, 200), dados: corta(e.dados, 1500), versao: corta(e.versao || LX.VERSAO, 20) };
    const ja = await ref.get();
    if (ja.exists) await ref.set(ult, { merge: true });
    else await ref.set(Object.assign({ id: ref.id, dia, origem, mensagem: msg, local: corta(e.local, 200), acao: corta(e.acao, 80), status: 'aberto', primeiroEm: agora }, ult, { vezes: 1 }));
  } catch (x) { console.error('[registrarErro] falhou', x && x.message); }
}
