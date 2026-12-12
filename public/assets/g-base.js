/* =========================================================================
   LUXVORA Gestão — base: login, permissões, casca, componentes
   ========================================================================= */
(function () {
  'use strict';
  const G = window.G = {};
  const $ = G.$ = (s, r = document) => r.querySelector(s);
  const $$ = G.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = G.esc = LX.esc; const brl = G.brl = LX.brl;
  const NV = () => !!(window.Nuvem && Nuvem.ativa);
  G.nuvem = NV;
  G.telas = {}; G.registrar = (id, def) => (G.telas[id] = def);

  /* ---------- ícones ---------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="4" rx="1.5"/><rect x="14" y="11" width="7" height="10" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    analista: '<path d="M12 3a7 7 0 0 1 7 7c0 2.6-1.4 4.3-3 5.5V19H8v-3.5C6.4 14.3 5 12.6 5 10a7 7 0 0 1 7-7z"/><path d="M9 22h6"/>',
    pedidos: '<path d="M6 3h12l2 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7z"/><path d="M4 7h16M9 11h6"/>',
    pdv: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    entregas: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    seta: '<path d="M6 9l6 6 6-6"/>', admin: '<path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><circle cx="12" cy="11" r="2.5"/><path d="M8 17c.8-1.8 2.2-2.6 4-2.6s3.2.8 4 2.6"/>',
    clientes: '<circle cx="9" cy="8" r="4"/><path d="M2 21c1-4 4-6 7-6s6 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M22 21c-.5-2.5-2-4.3-4-5.2"/>',
    cupons: '<path d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6z"/><path d="M9 9h.01M15 15h.01M15 9l-6 6"/>',
    produtos: '<path d="M7 4h10l4 6-9 10L3 10z"/><path d="M3 10h18"/>',
    estoque: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    fornecedores: '<path d="M3 21V9l6-4 6 4v12"/><path d="M15 13h6v8h-6M7 12h4M7 16h4"/>',
    financeiro: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    dre: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    comissoes: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-3-1.5M12 6v12"/>',
    social: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    acoes: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    conversas: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    usuarios: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6"/>',
    config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    auditoria: '<path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>',
    caixa: '<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20"/><path d="M7 15h3"/><path d="M6 6V4h12v2"/>',
    avaliacoes: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    sino: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    loja: '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18"/><path d="M9 20v-6h6v6"/>',
    compras: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    fiscal: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/>',
    whats: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.3 2.2 2.3 4.2 4.5 4.5l1-1.2 1.8.8-.4 1.6c-3.6.3-7.4-3.5-7.1-7.1l1.6-.4.8 1.8z"/>',
    lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    mais: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', baixar: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
    wa: '<path d="M21 12a9 9 0 0 1-13.2 8L3 21l1.1-4.6A9 9 0 1 1 21 12z"/>', olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    brilho: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    saude: '<path d="M3 12h4l2-5 4 10 2-5h6"/>', fechamento: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14l2.5 2.5L16 12"/>', insumos: '<path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v9"/>', notas: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6M10 9h2"/>', cofre: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M12 9.5v-1M7 20v1.5M17 20v1.5"/>',
    imprimir: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/>', copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'
  };
  G.ico = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${P[n] || P.produtos}</svg>`;

  /* ---------- componentes ---------- */
  G.toast = (msg, tipo = 'ok') => { const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3400); };
  G.st = (txt, tipo = 'ne') => `<span class="st st-${tipo}">${esc(txt)}</span>`;
  G.stPedido = (s) => G.st(LX.STATUS_PEDIDO[s] || s, { novo: 'in', confirmado: 'in', separado: 'al', agendado: 'al', entregue: 'ok', cancelado: 'er' }[s] || 'ne');
  G.stPag = (s) => G.st(LX.STATUS_PAG[s] || s, { pendente: 'al', aprovado: 'ok', estornado: 'er', recusado: 'er' }[s] || 'ne');
  G.kpi = (rot, val, det = '', ic = '', dest = false) => `<div class="kpi ${dest ? 'destaque' : ''}">${ic ? `<div class="ic">${G.ico(ic, 17)}</div>` : ''}<div class="rot">${rot}</div><div class="val">${val}</div><div class="det">${det}</div></div>`;
  G.vazio = (t, s = '', ic = 'produtos', acao = '') => `<div class="vazio">${G.ico(ic, 40)}<b>${t}</b>${s}${acao ? `<div style="margin-top:14px">${acao}</div>` : ''}</div>`;
  G.iniciais = (n) => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  G.nomeUsuario = (id) => { const u = LX.achar('usuarios', id); return u ? (u.tecnico ? 'Suporte técnico' : u.nome) : '—'; };
  G.equipeVenda = () => (LX.db.usuarios || []).filter((u) => u.ativo !== false && !u.tecnico);
  G.suporte = () => !!usuario && (usuario.tecnico || G.principal());
  G.corAv = (s) => { const c = ['#7E6155', '#5B4A44', '#3D4A5C', '#6B4E71', '#2F5D50', '#7A5230']; let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return c[h % c.length]; };
  G.av = (nome, s = 34) => `<span class="av" style="width:${s}px;height:${s}px;background:${G.corAv(nome)}">${G.iniciais(nome)}</span>`;

  G.modal = function ({ titulo, html, tam = '', botoes = [], aoAbrir }) {
    const c = $('#camada');
    c.innerHTML = `<div class="janela ${tam}"><div class="jc"><h3>${titulo}</h3><button class="icbtn" data-x>${G.ico('x')}</button></div><div class="jb">${html}</div>${botoes.length ? `<div class="jr">${botoes.map((b, i) => `<button class="btn ${b.cls || 'btn-s'}" data-b="${i}">${b.txt}</button>`).join('')}</div>` : ''}</div>`;
    c.classList.add('on'); const j = $('.janela', c);
    $('[data-x]', c).onclick = G.fecharModal;
    botoes.forEach((b, i) => { $(`[data-b="${i}"]`, c).onclick = async () => { if (!b.fn) return G.fecharModal(); try { const r = await b.fn(j); if (r !== false) G.fecharModal(); } catch (e) { G.toast(e.message, 'er'); } }; });
    c.onmousedown = (e) => { if (e.target === c) G.fecharModal(); };
    if (aoAbrir) aoAbrir(j);
    const pri = $('input,select,textarea', j); if (pri && pri.type !== 'file') setTimeout(() => pri.focus(), 50);
    return j;
  };
  const limparId = () => { if (/[?&]id=/.test(location.hash)) history.replaceState(null, '', location.hash.split('?')[0]); };
  G.fecharModal = () => { limparId(); $('#camada').classList.remove('on'); $('#camada').innerHTML = ''; if (G.aplicarPendente) G.aplicarPendente(); };
  G.confirmar = (msg, txt = 'Confirmar', perigo = false) => new Promise((ok) => {
    G.modal({ titulo: 'Confirmação', tam: 'p', html: `<p style="line-height:1.6">${msg}</p>`, botoes: [{ txt: 'Cancelar', fn: () => { ok(false); } }, { txt, cls: perigo ? 'btn-e' : 'btn-p', fn: () => { ok(true); } }] });
  });
  G.pedirTexto = (titulo, rotulo, valor = '') => new Promise((ok) => {
    G.modal({ titulo, tam: 'p', html: `<div class="campo"><label>${rotulo}</label><input id="ptx" value="${esc(valor)}"></div>`, botoes: [{ txt: 'Cancelar', fn: () => ok(null) }, { txt: 'OK', cls: 'btn-p', fn: (j) => ok($('#ptx', j).value) }] });
  });
  G.gaveta = (titulo, html, aoAbrir) => { const g = $('#gaveta'); g.innerHTML = `<div class="jc"><h3 style="font-size:17px">${titulo}</h3><button class="icbtn" onclick="G.fecharGaveta()">${G.ico('x')}</button></div><div class="jb">${html}</div>`; g.classList.add('on'); if (aoAbrir) aoAbrir(g); return g; };
  G.fecharGaveta = () => { limparId(); const on = $('#gaveta').classList.contains('on'); $('#gaveta').classList.remove('on'); if (on && G.aplicarPendente) G.aplicarPendente(); };
  G.lerForm = (el) => {
    if (window.Mascaras) Mascaras.conferir(el);
    const o = {};
    $$('[name]', el).forEach((i) => {
      if (i.type === 'checkbox') { if (i.dataset.multi !== undefined) { o[i.name] = o[i.name] || []; if (i.checked) o[i.name].push(i.value); } else o[i.name] = i.checked; }
      else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; }
      else if (i.type === 'number' || i.dataset.mascara === 'moeda') o[i.name] = i.value === '' ? '' : Number(i.value);
      else o[i.name] = i.value.trim();
    });
    return o;
  };
  G.chipsMulti = (nome, opcoes, sel = []) => `<div class="chips">${opcoes.map((o) => `<label><input type="checkbox" name="${nome}" data-multi value="${esc(o)}" ${sel.includes(o) ? 'checked' : ''}>${esc(o)}</label>`).join('')}</div>`;
  G.opts = (lista, sel, vazio) => (vazio != null ? `<option value="">${vazio}</option>` : '') + lista.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
  G.baixar = (nome, conteudo, tipo = 'text/plain') => { const a = document.createElement('a'); a.href = conteudo.startsWith && conteudo.startsWith('data:') ? conteudo : URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); };
  G.csv = (nome, cab, linhas) => { const e = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; G.baixar(nome, '﻿' + [cab].concat(linhas).map((l) => l.map(e).join(';')).join('\n'), 'text/csv'); };
  G.copiar = (t) => { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => G.toast('Copiado!')).catch(() => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); G.toast('Copiado!'); }); };
  G.filtroTexto = (inp, sel) => { inp.oninput = () => { const t = LX.norm(inp.value); $$(sel).forEach((tr) => { tr.style.display = LX.norm(tr.textContent).includes(t) ? '' : 'none'; }); }; };

  /* gráfico de linha (série única) com tooltip */
  G.grafLinha = function (el, rotulos, valores, fmt = brl, alt = 220) {
    const W = Math.max(320, el.clientWidth || 600), H = alt, pl = 54, pr = 14, pt = 14, pb = 28;
    const max = Math.max(1, ...valores) * 1.15; const n = valores.length;
    const x = (i) => pl + (n <= 1 ? 0 : i * (W - pl - pr) / (n - 1)); const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const pts = valores.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const linhasG = [0, .25, .5, .75, 1].map((f) => { const v = max * f; return `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#EEF0F2"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#8a8f97">${fmt === brl ? 'R$ ' + LX.num(v) : LX.num(v)}</text>`; }).join('');
    const passo = Math.ceil(n / 8);
    const rx = rotulos.map((r, i) => (i % passo === 0 || i === n - 1) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#8a8f97">${esc(r)}</text>` : '').join('');
    const cor = LX.config.marca.cores.escura;
    el.innerHTML = `<div class="graf"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".14"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>${linhasG}${rx}
      <polygon points="${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}" fill="url(#ga)"/><polyline points="${pts}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round"/>
      <line class="cruz" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="#b9bdc4" stroke-dasharray="3 3" opacity="0"/><circle class="pto" r="5" fill="${cor}" stroke="#fff" stroke-width="2" opacity="0"/>
      <rect x="${pl}" y="0" width="${W - pl - pr}" height="${H}" fill="transparent" class="alvo"/></svg><div class="tip"></div></div>`;
    const svg = $('svg', el), tip = $('.tip', el), cz = $('.cruz', el), pto = $('.pto', el);
    $('.alvo', el).onmousemove = (e) => {
      const r = svg.getBoundingClientRect(); const mx = (e.clientX - r.left) * W / r.width;
      const i = Math.max(0, Math.min(n - 1, Math.round((mx - pl) / ((W - pl - pr) / Math.max(1, n - 1)))));
      cz.setAttribute('x1', x(i)); cz.setAttribute('x2', x(i)); cz.setAttribute('opacity', 1); pto.setAttribute('cx', x(i)); pto.setAttribute('cy', y(valores[i])); pto.setAttribute('opacity', 1);
      tip.style.opacity = 1; tip.style.left = (x(i) * r.width / W) + 'px'; tip.style.top = (y(valores[i]) * r.height / H) + 'px'; tip.innerHTML = `<b>${esc(rotulos[i])}</b><br>${fmt(valores[i])}`;
    };
    $('.alvo', el).onmouseleave = () => { tip.style.opacity = 0; cz.setAttribute('opacity', 0); pto.setAttribute('opacity', 0); };
  };
  G.barrasH = (itens, fmt = brl) => { if (!itens.length) return '<p style="color:var(--suave);font-size:13px">Sem dados no período.</p>'; const max = Math.max(...itens.map((i) => i.valor), 1); return itens.map((i) => `<div class="hbar" title="${esc(i.rotulo)}: ${fmt(i.valor)}"><span>${esc(i.rotulo)}</span><div class="tr"><div style="width:${(i.valor / max * 100).toFixed(1)}%"></div></div><span>${fmt(i.valor)}</span></div>`).join(''); };

  /* ---------- sessão ---------- */
  const SESS = 'luxvora_sessao'; const TENT = 'luxvora_tentativas';
  let usuario = null; let ultimoUso = Date.now();
  G.usuario = () => usuario;
  // conta principal: a primeira administradora (quem instalou). Só ela gerencia usuários e senhas.
  G.principalId = () => { const us = LX.db.usuarios || []; const p = us.find((x) => x.principal); if (p) return p.id; const d = us.filter((x) => x.papel === 'dona').sort((a, b) => String(a.criadoEm || '').localeCompare(String(b.criadoEm || '')))[0]; return d ? d.id : null; };
  G.principal = () => !!usuario && usuario.id === G.principalId();
  G.pode = (mod) => { if (!usuario) return false; if (mod === 'usuarios') return G.principal(); return usuario.papel === 'dona' || (usuario.mods || []).includes(mod); };
  G.verTudo = () => !!usuario && (usuario.papel === 'dona' || usuario.verTudo);
  G.meus = (lista, campo = 'vendedoraId') => G.verTudo() ? lista : lista.filter((x) => !x[campo] || x[campo] === usuario.id);
  function lerSessao() { try { return JSON.parse(sessionStorage.getItem(SESS) || localStorage.getItem(SESS) || 'null'); } catch (e) { return null; } }
  function gravarSessao(u, lembrar) { const s = JSON.stringify({ uid: u.id, ts: Date.now() }); sessionStorage.setItem(SESS, s); if (lembrar) localStorage.setItem(SESS, s); }
  G.sair = () => { G.fecharModal(); G.fecharGaveta(); if (usuario) { LX.auditar('Saiu do sistema', usuario.nome); LX.salvar(); } sessionStorage.removeItem(SESS); localStorage.removeItem(SESS); usuario = null; LX.setUsuario(null); location.hash = ''; if (NV()) Nuvem.sair(); telaLogin(); };

  function telaPrimeiroAcesso() {
    $('#raiz').innerHTML = `<div class="login"><div class="lado"><div><div class="lg">${LX.logoHTML('full', 'escuro')}</div><p>Bem-vinda ao sistema de gestão. Vamos criar a conta da administradora — ela terá acesso total e poderá cadastrar a equipe.</p></div></div>
      <div class="form"><div><h2>Primeiro acesso</h2><p class="sub">Crie a conta principal (dona da loja).</p><form id="fPri" class="grid">
        <div class="campo"><label>Nome completo</label><input name="nome" required></div>
        <div class="campo"><label>Usuário de acesso</label><input name="usuario" required placeholder="ex.: dona" autocomplete="username"></div>
        <div class="campo"><label>Senha <small>(mínimo 8 caracteres, com letra e número)</small></label><input name="senha" type="password" required autocomplete="new-password"></div>
        <div class="campo"><label>Repita a senha</label><input name="senha2" type="password" required autocomplete="new-password"></div>
        <div class="erro" id="pErro" style="color:var(--erro);font-size:13px;min-height:18px"></div>
        <button class="btn btn-p" style="height:44px">Criar conta e entrar</button></form></div></div></div>`;
    $('#fPri').onsubmit = (e) => {
      e.preventDefault(); const f = G.lerForm(e.target); const er = (t) => ($('#pErro').textContent = t);
      if (f.nome.length < 3) return er('Informe o nome.'); if (!/^[a-z0-9._-]{3,30}$/i.test(f.usuario)) return er('Usuário: 3 a 30 caracteres, sem espaço.');
      const v = G.validarSenha(f.senha); if (v) return er(v); if (f.senha !== f.senha2) return er('As senhas não conferem.');
      const u = LX.inserir('usuarios', { nome: f.nome, usuario: LX.norm(f.usuario), senha: LX.hashSenha(f.usuario, f.senha), papel: 'dona', mods: LX.TODOS_MODULOS.slice(), verTudo: true, comissao: 0, ativo: true });
      LX.setUsuario(u); LX.auditar('Conta administradora criada', u.nome); LX.salvar(); gravarSessao(u); entrar(u);
    };
  }
  G.validarSenha = (s) => { if (!s || s.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'; if (!/[a-z]/i.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.'; return ''; };
  function telaLogin(msg) {
    $('#raiz').innerHTML = `<div class="login"><div class="lado"><div><div class="lg">${LX.logoHTML('full', 'escuro')}</div><p>Sistema de gestão · acesso restrito à equipe.</p></div></div>
      <div class="form"><div><h2>Entrar</h2><p class="sub">Use seu usuário e senha.</p><form id="fLog" class="grid">
        <div class="campo"><label>Usuário</label><input name="usuario" required autocomplete="username"></div>
        <div class="campo"><label>Senha</label><input name="senha" type="password" required autocomplete="current-password"></div>
        <label class="check"><input type="checkbox" name="lembrar"> Manter conectada neste aparelho</label>
        <div id="lErro" style="color:var(--erro);font-size:13px;min-height:18px">${msg || ''}</div>
        <button class="btn btn-p" style="height:44px">Entrar</button>
        <p style="font-size:12px;color:var(--suave);line-height:1.5">Esqueceu a senha? Peça para a administradora principal redefinir.</p></form></div></div></div>`;
    if (NV()) Nuvem.api('instalado', {}).then((r) => { if (r && r.instalado === false && $('#fLog') && !$('#lInst')) { $('#fLog').insertAdjacentHTML('beforeend', '<button type="button" class="btn btn-g" id="lInst" style="font-size:12.5px">Primeira instalação do sistema</button>'); $('#lInst').onclick = telaInstalacao; } }).catch(() => {});
    $('#fLog').onsubmit = async (e) => {
      e.preventDefault(); const f = G.lerForm(e.target); const er = (t) => ($('#lErro').textContent = t);
      if (NV()) {
        const b = $('#fLog button.btn-p'); b.disabled = true; b.textContent = 'Entrando…'; er('');
        try { await Nuvem.entrar(f.usuario, f.senha, f.lembrar); await entrarNuvem(); } catch (x) { er(x.message); b.disabled = false; b.textContent = 'Entrar'; }
        return;
      }
      const t = JSON.parse(localStorage.getItem(TENT) || '{"n":0,"ate":0}');
      if (t.ate > Date.now()) return er(`Muitas tentativas. Tente novamente em ${Math.ceil((t.ate - Date.now()) / 60000)} min.`);
      const u = LX.db.usuarios.find((x) => x.usuario === LX.norm(f.usuario));
      if (!u || u.senha !== LX.hashSenha(f.usuario, f.senha)) {
        t.n++; if (t.n >= 5) { t.ate = Date.now() + 5 * 60000; t.n = 0; } localStorage.setItem(TENT, JSON.stringify(t));
        LX.auditar('Tentativa de login recusada', f.usuario); LX.salvar(); return er('Usuário ou senha incorretos.');
      }
      if (!u.ativo) return er('Usuário desativado. Fale com a administradora.');
      localStorage.removeItem(TENT); gravarSessao(u, f.lembrar); LX.setUsuario(u); LX.auditar('Entrou no sistema', u.tecnico ? 'Suporte técnico' : u.nome); LX.salvar(); entrar(u);
    };
  }
  async function entrarNuvem() {
    const fu = Nuvem.usuarioAtual(); if (!fu) return telaLogin();
    $('#raiz').innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;color:var(--suave)">Carregando dados da loja…</div>`;
    if (!(await verificacao())) return;
    $('#raiz').innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;color:var(--suave)">Carregando dados da loja…</div>`;
    await Nuvem.carregarGestao();
    const u = LX.achar('usuarios', fu.uid);
    if (!u || !u.ativo) { await Nuvem.sair(); return telaLogin('Este acesso não está ativo. Fale com a administradora.'); }
    LX.auditar('Entrou no sistema', u.tecnico ? 'Suporte técnico' : u.nome); LX.setUsuario(u); LX.salvar(); entrar(u);
    registrarAparelho();
  }
  function idAparelho() { let id = localStorage.getItem('luxvora_aparelho'); if (!id) { const a = new Uint8Array(12); crypto.getRandomValues(a); id = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('luxvora_aparelho', id); } return id; }
  /* ---------- verificação em duas etapas: pede o código 1x por semana em cada aparelho ---------- */
  async function verificacao() {
    const st = await Nuvem.api('mfa.status', { aparelho: idAparelho() });
    if (!st.exigido || st.valido) { if (st.renovar) await Nuvem.usuarioAtual().getIdToken(true); return true; }
    return new Promise((ok) => (st.configurado ? telaCodigo(ok) : telaConfigurarMfa(ok)));
  }
  const casca2 = (titulo, sub, corpo) => `<div class="login"><div class="lado"><div><div class="lg">${LX.logoHTML('full', 'escuro')}</div><p>Verificação em duas etapas: além da senha, um código do seu celular. É pedida só uma vez por semana em cada aparelho.</p></div></div><div class="form"><div><h2>${titulo}</h2><p class="sub">${sub}</p>${corpo}<button type="button" class="btn btn-g" id="mSair" style="margin-top:10px;width:100%">Sair</button></div></div></div>`;
  async function liberado(ok) { await Nuvem.usuarioAtual().getIdToken(true); ok(true); }
  function telaCodigo(ok) {
    $('#raiz').innerHTML = casca2('Código de verificação', 'Abra o app autenticador (Google Authenticator, Microsoft Authenticator…) e digite o código de 6 números da LUXVORA.', `<form id="fMfa" class="grid">
      <div class="campo"><label>Código</label><input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="11" required style="font-size:22px;letter-spacing:.3em;text-align:center"></div>
      <div id="mErro" style="color:var(--erro);font-size:13px;min-height:18px"></div>
      <button class="btn btn-p" style="height:44px">Confirmar</button>
      <p style="font-size:12px;color:var(--suave);line-height:1.5">Perdeu o celular? Digite um dos códigos reserva (formato XXXXX-XXXXX) ou peça para a administradora principal reiniciar sua verificação.</p></form>`);
    $('#mSair').onclick = () => { Nuvem.sair(); telaLogin(); };
    const inp = $('#fMfa [name=codigo]'); inp.focus();
    $('#fMfa').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#fMfa .btn-p'); b.disabled = true; $('#mErro').textContent = '';
      try { const r = await Nuvem.api('mfa.verificar', { codigo: inp.value.trim(), aparelho: idAparelho() }); if (r.restamReservas != null && r.restamReservas < 3) setTimeout(() => G.toast(`Restam ${r.restamReservas} códigos reserva. Peça para reiniciar a verificação e gerar novos.`, 'er'), 1500); await liberado(ok); }
      catch (x) { $('#mErro').textContent = x.message; b.disabled = false; inp.select(); }
    };
  }
  async function telaConfigurarMfa(ok) {
    $('#raiz').innerHTML = casca2('Ative a verificação', 'A administradora pediu mais segurança no seu acesso. Leva 1 minuto:', '<div id="mCorpo" style="color:var(--suave)">Preparando…</div>');
    $('#mSair').onclick = () => { Nuvem.sair(); telaLogin(); };
    let d; try { d = await Nuvem.api('mfa.iniciar', {}); } catch (x) { $('#mCorpo').innerHTML = `<p style="color:var(--erro)">${esc(x.message)}</p>`; return; }
    $('#mCorpo').innerHTML = `<ol style="font-size:13.5px;line-height:1.6;padding-left:18px;margin-bottom:12px"><li>Instale no celular o <b>Google Authenticator</b> ou <b>Microsoft Authenticator</b> (grátis).</li><li>No app, toque em <b>+</b> e leia o QR code abaixo.</li><li>Digite o código de 6 números que aparecer.</li></ol>
      <div id="mQr" style="display:grid;place-items:center;background:#fff;padding:12px;border-radius:12px;margin-bottom:8px"></div>
      <details style="font-size:12.5px;margin-bottom:12px"><summary style="cursor:pointer;color:var(--suave)">Está no celular? Toque para ver a chave e digitar no app</summary><div style="margin-top:6px;word-break:break-all;font-family:monospace;background:var(--fundo2,#f6f1ee);padding:8px;border-radius:8px">${esc(d.segredo.replace(/(.{4})/g, '$1 ').trim())}</div><a class="btn btn-g" style="margin-top:6px;width:100%" href="${esc(d.url)}">Abrir no app autenticador</a></details>
      <form id="fMfa" class="grid"><div class="campo"><label>Código de 6 números</label><input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required style="font-size:22px;letter-spacing:.3em;text-align:center"></div><div id="mErro" style="color:var(--erro);font-size:13px;min-height:18px"></div><button class="btn btn-p" style="height:44px">Ativar</button></form>`;
    try { new QRCode($('#mQr'), { text: d.url, width: 180, height: 180 }); } catch (e) { $('#mQr').style.display = 'none'; const dt = $('#mCorpo details'); if (dt) dt.open = true; }
    $('#fMfa').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#fMfa .btn-p'); b.disabled = true; $('#mErro').textContent = '';
      try {
        const r = await Nuvem.api('mfa.ativar', { codigo: $('#fMfa [name=codigo]').value.trim(), aparelho: idAparelho() });
        $('#mCorpo').innerHTML = `<p class="info-t" style="margin-bottom:10px">Pronto! Guarde estes <b>códigos reserva</b> (tire um print ou anote). Cada um funciona uma vez, se você perder o celular.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-family:monospace;font-size:15px;background:var(--fundo2,#f6f1ee);padding:12px;border-radius:10px;margin-bottom:10px">${r.reservas.map((c) => `<span>${esc(c)}</span>`).join('')}</div><button class="btn btn-g" id="mCop" style="width:100%;margin-bottom:8px">Copiar códigos</button><button class="btn btn-p" id="mOk" style="width:100%;height:44px">Já guardei, continuar</button>`;
        $('#mCop').onclick = () => G.copiar(r.reservas.join('\n'));
        $('#mOk').onclick = async () => { $('#mOk').disabled = true; await liberado(ok); };
      } catch (x) { $('#mErro').textContent = x.message; b.disabled = false; }
    };
  }
  function registrarAparelho() {
    const id = idAparelho();
    const ua = navigator.userAgent; const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
    const so = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'outro';
    Nuvem.api('acesso', { aparelho: id, desc: nav + ' · ' + so }).catch(() => {});
  }
  function telaInstalacao() {
    $('#raiz').innerHTML = `<div class="login"><div class="lado"><div><div class="lg">${LX.logoHTML('full', 'escuro')}</div><p>Instalação na nuvem: cria a conta da administradora. Só funciona uma vez e exige a chave de instalação cadastrada no Netlify.</p></div></div>
      <div class="form"><div><h2>Primeira instalação</h2><p class="sub">Conta principal (dona da loja).</p><form id="fIns" class="grid">
        <div class="campo"><label>Chave de instalação <small>(variável CHAVE_INSTALACAO do Netlify)</small></label><input name="chave" type="password" required autocomplete="off"></div>
        <div class="campo"><label>Nome da loja</label><input name="nomeLoja" value="${esc(LX.config.marca.nome)}"></div>
        <div class="campo"><label>Seu nome completo</label><input name="nome" required></div>
        <div class="campo"><label>Usuário de acesso</label><input name="usuario" required placeholder="ex.: admin" autocomplete="username"></div>
        <div class="campo"><label>Senha <small>(mínimo 8, com letras e números)</small></label><input name="senha" type="password" required autocomplete="new-password"></div>
        <div class="campo"><label>Repita a senha</label><input name="senha2" type="password" required autocomplete="new-password"></div>
        <div id="iErro" style="color:var(--erro);font-size:13px;min-height:18px"></div>
        <button class="btn btn-p" style="height:44px">Instalar e entrar</button><button type="button" class="btn btn-g" id="iVolta">Voltar ao login</button></form></div></div></div>`;
    $('#iVolta').onclick = () => telaLogin();
    $('#fIns').onsubmit = async (e) => {
      e.preventDefault(); const f = G.lerForm(e.target); const er = (t) => ($('#iErro').textContent = t);
      const v = G.validarSenha(f.senha); if (v) return er(v); if (f.senha !== f.senha2) return er('As senhas não conferem.');
      const b = $('#fIns .btn-p'); b.disabled = true; b.textContent = 'Instalando…';
      try { const r = await Nuvem.api('instalar', f); await Nuvem.entrar(r.usuario, f.senha, false); await entrarNuvem(); } catch (x) { er(x.message); b.disabled = false; b.textContent = 'Instalar e entrar'; }
    };
  }
  function entrar(u) {
    usuario = u; LX.setUsuario(u); ultimoUso = Date.now();
    const exp = LX.expirarPendentes(); if (exp) setTimeout(() => G.toast(exp + ' pedido(s) Pix sem pagamento foram cancelados e o estoque liberado', 'er'), 800);
    montar(); if (u.trocarSenha) setTimeout(() => G.trocarSenha(true), 400);
  }

  /* ---------- casca ---------- */
  function montar() {
    const m = LX.config.marca;
    const nav = LX.MODULOS.filter((g) => !g.menuUsuario).map((g) => { const its = g.itens.filter(([id]) => G.pode(id) && G.telas[id]); if (!its.length) return ''; const aberto = menuEstado()[g.grupo] === true; return `<div class="grupo-b ${aberto ? 'aberto' : ''}" data-grupo="${esc(g.grupo)}"><button class="grupo">${g.grupo}<span class="n-g" style="display:none"></span>${G.ico('seta', 14)}</button><div class="grupo-itens"><div>` + its.map(([id, nome]) => `<a class="item" href="#/${id}" data-mod="${id}">${G.ico(id)}<span>${nome}</span><span class="n" data-badge="${id}" style="display:none"></span></a>`).join('') + '</div></div></div>'; }).join('');
    const adm = (LX.MODULOS.find((g) => g.menuUsuario) || { itens: [] }).itens.filter(([id]) => G.pode(id) && G.telas[id]);
    $('#raiz').innerHTML = `<div class="app"><aside class="side" id="side"><div class="topo-s"><div class="lg">${LX.logoHTML('full', 'escuro')}</div><div class="loja">SISTEMA DE GESTÃO</div></div><nav>${nav}</nav><div class="rod">${NV() ? '<span id="aoVivo" class="ao-vivo" title="Os dados atualizam sozinhos em todos os aparelhos"><i></i>ao vivo</span> · ' : ''}v${LX.VERSAO} · ${NV() ? 'nuvem segura' : 'modo local'}</div></aside>
      <div class="principal"><header class="barra"><button class="icbtn menu-mob-btn" onclick="G.$('#side').classList.toggle('on')">${G.ico('menu')}</button><div><div class="migalha" id="migalha"></div><h1 id="tituloTela"></h1></div>
        <div class="dir"><a class="icbtn" href="index.html" target="_blank" title="Abrir vitrine">${G.ico('loja')}</a><button class="icbtn" id="bNotif" title="Avisos">${G.ico('sino')}<span class="n" id="nNotif" style="display:none"></span></button>
        <button class="usuario-btn" id="bUser">${G.av(usuario.nome)}<span class="nm"><b>${esc(usuario.nome.split(' ')[0])}</b><small>${usuario.tecnico ? 'Suporte técnico' : esc((LX.PAPEIS[usuario.papel] || {}).nome || usuario.papel)}</small></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></button></div>
        <div class="notif" id="notif"></div>
        <div class="menu-u" id="menuU"><div class="cab"><b>${esc(usuario.nome)}</b><br><small>@${esc(usuario.usuario)} · ${usuario.tecnico ? 'Suporte técnico' : esc((LX.PAPEIS[usuario.papel] || {}).nome || '')}</small></div>
          <button onclick="G.meuPerfil()">${G.ico('usuarios', 16)} Minha conta e senha</button>
          ${adm.length ? `<hr><small style="display:block;padding:4px 12px;color:var(--suave);font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:700">Administração</small>${adm.map(([id, n]) => `<a href="#/${id}">${G.ico(id, 16)} ${n === 'Configurações' ? 'Configurações da loja' : n}</a>`).join('')}` : ''}<hr><button onclick="G.sair()" style="color:var(--erro)">${G.ico('sair', 16)} Sair</button></div>
      </header><main class="conteudo" id="conteudo"></main></div></div>`;
    $('#bUser').onclick = (e) => { e.stopPropagation(); $('#notif').classList.remove('on'); $('#menuU').classList.toggle('on'); };
    $('#bNotif').onclick = (e) => { e.stopPropagation(); $('#menuU').classList.remove('on'); renderNotif(); $('#notif').classList.toggle('on'); };
    $$('.grupo-b > .grupo').forEach((b) => b.onclick = () => { const g = b.parentElement; g.classList.toggle('aberto'); const st = menuEstado(); st[g.dataset.grupo] = g.classList.contains('aberto'); localStorage.setItem('luxvora_menu', JSON.stringify(st)); });
    $$('.menu-u a').forEach((a) => a.addEventListener('click', () => $('#menuU').classList.remove('on')));
    document.onclick = (e) => { if ($('#side') && $('#side').classList.contains('on') && !e.target.closest('#side,.menu-mob-btn')) $('#side').classList.remove('on'); if (!e.target.closest('#menuU,#notif')) { $('#menuU') && $('#menuU').classList.remove('on'); $('#notif') && $('#notif').classList.remove('on'); } };
    LX.aplicarMarca(); rota(); badges();
  }
  function menuEstado() { try { return JSON.parse(localStorage.getItem('luxvora_menu') || '{}'); } catch (e) { return {}; } }
  function avisos() {
    const a = []; const ps = G.meus(LX.db.pedidos);
    ps.filter((p) => p.status !== 'cancelado' && p.origem === 'site' && p.pagamento.status === 'pendente').forEach((p) => a.push({ ic: '⏳', t: `Venda #${p.numero} aguardando Pix`, s: p.cliente.nome + ' · ' + brl(p.total), ir: '#/pedidos?id=' + p.id }));
    if (G.entregasPendentes) G.entregasPendentes().filter((p) => ['novo', 'confirmado', 'agendado'].includes(p.status)).forEach((p) => a.push({ ic: '🛍️', t: `Venda #${p.numero} — separar para ${p.entrega.tipo === 'visita' ? 'entrega' : 'retirada'}`, s: p.cliente.nome + (p.entrega.data ? ' · ' + LX.dataBR(p.entrega.data) + ' ' + (p.entrega.hora || '') : ''), ir: '#/entregas' }));
    G.meus(LX.db.agenda).filter((e) => e.status === 'solicitado' || (e.status === 'agendado' && !e.vendedoraId)).forEach((e) => a.push({ ic: '📅', t: e.status === 'solicitado' ? 'Visita solicitada — definir horário' : 'Visita sem consultora definida', s: e.cliente + ' · ' + LX.dataBR(e.data) + ' ' + e.hora, ir: '#/agenda' }));
    if (G.pode('estoque')) LX.produtosAtivos().filter((p) => (p.estoque || 0) <= (p.estoqueMinimo ?? LX.config.regras.estoqueMinimo)).slice(0, 8).forEach((p) => a.push({ ic: '📦', t: 'Estoque baixo: ' + p.nome, s: 'Saldo ' + (p.estoque || 0), ir: '#/estoque' }));
    if (G.pode('financeiro')) LX.db.lancamentos.filter((l) => l.status === 'pendente' && (l.vencimento || l.data) <= LX.addDias(LX.hojeISO(), 3)).forEach((l) => a.push({ ic: l.tipo === 'despesa' ? '💸' : '💰', t: (l.tipo === 'despesa' ? 'Conta a pagar: ' : 'A receber: ') + l.descricao, s: brl(l.valor) + ' · vence ' + LX.dataBR(l.vencimento || l.data), ir: '#/financeiro' }));
    if (usuario.papel === 'dona') (LX.db.alertas || []).filter((x) => !x.lido).forEach((x) => a.push(x.tipo === 'pix' ? { ic: '⚠️', t: 'Pix do site fora do ar', s: x.desc || '', ir: '#/config', alerta: x.id } : x.tipo === 'conciliacao' ? { ic: '🔄', t: 'Conciliação Mercado Pago', s: (x.desc || '') + ' · ' + LX.dataHoraBR(x.ts), ir: '#/caixa', alerta: x.id } : { ic: '🔐', t: `${x.usuario} entrou de um aparelho novo`, s: (x.desc || '') + ' · ' + LX.dataHoraBR(x.ts), ir: '#/usuarios', alerta: x.id }));
    if (G.alertasFiscais) { try { G.alertasFiscais().forEach((x) => a.push(x)); } catch (e) { console.warn(e); } }
    if (G.pode('pedidos') && G.sacolasAbertas) { const n = G.sacolasAbertas().filter((x) => !x.contatadoEm && Date.now() - new Date(x.atualizadoEm).getTime() > 30 * 60000 && Date.now() - new Date(x.atualizadoEm).getTime() < 3 * 864e5).length; if (n) a.push({ ic: '🛍️', t: `${n} cliente(s) com peças na sacola sem finalizar`, s: 'Chame no WhatsApp — às vezes ficou só uma dúvida', ir: '#/pedidos' }); }
    if (G.pode('avaliacoes')) { const n = (LX.db.avaliacoes || []).filter((v) => v.status === 'pendente').length; if (n) a.push({ ic: '⭐', t: `${n} avaliação(ões) de cliente para aprovar`, s: 'Aparecem na vitrine depois que você aprova', ir: '#/avaliacoes' }); }
    if ((G.pode('caixa')) && new Date().getHours() >= 18 && !(LX.db.fechamentos || []).some((f) => f.data === LX.hojeISO()) && LX.db.pedidos.some((p) => p.pagamento.status === 'aprovado' && LX.hojeISO(new Date(p.pagamento.pagoEm || p.criadoEm)) === LX.hojeISO())) a.push({ ic: '🧮', t: 'Caixa de hoje ainda não foi fechado', s: 'Confira o dinheiro e feche o dia', ir: '#/caixa' });
    const esperando = {}; (LX.db.avisos || []).filter((v) => v.status === 'aguardando').forEach((v) => { const p = LX.achar('produtos', v.produtoId); if (p && p.estoque > 0) esperando[p.id] = (esperando[p.id] || 0) + 1; });
    Object.entries(esperando).forEach(([id, n]) => { const p = LX.achar('produtos', id); a.push({ ic: '💌', t: `${n} cliente(s) esperando "${p.nome}" — já chegou!`, s: 'Avise pelo WhatsApp na Central de Ações', ir: '#/acoes' }); });
    if (G.pode('compras')) LX.db.lancamentos.filter((l) => l.aDefinir && l.status !== 'pago').forEach((l) => a.push({ ic: '🧾', t: 'Defina como foi paga: ' + l.descricao.replace(' · pagamento a definir', ''), s: brl(l.valor), ir: '#/compras?id=' + l.compraId }));
    return a;
  }
  function renderNotif() { const a = avisos(); $('#notif').innerHTML = a.length ? a.map((x) => `<div class="it" onclick="${x.alerta ? `G.alertaLido('${x.alerta}');` : ''}location.hash='${x.ir}'"><span style="font-size:18px">${x.ic}</span><div><b style="font-size:13.5px">${esc(x.t)}</b><br><small style="color:var(--suave)">${esc(x.s)}</small></div></div>`).join('') : '<div style="padding:24px;text-align:center;color:var(--suave)">Tudo em dia ✨</div>'; }
  G.alertaLido = (id) => { const x = (LX.db.alertas || []).find((y) => y.id === id); if (x) { x.lido = true; LX.salvar(); } };
  function badges() {
    if (!usuario || !$('#nNotif')) return;
    const n = avisos().length; const b = $('#nNotif'); b.textContent = n; b.style.display = n ? '' : 'none';
    const set = (id, v) => { const el = $(`[data-badge="${id}"]`); if (el) { el.textContent = v; el.style.display = v ? '' : 'none'; } };
    const ps = G.meus(LX.db.pedidos);
    set('pedidos', ps.filter((p) => p.status !== 'cancelado' && p.origem === 'site' && p.pagamento.status === 'pendente').length);
    if (G.entregasPendentes) set('entregas', G.entregasPendentes().length);
    set('agenda', G.meus(LX.db.agenda).filter((e) => e.status === 'solicitado').length);
    if (G.telas.acoes && G.telas.acoes.contar) set('acoes', G.telas.acoes.contar());
    $$('.grupo-b').forEach((g) => { const t = $$('[data-badge]', g).reduce((s, el) => s + (el.style.display === 'none' ? 0 : Number(el.textContent) || 0), 0); const n = $('.n-g', g); n.textContent = t; n.style.display = t ? '' : 'none'; });
  }
  G.badges = badges;
  let telaAtual = null;
  function rota() {
    if (!usuario) return;
    const [caminho, qs] = (location.hash.replace(/^#\/?/, '') || '').split('?');
    let id = caminho || '';
    if (!id || !G.telas[id] || !G.pode(id)) { const prim = LX.TODOS_MODULOS.find((m) => G.pode(m) && G.telas[m]); if (id && G.telas[id] && !G.pode(id)) G.toast('Você não tem acesso a esta tela', 'er'); id = prim; if (location.hash !== '#/' + id) { history.replaceState(null, '', '#/' + id); } }
    telaAtual = id; const params = Object.fromEntries(new URLSearchParams(qs || ''));
    $$('.side a.item').forEach((a) => a.classList.toggle('on', a.dataset.mod === id));
    const ativo = $(`.side a.item[data-mod="${id}"]`); const ge = menuEstado(); $$('.grupo-b').forEach((g) => g.classList.toggle('aberto', ge[g.dataset.grupo] === true || (ativo && g.contains(ativo))));
    const grupo = LX.MODULOS.find((g) => g.itens.some((i) => i[0] === id)); const nome = grupo.itens.find((i) => i[0] === id)[1];
    $('#migalha').textContent = grupo.grupo; $('#tituloTela').textContent = nome; document.title = nome + ' · ' + LX.config.marca.nome;
    $('#side').classList.remove('on'); G.fecharGaveta();
    const el = $('#conteudo'); el.innerHTML = '';
    try { G.telas[id].render(el, params); } catch (e) { console.error(e); el.innerHTML = `<div class="aviso-t">Erro ao abrir a tela: ${esc(e.message)}</div>`; }
    badges();
  }
  G.recarregar = () => { const y = scrollY; rota(); scrollTo(0, y); };
  G.ir = (h) => { if (location.hash === h) G.recarregar(); else location.hash = h; };
  addEventListener('hashchange', rota);
  /* ---------- atualização automática: dados chegam ao vivo; a tela redesenha sem atrapalhar quem está digitando ---------- */
  let pendente = false;
  const ocupado = () => { if ($('#camada') && $('#camada').classList.contains('on')) return true; if ($('#gaveta') && $('#gaveta').classList.contains('on')) return true; const a = document.activeElement; return !!(a && a.closest && a.closest('#conteudo') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  function atualizarTela() { if (!usuario || !$('#conteudo')) return; if (ocupado()) { pendente = true; return; } pendente = false; G.recarregar(); const v = $('#aoVivo'); if (v) { v.classList.add('pisca'); setTimeout(() => v.classList.remove('pisca'), 900); } }
  G.aplicarPendente = () => { if (pendente) setTimeout(atualizarTela, 60); };
  LX.aoMudar((externo) => { badges(); if (externo && usuario) { const u = LX.achar('usuarios', usuario.id); if (!u || !u.ativo) return G.sair(); usuario = u; atualizarTela(); } });
  document.addEventListener('focusout', () => setTimeout(() => { if (pendente && !ocupado()) atualizarTela(); }, 250));
  setInterval(() => { if (!usuario || document.hidden) return; const exp = LX.expirarPendentes && LX.expirarPendentes(); badges(); if (exp || ['dashboard', 'caixa', 'entregas', 'agenda', 'pedidos'].includes(telaAtual)) atualizarTela(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden || !usuario) return; if (NV() && Nuvem.usuarioAtual()) Nuvem.usuarioAtual().getIdToken().catch(() => {}); badges(); atualizarTela(); });
  ['click', 'keydown', 'mousemove'].forEach((ev) => addEventListener(ev, () => (ultimoUso = Date.now()), { passive: true }));
  setInterval(() => { if (usuario && Date.now() - ultimoUso > 30 * 60000) { G.sair(); telaLogin('Sessão encerrada por inatividade (30 min).'); } }, 30000);

  G.trocarSenha = (obrigatorio) => {
    G.modal({ titulo: obrigatorio ? 'Defina uma nova senha' : 'Alterar senha', tam: 'p', html: `${obrigatorio ? '<p class="info-t" style="margin-bottom:12px">Sua senha foi definida pela administradora. Crie uma senha pessoal para continuar.</p>' : ''}<div class="grid">${obrigatorio ? '' : '<div class="campo"><label>Senha atual</label><input type="password" name="atual"></div>'}<div class="campo"><label>Nova senha</label><input type="password" name="nova"></div><div class="campo"><label>Repita a nova senha</label><input type="password" name="nova2"></div></div>`,
      botoes: [obrigatorio ? null : { txt: 'Cancelar' }, { txt: 'Salvar senha', cls: 'btn-p', fn: async (j) => { const f = G.lerForm(j);
        if (NV()) { const v = G.validarSenha(f.nova); if (v) throw new Error(v); if (f.nova !== f.nova2) throw new Error('As senhas não conferem'); const fu = Nuvem.usuarioAtual();
          if (!obrigatorio) { try { await fu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(fu.email, f.atual)); } catch (x) { throw new Error('Senha atual incorreta'); } }
          try { await fu.updatePassword(f.nova); } catch (x) { throw new Error(x.code === 'auth/requires-recent-login' ? 'Por segurança, saia e entre de novo antes de trocar a senha.' : 'Não foi possível trocar a senha.'); }
          await Nuvem.api('perfil', { senhaTrocada: true }); LX.auditar('Senha alterada', usuario.nome); LX.salvar(); G.toast('Senha alterada'); return; }
        if (!obrigatorio && LX.hashSenha(usuario.usuario, f.atual) !== usuario.senha) throw new Error('Senha atual incorreta'); const v = G.validarSenha(f.nova); if (v) throw new Error(v); if (f.nova !== f.nova2) throw new Error('As senhas não conferem'); LX.atualizar('usuarios', usuario.id, { senha: LX.hashSenha(usuario.usuario, f.nova), trocarSenha: false }); LX.auditar('Senha alterada', usuario.nome); LX.salvar(); G.toast('Senha alterada'); } }].filter(Boolean) });
  };
  G.meuPerfil = () => {
    const u = usuario; const p = LX.PAPEIS[u.papel] || {};
    G.modal({ titulo: 'Minha conta', tam: 'p', html: `<div class="linha" style="margin-bottom:16px">${G.av(u.nome, 54)}<div><b style="font-size:17px">${esc(u.nome)}</b><br><small style="color:var(--suave)">@${esc(u.usuario)} · ${esc(p.nome || u.papel)}</small></div></div><div class="grid"><div class="campo"><label>Nome de exibição</label><input name="nome" value="${esc(u.nome)}"></div><div class="campo"><label>WhatsApp</label><input name="whatsapp" value="${esc(u.whatsapp || '')}"></div></div><p style="font-size:12.5px;color:var(--suave);margin-top:12px">Comissão: ${u.comissao || 0}% · Telas liberadas: ${u.papel === 'dona' ? 'todas' : (u.mods || []).length}</p>`,
      botoes: [{ txt: 'Alterar senha', fn: () => setTimeout(() => G.trocarSenha(), 50) }, { txt: 'Fechar' }, { txt: 'Salvar', cls: 'btn-p', fn: async (j) => { const f = G.lerForm(j); if (f.nome.length < 3) throw new Error('Nome muito curto'); if (NV()) { await Nuvem.api('perfil', f); Object.assign(usuario, f); } else usuario = LX.atualizar('usuarios', u.id, f); montar(); G.toast('Perfil atualizado'); } }] });
  };

  /* tabelas viram cartões no celular: cada célula ganha o nome da coluna */
  function rotularTabelas() { $$('table.tbl').forEach((t) => { const hs = $$('thead th', t).map((th) => th.textContent.trim()); if (!hs.length) return; t.classList.add('cartoes'); $$('tbody tr', t).forEach((tr) => { let i = 0; [...tr.children].forEach((td) => { if (!td.hasAttribute('data-r')) td.setAttribute('data-r', td.colSpan > 1 ? '' : (hs[i] || '')); i += td.colSpan || 1; }); }); }); }
  /* explicações discretas: textos de ajuda viram um ⓘ que abre ao tocar (as telas ficam limpas) */
  G.i = (txt) => `<button type="button" class="ii" aria-label="Explicação" data-tip="${esc(txt)}">i</button>`;
  function recolherAjudas() {
    $$('p.ajuda, span.ajuda, small.ajuda, div.ajuda, .info-t.dica, .aviso-t.dica').forEach((el) => {
      if (el.dataset.ii || !el.textContent.trim()) return; el.dataset.ii = '1';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ii'; b.textContent = 'i'; b.setAttribute('aria-label', 'Explicação'); b.dataset.html = el.innerHTML;
      el.replaceWith(b);
    });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.ii'); const ab = $('#iiPop');
    if (!b) { if (ab && !e.target.closest('#iiPop')) ab.remove(); return; }
    e.preventDefault(); e.stopPropagation(); if (ab) { const mesmo = ab._dono === b; ab.remove(); if (mesmo) return; }
    const pop = document.createElement('div'); pop.id = 'iiPop'; pop.className = 'ii-pop'; pop._dono = b;
    if (b.dataset.html) pop.innerHTML = b.dataset.html; else pop.textContent = b.dataset.tip || '';
    document.body.appendChild(pop); const r = b.getBoundingClientRect(); const w = Math.min(320, innerWidth - 24); pop.style.width = w + 'px';
    pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
    const h = pop.offsetHeight; pop.style.top = (r.bottom + 8 + h > innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 8) + scrollY + 'px';
  }, true);
  addEventListener('scroll', () => { const ab = $('#iiPop'); if (ab) ab.remove(); }, { passive: true, capture: true });
  let rotT = 0; new MutationObserver(() => { cancelAnimationFrame(rotT); rotT = requestAnimationFrame(() => { rotularTabelas(); recolherAjudas(); }); }).observe(document.body, { childList: true, subtree: true });
  G.iniciar = function () {
    LX.aplicarMarca();
    if (NV()) { const off = Nuvem.aoAutenticar((fu) => { off(); if (fu) entrarNuvem().catch((e) => { console.error(e); telaLogin('Não foi possível carregar os dados. Tente novamente.'); }); else telaLogin(); }); return; }
    if (!LX.db.usuarios.length) return telaPrimeiroAcesso();
    const s = lerSessao(); const u = s && LX.achar('usuarios', s.uid);
    if (u && u.ativo) { gravarSessao(u, !!localStorage.getItem(SESS)); entrar(u); } else telaLogin();
  };
})();
