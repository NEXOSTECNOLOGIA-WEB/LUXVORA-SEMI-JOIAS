/* ===================================================================
   Camada de nuvem (Firebase) — ativa só quando nuvem-config.js tem
   apiKey. Vitrine: lê catálogo público e usa a API do servidor.
   Gestão: login Firebase, dados ao vivo e gravação por diferença.
   =================================================================== */
(function () {
  'use strict';
  const C = window.NUVEM_CONFIG || {};
  const N = window.Nuvem = { ativa: !!window.LX_NUVEM };
  if (!N.ativa) return;
  if (!window.firebase) { console.error('SDK do Firebase não carregou'); N.ativa = false; return; }
  firebase.initializeApp(C.firebase);
  const fs = firebase.firestore(); const auth = firebase.auth();
  N.fs = fs; N.auth = auth;
  Object.defineProperty(N, 'mpPublicKey', { get: () => C.mpPublicKey || (LX.config.pagamento && LX.config.pagamento.mpPublicKey) || '' });
  function carregarMP() { if (!N.mpPublicKey || window.MercadoPago || document.getElementById('sdkMP')) return; const s = document.createElement('script'); s.id = 'sdkMP'; s.src = 'https://sdk.mercadopago.com/js/v2'; document.head.appendChild(s); }

  /* ---------- log de erros: manda para o servidor (Auditoria → Erros do sistema) ---------- */
  (function () {
    const vistos = new Set(); let enviados = 0;
    const origem = /gestao/.test(location.pathname) ? 'gestao' : 'vitrine';
    const semSegredo = (u) => String(u || '').replace(/([?&](t|oobCode|token|apiKey|code)=)[^&#]+/gi, '$1***');
    N.reportarErro = function (msg, stack, local, extra) {
      try {
        const m = String(msg || '').slice(0, 500); if (!m || /ResizeObserver loop|^Script error\.?$/i.test(m)) return;
        const k = m + '|' + (local || ''); if (vistos.has(k) || enviados >= 8) return; vistos.add(k); enviados++;
        const u = window.G && G.usuario ? G.usuario() : null;
        N.api('erros.registrar', { origem, mensagem: m, stack: String(stack || '').slice(0, 4000), local: String(local || '').slice(0, 200), tela: origem === 'gestao' ? (location.hash || '#/') : semSegredo(location.pathname + location.search), versao: window.LX && LX.VERSAO, usuario: u ? (u.tecnico ? 'Suporte técnico' : u.nome) : '', dados: extra ? String(extra).slice(0, 1500) : '' }).catch(() => {});
      } catch (e) { /* nunca atrapalha a tela */ }
    };
    addEventListener('error', (e) => { if (e.target && e.target !== window) return; N.reportarErro(e.message, e.error && e.error.stack, String(e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno); });
    addEventListener('unhandledrejection', (e) => { const r = e.reason || {}; if (r && r.status && r.status < 500) return; N.reportarErro(r.message || String(r), r.stack, 'promessa sem tratamento'); });
  })();

  /* ---------- utilidades ---------- */
  const estavel = (v) => { if (Array.isArray(v)) return '[' + v.map(estavel).join(',') + ']'; if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + estavel(v[k])).join(',') + '}'; return JSON.stringify(v === undefined ? null : v); };
  const limpo = (x) => JSON.parse(JSON.stringify(x));
  N.email = (u) => LX.norm(u).replace(/[^a-z0-9._-]/g, '') + '@' + (C.dominioEmail || 'equipe.ydsemijoias.app');
  N.api = (acao, dados) => chamar('/api', acao, dados);
  N.ia = (acao, dados) => chamar('/api/ia', acao, dados); // IA (créditos da Netlify)
  async function chamar(url, acao, dados) {
    const h = { 'Content-Type': 'application/json' }; const u = (N.contaAuth || auth).currentUser;
    if (u) h.Authorization = 'Bearer ' + (await u.getIdToken());
    let r; try { r = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ acao }, dados || {})) }); } catch (e) { throw new Error('Sem conexão com o servidor. Verifique a internet.'); }
    let j = {}; try { j = await r.json(); } catch (e) { /* */ }
    if (!r.ok) { const e = new Error(j.erro || (r.status === 429 ? 'Muitas mensagens seguidas — aguarde um instante.' : 'Erro ' + r.status)); e.status = r.status; throw e; }
    return j;
  }

  /* ================= VITRINE ================= */
  N.atualizarHorarios = async function () {
    try { const r = await N.api('disponibilidade'); N.horarios = r.dias || {}; } catch (e) { N.horarios = N.horarios || {}; }
    LX.slotsDisponiveis = (iso) => (N.horarios[iso] || []).slice();
    LX.proximosDiasComHorario = (n) => Object.keys(N.horarios).filter((k) => N.horarios[k].length).sort().slice(0, n);
  };
  N.iniciarVitrine = async function () {
    N.conta.iniciar();
    const [cfg, cat] = await Promise.all([fs.doc('publico/config').get(), fs.collection('catalogo').where('ativo', '==', true).get()]);
    LX.substituirDb({ config: cfg.exists ? cfg.data() : {}, produtos: cat.docs.map((d) => d.data()) }, true);
    const enviadas = {};
    LX.usarAdaptador({ salvar(db) { clearTimeout(N._tc); N._tc = setTimeout(() => { (db.conversas || []).slice(0, 2).forEach((c) => { const js = JSON.stringify(c); if (enviadas[c.id] !== js) { enviadas[c.id] = js; N.api('conversa', { conversa: c }).catch(() => {}); } }); }, 1500); } });
    N.atualizarHorarios();
    carregarMP();
    fs.collection('catalogo').where('ativo', '==', true).onSnapshot((s) => { const db = LX.db; db.produtos = s.docs.map((d) => d.data()); LX.substituirDb(db); }, () => {});
    fs.doc('publico/config').onSnapshot((d) => { if (d.exists) { const db = LX.db; db.config = d.data(); LX.substituirDb(db); } }, () => {});
    fs.collection('depoimentos').limit(60).onSnapshot((s) => { const db = LX.db; db.depoimentos = s.docs.map((d) => d.data()).sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))); LX.substituirDb(db); }, () => {});
  };
  N.certificado = async (cod) => { const d = await fs.doc('certificados/' + String(cod).trim().toUpperCase()).get(); return d.exists ? d.data() : null; };

  /* ================= GESTÃO ================= */
  const COLS = ['usuarios', 'produtos', 'fornecedores', 'clientes', 'pedidos', 'agenda', 'lancamentos', 'movimentos', 'cupons', 'certificados', 'posts', 'conversas', 'auditoria', 'leads', 'compras', 'avisos', 'alertas', 'avaliacoes', 'fechamentos', 'depoimentos', 'sacolas', 'fechamentosMes', 'notas'];
  const LIMITE = { auditoria: ['ts', 600], movimentos: ['ts', 1500], conversas: ['criadoEm', 300] };
  const APAGAVEIS = ['produtos', 'fornecedores', 'clientes', 'pedidos', 'agenda', 'cupons', 'lancamentos', 'posts', 'certificados', 'leads', 'compras', 'avisos', 'alertas', 'avaliacoes', 'fechamentos', 'depoimentos', 'sacolas', 'fechamentosMes'];
  const DOCS = { config: 'sistema/config', seq: 'sistema/seq', acoesFeitas: 'sistema/acoes' };
  const idDe = (c, x) => (c === 'certificados' ? (x.id || x.codigo) : x.id);
  let dados = {}; let servidor = {}; let ultimo = {}; let cancelar = []; let fila = Promise.resolve(); let tNotif;

  N.entrar = async function (usuario, senha, lembrar) {
    await auth.setPersistence(lembrar ? firebase.auth.Auth.Persistence.LOCAL : firebase.auth.Auth.Persistence.SESSION);
    try { await auth.signInWithEmailAndPassword(N.email(usuario), senha); }
    catch (e) {
      const m = { 'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.', 'auth/user-disabled': 'Usuário desativado. Fale com a administradora.', 'auth/network-request-failed': 'Sem conexão com a internet.' };
      throw new Error(m[e.code] || 'Usuário ou senha incorretos.');
    }
  };
  N.sair = async function () { cancelar.forEach((f) => { try { f(); } catch (e) { /* */ } }); cancelar = []; dados = {}; servidor = {}; ultimo = {}; await auth.signOut().catch(() => {}); };
  N.aoAutenticar = (cb) => auth.onAuthStateChanged(cb);
  N.usuarioAtual = () => auth.currentUser;

  function notificar() { clearTimeout(tNotif); tNotif = setTimeout(() => { const db = LX.db; Object.keys(dados).forEach((c) => { db[c] = dados[c]; }); LX.substituirDb(db); }, 120); }
  function igualAoLocal(c, arr) {
    const loc = LX.db[c]; if (c in DOCS) return estavel(loc) === estavel(arr);
    if (!Array.isArray(loc) || loc.length !== arr.length) return false;
    const m = new Map(loc.map((x) => [idDe(c, x), estavel(x)]));
    return arr.every((x) => m.get(idDe(c, x)) === estavel(x));
  }
  N.carregarGestao = function () {
    return new Promise((ok) => {
      const pend = new Set(COLS.concat(Object.keys(DOCS)));
      const pronto = (k) => { if (pend.has(k)) { pend.delete(k); if (!pend.size) { LX.substituirDb(Object.assign({}, dados), true); LX.usarAdaptador({ salvar: (db) => { fila = fila.then(() => gravar(db)).catch(erroGravar); } }); ok(); } return true; } return false; };
      COLS.forEach((c) => {
        let q = fs.collection(c); if (LIMITE[c]) q = q.orderBy(LIMITE[c][0], 'desc').limit(LIMITE[c][1]);
        cancelar.push(q.onSnapshot((s) => {
          const arr = s.docs.map((d) => d.data()); dados[c] = arr;
          servidor[c] = new Map(arr.map((x) => [idDe(c, x), estavel(x)])); ultimo[c] = new Map(servidor[c]);
          if (!pronto(c) && !igualAoLocal(c, arr)) notificar();
        }, (e) => { console.warn('sem acesso a', c, e.code); dados[c] = []; servidor[c] = new Map(); ultimo[c] = new Map(); pronto(c); }));
      });
      Object.entries(DOCS).forEach(([k, caminho]) => {
        cancelar.push(fs.doc(caminho).onSnapshot((d) => {
          const v = d.exists ? d.data() : (k === 'seq' ? { pedido: 1000 } : k === 'config' ? undefined : {}); if (v !== undefined) dados[k] = v;
          servidor[k] = estavel(v); ultimo[k] = servidor[k];
          if (!pronto(k) && v !== undefined && !igualAoLocal(k, v)) notificar();
        }, () => { servidor[k] = ''; ultimo[k] = ''; pronto(k); }));
      });
    });
  };
  async function gravar(db) {
    const ops = [];
    COLS.forEach((c) => {
      if (c === 'usuarios' || c === 'conversas') return; // estas só mudam pelo servidor (ou por N.apagar)
      const ult = ultimo[c] || (ultimo[c] = new Map()); const vistos = new Set();
      (db[c] || []).forEach((x) => {
        const id = idDe(c, x); if (!id) return; vistos.add(String(id)); const js = estavel(x);
        if (ult.get(id) !== js) { ops.push({ t: 'set', c, id: String(id), x: limpo(x), antes: ult.get(id) }); ult.set(id, js); }
      });
      if (APAGAVEIS.includes(c) && !LIMITE[c]) [...ult.keys()].forEach((id) => { if (!vistos.has(String(id))) { ops.push({ t: 'del', c, id: String(id) }); ult.delete(id); } });
    });
    Object.entries(DOCS).forEach(([k, caminho]) => { if (db[k] === undefined) return; const js = estavel(db[k]); if (ultimo[k] !== js) { ops.push({ t: 'doc', caminho, x: limpo(db[k]), k }); ultimo[k] = js; } });
    if (!ops.length) return;
    const inc = firebase.firestore.FieldValue.increment;
    for (let i = 0; i < ops.length; i += 200) {
      const b = fs.batch();
      ops.slice(i, i + 200).forEach((o) => {
        if (o.t === 'del') { b.delete(fs.collection(o.c).doc(o.id)); if (o.c === 'produtos') b.delete(fs.collection('catalogo').doc(o.id)); return; }
        if (o.t === 'doc') { b.set(fs.doc(o.caminho), o.x); if (o.k === 'config') b.set(fs.doc('publico/config'), limpo(LX.configPublica(o.x))); return; }
        if (o.c === 'produtos') {
          const ant = o.antes ? JSON.parse(o.antes) : null; const d = Object.assign({}, o.x); const cat = limpo(LX.paraCatalogo(o.x));
          if (ant && (ant.estoque || 0) !== (o.x.estoque || 0)) { const delta = (o.x.estoque || 0) - (ant.estoque || 0); d.estoque = inc(delta); cat.estoque = inc(delta); }
          b.set(fs.collection('produtos').doc(o.id), d, { merge: true }); b.set(fs.collection('catalogo').doc(o.id), cat, { merge: true }); return;
        }
        b.set(fs.collection(o.c).doc(o.id), o.x);
      });
      await b.commit();
    }
  }
  function erroGravar(e) {
    console.error('Falha ao salvar na nuvem', e); N.reportarErro('Falha ao salvar na nuvem: ' + ((e && (e.code || e.message)) || 'desconhecida'), e && e.stack, 'gravação (nuvem.js)');
    const msg = e && e.code === 'permission-denied' ? 'Você não tem permissão para esta alteração — ela foi desfeita.' : 'Não foi possível salvar na nuvem. Verifique a internet — a alteração foi desfeita.';
    if (window.G && G.toast) G.toast(msg, 'er'); else alert(msg);
    Object.keys(servidor).forEach((k) => { ultimo[k] = servidor[k] instanceof Map ? new Map(servidor[k]) : servidor[k]; });
    notificarForcado();
  }
  function notificarForcado() { const db = LX.db; Object.keys(dados).forEach((c) => { db[c] = dados[c]; }); LX.substituirDb(db); }
  N.esperarPedido = async (id, ms = 8000) => { const ate = Date.now() + ms; while (Date.now() < ate) { if (LX.achar('pedidos', id)) return true; await new Promise((r) => setTimeout(r, 250)); } return false; };
  N.enviarFoto = async (dataUrl) => (await N.api('foto', { dataUrl })).url;
  N.apagar = async (col, id) => { await fs.collection(col).doc(String(id)).delete(); const db = LX.db; if (Array.isArray(db[col])) { db[col] = db[col].filter((x) => x.id !== id); LX.substituirDb(db); } };

  /* ================= CONTA DA CLIENTE (só na vitrine) ================= */
  const MSG_AUTH = { 'auth/email-already-in-use': 'Este e-mail já tem conta. Use "Entrar".', 'auth/invalid-email': 'E-mail inválido.', 'auth/weak-password': 'Senha fraca: use pelo menos 8 caracteres, com letras e números.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/invalid-login-credentials': 'E-mail ou senha incorretos.', 'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.', 'auth/network-request-failed': 'Sem internet. Tente de novo.' };
  const erroAuth = (e) => new Error(MSG_AUTH[e && e.code] || (e && e.message) || 'Não foi possível continuar.');
  N.conta = {
    perfil: null, ouvintes: [],
    iniciar() {
      if (N.contaAuth) return; const app = firebase.initializeApp(C.firebase, 'conta'); N.contaAuth = app.auth(); N.contaAuth.languageCode = 'pt-BR';
      N.contaAuth.onAuthStateChanged(async (u) => { N.conta.perfil = null; if (u) { try { const r = await N.api('conta.perfil'); N.conta.perfil = r.cadastro ? r : { cadastro: false }; } catch (e) { N.conta.perfil = { cadastro: false, erro: e.message }; } } N.conta.ouvintes.forEach((f) => f(N.conta.perfil)); });
    },
    aoMudar(f) { N.conta.ouvintes.push(f); },
    logada: () => !!(N.contaAuth && N.contaAuth.currentUser),
    email: () => (N.contaAuth && N.contaAuth.currentUser && N.contaAuth.currentUser.email) || '',
    async entrar(email, senha) { try { await N.contaAuth.signInWithEmailAndPassword(String(email).trim(), senha); } catch (e) { throw erroAuth(e); } const r = await N.api('conta.perfil'); N.conta.perfil = r; return r; },
    async criar(email, senha, dados) {
      if (!senha || senha.length < 8 || !/[a-z]/i.test(senha) || !/\d/.test(senha)) throw new Error('Senha: mínimo 8 caracteres, com letras e números.');
      try { await N.contaAuth.createUserWithEmailAndPassword(String(email).trim(), senha); } catch (e) { if (e.code !== 'auth/email-already-in-use') throw erroAuth(e); try { await N.contaAuth.signInWithEmailAndPassword(String(email).trim(), senha); } catch (x) { throw new Error('Este e-mail já tem conta na loja. Toque em "Já tenho conta" para entrar — se não lembrar a senha, use "Esqueci minha senha".'); } }
      const r = await N.api('conta.registrar', dados); N.conta.perfil = r; N.conta.ouvintes.forEach((f) => f(r)); return r;
    },
    async completar(dados) { const r = await N.api('conta.registrar', dados); N.conta.perfil = r; N.conta.ouvintes.forEach((f) => f(r)); return r; },
    async atualizar(dados) { const r = await N.api('conta.atualizar', dados); N.conta.perfil = r; return r; },
    async recarregar() { const r = await N.api('conta.perfil'); N.conta.perfil = r; return r; },
    async recuperar(email) {
      const em = String(email).trim(); const volta = { url: location.origin + '/?entrar=1' };
      try { const r = await N.api('conta.senha', { email: em }); if (r && r.ok) return; } catch (e) { if (e.status && e.status < 500) throw e; } // e-mail com a marca (servidor); se não houver, usa o envio padrão
      try { await N.contaAuth.sendPasswordResetEmail(em, volta); } catch (e) {
        if (e.code === 'auth/user-not-found') return;
        if (/continue-uri|unauthorized-domain|invalid-continue/.test(e.code || '')) { try { await N.contaAuth.sendPasswordResetEmail(em); return; } catch (x) { if (x.code === 'auth/user-not-found') return; throw erroAuth(x); } }
        throw erroAuth(e);
      }
    },
    async trocarSenha(atual, nova) { const u = N.contaAuth.currentUser; try { await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, atual)); await u.updatePassword(nova); } catch (e) { throw erroAuth(e); } },
    async codigoSenha(oob) { N.conta.iniciar(); try { return await N.contaAuth.verifyPasswordResetCode(oob); } catch (e) { throw new Error('Este link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".'); } },
    async novaSenha(oob, senha) {
      if (!senha || senha.length < 8 || !/[a-z]/i.test(senha) || !/\d/.test(senha)) throw new Error('Senha: mínimo 8 caracteres, com letras e números.');
      N.conta.iniciar(); try { await N.contaAuth.confirmPasswordReset(oob, senha); } catch (e) { throw new Error(e.code === 'auth/weak-password' ? 'Senha fraca: use 8+ caracteres com letras e números.' : 'Este link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".'); }
    },
    async sair() { await N.contaAuth.signOut(); N.conta.perfil = null; },
    async excluir() { await N.api('conta.excluir'); await N.contaAuth.signOut().catch(() => {}); N.conta.perfil = null; }
  };
})();
