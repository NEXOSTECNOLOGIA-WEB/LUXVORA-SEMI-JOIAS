/* =========================================================================
   LUXVORA — Núcleo compartilhado (vitrine + gestão)
   Modo LOCAL: dados salvos no navegador (localStorage).
   Na publicação, estas mesmas funções passam a chamar o servidor
   (Netlify Functions + Firebase) — as telas não precisam mudar.
   ========================================================================= */
(function (global) {
  'use strict';
  const KEY = 'luxvora_db_v1';
  const VERSAO = '1.4.4';

  /* ---------------- utilidades ---------------- */
  const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const num = (v, d = 0) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pad = (n) => String(n).padStart(2, '0');
  const hojeISO = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const agoraISO = () => new Date().toISOString();
  const dataBR = (iso) => { if (!iso) return '—'; const s = String(iso).slice(0, 10).split('-'); return s.length === 3 ? `${s[2]}/${s[1]}/${s[0]}` : iso; };
  const dataHoraBR = (iso) => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const addDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return hojeISO(d); };
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const soDigitos = (s) => String(s || '').replace(/\D/g, '');
  const foneBR = (s) => { const d = soDigitos(s); if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return s || ''; };
  const waLink = (fone, msg) => { let d = soDigitos(fone); if (d && d.length <= 11) d = '55' + d; return `https://wa.me/${d}?text=${encodeURIComponent(msg || '')}`; };
  const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  /* SHA-256 em JS puro (funciona mesmo abrindo o arquivo direto, sem servidor) */
  function sha256(str) {
    const ascii = unescape(encodeURIComponent(str));
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32); let result = ''; const words = []; const bitLen = ascii.length * 8;
    const hash = [], k = []; let pc = 0; const isComp = {};
    for (let c = 2; pc < 64; c++) { if (!isComp[c]) { for (let i = 0; i < 313; i += c) isComp[i] = c; hash[pc] = (Math.pow(c, .5) * maxWord) | 0; k[pc++] = (Math.pow(c, 1 / 3) * maxWord) | 0; } }
    let s = ascii + '\x80'; while (s.length % 64 - 56) s += '\x00';
    for (let i = 0; i < s.length; i++) { const j = s.charCodeAt(i); words[i >> 2] |= j << ((3 - i) % 4) * 8; }
    words[words.length] = ((bitLen / maxWord) | 0); words[words.length] = bitLen;
    let H = hash.slice(0, 8);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16); const old = H; H = H.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2], a = H[0], e = H[4];
        const t1 = H[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & H[5]) ^ ((~e) & H[6])) + k[i] + (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & H[1]) ^ (a & H[2]) ^ (H[1] & H[2]));
        H = [(t1 + t2) | 0].concat(H); H[4] = (H[4] + t1) | 0;
      }
      for (let i = 0; i < 8; i++) H[i] = (H[i] + old[i]) | 0;
    }
    for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (H[i] >> (j * 8)) & 255; result += ((b < 16) ? 0 : '') + b.toString(16); }
    return result;
  }
  const hashSenha = (usuario, senha) => sha256('luxvora::' + norm(usuario) + '::' + senha);

  /* ---------------- configuração padrão ---------------- */
  const CONFIG_PADRAO = {
    marca: {
      nome: 'LUXVORA', slogan: 'Pratas e Semijoias', frase: 'Brilho que conta a sua história',
      monograma: 'LV', logo: null, logoEscura: null,
      cores: { escura: '#7E6155', prata: '#F4E6DC', acento: '#A97866', clara: '#F8F1EC' },
      whatsapp: '', instagram: '', email: '', cidade: 'Sinop - MT', enderecoRetirada: 'Combinar endereço de retirada pelo WhatsApp'
    },
    atendimento: {
      dias: { 0: null, 1: ['09:00', '18:00'], 2: ['09:00', '18:00'], 3: ['09:00', '18:00'], 4: ['09:00', '18:00'], 5: ['09:00', '18:00'], 6: ['09:00', '13:00'] },
      duracaoMin: 60, capacidade: 1, antecedenciaHoras: 3, diasAFrente: 21, visitas: true, retirada: true
    },
    pagamento: { pix: true, cartao: true, parcelasSemJuros: 3, parcelasMax: 6, parcelaMinima: 40, taxas: { pix: 0.49, debito: 1.99, credito: 3.74, dinheiro: 0, link: 4.98 }, taxasOnline: { pix: 0.99, credito: 4.98 }, mpPublicKey: '', modoTeste: true },
    regras: { impostoPct: 0, garantiaDias: 90, estoqueMinimo: 1, expirarPendenteHoras: 24, metaMensal: 0, margemAlvo: 55 },
    categorias: ['Anéis', 'Brincos', 'Colares', 'Pulseiras', 'Pingentes', 'Tornozeleiras', 'Conjuntos', 'Piercings', 'Masculino'],
    social: { tom: 'elegante', publico: 'Mulheres de 18 a 45 anos em Sinop e região', hashtags: '#luxvora #prata925 #joiasdeprata #sinop #sinopmt #semijoias #acessorios', emojis: true },
    mei: { dasMensal: 82.05, dasAnos: { 2026: 82.05, 2027: 89.05 }, tetos: { 2026: 81000, 2027: 110000, 2028: 140000 }, embalagemPeca: 3, comissaoMedia: 0, metodoBase: 'credito', titular: 'Maria Eduarda Ferreira', diaVencDas: 20, dasAuto: true, pecasMesEst: 50 },
    divisao: { custos: 15, reserva: 15, reinvest: 30, socias: [{ id: 's1', nome: 'Maria Eduarda Ferreira', pct: 20, titular: true, usuarioId: '', pix: '' }, { id: 's2', nome: 'Sócia 2', pct: 20, titular: false, usuarioId: '', pix: '' }], provisoes: [{ id: 'sistema', nome: 'Provisão do sistema', valor: 50 }], tetoFundoMeses: 3, irPct: 0 },
    precif: { markup: 3, markupMin: 2.5 },
    // taxas reais da conta (Mercado Pago → Taxas e parcelas, dez/2026): "taxas" = maquininha/Tap (presencial), "taxasOnline" = Checkout/link.
    // A loja assume os juros ("parcelado vendedor") até vendedorAte; acima disso o Mercado Pago cobra os juros da cliente ("parcelado cliente").
    // Online (Checkout) a conta fica em parcelado cliente: o Mercado Pago não permite limitar o vendedor a poucas parcelas, e online a taxa é bem maior.
    parcelamento: { ativo: true, parcelaMinima: 40, max: 12, limitePct: 0, vendedorAte: 4, vendedorAteOnline: 1, compradorPct: 2.74, compradorPctOnline: 4.98,
      taxas: { 1: 3.74, 2: 5.59, 3: 6.39, 4: 7.1, 5: 7.84, 6: 8.49, 7: 9.49, 8: 10.45, 9: 11.29, 10: 11.69, 11: 12.59, 12: 13.19 },
      taxasOnline: { 1: 4.98, 2: 7.51, 3: 9.6, 4: 11.67, 5: 13.64, 6: 14.94, 7: 16.22, 8: 17.48, 9: 18.71, 10: 19.91, 11: 21.1, 12: 22.26 }, fonte: 'mercadopago', atualizadoEm: '2026-12-10' },
    insumos: [], kits: {},
    icms: { ativo: true, aliquotaInterna: 17, uf: 'MT' },
    ia: { vora: true, motorImagem: 'auto' },
    fiscal: { emiteNF: true, cnpj: '', ie: '', ncmPrata: '7113.11.00', ncmSemijoia: '7113.20.00', ncmBijuteria: '7117.19.00', cfop: '5102', cfopForaPF: '6108', cfopForaPJ: '6102', csosn: '102', crt: 4, serie: '1', provedor: 'focus', ambiente: 'homologacao', consolidarPF: true, uf: 'MT', municipio: 'Sinop', modeloConsolidada: 'nfce', cstPis: '49', checklist: {}, emissorUrl: 'https://emissornfe.sebrae.com.br', custos: { certificado: 230, certificadoValidade: '', apiMensal: 0, apiFranquia: 0, apiExcedente: 0, contador: 0, reajuste2027: 7.25 } },
    vitrine: { aviso: 'Peças em Prata 925 com certificado de autenticidade', mostrarEsgotados: true, colecaoDestaque: 'Coleção Essencial' }
  };

  const ESTILOS = ['Delicado', 'Marcante', 'Clássico', 'Moderno', 'Minimalista', 'Romântico'];
  const OCASIOES = ['Dia a dia', 'Presente', 'Festa', 'Casamento', 'Namoro', 'Formatura', 'Trabalho'];
  const PUBLICOS = ['Feminino', 'Masculino', 'Infantil', 'Unissex'];

  /* módulos para permissões */
  const MODULOS = [
    { grupo: 'Visão geral', itens: [['dashboard', 'Painel'], ['saude', 'Saúde do negócio'], ['analista', 'Analista IA']] },
    { grupo: 'Vendas', itens: [['pedidos', 'Vendas'], ['entregas', 'Entregas'], ['pdv', 'Nova venda'], ['agenda', 'Agenda'], ['clientes', 'Clientes'], ['cupons', 'Cupons']] },
    { grupo: 'Catálogo', itens: [['produtos', 'Produtos'], ['compras', 'Compras e NF'], ['estoque', 'Estoque'], ['insumos', 'Embalagens e insumos'], ['fornecedores', 'Fornecedores']] },
    { grupo: 'Financeiro', itens: [['dre', 'Análise financeira'], ['fechamento', 'Fechamento mensal'], ['caixa', 'Caixa e conciliação'], ['financeiro', 'Lançamentos'], ['comissoes', 'Sócias e metas'], ['notas', 'Notas fiscais'], ['fiscal', 'MEI e impostos']] },
    { grupo: 'Marketing & IA', itens: [['social', 'Estúdio Social IA'], ['acoes', 'Central de Ações'], ['avaliacoes', 'Avaliações'], ['conversas', 'Conversas da Vora']] },
    { grupo: 'Administração', menuUsuario: true, itens: [['usuarios', 'Usuários'], ['config', 'Configurações'], ['auditoria', 'Auditoria']] }
  ];
  const TODOS_MODULOS = MODULOS.flatMap((g) => g.itens.map((i) => i[0]));
  const PAPEIS = {
    dona: { nome: 'Dona / Administradora', mods: TODOS_MODULOS, verTudo: true },
    gerente: { nome: 'Gerente', mods: TODOS_MODULOS.filter((m) => !['usuarios', 'auditoria'].includes(m)), verTudo: true },
    vendedora: { nome: 'Vendedora / Consultora', mods: ['dashboard', 'pedidos', 'entregas', 'pdv', 'agenda', 'clientes', 'produtos', 'notas'], verTudo: false },
    financeiro: { nome: 'Financeiro', mods: ['dashboard', 'saude', 'financeiro', 'caixa', 'dre', 'fechamento', 'comissoes', 'fiscal', 'notas', 'compras', 'insumos', 'pedidos', 'analista'], verTudo: true },
    marketing: { nome: 'Marketing', mods: ['dashboard', 'social', 'acoes', 'avaliacoes', 'conversas', 'produtos', 'clientes', 'cupons'], verTudo: true }
  };

  /* ---------------- banco local ---------------- */
  function vazio() {
    return {
      versao: VERSAO, criadoEm: agoraISO(), seq: { pedido: 1000, compra: 0 },
      config: clone(CONFIG_PADRAO),
      usuarios: [], produtos: [], fornecedores: [], clientes: [], pedidos: [], agenda: [],
      lancamentos: [], movimentos: [], cupons: [], certificados: [], posts: [], conversas: [], auditoria: [], leads: [], compras: [], avisos: [], alertas: [], avaliacoes: [], fechamentos: [], depoimentos: [], sacolas: [], fechamentosMes: [], notas: []
    };
  }
  function mesclar(base, add) {
    for (const k in add) {
      if (add[k] && typeof add[k] === 'object' && !Array.isArray(add[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) mesclar(base[k], add[k]);
      else base[k] = add[k];
    }
    return base;
  }
  function normalizar(d) {
    d = d || {}; const v = vazio();
    for (const k in v) if (d[k] === undefined) d[k] = v[k];
    d.config = mesclar(clone(CONFIG_PADRAO), d.config || {});
    // migra paletas antigas (prata/escura) para a paleta rosé da marca LUXVORA
    const cc = d.config.marca.cores; if (['#0E0E10', '#2A201D', '#0e0e10', '#2a201d'].includes(cc.escura)) d.config.marca.cores = clone(CONFIG_PADRAO.marca.cores);
    if (d.config.marca.nome === 'YD Semi Joias') { d.config.marca.nome = 'LUXVORA'; if (d.config.marca.slogan === 'Joias em Prata 925') d.config.marca.slogan = 'Pratas e Semijoias'; }
    // v1.4: as donas são as vendedoras (sem comissão); nota fiscal faz parte de toda venda
    if (!d.config._v141) { const pc = d.config.parcelamento; const dp = CONFIG_PADRAO.parcelamento; pc.taxas = clone(dp.taxas); pc.taxasOnline = clone(dp.taxasOnline); Object.assign(pc, { vendedorAte: dp.vendedorAte, vendedorAteOnline: dp.vendedorAteOnline, compradorPct: dp.compradorPct, compradorPctOnline: dp.compradorPctOnline, fonte: dp.fonte, atualizadoEm: dp.atualizadoEm }); Object.assign(d.config.pagamento.taxas, { pix: 0.49, credito: 3.74, link: 4.98 }); d.config.pagamento.taxasOnline = { pix: 0.99, credito: 4.98 }; d.config._v141 = true; }
    if (!d.config._v14) { d.config.mei.comissaoMedia = 0; d.config.fiscal.emiteNF = true; if (d.config.fiscal.ncmSemijoia === '7117.19.00') d.config.fiscal.ncmSemijoia = '7113.20.00'; d.config._v14 = true; }
    return d;
  }
  /* modo nuvem: quando a página define window.LX_NUVEM = true, nada é lido/gravado no navegador;
     um "adaptador" (assets/nuvem.js ou o servidor) recebe as alterações a cada salvar() */
  const NUVEM = !!(global.LX_NUVEM);
  function carregar() {
    if (NUVEM || typeof localStorage === 'undefined') return vazio();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return vazio();
      return normalizar(JSON.parse(raw));
    } catch (e) { console.error('Falha ao ler banco local', e); return vazio(); }
  }
  let db = carregar();
  const ouvintes = [];
  let adaptador = null;
  function salvar() {
    if (adaptador) { try { adaptador.salvar(db); } catch (e) { console.error(e); } ouvintes.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); return; }
    if (NUVEM || typeof localStorage === 'undefined') return;
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) {
      alert('O armazenamento local do navegador está cheio (normalmente por excesso de fotos). Na versão publicada as fotos ficam na nuvem, sem esse limite. Reduza fotos ou faça backup e limpe dados antigos.');
      throw e;
    }
    ouvintes.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }
  if (global.addEventListener && !NUVEM) global.addEventListener('storage', (e) => { if (e.key === KEY) { db = carregar(); ouvintes.forEach((f) => { try { f(true); } catch (er) { console.error(er); } }); } });

  const col = (n) => db[n];
  const achar = (n, id) => db[n].find((x) => x.id === id);
  function inserir(n, obj) { const o = Object.assign({ id: uid(n.slice(0, 2) + '_'), criadoEm: agoraISO() }, obj); db[n].push(o); salvar(); return o; }
  function atualizar(n, id, patch) { const o = achar(n, id); if (!o) return null; Object.assign(o, patch, { atualizadoEm: agoraISO() }); salvar(); return o; }
  function remover(n, id) { const i = db[n].findIndex((x) => x.id === id); if (i >= 0) { db[n].splice(i, 1); salvar(); } }

  let usuarioAtual = null; // gestão define
  function auditar(acao, detalhe) {
    db.auditoria.unshift({ id: uid('au_'), ts: agoraISO(), usuario: usuarioAtual ? (usuarioAtual.tecnico ? 'Suporte técnico' : usuarioAtual.nome) : 'Vitrine (cliente)', acao, detalhe: detalhe || '' });
    if (db.auditoria.length > 3000) db.auditoria.length = 3000;
  }

  /* ---------------- marca ---------------- */
  function aplicarMarca(root = document.documentElement) {
    const c = db.config.marca.cores;
    root.style.setProperty('--escura', c.escura); root.style.setProperty('--prata', c.prata);
    root.style.setProperty('--acento', c.acento); root.style.setProperty('--clara', c.clara);
    document.querySelectorAll('[data-marca-nome]').forEach((el) => (el.textContent = db.config.marca.nome));
    document.querySelectorAll('[data-marca-slogan]').forEach((el) => (el.textContent = db.config.marca.slogan));
    document.querySelectorAll('[data-marca-frase]').forEach((el) => (el.textContent = db.config.marca.frase));
    document.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = logoHTML(el.dataset.logo || 'full', el.dataset.tema || 'escuro'); });
    const fav = document.querySelector('link[rel=icon]');
    if (fav) fav.href = MARCA_DIR + 'favicon-64.png';
  }
  let gid = 0;
  function logoSVG(variante = 'full', tema = 'escuro', fundo = false) {
    const m = db.config.marca; const id = 'lg' + (++gid);
    const metal = tema === 'escuro'
      ? `<stop offset="0" stop-color="#FFF8F3"/><stop offset=".35" stop-color="#F2DCCF"/><stop offset=".6" stop-color="#D7B3A1"/><stop offset=".8" stop-color="#FBEDE4"/><stop offset="1" stop-color="#E2C3B2"/>`
      : `<stop offset="0" stop-color="#9A7363"/><stop offset=".45" stop-color="#6E4D41"/><stop offset=".7" stop-color="#A57F6E"/><stop offset="1" stop-color="#5E4036"/>`;
    const defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${metal}</linearGradient></defs>`;
    const solido = tema === 'escuro' ? '#E9D2C4' : '#7A5547';
    // coração-fita com brilho de quatro pontas (símbolo LUXVORA) — desenhado em 100x100
    const simbolo = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="url(#${id})">
      <path d="M58 2C45 14 45 27 57 37C72 49 77 62 50 97C67 63 66 51 53.5 41C43 32 45 16 58 2Z"/>
      <path d="M50 97C36 83 17 73 19 56C21 41 38 37 53 41C40 40.5 27.5 45 26.5 57C25.5 70 40 81 50 97Z"/>
      <path d="M44 42Q45.6 56.4 58 58Q45.6 59.6 44 74Q42.4 59.6 30 58Q42.4 56.4 44 42Z"/></g>`;
    if (variante === 'mark') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="64" height="64">${defs}${fundo ? `<rect width="100" height="100" rx="22" fill="${tema === 'escuro' ? '#7E6155' : '#F8F1EC'}"/>` : ''}${simbolo(14, 9, 0.8)}</svg>`;
    }
    const nome = esc(m.nome || 'LUXVORA');
    const sub = esc((m.slogan || 'Pratas e Semijoias').toUpperCase());
    const tam = Math.max(28, 46 - Math.max(0, nome.length - 7) * 3);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160" role="img" aria-label="${nome}">${defs}
      ${simbolo(125, 0, 0.72)}
      <text x="160" y="114" text-anchor="middle" font-family="'Cormorant Garamond','Cormorant',Didot,'Times New Roman',serif" font-weight="500" font-size="${tam}" letter-spacing="4" fill="url(#${id})">${nome}</text>
      <text x="160" y="138" text-anchor="middle" font-family="'Jost','Montserrat','Helvetica Neue',Arial,sans-serif" font-weight="400" font-size="10" letter-spacing="3.6" fill="${solido}">${sub}</text>
      <g stroke="${solido}" stroke-width="1"><line x1="34" y1="134.5" x2="70" y2="134.5"/><line x1="250" y1="134.5" x2="286" y2="134.5"/></g>
    </svg>`;
  }
  /* Logo original da LUXVORA (recorte fiel da arte, com o X "puxadinho").
     variante: full (símbolo + nome), nome (só LUXVORA + Pratas e Semijoias), mark (só o símbolo)
     tema: escuro = fundo rosé/escuro → metal champanhe · claro = fundo branco/papel → marrom-rosé */
  const MARCA_DIR = 'assets/marca/';
  function logoSrc(variante = 'full', tema = 'escuro', absoluto = false) {
    const arq = { full: 'logo', nome: 'nome', mark: 'simbolo' }[variante] || 'logo';
    const cor = tema === 'claro' ? 'mocha' : 'champanhe';
    const base = absoluto && typeof location !== 'undefined' && /^https?:/.test(location.origin || '') ? location.origin + '/' : '';
    return base + MARCA_DIR + arq + '-' + cor + '.png';
  }
  function logoHTML(variante, tema) {
    const m = db.config.marca;
    const propria = tema === 'claro' ? (m.logoEscura || m.logo) : m.logo;
    const src = propria && variante !== 'mark' ? propria : logoSrc(variante, tema);
    return `<img src="${src}" alt="${esc(m.nome || 'LUXVORA')}" style="max-width:100%;max-height:100%;object-fit:contain;display:block;margin:auto">`;
  }

  /* ícones de categoria (traço) */
  const ICONES = {
    'aneis': '<circle cx="24" cy="30" r="11"/><circle cx="24" cy="30" r="8"/><path d="M19 15l5-6 5 6-5 5z"/>',
    'brincos': '<path d="M14 7a4 4 0 0 1 4 4v7"/><path d="M18 18l-4 7 4 9 4-9z"/><path d="M30 7a4 4 0 0 1 4 4v7"/><path d="M34 18l-4 7 4 9 4-9z"/>',
    'colares': '<path d="M8 7c0 15 7 23 16 23s16-8 16-23"/><path d="M24 30v3"/><path d="M19 37l5-4 5 4-5 7z"/>',
    'pulseiras': '<ellipse cx="24" cy="24" rx="17" ry="9"/><ellipse cx="24" cy="24" rx="12" ry="5"/><circle cx="24" cy="33" r="2"/><circle cx="12" cy="30" r="1.6"/><circle cx="36" cy="30" r="1.6"/>',
    'pingentes': '<circle cx="24" cy="8" r="3"/><path d="M24 11v5"/><path d="M15 25l9-9 9 9-9 15z"/><path d="M15 25h18"/>',
    'tornozeleiras': '<path d="M5 18c7 10 31 10 38 0"/><path d="M14 24v4M24 26v6M34 24v4"/><circle cx="24" cy="34" r="2"/>',
    'conjuntos': '<path d="M9 6c0 12 6 19 15 19s15-7 15-19"/><path d="M21 29l3-4 3 4-3 5z"/><path d="M10 33v4M10 37l-2 4 2 3 2-3zM38 33v4M38 37l-2 4 2 3 2-3z"/>',
    'piercings': '<path d="M30 14a10 10 0 1 0 3 10"/><circle cx="31" cy="12" r="2.5"/>',
    'masculino': '<rect x="10" y="18" width="28" height="14" rx="7"/><path d="M16 25h16"/>',
    'default': '<path d="M14 9h20l8 11-18 21L6 20z"/><path d="M6 20h36M18 9l-4 11 10 21 10-21-4-11"/>'
  };
  function icone(cat, size = 48, stroke = 1.6) {
    const k = norm(cat).replace(/\s+/g, '');
    const p = ICONES[k] || ICONES.default;
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  }
  function placeholderProduto(cat, tom = 0) {
    const fundos = [['#F4EEEA', '#E7DAD3'], ['#EEF0F3', '#D9DDE3'], ['#F6F1EC', '#E9DFD5'], ['#F1ECEF', '#E2D6DC']];
    const f = fundos[tom % fundos.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="${f[0]}"/><stop offset="1" stop-color="${f[1]}"/></radialGradient><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8E959E"/><stop offset=".5" stop-color="#3E434A"/><stop offset="1" stop-color="#A3A9B1"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><g transform="translate(110 100) scale(3.8)" fill="none" stroke="url(#s)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${(ICONES[norm(cat).replace(/\s+/g, '')] || ICONES.default)}</g><text x="200" y="370" text-anchor="middle" font-family="Arial" font-size="13" fill="#9A9187" letter-spacing="3">FOTO ILUSTRATIVA</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  /* comprime imagem enviada para dataURL JPEG */
  function comprimirImagem(file, max = 1000, q = 0.82) {
    return new Promise((ok, erro) => {
      const fr = new FileReader();
      fr.onerror = erro;
      fr.onload = () => {
        const img = new Image();
        img.onerror = erro;
        img.onload = () => {
          const r = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
          const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL(file.type === 'image/png' && max <= 600 ? 'image/png' : 'image/jpeg', q));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------------- produtos & estoque ---------------- */
  const precoAtual = (p) => (p.precoPromo && Number(p.precoPromo) > 0 && Number(p.precoPromo) < Number(p.preco)) ? Number(p.precoPromo) : Number(p.preco) || 0;
  const produtosAtivos = () => db.produtos.filter((p) => p.ativo !== false);
  const fotoProduto = (p, i = 0) => (p.fotos && p.fotos[i]) || placeholderProduto(p.categoria, (p.nome || '').length);
  function movEstoque(produtoId, qtd, tipo, motivo, ref) {
    const p = achar('produtos', produtoId); if (!p) return;
    p.estoque = (Number(p.estoque) || 0) + qtd;
    db.movimentos.unshift({ id: uid('mv_'), ts: agoraISO(), produtoId, produto: p.nome, qtd, tipo, motivo: motivo || '', ref: ref || '', usuario: usuarioAtual ? usuarioAtual.nome : 'Vitrine', saldo: p.estoque });
  }
  function precoSugerido(custo, margemPct) {
    const c = db.config; const taxa = c.pagamento.taxas.credito || 0; const imp = c.regras.impostoPct || 0;
    const div = 1 - (taxa + imp + (margemPct == null ? c.regras.margemAlvo : margemPct)) / 100;
    if (div <= 0.05) return 0;
    return Math.ceil((Number(custo) || 0) / div / 1) - 0.1;
  }
  function margemReal(preco, custo, metodo = 'credito') {
    const c = db.config; const taxa = (c.pagamento.taxas[metodo] || 0) / 100 * preco; const imp = (c.regras.impostoPct || 0) / 100 * preco;
    const lucro = preco - taxa - imp - (Number(custo) || 0);
    return { lucro, pct: preco ? lucro / preco * 100 : 0 };
  }

  /* ---------------- clientes ---------------- */
  function upsertCliente(dados) {
    const fone = soDigitos(dados.whatsapp);
    let c = fone ? db.clientes.find((x) => soDigitos(x.whatsapp) === fone) : null;
    if (!c && dados.email) c = db.clientes.find((x) => x.email && norm(x.email) === norm(dados.email));
    if (c) {
      if (fone) c.fone = fone;
      ['nome', 'email', 'endereco', 'bairro', 'aniversario', 'aro', 'instagram'].forEach((k) => { if (dados[k]) c[k] = dados[k]; });
      if (dados.consentimento) c.consentimento = true;
      c.atualizadoEm = agoraISO();
    } else {
      c = { id: uid('cl_'), criadoEm: agoraISO(), fone, nome: dados.nome || 'Cliente', whatsapp: dados.whatsapp || '', email: dados.email || '', endereco: dados.endereco || '', bairro: dados.bairro || '', aniversario: dados.aniversario || '', aro: dados.aro || '', estilos: dados.estilos || [], obs: dados.obs || '', origem: dados.origem || 'site', consentimento: !!dados.consentimento, tags: [] };
      db.clientes.push(c);
    }
    return c;
  }
  function statsCliente(id) {
    const ps = db.pedidos.filter((p) => p.clienteId === id && p.pagamento.status === 'aprovado');
    const total = ps.reduce((s, p) => s + p.total, 0);
    const ultima = ps.map((p) => p.criadoEm).sort().pop();
    return { pedidos: ps.length, total, ultima, ticket: ps.length ? total / ps.length : 0 };
  }

  /* ---------------- cupons ---------------- */
  function validarCupom(codigo, subtotal) {
    if (!codigo) return { ok: false, msg: '' };
    const c = db.cupons.find((x) => norm(x.codigo) === norm(codigo) && x.ativo !== false);
    if (!c) return { ok: false, msg: 'Cupom não encontrado' };
    if (c.validade && c.validade < hojeISO()) return { ok: false, msg: 'Cupom expirado' };
    if (c.limite && (c.usos || 0) >= c.limite) return { ok: false, msg: 'Cupom esgotado' };
    if (c.minimo && subtotal < c.minimo) return { ok: false, msg: 'Pedido mínimo de ' + brl(c.minimo) };
    const desc = c.tipo === 'pct' ? subtotal * c.valor / 100 : Math.min(c.valor, subtotal);
    return { ok: true, cupom: c, desconto: Math.round(desc * 100) / 100, msg: 'Cupom aplicado' };
  }

  /* ---------------- agenda ---------------- */
  function horariosDoDia(iso) {
    const a = db.config.atendimento; const dia = new Date(iso + 'T12:00:00').getDay(); const faixa = a.dias[dia];
    if (!faixa) return [];
    const [hi, mi] = faixa[0].split(':').map(Number); const [hf, mf] = faixa[1].split(':').map(Number);
    const out = []; let t = hi * 60 + mi; const fim = hf * 60 + mf;
    while (t + a.duracaoMin <= fim) { out.push(pad(Math.floor(t / 60)) + ':' + pad(t % 60)); t += a.duracaoMin; }
    return out;
  }
  function slotsDisponiveis(iso) {
    const a = db.config.atendimento; const limite = new Date(Date.now() + a.antecedenciaHoras * 36e5);
    return horariosDoDia(iso).filter((h) => {
      if (new Date(iso + 'T' + h + ':00') < limite) return false;
      const ocupados = db.agenda.filter((e) => e.data === iso && e.hora === h && e.status !== 'cancelado').length;
      return ocupados < Math.max(1, a.capacidade);
    });
  }
  function proximosDiasComHorario(n) {
    const out = []; let d = hojeISO(); const max = db.config.atendimento.diasAFrente;
    for (let i = 0; i <= max && out.length < n; i++) { const iso = addDias(d, i); if (slotsDisponiveis(iso).length) out.push(iso); }
    return out;
  }

  /* ---------------- pedidos ---------------- */
  const STATUS_PEDIDO = { novo: 'Novo', confirmado: 'Confirmado', agendado: 'Agendado', separado: 'Separado', rota: 'Saiu para entrega', entregue: 'Entregue', cancelado: 'Cancelado' };
  const STATUS_PAG = { pendente: 'Aguardando pagamento', aprovado: 'Pago', estornado: 'Estornado', recusado: 'Recusado' };
  const METODOS = { pix: 'Pix', credito: 'Cartão de crédito', debito: 'Cartão de débito', dinheiro: 'Dinheiro', link: 'Link de pagamento' };

  function criarPedido(d) {
    // d: {cliente:{...}, itens:[{produtoId,qtd,tamanho}], cupom, entrega:{tipo,data,hora,endereco,bairro,obs}, pagamento:{metodo,parcelas}, origem, vendedoraId, descontoManual, pagoAgora}
    if (!d.itens || !d.itens.length) throw new Error('Pedido sem itens');
    const itens = d.itens.map((i) => {
      const p = achar('produtos', i.produtoId);
      if (!p) throw new Error('Produto não encontrado');
      if ((Number(p.estoque) || 0) < i.qtd) throw new Error(`Estoque insuficiente para "${p.nome}" (disponível: ${p.estoque || 0})`);
      const preco = i.preco != null ? Number(i.preco) : precoAtual(p);
      const envio = d.entrega && d.entrega.tipo === 'envio';
      let emb = [];
      if (!i.semEmb && !d.semEmbalagem) emb = Array.isArray(i.kit) ? i.kit.map((x) => { const ins = insumo(x.id); return ins && Number(x.qtd) > 0 ? { id: ins.id, nome: ins.nome, qtd: Number(x.qtd), custo: r2(ins.custo) } : null; }).filter(Boolean) : kitDe(p.categoria, envio);
      const o = { produtoId: p.id, nome: p.nome, sku: p.sku || '', categoria: p.categoria, qtd: Number(i.qtd) || 1, tamanho: i.tamanho || '', preco, custo: Number(p.custo) || 0, foto: (p.fotos && p.fotos[0]) ? 'foto' : '', emb };
      if (i.semEmb || d.semEmbalagem) o.semEmb = true;
      if (!emb.length && !o.semEmb && Number((db.config.mei || {}).embalagemPeca) > 0 && !(db.config.insumos || []).length) o.emb = [{ id: 'estimado', nome: 'Embalagem (estimada)', qtd: 1, custo: r2(db.config.mei.embalagemPeca) }];
      return o;
    });
    const subtotal = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
    let desconto = Number(d.descontoManual) || 0; let cupomCod = '';
    if (d.cupom) { const v = validarCupom(d.cupom, subtotal); if (v.ok) { desconto += v.desconto; cupomCod = v.cupom.codigo; v.cupom.usos = (v.cupom.usos || 0) + 1; } }
    desconto = Math.min(desconto, subtotal);
    let total = Math.round((subtotal - desconto) * 100) / 100;
    // parcelamento: a loja assume os juros até onde cabe nos 15% de custos; acima disso a cliente paga o acréscimo
    const metodoP = (d.pagamento && d.pagamento.metodo) || 'pix'; const nParc = Math.max(1, Math.floor(Number(d.pagamento && d.pagamento.parcelas) || 1));
    let acrescimo = 0; let semJuros = 1;
    const canalP = canalDe(d.origem, metodoP); let jurosCliente = false;
    if ((metodoP === 'credito' || metodoP === 'link') && nParc > 1) { const rg = regraDoCarrinho(itens, total, canalP); semJuros = rg.semJuros; acrescimo = acrescimoParcelas(total, nParc, semJuros, canalP); jurosCliente = nParc > rg.vendedorAte; total = r2(total + acrescimo); }
    const cli = upsertCliente(Object.assign({ origem: d.origem }, d.cliente || {}));
    db.seq.pedido += 1;
    const ped = {
      id: uid('pd_'), numero: db.seq.pedido, criadoEm: agoraISO(), origem: d.origem || 'site',
      clienteId: cli.id, cliente: { nome: cli.nome, whatsapp: cli.whatsapp, email: cli.email },
      itens, subtotal, desconto, cupom: cupomCod, total, acrescimo,
      entrega: Object.assign({ tipo: 'retirada' }, d.entrega || {}),
      pagamento: { metodo: metodoP, parcelas: nParc, status: 'pendente', taxa: 0, semJuros: nParc <= semJuros, jurosCliente, canal: canalP },
      status: 'novo', vendedoraId: d.vendedoraId || '', obs: d.obs || '',
      linhaTempo: [{ ts: agoraISO(), txt: 'Pedido criado (' + (d.origem === 'site' ? 'vitrine online' : d.origem || 'manual') + ')' }]
    };
    itens.forEach((i) => movEstoque(i.produtoId, -i.qtd, 'reserva', 'Pedido #' + ped.numero, ped.id));
    db.pedidos.push(ped);
    if (ped.entrega.tipo !== 'imediata' && ped.entrega.data && ped.entrega.hora) {
      db.agenda.push({ id: uid('ag_'), criadoEm: agoraISO(), tipo: ped.entrega.tipo === 'visita' ? 'visita' : 'retirada', data: ped.entrega.data, hora: ped.entrega.hora, clienteId: cli.id, cliente: cli.nome, whatsapp: cli.whatsapp, endereco: ped.entrega.endereco || '', bairro: ped.entrega.bairro || '', vendedoraId: ped.vendedoraId, pedidoId: ped.id, status: 'agendado', obs: ped.entrega.obs || '' });
      ped.status = 'agendado';
    }
    if (ped.entrega.tipo === 'imediata') ped.status = 'entregue';
    auditar('Pedido criado', '#' + ped.numero + ' — ' + brl(total));
    if (d.pagoAgora) { pagarPedido(ped.id, ped.pagamento.metodo, ped.pagamento.parcelas, true); }
    else salvar();
    return ped;
  }
  function pagarPedido(id, metodo, parcelas, semSalvar) {
    const p = achar('pedidos', id); if (!p || p.pagamento.status === 'aprovado') return p;
    metodo = metodo || p.pagamento.metodo;
    const nP = parcelas || p.pagamento.parcelas || 1;
    const taxaPct = taxaParcela(nP, metodo, p.pagamento.canal || canalDe(p.origem, metodo));
    const taxa = Math.round(p.total * taxaPct) / 100;
    p.pagamento = Object.assign(p.pagamento, { metodo, parcelas: nP, status: 'aprovado', pagoEm: agoraISO(), taxa, taxaEstimada: true });
    if (p.status === 'novo') p.status = 'confirmado';
    p.linhaTempo.push({ ts: agoraISO(), txt: 'Pagamento aprovado — ' + METODOS[metodo] + (parcelas > 1 ? ` em ${parcelas}x` : '') });
    const base = { data: hojeISO(), status: 'pago', pedidoId: p.id, forma: metodo, auto: true };
    db.lancamentos.push(Object.assign({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'receita', categoria: 'Vendas', descricao: 'Venda pedido #' + p.numero + ' — ' + p.cliente.nome, valor: p.total }, base));
    if (taxa > 0) db.lancamentos.push(Object.assign({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Taxas de pagamento', descricao: 'Taxa ' + METODOS[metodo] + ' — pedido #' + p.numero, valor: taxa }, base));
    const imp = db.config.regras.impostoPct || 0;
    if (imp > 0) db.lancamentos.push(Object.assign({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Impostos', descricao: `Imposto ${imp}% — pedido #${p.numero}`, valor: Math.round(p.total * imp) / 100 }, base));
    gerarCertificados(p);
    auditar('Pagamento aprovado', '#' + p.numero + ' — ' + brl(p.total) + ' via ' + METODOS[metodo]);
    if (!semSalvar) salvar(); else salvar();
    return p;
  }
  function mudarStatusPedido(id, status, nota) {
    const p = achar('pedidos', id); if (!p) return;
    if (status === 'cancelado') return cancelarPedido(id, nota);
    p.status = status;
    p.linhaTempo.push({ ts: agoraISO(), txt: 'Status: ' + STATUS_PEDIDO[status] + (nota ? ' — ' + nota : '') });
    if (status === 'entregue') { p.entregueEm = agoraISO(); db.agenda.filter((a) => a.pedidoId === id && a.status === 'agendado').forEach((a) => (a.status = 'concluido')); }
    auditar('Status do pedido', '#' + p.numero + ' → ' + STATUS_PEDIDO[status]);
    salvar();
  }
  function cancelarPedido(id, motivo) {
    const p = achar('pedidos', id); if (!p || p.status === 'cancelado') return;
    p.itens.forEach((i) => movEstoque(i.produtoId, i.qtd, 'estorno', 'Cancelamento #' + p.numero, p.id));
    if (p.pagamento.status === 'aprovado') {
      p.pagamento.status = 'estornado';
      db.lancamentos.push({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Estornos', descricao: 'Estorno pedido #' + p.numero, valor: p.total, data: hojeISO(), status: 'pago', pedidoId: p.id, auto: true });
    }
    p.status = 'cancelado';
    db.agenda.filter((a) => a.pedidoId === id).forEach((a) => (a.status = 'cancelado'));
    db.certificados.filter((c) => c.pedidoId === id).forEach((c) => (c.revogado = true));
    p.linhaTempo.push({ ts: agoraISO(), txt: 'Pedido cancelado' + (motivo ? ' — ' + motivo : '') });
    auditar('Pedido cancelado', '#' + p.numero + (motivo ? ' — ' + motivo : ''));
    salvar();
  }
  function expirarPendentes() {
    const h = db.config.regras.expirarPendenteHoras; if (!h) return 0; let n = 0;
    db.pedidos.forEach((p) => {
      if (p.origem === 'site' && p.pagamento.status === 'pendente' && p.status !== 'cancelado' && (Date.now() - new Date(p.criadoEm)) > h * 36e5) { cancelarPedido(p.id, `pagamento não identificado em ${h}h (reserva liberada)`); n++; }
    });
    return n;
  }
  function gerarCertificados(p) {
    if (db.certificados.some((c) => c.pedidoId === p.id)) return;
    const cod = () => 'LX-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + Date.now().toString(36).slice(-4).toUpperCase();
    p.itens.forEach((i) => { for (let k = 0; k < i.qtd; k++) { const cd = cod() + k; db.certificados.push({ id: cd, codigo: cd, pedidoId: p.id, numero: p.numero, produtoId: i.produtoId, produto: i.nome, categoria: i.categoria, cliente: (p.cliente.nome || '').split(' ')[0], data: hojeISO(), garantiaDias: db.config.regras.garantiaDias, material: 'Prata 925' }); } });
  }
  const acharCertificado = (cod) => db.certificados.find((c) => norm(c.codigo) === norm(cod));

  /* ---------------- MEI: teto, DAS e precificação ---------------- */
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  function tetoMEI(ano = new Date().getFullYear()) { const t = (db.config.mei && db.config.mei.tetos) || {}; const anos = Object.keys(t).map(Number).filter((a) => a <= ano).sort(); return Number(t[ano] || (anos.length ? t[anos[anos.length - 1]] : 81000)) || 81000; }
  function situacaoMEI(ano = new Date().getFullYear()) {
    const de = ano + '-01-01'; const ate = ano + '-12-31';
    const ps = pedidosPagos(de, ate); const fat = ps.reduce((s, p) => s + p.total, 0);
    const hoje = new Date(); const ini = new Date(ano, 0, 1); const dias = ano === hoje.getFullYear() ? Math.max(1, Math.round((hoje - ini) / 864e5) + 1) : 365;
    const teto = tetoMEI(ano); const proj = ano === hoje.getFullYear() ? fat / dias * 365 : fat;
    const meses = Array.from({ length: 12 }, (_, m) => { const k = ano + '-' + pad(m + 1); return r2(ps.filter((p) => (p.pagamento.pagoEm || p.criadoEm).slice(0, 7) === k).reduce((s, p) => s + p.total, 0)); });
    const comNF = r2(ps.filter((p) => p.nf && p.nf.numero).reduce((s, p) => s + p.total, 0));
    return { ano, faturado: r2(fat), teto, pct: teto ? fat / teto * 100 : 0, projecao: r2(proj), restante: r2(teto - fat), mediaMensalPermitida: r2(teto / 12), meses, comNF, semNF: r2(fat - comNF), das: r2((db.config.mei.dasMensal || 0) * 12) };
  }
  function pecasPorMes() {
    // peças vendidas por mês (média de 90 dias); sem histórico suficiente usa a estimativa das configurações
    const est = Number((db.config.mei || {}).pecasMesEst) || 50;
    if (db.pedidos.length < 5) return est; // no servidor só a venda atual está carregada
    const de = addDias(hojeISO(), -90); const pecas = pedidosPagos(de).reduce((s, p) => s + p.itens.reduce((a, i) => a + i.qtd, 0), 0);
    return pecas >= 20 ? Math.round(pecas / 3) : est;
  }
  // custo de cada peça vendida considerando tudo que um MEI paga (modelo 60/40 sobre a margem bruta)
  const dasDoAno = (ano) => { const m = db.config.mei || {}; const t = m.dasAnos || {}; const anos = Object.keys(t).map(Number).filter((a) => a <= ano).sort((a, b) => a - b); return Number(t[ano] || (anos.length ? t[anos[anos.length - 1]] : m.dasMensal) || m.dasMensal || 0); };
  const div = () => db.config.divisao || CONFIG_PADRAO.divisao;
  const socias = () => (div().socias || []).filter((s) => Number(s.pct) > 0);
  const pctEmpresa = () => { const d = div(); return Number(d.custos || 0) + Number(d.reserva || 0) + Number(d.reinvest || 0); };
  const canalDe = (origem, metodo) => (origem === 'site' || metodo === 'link' ? 'online' : 'presencial');
  const vendedorAte = (canal) => { const pc = db.config.parcelamento || CONFIG_PADRAO.parcelamento; return Math.max(1, Number(canal === 'online' ? pc.vendedorAteOnline : pc.vendedorAte) || 1); };
  function taxaParcela(n, metodo, canal) {
    const c = db.config; metodo = metodo || 'credito'; n = Math.max(1, Math.floor(Number(n) || 1)); canal = canal || (metodo === 'link' ? 'online' : 'presencial');
    const pc = c.parcelamento || CONFIG_PADRAO.parcelamento; const on = canal === 'online';
    if (metodo !== 'credito' && metodo !== 'link') { const t = on ? (c.pagamento.taxasOnline || {}) : (c.pagamento.taxas || {}); return Number(t[metodo] != null ? t[metodo] : (c.pagamento.taxas || {})[metodo] || 0); }
    if (n > 1 && n > vendedorAte(canal)) return Number(on ? pc.compradorPctOnline : pc.compradorPct) || 0; // juros por conta da cliente: a loja paga só a taxa da venda
    const t = (on ? pc.taxasOnline : pc.taxas) || {};
    if (t[n] != null) return Number(t[n]);
    if (n === 1) return Number((on ? (c.pagamento.taxasOnline || {}).credito : null) || (c.pagamento.taxas || {}).credito || 0);
    const ks = Object.keys(t).map(Number).sort((a, b) => a - b); const k = ks.filter((x) => x <= n).pop(); return k ? Number(t[k]) : Number((c.pagamento.taxas || {}).credito || 0);
  }
  /* insumos (embalagens): custo do kit de cada categoria */
  const insumo = (id) => (db.config.insumos || []).find((x) => x.id === id);
  function kitDe(categoria, envio) {
    const k = db.config.kits || {}; const base = k[categoria] || k._padrao || [];
    const lst = base.concat(envio ? (k._envio || []) : []);
    return lst.map((x) => { const i = insumo(x.id); return i ? { id: i.id, nome: i.nome, qtd: Number(x.qtd) || 1, custo: r2(Number(i.custo) || 0) } : null; }).filter(Boolean);
  }
  const custoKit = (kit) => r2((kit || []).reduce((s, x) => s + x.qtd * x.custo, 0));
  function embalagemPadrao(categoria, envio) { const kit = kitDe(categoria, envio); if (kit.length) return { kit, custo: custoKit(kit) }; const v = Number((db.config.mei || {}).embalagemPeca || 0); return { kit: [], custo: r2(v), estimado: true }; }
  function saldoInsumos() {
    const usos = {}; db.pedidos.filter((p) => p.status !== 'cancelado').forEach((p) => p.itens.forEach((i) => (i.emb || []).forEach((e) => { usos[e.id] = (usos[e.id] || 0) + e.qtd * (i.qtd || 1); })));
    return (db.config.insumos || []).map((i) => { const usado = usos[i.id] || 0; const saldo = r2((Number(i.comprado) || 0) - usado); return Object.assign({}, i, { usado, saldo, baixo: saldo <= (Number(i.minimo) || 0) }); });
  }
  /* compra de insumos: rateio por quantidade × peso; custo médio ponderado */
  function comprarInsumos(d) {
    const itens = (d.itens || []).filter((i) => Number(i.qtd) > 0 && (i.id || (i.nome || '').trim()));
    if (!itens.length) throw new Error('Inclua ao menos um item');
    const total = r2(d.total); if (!(total > 0)) throw new Error('Informe o valor total da compra');
    const semValor = itens.filter((i) => !(Number(i.valor) > 0)); const comValor = r2(itens.reduce((s, i) => s + (Number(i.valor) || 0), 0));
    if (comValor - total > 0.05) throw new Error('A soma dos valores dos itens passa do total da compra');
    const sobra = r2(total - comValor); const pesoTot = semValor.reduce((s, i) => s + Number(i.qtd) * (Number(i.peso) || 1), 0);
    const lista = db.config.insumos = db.config.insumos || []; const det = [];
    itens.forEach((i) => {
      const qtd = Number(i.qtd); const valor = Number(i.valor) > 0 ? Number(i.valor) : (pesoTot ? sobra * (qtd * (Number(i.peso) || 1)) / pesoTot : 0);
      let x = i.id ? lista.find((y) => y.id === i.id) : null;
      if (!x) { x = { id: uid('in_'), nome: i.nome.trim(), unid: i.unid || 'un', custo: 0, comprado: 0, minimo: Number(i.minimo) || 0, criadoEm: agoraISO() }; lista.push(x); }
      const saldo = Math.max(0, (saldoInsumos().find((y) => y.id === x.id) || {}).saldo || 0);
      const cu = valor / qtd; x.custo = saldo > 0 ? r2((saldo * (Number(x.custo) || 0) + qtd * cu) / (saldo + qtd)) : r2(cu);
      x.comprado = r2((Number(x.comprado) || 0) + qtd); x.atualizadoEm = agoraISO();
      det.push({ id: x.id, nome: x.nome, qtd, valor: r2(valor), custoUnit: r2(cu) });
    });
    const caixinha = d.caixinha || ''; const desc = 'Compra de embalagens/insumos' + (d.fornecedor ? ' — ' + d.fornecedor : '') + ': ' + det.map((x) => x.qtd + ' ' + x.nome).join(', ');
    db.lancamentos.push({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Embalagens', descricao: desc.slice(0, 200), valor: total, data: d.pago === false ? '' : (d.data || hojeISO()), vencimento: d.data || hojeISO(), status: d.pago === false ? 'pendente' : 'pago', insumos: det, caixinha, auto: true });
    auditar('Compra de insumos', brl(total) + ' — ' + det.length + ' item(ns)'); salvar();
    return det;
  }
  /* análise de uma peça: tudo o que sai de cada venda e quanto sobra para a divisão */
  function analisePeca(custo, preco, o) {
    o = o || {}; const c = db.config; const d = div(); const metodo = o.metodo || (c.mei && c.mei.metodoBase) || 'credito';
    custo = r2(custo); preco = r2(preco); const n = Number(o.parcelas) || 1;
    const taxaPct = taxaParcela(n, metodo, o.canal); const taxa = r2(preco * taxaPct / 100);
    const emb = o.embalagem != null ? r2(o.embalagem) : embalagemPadrao(o.categoria).custo;
    const das = o.das != null ? r2(o.das) : r2(dasDoAno(new Date().getFullYear()) / pecasPorMes());
    const mb = r2(preco - custo); const fundo = r2(mb * d.custos / 100); const gastos = r2(taxa + emb + das); const sobraFundo = r2(fundo - gastos);
    const reserva = r2(mb * d.reserva / 100); const reinvest = r2(mb * d.reinvest / 100);
    const soc = socias().map((s) => ({ id: s.id, nome: s.nome, pct: Number(s.pct), valor: r2(mb * s.pct / 100) }));
    const lucro = r2(preco - custo - gastos);
    const cp = d.custos / 100; const t = taxaPct / 100;
    const minimo = cp > t ? r2((cp * custo + emb + das) / (cp - t)) : 0;
    const equilibrio = t < 1 ? r2((custo + emb + das) / (1 - t)) : 0;
    const pr = c.precif || CONFIG_PADRAO.precif; const arred = (v) => (v > 0 ? Math.ceil(v) - 0.1 : 0);
    const sugerido = r2(Math.max(arred(custo * pr.markup), arred(minimo)));
    const markup = custo ? preco / custo : 0;
    const semaforo = !preco ? '' : (preco < minimo || lucro <= 0) ? 'vermelho' : markup < pr.markupMin ? 'amarelo' : 'verde';
    return { custo, preco, metodo, parcelas: n, taxaPct, taxa, embalagem: emb, das, margemBruta: mb, margemBrutaPct: preco ? mb / preco * 100 : 0, fundo, gastos, sobraFundo, reserva, reinvest, socias: soc, lucro, margem: preco ? lucro / preco * 100 : 0, minimo, equilibrio, sugerido, markup, semaforo,
      // compatibilidade com telas antigas
      comissao: 0, comPct: 0, imposto: 0, impPct: 0 };
  }
  const precificar = (custo, preco, metodo) => analisePeca(custo, preco, { metodo });
  /* parcelamento: até quantas vezes a loja assume os juros (cabe nos 15% de custos) */
  /* parcelamento: em quantas vezes a loja assume os juros sem prejuízo (cabe nos custos desta compra);
     entre esse ponto e o limite "parcelado vendedor" a cliente paga o acréscimo calculado aqui;
     acima do limite, os juros são do Mercado Pago (cobrados da cliente no cartão) */
  function regraParcelas(total, custoTotal, embTotal, pecas, canal) {
    const c = db.config; const pc = c.parcelamento || CONFIG_PADRAO.parcelamento; total = r2(total); canal = canal || 'presencial';
    const das = r2(dasDoAno(new Date().getFullYear()) / pecasPorMes() * (pecas || 1));
    const mb = total - (Number(custoTotal) || 0); const fundo = mb * div().custos / 100;
    const limite = Number(pc.limitePct) > 0 ? Number(pc.limitePct) : (total > 0 ? Math.max(0, (fundo - (Number(embTotal) || 0) - das) / total * 100) : 0);
    const max = Math.max(1, Math.min(12, Number(pc.max) || 12)); const minParc = Number(pc.parcelaMinima) || 0; const vAte = Math.min(max, vendedorAte(canal));
    let semJuros = 1; for (let n = 2; n <= vAte; n++) { if (taxaParcela(n, 'credito', canal) <= limite + 1e-9 && (!minParc || total / n >= minParc)) semJuros = n; else break; }
    if (pc.ativo === false) semJuros = Math.max(1, Math.min(vAte, Number(c.pagamento.parcelasSemJuros) || 1));
    const opcoes = []; for (let n = 1; n <= max; n++) {
      if (n > 1 && minParc && total / n < minParc) break;
      const jurosMP = n > vAte; const ac = acrescimoParcelas(total, n, semJuros, canal); const tot = r2(total + ac);
      opcoes.push({ n, semJuros: n <= semJuros, acrescimo: ac, jurosMP, total: tot, parcela: r2(tot / n), taxaPct: taxaParcela(n, 'credito', canal) });
    }
    return { semJuros, limitePct: r2(limite), vendedorAte: vAte, canal, opcoes };
  }
  function acrescimoParcelas(total, n, semJuros, canal) { if (n <= semJuros || n > vendedorAte(canal || 'presencial')) return 0; const t1 = taxaParcela(1, 'credito', canal) / 100; const tn = taxaParcela(n, 'credito', canal) / 100; if (tn <= t1 || tn >= 1) return 0; return r2(total * (tn - t1) / (1 - tn)); }
  function regraDoCarrinho(itens, total, canal) {
    let custo = 0, emb = 0, pecas = 0; (itens || []).forEach((i) => { const p = achar('produtos', i.produtoId) || {}; const q = Number(i.qtd) || 1; custo += (Number(i.custo != null ? i.custo : p.custo) || 0) * q; emb += (i.emb ? custoKit(i.emb) : embalagemPadrao(i.categoria || p.categoria).custo) * q; pecas += q; });
    return regraParcelas(total, custo, emb, pecas, canal);
  }
  /* análise completa de uma venda (o que aparece no analítico) */
  function analiseVenda(p) {
    const d = div(); const receita = r2(p.total); const produtos = r2(p.subtotal != null ? p.subtotal : p.itens.reduce((s, i) => s + i.preco * i.qtd, 0));
    const cmv = r2(p.itens.reduce((s, i) => s + (Number(i.custo) || 0) * i.qtd, 0));
    const pecas = p.itens.reduce((s, i) => s + i.qtd, 0);
    const emb = r2(p.itens.reduce((s, i) => s + (i.emb ? custoKit(i.emb) : 0) * i.qtd, 0));
    const pago = p.pagamento && p.pagamento.status === 'aprovado';
    const taxa = r2(pago ? (p.pagamento.taxa || 0) : receita * taxaParcela(p.pagamento.parcelas, p.pagamento.metodo, p.pagamento.canal || canalDe(p.origem, p.pagamento.metodo)) / 100);
    const ano = Number(String(p.pagamento.pagoEm || p.criadoEm).slice(0, 4)) || new Date().getFullYear();
    const das = r2(dasDoAno(ano) / pecasPorMes() * pecas);
    const mb = r2(receita - cmv); const fundo = r2(mb * d.custos / 100); const gastos = r2(taxa + emb + das);
    const vu = p.vendedoraId ? db.usuarios.find((u) => u.id === p.vendedoraId) : null; const vend = vu && !vu.tecnico ? vu.nome || '' : '';
    return { receita, produtos, cupom: r2(p.desconto), cupomCod: p.cupom || '', acrescimo: r2(p.acrescimo), cmv, taxa, taxaReal: !!(pago && p.pagamento.mpId), embalagem: emb, das, margemBruta: mb, fundo, gastos, sobraFundo: r2(fundo - gastos),
      reserva: r2(mb * d.reserva / 100), reinvest: r2(mb * d.reinvest / 100), socias: socias().map((s) => ({ id: s.id, nome: s.nome, pct: Number(s.pct), valor: r2(mb * s.pct / 100) })),
      lucro: r2(receita - cmv - gastos), margem: receita ? (receita - cmv - gastos) / receita * 100 : 0, vendedora: vend, pecas,
      itens: p.itens.map((i) => ({ nome: i.nome, qtd: i.qtd, preco: i.preco, custo: i.custo, emb: (i.emb || []).map((e) => ({ nome: e.nome, qtd: e.qtd * i.qtd, custo: r2(e.custo * e.qtd * i.qtd) })), semEmb: !!i.semEmb })) };
  }
  /* categorias que não são custo do negócio (movimentos internos e distribuição de lucro) */
  const CAT_NAO_CUSTO = ['Compra de mercadoria', 'Taxas de pagamento', 'Impostos', 'Estornos', 'Retirada de sócia', 'Pró-labore', 'Transferência para caixinha', 'Embalagens', 'Uso da reserva', 'Uso do reinvestimento', 'Aporte da sócia'];
  const mesesNoPeriodo = (de, ate) => { const out = []; let m = de.slice(0, 7); while (m <= ate.slice(0, 7)) { out.push(m); const dt = new Date(m + '-15T12:00:00'); dt.setMonth(dt.getMonth() + 1); m = dt.toISOString().slice(0, 7); } return out; };
  /* resumo financeiro de um período — mesma conta em todas as telas */
  function resumo(de, ate, filtro) {
    const d = div(); let ps = pedidosPagos(de, ate); if (filtro) ps = ps.filter(filtro);
    const vs = ps.map((p) => ({ p, a: analiseVenda(p) }));
    const soma = (f) => r2(vs.reduce((s, x) => s + f(x.a, x.p), 0));
    const fat = soma((a) => a.receita); const cmv = soma((a) => a.cmv); const taxas = soma((a) => a.taxa); const emb = soma((a) => a.embalagem);
    const cupons = soma((a) => a.cupom); const acrescimos = soma((a) => a.acrescimo); const pecas = vs.reduce((s, x) => s + x.a.pecas, 0);
    // DAS: valor fixo do mês, proporcional quando o período é parte de um mês
    // DAS: valor cheio de cada mês do período (é devido pelo mês inteiro); só um recorte que não começa no dia 1 (ex.: "hoje", "últimos 7 dias") recebe a parte proporcional
    let das = 0; mesesNoPeriodo(de, ate).forEach((m) => { const ini = m + '-01'; const fim = fimMes(new Date(m + '-15T12:00:00')); const a = de > ini ? de : ini; const b = ate < fim ? ate : fim; const dias = diasEntre(a, b) + 1; const tot = diasEntre(ini, fim) + 1; das += dasDoAno(Number(m.slice(0, 4))) * (a === ini ? 1 : Math.min(1, dias / tot)); });
    das = r2(filtro ? vs.reduce((s, x) => s + x.a.das, 0) : das);
    const fixas = r2(filtro ? 0 : db.lancamentos.filter((l) => l.tipo === 'despesa' && l.status === 'pago' && l.data >= de && l.data <= ate && !CAT_NAO_CUSTO.includes(l.categoria) && !l.caixinha).reduce((s, l) => s + l.valor, 0));
    const provMes = (d.provisoes || []).reduce((s, x) => s + (Number(x.valor) || 0), 0); const nMeses = Math.max(1, diasEntre(de, ate) + 1) / 30.4;
    const provisoes = r2(filtro ? 0 : provMes * Math.min(nMeses, mesesNoPeriodo(de, ate).length));
    const mb = r2(fat - cmv); const fundo = r2(mb * d.custos / 100); const gastosFundo = r2(taxas + emb + das + fixas + provisoes);
    const lucro = r2(fat - cmv - taxas - emb - das - fixas);
    const icms = r2(filtro ? 0 : db.compras.filter((c) => c.data >= de && c.data <= ate).reduce((s, c) => s + (Number(c.icmsEntrada) || 0), 0));
    const ir = r2(Math.max(0, lucro) * (Number(d.irPct) || 0) / 100);
    const porMetodo = {}; ps.forEach((p) => { const k = p.pagamento.metodo || 'outro'; const o = porMetodo[k] = porMetodo[k] || { n: 0, valor: 0, taxa: 0 }; o.n++; o.valor = r2(o.valor + p.total); o.taxa = r2(o.taxa + (p.pagamento.taxa || 0)); });
    const juros = r2(ps.filter((p) => p.pagamento.metodo === 'credito' && (p.pagamento.parcelas || 1) > 1).reduce((s, p) => s + Math.max(0, (p.pagamento.taxa || 0) - p.total * taxaParcela(1, 'credito', p.pagamento.canal || canalDe(p.origem, 'credito')) / 100), 0));
    return { de, ate, pedidos: ps.length, pecas, faturamento: fat, ticket: ps.length ? r2(fat / ps.length) : 0, cmv, taxas, embalagens: emb, das, fixas, provisoes, cupons, acrescimos, juros, icms, ir, margemBruta: mb, margemBrutaPct: fat ? mb / fat * 100 : 0,
      fundo, gastosFundo, sobraFundo: r2(fundo - gastosFundo), reserva: r2(mb * d.reserva / 100), reinvest: r2(mb * d.reinvest / 100), socias: socias().map((s) => ({ id: s.id, nome: s.nome, pct: Number(s.pct), titular: !!s.titular, valor: r2(mb * s.pct / 100) })),
      lucro, margemLiq: fat ? lucro / fat * 100 : 0, separarImpostos: r2(das + icms + ir), porMetodo, vendas: vs };
  }
  /* saldo de cada caixinha: entra no fechamento mensal, sai quando a loja usa */
  const CAIXINHAS = { custos: '🏛️ Impostos e custos', reserva: '🛟 Reserva', reinvest: '📈 Reinvestimento' };
  function saldosCaixinhas() {
    const s = { custos: 0, reserva: 0, reinvest: 0 };
    (db.fechamentosMes || []).forEach((f) => (f.linhas || []).forEach((l) => { if (s[l.id] != null && l.feito) s[l.id] = r2(s[l.id] + (Number(l.valor) || 0)); }));
    db.lancamentos.filter((l) => l.caixinha && l.status === 'pago' && l.tipo === 'despesa').forEach((l) => { if (s[l.caixinha] != null) s[l.caixinha] = r2(s[l.caixinha] - l.valor); });
    db.lancamentos.filter((l) => l.caixinha && l.tipo === 'receita' && l.status === 'pago').forEach((l) => { if (s[l.caixinha] != null) s[l.caixinha] = r2(s[l.caixinha] + l.valor); });
    return s;
  }
  /* fechamento mensal: o que separar e pagar */
  function fechamentoMes(mes) {
    const de = mes + '-01'; const ate = fimMes(new Date(mes + '-15T12:00:00')); const r = resumo(de, ate);
    const salvo = (db.fechamentosMes || []).find((f) => f.id === 'fm_' + mes);
    const base = [
      { id: 'reposicao', nome: 'Reposição de estoque', sub: 'custo das peças vendidas — fica na conta para recomprar', valor: r.cmv, tipo: 'conferir' },
      { id: 'custos', nome: CAIXINHAS.custos, sub: div().custos + '% da margem bruta — DAS, taxas, embalagens, custos fixos e provisões', valor: r.fundo, tipo: 'caixinha' },
      { id: 'reserva', nome: CAIXINHAS.reserva, sub: div().reserva + '% da margem bruta — reserva de emergência', valor: r.reserva, tipo: 'caixinha' },
      { id: 'reinvest', nome: CAIXINHAS.reinvest, sub: div().reinvest + '% da margem bruta — peças extras, embalagem personalizada, tráfego pago…', valor: r.reinvest, tipo: 'caixinha' }
    ].concat(r.socias.map((s) => { const cad = (div().socias || []).find((x) => x.id === s.id) || {}; return { id: 'socia_' + s.id, nome: '👩 Retirada — ' + s.nome, sub: s.pct + '% da margem bruta' + (s.titular ? ' · titular do MEI' : ' · repasse à sócia'), valor: s.valor, tipo: 'retirada', pix: cad.pix || '', titular: !!s.titular }; }));
    const linhas = base.map((l) => { const g = salvo && (salvo.linhas || []).find((x) => x.id === l.id); return Object.assign(l, g ? { feito: !!g.feito, feitoEm: g.feitoEm, por: g.por, comprovante: g.comprovante || '', valor: salvo.travado ? g.valor : l.valor } : { feito: false }); });
    return { id: 'fm_' + mes, mes, resumo: r, linhas, travado: !!(salvo && salvo.travado), travadoEm: salvo && salvo.travadoEm, feitos: linhas.filter((l) => l.feito).length };
  }
  /* livro-caixa (regime de caixa) para o contador */
  function livroCaixa(de, ate) {
    const ls = db.lancamentos.filter((l) => l.status === 'pago' && l.data >= de && l.data <= ate && l.categoria !== 'Transferência para caixinha').slice().sort((a, b) => (a.data + a.criadoEm).localeCompare(b.data + b.criadoEm));
    let saldo = 0; const linhas = ls.map((l) => { const v = l.tipo === 'receita' ? l.valor : -l.valor; saldo = r2(saldo + v); return { data: l.data, descricao: l.descricao, categoria: l.categoria, entrada: l.tipo === 'receita' ? r2(l.valor) : 0, saida: l.tipo === 'despesa' ? r2(l.valor) : 0, saldo }; });
    const ent = r2(linhas.reduce((s, l) => s + l.entrada, 0)); const sai = r2(linhas.reduce((s, l) => s + l.saida, 0));
    return { de, ate, linhas, entradas: ent, saidas: sai, saldo: r2(ent - sai) };
  }
  /* DAS automático em contas a pagar (competência M vence dia 20 de M+1) */
  function garantirDAS(ate) {
    const m = db.config.mei || {}; if (m.dasAuto === false) return 0;
    const primeiro = db.pedidos.map((p) => (p.pagamento.pagoEm || p.criadoEm || '').slice(0, 7)).filter(Boolean).sort()[0]; if (!primeiro) return 0;
    const fim = (ate || hojeISO()).slice(0, 7); let n = 0;
    mesesNoPeriodo(primeiro + '-01', fim + '-01').forEach((mes) => {
      const ref = 'das:' + mes; if (db.lancamentos.some((l) => l.ref === ref)) return;
      const dt = new Date(mes + '-15T12:00:00'); dt.setMonth(dt.getMonth() + 1); const venc = dt.toISOString().slice(0, 7) + '-' + pad(m.diaVencDas || 20);
      db.lancamentos.push({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Impostos', descricao: 'DAS MEI — competência ' + mes.slice(5) + '/' + mes.slice(0, 4), valor: r2(dasDoAno(Number(mes.slice(0, 4)))), data: '', vencimento: venc, status: 'pendente', ref, auto: true, recorrente: true }); n++;
    });
    return n;
  }
  /* ICMS de entrada (diferencial de alíquota) — compras de fora do estado */
  const UF_SUL_SUDESTE = ['SP', 'RJ', 'MG', 'PR', 'SC', 'RS'];
  function aliquotaInterestadual(ufOrigem, ufDestino, origemMerc) {
    if (['1', '2', '3', '8'].includes(String(origemMerc))) return 4;
    const destNNECOES = !UF_SUL_SUDESTE.includes(ufDestino);
    return UF_SUL_SUDESTE.includes(ufOrigem) && destNNECOES ? 7 : 12;
  }
  function icmsEntrada(nf) {
    const cfg = db.config.icms || CONFIG_PADRAO.icms; const ufDest = cfg.uf || 'MT';
    if (cfg.ativo === false || !nf || !nf.ufEmit || nf.ufEmit === ufDest) return { total: 0, itens: (nf && nf.itens || []).map(() => 0), interno: true };
    const fretePorItem = (nf.itens || []).reduce((s, i) => s + (Number(i.vProd) || i.qtd * i.custoUnit), 0);
    const itens = (nf.itens || []).map((i) => { const base = (Number(i.vProd) || i.qtd * i.custoUnit) + (fretePorItem ? (Number(nf.frete) || 0) * ((Number(i.vProd) || i.qtd * i.custoUnit) / fretePorItem) : 0); const inter = Number(i.pICMS) > 0 ? Number(i.pICMS) : aliquotaInterestadual(nf.ufEmit, ufDest, i.orig); return r2(Math.max(0, base * (Number(cfg.aliquotaInterna) - inter) / 100)); });
    return { total: r2(itens.reduce((s, v) => s + v, 0)), itens, aliquotaInterna: Number(cfg.aliquotaInterna), ufEmit: nf.ufEmit };
  }
  /* cupom: quais peças ficam abaixo do mínimo com o desconto */
  function impactoCupom(cupom) {
    const pr = produtosAtivos().filter((p) => Number(p.estoque) > 0 || true);
    const lst = pr.map((p) => { const preco = precoAtual(p); const desc = cupom.tipo === 'pct' ? preco * Number(cupom.valor) / 100 : Math.min(Number(cupom.valor), preco); const final = r2(preco - desc); const a = analisePeca(p.custo, final, { categoria: p.categoria }); const antes = analisePeca(p.custo, preco, { categoria: p.categoria }); return { id: p.id, nome: p.nome, preco, final, lucro: a.lucro, lucroAntes: antes.lucro, prejuizo: a.lucro < 0, abaixoMin: final < a.minimo, minimo: a.minimo }; });
    const maxSeguroPct = pr.length ? Math.max(0, Math.min(...pr.map((p) => { const preco = precoAtual(p); const a = analisePeca(p.custo, preco, { categoria: p.categoria }); return preco ? (preco - a.minimo) / preco * 100 : 0; }))) : 0;
    return { pecas: lst, prejuizo: lst.filter((x) => x.prejuizo), abaixoMin: lst.filter((x) => x.abaixoMin), maxSeguroPct: Math.floor(maxSeguroPct) };
  }

  /* ---------------- notas fiscais: classificação e montagem (emissor por API — Focus NFe) ---------------- */
  function docValido(doc) {
    const d = soDigitos(doc); const rep = /^(\d)\1+$/.test(d);
    if (d.length === 11 && !rep) { let s = 0; for (let i = 0; i < 9; i++) s += Number(d[i]) * (10 - i); let r = (s * 10) % 11 % 10; if (r !== Number(d[9])) return false; s = 0; for (let i = 0; i < 10; i++) s += Number(d[i]) * (11 - i); r = (s * 10) % 11 % 10; return r === Number(d[10]); }
    if (d.length === 14 && !rep) { const calc = (n) => { const w = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = w.reduce((a, x, i) => a + Number(d[i]) * x, 0); const r = s % 11; return r < 2 ? 0 : 11 - r; }; return calc(12) === Number(d[12]) && calc(13) === Number(d[13]); }
    return false;
  }
  const docCliente = (c) => soDigitos((c && (c.cnpj || c.cpf)) || '');
  const ehPJ = (c) => docCliente(c).length === 14;
  function ncmDoItem(i, prod) {
    const f = db.config.fiscal; const p = prod || achar('produtos', i.produtoId) || {};
    if (p.ncm) return soDigitos(p.ncm);
    const txt = norm((p.material || '') + ' ' + (p.banho || '') + ' ' + (p.nome || i.nome || '') + ' ' + (p.categoria || i.categoria || ''));
    if (/bijuteria/.test(txt)) return soDigitos(f.ncmBijuteria);
    if (/semijoia|folhead|banhad|aco|latao|ouro 18k/.test(txt) && !/prata/.test(txt)) return soDigitos(f.ncmSemijoia);
    return soDigitos(f.ncmPrata);
  }
  /* como cada venda paga entra na nota: individual (CNPJ ou cliente pediu) ou na consolidada do mês (PF) */
  function situacaoNF(p) {
    if (p.nf && p.nf.status === 'autorizada') return p.nf.consolidada ? 'consolidada-ok' : 'emitida';
    if (p.nf && p.nf.numero && !p.nf.status) return 'emitida'; // nota registrada à mão (versões anteriores)
    if (p.nf && p.nf.status === 'processando') return 'processando';
    const c = achar('clientes', p.clienteId) || {};
    if (ehPJ(c)) return 'individual-pj';
    if (p.nfPedida || !db.config.fiscal.consolidarPF) return 'individual';
    return 'consolidar';
  }
  const modeloPara = (p, cli) => { const ufDest = (cli && cli.uf) || (db.config.fiscal.uf || 'MT'); return ehPJ(cli) || ufDest !== (db.config.fiscal.uf || 'MT') ? 'nfe' : 'nfce'; };
  const FORMA_NF = { pix: '17', credito: '03', debito: '04', dinheiro: '01', link: '03' };
  const presenca = (p) => (p.origem === 'site' ? '2' : p.entrega && p.entrega.tipo === 'visita' ? '4' : '1');
  /* monta a nota no formato da API (Focus NFe v2). pedidos = 1 (individual) ou vários (consolidada) */
  function montarNF(pedidos, o) {
    o = o || {}; const f = db.config.fiscal; const erros = []; const consolidada = !!o.consolidada;
    if (!pedidos.length) erros.push('Nenhuma venda para a nota.');
    const cnpj = soDigitos(f.cnpj); if (cnpj.length !== 14) erros.push('Informe o CNPJ da loja em Notas fiscais → Configurar emissor.');
    const p0 = pedidos[0] || { itens: [], cliente: {}, pagamento: {} }; const cli = consolidada ? null : (o.cliente || achar('clientes', p0.clienteId) || {});
    const modelo = consolidada ? (f.modeloConsolidada || 'nfce') : modeloPara(p0, cli);
    const ufLoja = f.uf || 'MT'; const ufDest = cli && cli.uf ? cli.uf : ufLoja; const interno = ufDest === ufLoja;
    const cfop = modelo === 'nfce' || interno ? (f.cfop || '5102') : ehPJ(cli) ? (f.cfopForaPJ || '6102') : (f.cfopForaPF || '6108');
    // agrega itens (na consolidada soma por peça)
    const mapa = new Map(); const pags = {};
    pedidos.forEach((p) => {
      const sub = p.subtotal || p.itens.reduce((s, i) => s + i.preco * i.qtd, 0); const kd = sub ? (Number(p.desconto) || 0) / sub : 0; const ka = sub ? (Number(p.acrescimo) || 0) / sub : 0;
      p.itens.forEach((i) => { const k = consolidada ? i.produtoId : p.id + ':' + mapa.size; const x = mapa.get(k) || { produtoId: i.produtoId, nome: i.nome, sku: i.sku, qtd: 0, bruto: 0, desc: 0, outras: 0, ncm: o.ncm ? o.ncm(i) : ncmDoItem(i) }; x.qtd += i.qtd; x.bruto += i.preco * i.qtd; x.desc += i.preco * i.qtd * kd; x.outras += i.preco * i.qtd * ka; mapa.set(k, x); });
      const fp = FORMA_NF[p.pagamento.metodo] || '99'; pags[fp] = r2((pags[fp] || 0) + p.total);
    });
    const items = [...mapa.values()].map((x, k) => {
      if (!/^\d{8}$/.test(x.ncm || '')) erros.push(`NCM inválido na peça "${x.nome}" — confira no cadastro da peça.`);
      const vu = Math.round(x.bruto / x.qtd * 1e6) / 1e6; const it = { numero_item: k + 1, codigo_produto: (x.sku || x.produtoId || 'ITEM' + (k + 1)).slice(0, 60), descricao: String(x.nome).slice(0, 120), cfop, unidade_comercial: 'UN', quantidade_comercial: x.qtd, valor_unitario_comercial: vu, valor_bruto: r2(x.bruto), unidade_tributavel: 'UN', quantidade_tributavel: x.qtd, valor_unitario_tributavel: vu, codigo_ncm: x.ncm, icms_origem: 0, icms_situacao_tributaria: f.csosn || '102', pis_situacao_tributaria: f.cstPis || '49', cofins_situacao_tributaria: f.cstPis || '49', inclui_no_total: 1 };
      if (r2(x.desc) > 0) it.valor_desconto = r2(x.desc); if (r2(x.outras) > 0) it.valor_outras_despesas = r2(x.outras); return it;
    });
    const total = r2(pedidos.reduce((s, p) => s + p.total, 0)); if (!(total > 0)) erros.push('Valor da nota zerado.');
    const tz = '-04:00'; const agora = new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 19) + tz;
    const payload = { natureza_operacao: 'Venda de mercadoria', data_emissao: agora, tipo_documento: 1, finalidade_emissao: 1, consumidor_final: 1, presenca_comprador: consolidada ? '1' : presenca(p0), cnpj_emitente: cnpj, modalidade_frete: 9, items, formas_pagamento: Object.entries(pags).map(([forma_pagamento, valor_pagamento]) => ({ forma_pagamento, valor_pagamento })),
      informacoes_adicionais_contribuinte: ['Documento emitido por MEI optante pelo Simples Nacional (SIMEI). Não gera direito a crédito fiscal de ICMS e IPI.', consolidada ? `Documento fiscal mensal consolidado das vendas a consumidor final pessoa física não inscrita no CNPJ — competência ${o.mes ? o.mes.slice(5, 7) + '/' + o.mes.slice(0, 4) : ''} (Resolução CGSN 196/2026). ${pedidos.length} venda(s): ${pedidos.map((p) => '#' + p.numero).join(', ')}`.slice(0, 1900) : 'Pedido #' + p0.numero].join(' ') };
    if (modelo === 'nfe') { payload.local_destino = interno ? 1 : 2; payload.indicador_inscricao_estadual_destinatario = 9; }
    if (!consolidada) {
      const doc = docCliente(cli);
      if (ehPJ(cli)) { if (!docValido(doc)) erros.push('CNPJ da cliente inválido.'); payload.cnpj_destinatario = doc; }
      else if (doc) { if (!docValido(doc)) erros.push('CPF da cliente inválido.'); payload.cpf_destinatario = doc; }
      else if (modelo === 'nfe') erros.push('Informe o CPF ou CNPJ da cliente (obrigatório na NF-e).');
      if (doc || modelo === 'nfe') payload.nome_destinatario = String((cli && cli.razaoSocial) || p0.cliente.nome || 'Consumidor').slice(0, 60);
      if (modelo === 'nfe') {
        const falta = ['endereco', 'numero', 'bairro', 'cidade', 'uf', 'cep'].filter((k) => !(cli && String(cli[k] || '').trim())); if (falta.length) erros.push('Endereço da cliente incompleto (' + falta.join(', ') + ') — obrigatório na NF-e.');
        Object.assign(payload, { logradouro_destinatario: cli.endereco || '', numero_destinatario: cli.numero || 'S/N', complemento_destinatario: cli.complemento || undefined, bairro_destinatario: cli.bairro || '', municipio_destinatario: cli.cidade || '', uf_destinatario: cli.uf || '', cep_destinatario: soDigitos(cli.cep), email_destinatario: cli.email || undefined });
        if (ehPJ(cli) && cli.ie) { payload.indicador_inscricao_estadual_destinatario = 1; payload.inscricao_estadual_destinatario = soDigitos(cli.ie); }
      }
    }
    const cv = f.custos && f.custos.certificadoValidade; if (cv && cv < hojeISO()) erros.push('Certificado digital vencido em ' + dataBR(cv) + '.');
    return { modelo, payload, erros: [...new Set(erros)], total, consolidada, pedidoIds: pedidos.map((p) => p.id), mes: o.mes || '' };
  }
  /* custos fiscais do mês: certificado + API, e custo por nota */
  function custosFiscais(mes) {
    const c = (db.config.fiscal && db.config.fiscal.custos) || {}; const ano = Number(String(mes || hojeISO()).slice(0, 4));
    const notas = (db.notas || []).filter((n) => n.status === 'autorizada' && (n.emitidaEm || '').slice(0, 7) === (mes || hojeISO().slice(0, 7))).length;
    const reaj = ano >= 2027 ? 1 + (Number(c.reajuste2027) || 0) / 100 : 1;
    const api = r2((Number(c.apiMensal) || 0) * reaj); const exced = Math.max(0, notas - (Number(c.apiFranquia) || 0)) * (Number(c.apiExcedente) || 0) * reaj;
    const cert = r2((Number(c.certificado) || 0) / 12); const cont = r2(Number(c.contador) || 0);
    const total = r2(api + exced + cert + cont);
    return { notas, api, excedente: r2(exced), certificado: cert, contador: cont, total, porNota: notas ? r2(total / notas) : total };
  }

  /* ---------------- compras (entrada de mercadoria + contas a pagar) ---------------- */
  function parcelasCompra(total, pg, dataBase) {
    const forma = pg && pg.forma; const base = dataBase || hojeISO();
    if (forma === 'avista') return [{ n: 1, venc: (pg.parcelas && pg.parcelas[0] && pg.parcelas[0].venc) || base, valor: r2(total), pago: true }];
    if (forma === 'parcelado') {
      if (Array.isArray(pg.parcelas) && pg.parcelas.length) { const soma = pg.parcelas.reduce((s, x) => s + (Number(x.valor) || 0), 0); if (Math.abs(soma - total) > 0.05) throw new Error('A soma das parcelas (' + soma.toFixed(2) + ') não bate com o total da compra (' + total.toFixed(2) + ')'); return pg.parcelas.map((x, i) => ({ n: i + 1, venc: x.venc, valor: r2(x.valor), pago: false })); }
      const n = Math.max(1, Math.min(24, Number(pg.qtd) || 1)); const v = Math.floor(total / n * 100) / 100;
      return Array.from({ length: n }, (_, i) => { const d = new Date(base + 'T12:00:00'); d.setMonth(d.getMonth() + i + 1); return { n: i + 1, venc: hojeISO(d), valor: i === n - 1 ? r2(total - v * (n - 1)) : v, pago: false }; });
    }
    return [{ n: 1, venc: addDias(base, 30), valor: r2(total), pago: false, aDefinir: true }];
  }
  function lancarParcelas(compra, parcelas) {
    parcelas.forEach((x) => db.lancamentos.push({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Compra de mercadoria', descricao: `Compra #${compra.numero} — ${compra.fornecedorNome || 'fornecedor'}${compra.nf && compra.nf.numero ? ' · NF ' + compra.nf.numero : ''}${parcelas.length > 1 ? ` (${x.n}/${parcelas.length})` : ''}${x.aDefinir ? ' · pagamento a definir' : ''}`, valor: x.valor, data: x.pago ? x.venc : '', vencimento: x.venc, status: x.pago ? 'pago' : 'pendente', compraId: compra.id, aDefinir: !!x.aDefinir, auto: true }));
  }
  function registrarCompra(d) {
    const itens = (d.itens || []).filter((i) => Number(i.qtd) > 0);
    if (!itens.length) throw new Error('Inclua ao menos uma peça');
    const bruto = itens.reduce((s, i) => s + Number(i.qtd) * Number(i.custoUnit || 0), 0);
    const icms = r2(d.icms);
    const extra = (Number(d.frete) || 0) + (Number(d.outras) || 0) + icms - (Number(d.desconto) || 0);
    const total = r2(bruto + extra - icms); // o ICMS de entrada não é pago ao fornecedor: vira guia própria (contas a pagar)
    db.seq.compra = (db.seq.compra || 0) + 1;
    const compra = { id: uid('cp_'), numero: db.seq.compra, criadoEm: agoraISO(), data: d.data || hojeISO(), fornecedorId: d.fornecedorId || '', fornecedorNome: d.fornecedorNome || '', nf: d.nf || {}, frete: r2(d.frete), outras: r2(d.outras), desconto: r2(d.desconto), icmsEntrada: icms, ufEmit: d.ufEmit || '', bruto: r2(bruto), total, obs: d.obs || '', usuario: usuarioAtual ? usuarioAtual.nome : '', itens: [], pagamento: { forma: (d.pagamento && d.pagamento.forma) || 'definir' } };
    itens.forEach((i) => {
      const qtd = Math.floor(Number(i.qtd)); const cu = Number(i.custoUnit) || 0;
      const rateio = bruto ? extra * (qtd * cu / bruto) / qtd : 0; const custoFinal = r2(cu + rateio);
      let p = i.produtoId ? achar('produtos', i.produtoId) : null;
      if (!p) {
        p = { id: uid('pr_'), criadoEm: agoraISO(), nome: i.nome || 'Peça sem nome', categoria: i.categoria || db.config.categorias[0], preco: Number(i.precoVenda) || 0, precoPromo: 0, custo: custoFinal, estoque: 0, estoqueMinimo: db.config.regras.estoqueMinimo, ativo: false, fotos: [], estilos: [], ocasioes: [], tamanhos: [], publico: 'Feminino', material: i.material || 'Prata 925', sku: i.sku || '', ean: i.ean || '', codFornecedor: i.codFornecedor || '', fornecedorId: compra.fornecedorId, ncm: i.ncm || '', descricao: '' };
        db.produtos.push(p);
      } else {
        const est = Math.max(0, Number(p.estoque) || 0);
        p.custo = est > 0 ? r2((est * (Number(p.custo) || 0) + qtd * custoFinal) / (est + qtd)) : custoFinal;
        if (Number(i.precoVenda) > 0) p.preco = Number(i.precoVenda);
        if (i.ean && !p.ean) p.ean = i.ean; if (i.codFornecedor && !p.codFornecedor) p.codFornecedor = i.codFornecedor; if (i.ncm && !p.ncm) p.ncm = i.ncm;
        p.atualizadoEm = agoraISO();
      }
      movEstoque(p.id, qtd, 'entrada', 'Compra #' + compra.numero + (compra.nf.numero ? ' · NF ' + compra.nf.numero : ''), compra.id);
      compra.itens.push({ produtoId: p.id, nome: p.nome, qtd, custoUnit: r2(cu), custoFinal, precoVenda: Number(p.preco) || 0, novo: !i.produtoId });
    });
    const parc = parcelasCompra(total, d.pagamento, compra.data);
    compra.pagamento.parcelas = parc.map((x) => ({ n: x.n, venc: x.venc, valor: x.valor }));
    db.compras.unshift(compra); lancarParcelas(compra, parc);
    if (icms > 0) db.lancamentos.push({ id: uid('lc_'), criadoEm: agoraISO(), tipo: 'despesa', categoria: 'Impostos', descricao: `ICMS de entrada${compra.ufEmit ? ' (' + compra.ufEmit + ' → ' + ((db.config.icms || {}).uf || 'MT') + ')' : ''} — compra #${compra.numero}${compra.nf.numero ? ' · NF ' + compra.nf.numero : ''} · conferir guia na SEFAZ`, valor: icms, data: '', vencimento: addDias(compra.data, 30), status: 'pendente', compraId: compra.id, ref: 'icms:' + compra.id, auto: true });
    if (compra.fornecedorId) { const f = achar('fornecedores', compra.fornecedorId); if (f) f.ultimaCompra = compra.data; }
    auditar('Compra lançada', `#${compra.numero} — ${compra.fornecedorNome} — R$ ${total.toFixed(2)}`); salvar();
    return compra;
  }
  function definirPagamentoCompra(id, pg) {
    const c = achar('compras', id); if (!c) throw new Error('Compra não encontrada');
    const ls = db.lancamentos.filter((l) => l.compraId === id && !l.ref); const pago = ls.filter((l) => l.status === 'pago').reduce((s, l) => s + l.valor, 0);
    const resta = r2(c.total - pago); if (resta <= 0) throw new Error('Esta compra já está totalmente paga');
    db.lancamentos = db.lancamentos.filter((l) => !(l.compraId === id && l.status !== 'pago' && !l.ref));
    const parc = parcelasCompra(resta, pg, hojeISO()); lancarParcelas(c, parc);
    c.pagamento = { forma: pg.forma, parcelas: parc.map((x) => ({ n: x.n, venc: x.venc, valor: x.valor })) };
    auditar('Pagamento da compra definido', `#${c.numero} — ${pg.forma}`); salvar(); return c;
  }
  function excluirCompra(id) {
    const c = achar('compras', id); if (!c) return;
    for (const i of c.itens) { const p = achar('produtos', i.produtoId); if (p && (Number(p.estoque) || 0) < i.qtd) throw new Error(`Não dá para excluir: "${i.nome}" já teve peças vendidas (estoque atual ${p.estoque}). Faça um ajuste de estoque se precisar.`); }
    c.itens.forEach((i) => movEstoque(i.produtoId, -i.qtd, 'saida', 'Compra #' + c.numero + ' excluída', c.id));
    db.lancamentos = db.lancamentos.filter((l) => l.compraId !== id);
    db.compras = db.compras.filter((x) => x.id !== id);
    auditar('Compra excluída', `#${c.numero} — ${c.fornecedorNome}`); salvar();
  }

  /* ---------------- metas e mensagens ---------------- */
  function metasMes(ref = new Date()) {
    const de = inicioMes(ref); const ate = fimMes(ref); const ps = pedidosPagos(de, ate);
    return db.usuarios.filter((u) => u.ativo !== false && !u.tecnico && (Number(u.meta) > 0 || ps.some((p) => p.vendedoraId === u.id))).map((u) => {
      const meus = ps.filter((p) => p.vendedoraId === u.id); const vendido = r2(meus.reduce((s, p) => s + p.total, 0)); const meta = Number(u.meta) || 0;
      return { id: u.id, nome: u.nome, meta, vendido, vendas: meus.length, pct: meta ? vendido / meta * 100 : 0, comissao: r2(vendido * (Number(u.comissao) || 0) / 100), falta: r2(Math.max(0, meta - vendido)) };
    }).sort((a, b) => b.vendido - a.vendido);
  }
  function mensagemPedido(p, tipo) {
    const m = db.config.marca; const nome = (p.cliente.nome || '').split(' ')[0] || 'tudo bem'; const loja = m.nome || 'LUXVORA';
    const itens = p.itens.map((i) => `• ${i.qtd}x ${i.nome}`).join('\n');
    const quando = p.entrega && p.entrega.data ? `${dataBR(p.entrega.data)}${p.entrega.hora ? ' às ' + p.entrega.hora : ''}` : 'no horário combinado';
    const T = {
      confirmado: `Oi, ${nome}! ✨ Aqui é da ${loja}.\nRecebemos o pagamento do seu pedido #${p.numero}:\n${itens}\nTotal: R$ ${p.total.toFixed(2).replace('.', ',')}\nJá estamos preparando tudo com carinho! 💎`,
      agendado: `Oi, ${nome}! Seu pedido #${p.numero} da ${loja} está agendado para ${quando} (${p.entrega.tipo === 'visita' ? 'nossa consultora vai até você' : 'retirada'}). Qualquer coisa é só chamar! 🤍`,
      separado: `Oi, ${nome}! Seu pedido #${p.numero} está separado e prontinho ✨ ${p.entrega.tipo === 'visita' ? 'Nossa consultora leva até você em ' + quando + '.' : 'Pode retirar em ' + quando + '.'}`,
      rota: `Oi, ${nome}! 🚗 Nossa consultora saiu para levar seu pedido #${p.numero}. Daqui a pouco ela chega!`,
      entregue: `${nome}, obrigada por escolher a ${loja}! 💎\nSeu certificado de autenticidade pode ser conferido no nosso site.\nSe amou, marca a gente no Instagram${m.instagram ? ' ' + m.instagram : ''} — vamos adorar ver! 🤍`,
      pix: `Oi, ${nome}! Vi que o Pix do pedido #${p.numero} ainda não foi pago. Quer que eu te mande o código de novo? As peças ficam reservadas por pouco tempo ✨`,
      pos: `Oi, ${nome}! Tudo bem com sua peça da ${loja}? 💎 Lembrete de cuidado: guarde separada, longe de perfume e água, e limpe com flanela. Qualquer dúvida estou aqui!`
    };
    return T[tipo] || T.confirmado;
  }
  const linkWhats = (fone, texto) => waLink(fone, texto || '');

  /* ---------------- indicadores ---------------- */
  function pedidosPagos(de, ate) {
    return db.pedidos.filter((p) => p.pagamento.status === 'aprovado' && (!de || (p.pagamento.pagoEm || p.criadoEm).slice(0, 10) >= de) && (!ate || (p.pagamento.pagoEm || p.criadoEm).slice(0, 10) <= ate));
  }
  function kpis(de, ate) {
    const ps = pedidosPagos(de, ate);
    const fat = ps.reduce((s, p) => s + p.total, 0);
    const cmv = ps.reduce((s, p) => s + p.itens.reduce((a, i) => a + i.custo * i.qtd, 0), 0);
    const taxas = ps.reduce((s, p) => s + (p.pagamento.taxa || 0), 0);
    const imp = fat * (db.config.regras.impostoPct || 0) / 100;
    const pecas = ps.reduce((s, p) => s + p.itens.reduce((a, i) => a + i.qtd, 0), 0);
    return { faturamento: fat, pedidos: ps.length, ticket: ps.length ? fat / ps.length : 0, cmv, taxas, impostos: imp, lucroBruto: fat - cmv - taxas - imp, pecas };
  }
  function inicioMes(d = new Date()) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-01'; }
  function fimMes(d = new Date()) { const f = new Date(d.getFullYear(), d.getMonth() + 1, 0); return hojeISO(f); }

  /* datas comemorativas (para o Estúdio Social) */
  function nDomingo(ano, mes, n) { const d = new Date(ano, mes, 1); let c = 0; while (true) { if (d.getDay() === 0 && ++c === n) return hojeISO(d); d.setDate(d.getDate() + 1); } }
  function ultimaSexta(ano, mes) { const d = new Date(ano, mes + 1, 0); while (d.getDay() !== 5) d.setDate(d.getDate() - 1); return hojeISO(d); }
  function datasComemorativas(ano) {
    return [
      [ano + '-01-01', 'Ano Novo', 'Comece o ano brilhando'], [ano + '-03-08', 'Dia Internacional da Mulher', 'Celebre cada mulher'],
      [nDomingo(ano, 4, 2), 'Dia das Mães', 'Presente que dura para sempre'], [ano + '-06-12', 'Dia dos Namorados', 'Amor em Prata 925'],
      [ano + '-07-20', 'Dia da Amizade', 'Para a amiga que é família'], [nDomingo(ano, 7, 2), 'Dia dos Pais', 'Peças masculinas com estilo'],
      [ano + '-09-15', 'Dia do Cliente', 'Obrigada por brilhar com a gente'], [ano + '-10-12', 'Dia das Crianças', 'Primeiras joias, primeiras memórias'],
      [ultimaSexta(ano, 10), 'Black Friday', 'As melhores condições do ano'], [ano + '-12-25', 'Natal', 'O presente perfeito embaixo da árvore']
    ].map(([data, nome, mote]) => ({ data, nome, mote }));
  }
  function proximasDatas(dias = 60) {
    const h = hojeISO(); const ano = new Date().getFullYear();
    return datasComemorativas(ano).concat(datasComemorativas(ano + 1)).filter((d) => d.data >= h && diasEntre(h, d.data) <= dias);
  }

  /* ---------------- backup ---------------- */
  const exportar = () => JSON.stringify(db, null, 1);
  function importar(json) { const d = JSON.parse(json); if (!d || !d.config || !Array.isArray(d.produtos)) throw new Error('Arquivo de backup inválido'); if (adaptador) { db = normalizar(d); salvar(); return; } localStorage.setItem(KEY, JSON.stringify(d)); db = carregar(); salvar(); }
  function zerarTudo() { if (adaptador) throw new Error('No modo nuvem os dados só podem ser apagados pelo console do Firebase.'); localStorage.removeItem(KEY); db = vazio(); salvar(); }

  /* versões públicas (sem custo, fornecedor e dados internos) — usadas pela vitrine na nuvem */
  function paraCatalogo(p) {
    const o = {}; ['id', 'criadoEm', 'nome', 'categoria', 'preco', 'precoPromo', 'estilos', 'ocasioes', 'publico', 'tamanhos', 'estoque', 'sku', 'material', 'banho', 'peso', 'descricao', 'fotos', 'destaque', 'novidade', 'ativo'].forEach((k) => { if (p[k] !== undefined) o[k] = p[k]; });
    return o;
  }
  function configPublica(c) {
    const r = clone(c); delete r.social; delete r.mei; delete r.fiscal; delete r.divisao; delete r.insumos; delete r.kits; delete r.icms; delete r.precif; if (r.parcelamento) r.parcelamento = { ativo: c.parcelamento.ativo !== false, parcelaMinima: c.parcelamento.parcelaMinima, max: c.parcelamento.max }; if (r.ia) r.ia = { vora: c.ia.vora !== false }; if (r.pagamento) { delete r.pagamento.taxas; delete r.pagamento.taxasOnline; delete r.pagamento.point; } if (r.regras) r.regras = { garantiaDias: c.regras.garantiaDias, estoqueMinimo: c.regras.estoqueMinimo };
    return r;
  }
  global.LX = {
    normalizar, paraCatalogo, configPublica,
    usarAdaptador: (a) => { adaptador = a; }, get nuvem() { return !!adaptador || NUVEM; },
    substituirDb: (d, silencioso) => { db = normalizar(d); if (!silencioso) ouvintes.forEach((f) => { try { f(true); } catch (e) { console.error(e); } }); },
    VERSAO, KEY, uid, clone, norm, esc, brl, num, pad, hojeISO, agoraISO, dataBR, dataHoraBR, addDias, diasEntre, soDigitos, foneBR, waLink, DIAS_SEMANA, MESES,
    sha256, hashSenha, CONFIG_PADRAO, ESTILOS, OCASIOES, PUBLICOS, MODULOS, TODOS_MODULOS, PAPEIS, STATUS_PEDIDO, STATUS_PAG, METODOS,
    get db() { return db; }, get config() { return db.config; }, col, achar, inserir, atualizar, remover, salvar, auditar,
    aoMudar: (f) => ouvintes.push(f), setUsuario: (u) => (usuarioAtual = u), get usuario() { return usuarioAtual; },
    aplicarMarca, logoSVG, logoHTML, logoSrc, icone, placeholderProduto, comprimirImagem,
    precoAtual, produtosAtivos, fotoProduto, movEstoque, precoSugerido, margemReal,
    upsertCliente, statsCliente, validarCupom, horariosDoDia, slotsDisponiveis, proximosDiasComHorario,
    criarPedido, pagarPedido, mudarStatusPedido, cancelarPedido, expirarPendentes, gerarCertificados, acharCertificado,
    pedidosPagos, kpis, inicioMes, fimMes, datasComemorativas, proximasDatas,
    exportar, importar, zerarTudo,
    tetoMEI, situacaoMEI, pecasPorMes, precificar, analisePeca, analiseVenda, resumo, fechamentoMes, livroCaixa, garantirDAS, saldosCaixinhas, CAIXINHAS, CAT_NAO_CUSTO, dasDoAno, taxaParcela, canalDe, vendedorAte, regraParcelas, regraDoCarrinho, acrescimoParcelas, kitDe, custoKit, embalagemPadrao, saldoInsumos, comprarInsumos, icmsEntrada, aliquotaInterestadual, impactoCupom, mesesNoPeriodo, socias, r2, docValido, docCliente, ehPJ, ncmDoItem, situacaoNF, montarNF, custosFiscais, registrarCompra, definirPagamentoCompra, excluirCompra, metasMes, mensagemPedido, linkWhats
  };
  if (typeof module === 'object' && module.exports) module.exports = global.LX;
})(typeof window !== 'undefined' ? window : globalThis);
