/* =========================================================================
   LUXVORA — Vitrine (site das clientes)
   ========================================================================= */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { esc, brl } = LX;
  const ICO_FECHAR = '<svg width="18" height="18" stroke="currentColor" stroke-width="1.6"><path d="M4 4l10 10M14 4L4 14"/></svg>';
  const ICO_CORACAO = '<svg width="18" height="18" viewBox="0 0 21 21" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10.5 18s-7-4.3-7-9.4A3.9 3.9 0 0 1 10.5 6a3.9 3.9 0 0 1 7 2.6c0 5.1-7 9.4-7 9.4z"/></svg>';

  /* ---------- estado local da cliente ---------- */
  const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
  let sacola = ls.get('luxvora_sacola', []);       // [{produtoId,qtd,tamanho}]
  let desejos = ls.get('luxvora_desejos', []);     // [produtoId]
  let filtro = { cat: '', busca: '', ocasiao: '', estilo: '', preco: '', ordem: 'destaque' };
  const contaOk = () => !!(window.Nuvem && Nuvem.ativa && Nuvem.conta && Nuvem.conta.logada() && Nuvem.conta.perfil && Nuvem.conta.perfil.cadastro);
  let tSac = 0;
  const salvarSacola = () => { ls.set('luxvora_sacola', sacola); contadores(); if (contaOk()) { clearTimeout(tSac); tSac = setTimeout(() => Nuvem.api('sacola.salvar', { itens: sacola }).catch(() => {}), 600); } };
  const salvarDesejos = () => { ls.set('luxvora_desejos', desejos); contadores(); };

  function contadores() {
    const n = sacola.reduce((s, i) => s + i.qtd, 0);
    $('#bSacola').textContent = n || ''; $('#bSacola').dataset.n = n;
    $('#bDesejos').textContent = desejos.length || ''; $('#bDesejos').dataset.n = desejos.length;
  }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
  const cfg = () => LX.config;
  const foneOk = (f) => (window.Mascaras ? Mascaras.foneValido(f) : LX.soDigitos(f).length >= 10);
  const NV = () => !!(window.Nuvem && Nuvem.ativa);
  const cartaoMP = () => NV() && !!Nuvem.mpPublicKey && !!window.MercadoPago;
  // a vitrine não promete "sem juros": isso depende de cada compra e é mostrado no pagamento
  const parcelaTxt = (preco) => {
    const p = cfg().pagamento; if (!p.cartao) return '';
    const pc = cfg().parcelamento || {}; const n = Math.min(Number(pc.max) || 12, Math.floor(preco / Math.max(1, Number(pc.parcelaMinima) || p.parcelaMinima || 40)));
    if (n < 2) return 'ou no Pix';
    return `ou em até ${n}x no cartão`;
  };

  const garantiaTxt = () => { const d = Number(cfg().regras.garantiaDias) || 0; return d >= 60 && d % 30 === 0 ? (d / 30) + ' meses' : d + ' dias'; };
  /* ---------- textos dinâmicos ---------- */
  function textos() {
    const m = cfg().marca;
    const frases = [cfg().vitrine.aviso, 'Retirada em ' + (m.cidade || 'Sinop'), 'Pix com aprovação na hora', `Cartão em até ${(cfg().parcelamento || {}).max || 12}x`, 'Garantia de ' + garantiaTxt()];
    const f = frases.map((t) => `<span>${esc(t)}</span>`).join('');
    $('#avisoFaixa').innerHTML = f + f;
    $('#colecaoNome').textContent = cfg().vitrine.colecaoDestaque || 'Coleção';
    const wa = m.whatsapp ? LX.waLink(m.whatsapp, 'Olá! Vim pelo site da ' + m.nome + ' ✨') : '#';
    $('#waFlut').href = wa; $('#rodWa').href = wa; $('#waFlut').style.display = m.whatsapp ? '' : 'none';
    $('#rodInsta').href = m.instagram ? 'https://instagram.com/' + m.instagram.replace('@', '') : '#';
    $('#rodCidade').textContent = m.cidade || '';
    $('#ano').textContent = new Date().getFullYear();
    document.title = m.nome + ' · ' + m.slogan;
    const faq = [
      ['O que é Prata 925?', 'É a chamada prata de lei: 92,5% de prata pura e 7,5% de outros metais (normalmente cobre), que dão resistência à peça. É o padrão da joalheria fina em prata — e toda peça vendida recebe um certificado digital de autenticidade.'],
      ['A prata escurece? Como cuidar?', 'A prata pode escurecer com o tempo pelo contato com suor, perfume, cremes e cloro — é uma reação natural e reversível. Guarde as peças separadas e secas, evite piscina e produtos químicos, e limpe com flanela própria para prata. Se precisar, nossa equipe orienta a limpeza.'],
      ['Como descubro o tamanho do meu anel?', 'Use o nosso medidor de aro: você calibra a tela com um cartão e coloca um anel seu sobre o círculo. Em segundos aparece o número do aro.'],
      ['Como recebo meu pedido?', `Por enquanto atendemos ${m.cidade || 'Sinop'}: você pode retirar no horário agendado ou receber uma consultora em casa, que leva o seu pedido até você.`],
      ['Quais as formas de pagamento?', `Pix com aprovação imediata ou cartão de crédito em até ${(cfg().parcelamento || {}).max || 12}x. Na hora de pagar você vê em quantas vezes sai sem juros naquela compra (depende do valor) e o valor exato das parcelas com juros. Tudo processado pelo Mercado Pago — os dados do seu cartão não ficam salvos com a gente.`],
      ['As peças têm garantia?', `Sim. Garantia de ${garantiaTxt()} contra defeitos de fabricação, registrada no certificado digital da sua peça.`]
    ];
    $('#faq').innerHTML = faq.map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`).join('');
    const sOc = $('#fOcasiao'); if (sOc.options.length === 1) LX.OCASIOES.forEach((o) => sOc.add(new Option(o, o)));
    const sEs = $('#fEstilo'); if (sEs.options.length === 1) LX.ESTILOS.forEach((o) => sEs.add(new Option(o, o)));
    renderChipsFiltro();
  }

  /* ---------- catálogo ---------- */
  function categoriasComProduto() { const set = new Set(LX.produtosAtivos().map((p) => p.categoria)); return cfg().categorias.filter((c) => set.has(c)); }
  function renderCats() {
    const cats = categoriasComProduto();
    const barra = $('#cats');
    if (!LX.produtosAtivos().length) { barra.innerHTML = ''; barra.style.display = 'none'; return; }
    barra.style.display = '';
    const promo = LX.produtosAtivos().some((p) => LX.precoAtual(p) < Number(p.preco));
    const itens = [['', 'Todas']].concat(cats.map((c) => [c, c]));
    if (LX.produtosAtivos().some((p) => p.novidade)) itens.push(['@novidades', 'Novidades']);
    if (promo) itens.push(['@promo', 'Promoções']);
    barra.innerHTML = itens.map(([v, n]) => `<button class="${filtro.cat === v ? 'ativo' : ''}" data-cat="${esc(v)}">${esc(n)}</button>`).join('') + `<button class="presente-c" data-presente>✦ Presentes</button>`;
    $$('#cats [data-cat]').forEach((b) => b.onclick = () => { filtro.cat = b.dataset.cat; renderCats(); renderGrade(); irParaColecao(); });
    $('#cats [data-presente]').onclick = () => Vora.abrir('presente');
    const at = $('#cats .ativo'); if (at) { const l = at.offsetLeft - barra.clientWidth / 2 + at.clientWidth / 2; barra.scrollTo({ left: Math.max(0, l), behavior: 'smooth' }); }
  }
  function irParaColecao() {
    const alvo = $('#colecao'); const topo = $('#topo').getBoundingClientRect().height;
    const y = alvo.getBoundingClientRect().top + scrollY - topo + 4;
    if (Math.abs(scrollY - y) > 8) scrollTo({ top: y, behavior: 'smooth' });
  }
  const ROT_PRECO = { '0-100': 'Até R$ 100', '100-200': 'R$ 100 a 200', '200-400': 'R$ 200 a 400', '400-99999': 'Acima de R$ 400' };
  function renderChipsFiltro() {
    const op = { ocasiao: LX.OCASIOES.map((o) => [o, o]), estilo: LX.ESTILOS.map((o) => [o, o]), preco: Object.entries(ROT_PRECO) };
    $$('.f-chips').forEach((box) => {
      const k = box.dataset.f;
      box.innerHTML = op[k].map(([v, n]) => `<button data-v="${esc(v)}" class="${filtro[k] === v ? 'on' : ''}">${esc(n)}</button>`).join('');
      $$('button', box).forEach((b) => b.onclick = () => { filtro[k] = filtro[k] === b.dataset.v ? '' : b.dataset.v; const sel = $('#f' + k[0].toUpperCase() + k.slice(1)); if (sel) sel.value = filtro[k]; renderChipsFiltro(); renderGrade(); });
    });
  }
  function filtrar() {
    let ps = LX.produtosAtivos();
    if (!cfg().vitrine.mostrarEsgotados) ps = ps.filter((p) => p.estoque > 0);
    if (filtro.cat === '@novidades') ps = ps.filter((p) => p.novidade);
    else if (filtro.cat === '@promo') ps = ps.filter((p) => LX.precoAtual(p) < Number(p.preco));
    else if (filtro.cat) ps = ps.filter((p) => p.categoria === filtro.cat);
    if (filtro.busca) { const t = LX.norm(filtro.busca).split(/\s+/); ps = ps.filter((p) => { const h = LX.norm([p.nome, p.categoria, p.descricao, (p.estilos || []).join(' '), (p.ocasioes || []).join(' ')].join(' ')); return t.every((x) => h.includes(x)); }); }
    if (filtro.ocasiao) ps = ps.filter((p) => (p.ocasioes || []).includes(filtro.ocasiao));
    if (filtro.estilo) ps = ps.filter((p) => (p.estilos || []).includes(filtro.estilo));
    if (filtro.preco) { const [a, b] = filtro.preco.split('-').map(Number); ps = ps.filter((p) => { const v = LX.precoAtual(p); return v >= a && v <= b; }); }
    const o = filtro.ordem;
    ps.sort((a, b) => o === 'menor' ? LX.precoAtual(a) - LX.precoAtual(b) : o === 'maior' ? LX.precoAtual(b) - LX.precoAtual(a) : o === 'novo' ? b.criadoEm.localeCompare(a.criadoEm) : ((b.destaque ? 1 : 0) - (a.destaque ? 1 : 0)) || ((b.estoque > 0) - (a.estoque > 0)));
    return ps;
  }
  function cardHTML(p) {
    const v = LX.precoAtual(p); const promo = v < Number(p.preco);
    const esg = !(p.estoque > 0);
    const etq = [esg ? '<span>Esgotado</span>' : '', promo ? `<span class="rose">-${Math.round((1 - v / p.preco) * 100)}%</span>` : '', p.novidade && !esg ? '<span>Novidade</span>' : ''].join('');
    return `<article class="card revelar ${esg ? 'esgotado' : ''}" data-id="${p.id}">
      <div class="foto"><img class="a" src="${LX.fotoProduto(p, 0)}" alt="${esc(p.nome)}" loading="lazy">${p.fotos && p.fotos[1] ? `<img class="b" src="${p.fotos[1]}" alt="" loading="lazy">` : ''}
        <div class="etq">${etq}</div>
        <button class="coracao ${desejos.includes(p.id) ? 'on' : ''}" data-desejo="${p.id}" aria-label="Favoritar">${ICO_CORACAO}</button>
      </div>
      <div class="info"><div class="cat-n">${esc(p.categoria)}</div><h3>${esc(p.nome)}</h3>
        <div class="preco"><b>${brl(v)}</b>${promo ? `<s>${brl(p.preco)}</s>` : ''}</div><div class="parc">${parcelaTxt(v)}</div>
        ${esg ? `<button class="btn btn-comprar">Avise-me</button>` : `<button class="btn btn-escuro btn-comprar" data-add="${p.id}">Comprar</button>`}</div>
    </article>`;
  }
  function ligarCards(raiz) {
    $$('.card', raiz).forEach((c) => c.onclick = (e) => {
      const d = e.target.closest('[data-desejo]'); const a = e.target.closest('[data-add]');
      if (d) { e.stopPropagation(); alternarDesejo(d.dataset.desejo); d.classList.toggle('on', desejos.includes(d.dataset.desejo)); return; }
      if (a) { e.stopPropagation(); const p = LX.achar('produtos', a.dataset.add); if (p.tamanhos && p.tamanhos.length) return UI.produto(p.id);
        if (adicionar(p.id, 1, '', true)) { a.classList.add('ok'); a.textContent = 'Na sacola ✓'; setTimeout(() => UI.carrinho(), 380); setTimeout(() => { a.classList.remove('ok'); a.textContent = 'Comprar'; }, 2200); }
        return; }
      UI.produto(c.dataset.id);
    });
    observar();
  }
  function renderGrade() {
    const todos = LX.produtosAtivos();
    if (!todos.length) { $('#grade').innerHTML = ''; $('#barraFiltros').style.display = 'none'; $('#catTopo').style.display = 'none'; $('#chipsAtivos').innerHTML = ''; renderVazio(); return; }
    $('#barraFiltros').style.display = ''; $('#catTopo').style.display = ''; $('#vazio').innerHTML = '';
    const ps = filtrar();
    $('#catTitulo').textContent = filtro.cat === '@novidades' ? 'Novidades' : filtro.cat === '@promo' ? 'Promoções' : (filtro.cat || (filtro.busca ? 'Resultados da busca' : 'Todas as peças'));
    $('#catQtd').textContent = ps.length + (ps.length === 1 ? ' peça' : ' peças');
    const nF = ['ocasiao', 'estilo', 'preco'].filter((k) => filtro[k]).length; const iN = $('#nFiltros'); iN.textContent = nF || ''; iN.classList.toggle('on', nF > 0);
    $('#fVer').textContent = ps.length ? `Ver ${ps.length} ${ps.length === 1 ? 'peça' : 'peças'}` : 'Nenhuma peça';
    const ativos = [];
    if (filtro.busca) ativos.push(['busca', '“' + filtro.busca + '”']);
    if (filtro.ocasiao) ativos.push(['ocasiao', filtro.ocasiao]);
    if (filtro.estilo) ativos.push(['estilo', filtro.estilo]);
    if (filtro.preco) ativos.push(['preco', ROT_PRECO[filtro.preco] || filtro.preco]);
    $('#chipsAtivos').innerHTML = ativos.map(([k, t]) => `<button data-k="${k}">${esc(t)}</button>`).join('') + (ativos.length > 1 ? '<button class="limpar" data-k="*">Limpar tudo</button>' : '');
    $$('#chipsAtivos [data-k]').forEach((b) => b.onclick = () => { if (b.dataset.k === '*') return UI.limparFiltros(); filtro[b.dataset.k] = ''; if (b.dataset.k === 'busca') $('#fBusca').value = ''; else { const sel = $('#f' + b.dataset.k[0].toUpperCase() + b.dataset.k.slice(1)); if (sel) sel.value = ''; } renderChipsFiltro(); renderGrade(); });
    $('#grade').innerHTML = ps.length ? ps.map(cardHTML).join('') : `<div style="grid-column:1/-1;text-align:center;padding:60px;color:var(--suave)"><p class="serif" style="font-size:28px;color:var(--tinta)">Nenhuma peça com esses filtros</p><p style="margin:10px 0 20px">Tente outra combinação ou peça ajuda para a Vora.</p><button class="btn btn-linha btn-sm" onclick="UI.limparFiltros()">Limpar filtros</button> <button class="btn btn-escuro btn-sm" onclick="Vora.abrir('presente')">Falar com a Vora</button></div>`;
    ligarCards($('#grade'));
  }
  function renderVazio() {
    const m = cfg().marca;
    const wa = m.whatsapp ? LX.waLink(m.whatsapp, 'Olá! Quero saber quando a coleção da ' + m.nome + ' chega ✨') : '';
    const ig = m.instagram ? 'https://instagram.com/' + m.instagram.replace('@', '') : '';
    $('#vazio').innerHTML = `<div class="vazio revelar escuro">
      <div><span class="selo"><i></i>Em breve</span><h3 style="margin-top:20px">Nossa primeira coleção está sendo <em>lapidada.</em></h3><p>Peças em Prata 925 com certificado de autenticidade, chegando em breve. Acompanhe as novidades pelos nossos canais.</p></div>
      <div class="form-acoes">${wa ? `<a class="btn btn-claro" target="_blank" rel="noopener" href="${wa}">Falar no WhatsApp</a>` : ''}${ig ? `<a class="btn btn-borda" target="_blank" rel="noopener" href="${ig}">Seguir no Instagram</a>` : ''}<button class="btn btn-borda" onclick="Vora.abrir()">Tirar dúvidas com a Vora</button></div></div>`;
    observar();
  }
  /* ---------- sacola & desejos ---------- */
  function adicionar(id, qtd, tamanho, abrir) {
    const p = LX.achar('produtos', id); if (!p) return false;
    if (NV() && !contaOk()) {
      if (Nuvem.conta.logada() && !Nuvem.conta.perfil) { toast('Carregando sua conta…'); setTimeout(() => adicionar(id, qtd, tamanho, abrir) && abrir && UI.carrinho(), 900); return false; }
      UI.conta(Nuvem.conta.logada() ? 'completar' : 'criar', () => { if (adicionar(id, qtd, tamanho) && abrir) UI.carrinho(); else UI.fecharTudo(); }, 'Entre ou crie sua conta para montar sua sacola — suas peças ficam guardadas e podemos te ajudar se surgir alguma dúvida.'); return false;
    }
    const ja = sacola.find((i) => i.produtoId === id && i.tamanho === tamanho);
    const atual = ja ? ja.qtd : 0;
    if (atual + qtd > (p.estoque || 0)) { toast('Temos apenas ' + (p.estoque || 0) + ' unidade(s) dessa peça'); return false; }
    if (ja) ja.qtd += qtd; else sacola.push({ produtoId: id, qtd, tamanho });
    salvarSacola(); if (!abrir) toast('✦ ' + p.nome + ' foi para a sacola');
    const b = $('#bSacola'); b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 400 });
    return true;
  }
  function alternarDesejo(id) { const i = desejos.indexOf(id); if (i >= 0) desejos.splice(i, 1); else { desejos.push(id); toast('🤍 Salvo na sua lista de desejos'); } salvarDesejos(); }
  function itensSacola() { return sacola.map((i) => ({ ...i, p: LX.achar('produtos', i.produtoId) })).filter((i) => i.p && i.p.ativo !== false); }
  function subtotal() { return itensSacola().reduce((s, i) => s + LX.precoAtual(i.p) * i.qtd, 0); }
  function renderSacola() {
    const its = itensSacola();
    if (!its.length) { $('#sacolaCorpo').innerHTML = `<div style="text-align:center;padding:60px 10px;color:var(--suave)"><div style="color:var(--acento);margin-bottom:14px;display:flex;justify-content:center">${LX.icone('default', 54, 1.2)}</div><p class="serif" style="font-size:26px;color:var(--tinta)">Sua sacola está vazia</p><p style="margin-top:8px">Que tal começar pela coleção?</p></div>`; $('#sacolaPe').innerHTML = `<button class="btn btn-escuro" onclick="UI.fecharTudo();location.hash='colecao'">Ver coleção</button>`; return; }
    $('#sacolaCorpo').innerHTML = its.map((i, k) => `<div class="item-c"><img src="${LX.fotoProduto(i.p)}" alt=""><div><h4>${esc(i.p.nome)}</h4><small>${i.tamanho ? 'Aro ' + esc(i.tamanho) + ' · ' : ''}${brl(LX.precoAtual(i.p))}</small><br><div class="qtd"><button data-q="${k}" data-d="-1">−</button><span>${i.qtd}</span><button data-q="${k}" data-d="1">+</button></div></div><div style="text-align:right"><b style="font-weight:500">${brl(LX.precoAtual(i.p) * i.qtd)}</b><br><button style="font-size:12px;color:var(--suave);margin-top:10px;text-decoration:underline" data-rm="${k}">remover</button></div></div>`).join('');
    const st = subtotal();
    $('#sacolaPe').innerHTML = `<div class="linha-t total"><span>Subtotal</span><span>${brl(st)}</span></div><small style="color:var(--suave)">${parcelaTxt(st)} · cupom e entrega na próxima etapa</small><button class="btn btn-escuro" onclick="UI.checkout()">Finalizar pedido</button><button class="btn btn-linha btn-sm" onclick="UI.fecharTudo()">Continuar comprando</button>`;
    $$('[data-q]').forEach((b) => b.onclick = () => { const it = sacola[b.dataset.q]; const p = LX.achar('produtos', it.produtoId); const n = it.qtd + Number(b.dataset.d); if (n > (p.estoque || 0)) return toast('Estoque máximo atingido'); if (n <= 0) sacola.splice(b.dataset.q, 1); else it.qtd = n; salvarSacola(); renderSacola(); });
    $$('[data-rm]').forEach((b) => b.onclick = () => { sacola.splice(b.dataset.rm, 1); salvarSacola(); renderSacola(); });
  }
  function renderDesejos() {
    const ps = desejos.map((id) => LX.achar('produtos', id)).filter(Boolean);
    if (!ps.length) { $('#desejosCorpo').innerHTML = `<div style="text-align:center;padding:60px 10px;color:var(--suave)"><p class="serif" style="font-size:26px;color:var(--tinta)">Nenhum favorito ainda</p><p style="margin-top:8px">Toque no coração das peças que você ama — e depois mande a lista como dica de presente 😉</p></div>`; $('#desejosPe').innerHTML = ''; return; }
    $('#desejosCorpo').innerHTML = ps.map((p) => `<div class="item-c"><img src="${LX.fotoProduto(p)}" alt=""><div><h4>${esc(p.nome)}</h4><small>${brl(LX.precoAtual(p))}</small></div><div><button class="btn btn-escuro btn-sm" data-ver="${p.id}">Ver</button></div></div>`).join('');
    $('#desejosPe').innerHTML = `<div class="campo"><label>Seu nome (aparece para quem receber)</label><input id="nomeLista" value="${esc(ls.get('luxvora_nome', ''))}" placeholder="Ex.: Ana"></div><button class="btn btn-rose" onclick="UI.compartilharLista()">🎁 Enviar como dica de presente</button>`;
    $$('[data-ver]').forEach((b) => b.onclick = () => { UI.fecharTudo(); UI.produto(b.dataset.ver); });
  }

  /* ---------- camadas ---------- */
  function abrirCamada(el) { UI.fecharTudo(true); $('#fundo').classList.add('on'); el.classList.add('on'); document.body.style.overflow = 'hidden'; }
  function modal(html, tam = '') { const c = $('#modalCaixa'); c.className = 'caixa ' + tam; c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button>` + html; abrirCamada($('#modal')); c.scrollTop = 0; return c; }

  /* ---------- checkout ---------- */
  let ck = null;
  function proxDias() { return LX.proximosDiasComHorario(10); }
  function renderCheckout() {
    const c = $('#modalCaixa'); const passo = ck.passo;
    const barras = [1, 2, 3].map((n) => `<div class="${n <= passo ? 'on' : ''}"></div>`).join('');
    let h = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="passos">${barras}</div><div class="ck">`;
    const d = ck.dados;
    if (passo === 1) {
      h += `<h3>Seus dados</h3><p class="sub">Usamos só para confirmar seu pedido pelo WhatsApp.</p>
      <div class="grid2"><div class="campo"><label>Nome completo</label><input id="ckNome" value="${esc(d.nome || '')}" maxlength="80"></div><div class="campo"><label>WhatsApp</label><input id="ckFone" inputmode="tel" value="${esc(d.whatsapp || '')}" placeholder="(66) 9 9999-9999"></div>
      <div class="campo"><label>${NV() ? 'E-mail (para o comprovante)' : 'E-mail (opcional)'}</label><input id="ckEmail" type="email" value="${esc(d.email || '')}"></div><div class="campo"><label>Aniversário (opcional — ganhe um mimo)</label><input id="ckNiver" type="date" value="${esc(d.aniversario || '')}"></div></div>
      <label class="check" style="margin-top:16px"><input type="checkbox" id="ckLgpd" ${d.consentimento ? 'checked' : ''}> Autorizo o uso dos meus dados para processar este pedido, conforme a <a href="#" onclick="UI.privacidade();return false">política de privacidade</a>.</label>
      <div class="erro" id="ckErro"></div><div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn btn-escuro" id="ckProx">Continuar</button></div>`;
    } else if (passo === 2) {
      const a = cfg().atendimento; const dias = proxDias();
      if (!ck.entrega.data && dias.length) ck.entrega.data = dias[0];
      const slots = ck.entrega.data ? LX.slotsDisponiveis(ck.entrega.data) : [];
      if (NV() && Nuvem.conta.perfil && Nuvem.conta.perfil.perfil) { const pf = Nuvem.conta.perfil.perfil; h += `<div class="quem"><span>Comprando como <b>${esc(pf.nome)}</b> · ${esc(pf.whatsapp)}</span><button class="lk" onclick="UI.conta('dados')">alterar</button></div>`; }
      h += `<h3>Como você quer receber?</h3><p class="sub">Atendemos ${esc(cfg().marca.cidade)} — escolha o melhor jeito para você.</p><div class="opcoes">
        ${a.retirada ? `<button class="opcao ${ck.entrega.tipo === 'retirada' ? 'on' : ''}" data-tipo="retirada"><span class="ic"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 9l8-6 8 6v10H3z"/></svg></span><span><b>Retirar com a gente</b><small>${esc(cfg().marca.enderecoRetirada)}</small></span></button>` : ''}
        ${a.visitas ? `<button class="opcao ${ck.entrega.tipo === 'visita' ? 'on' : ''}" data-tipo="visita"><span class="ic"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="7" r="4"/><path d="M3 20c1-4 4-6 8-6s7 2 8 6"/></svg></span><span><b>Consultora vai até você</b><small>Ela leva o seu pedido até você, no horário combinado.</small></span></button>` : ''}
      </div>
      ${ck.entrega.tipo === 'visita' ? `<div class="grid2" style="margin-top:14px"><div class="campo"><label>Endereço</label><input id="ckEnd" value="${esc(ck.entrega.endereco || '')}" placeholder="Rua, número"></div><div class="campo"><label>Bairro</label><input id="ckBairro" value="${esc(ck.entrega.bairro || '')}"></div></div>` : ''}
      <p style="margin:22px 0 8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--suave)">Escolha o dia</p>
      ${dias.length ? `<div class="dias">${dias.map((iso) => { const dt = new Date(iso + 'T12:00:00'); return `<button class="dia ${ck.entrega.data === iso ? 'on' : ''}" data-dia="${iso}"><small>${LX.DIAS_SEMANA[dt.getDay()].slice(0, 3)}</small><b>${dt.getDate()}</b><small>${LX.MESES[dt.getMonth()].slice(0, 3)}</small></button>`; }).join('')}</div>
      <p style="margin:12px 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--suave)">Horário</p><div class="horas">${slots.map((s) => `<button class="${ck.entrega.hora === s ? 'on' : ''}" data-hora="${s}">${s}</button>`).join('') || '<small>Sem horários neste dia</small>'}</div>` : '<p class="nota-teste">Nenhum horário disponível nos próximos dias. Finalize o pedido e combinamos pelo WhatsApp.</p>'}
      <div class="erro" id="ckErro"></div><div style="display:flex;justify-content:space-between;margin-top:14px"><button class="btn btn-linha" id="ckVolta">Voltar</button><button class="btn btn-escuro" id="ckProx">Continuar</button></div>`;
    } else if (passo === 3) {
      const p = cfg().pagamento; const st = subtotal(); const cup = NV() ? (ck.cupomRes || { ok: false }) : (ck.cupom ? LX.validarCupom(ck.cupom, st) : { ok: false });
      const desc = cup.ok ? cup.desconto : 0; const base = Math.round((st - desc) * 100) / 100;
      // parcelas: o servidor calcula até quantas vezes a loja assume os juros nesta compra
      const chave = JSON.stringify([itensSacola().map((i) => [i.produtoId, i.qtd]), cup.ok ? ck.cupom : '']);
      if (NV() && ck.metodo === 'credito' && ck._opChave !== chave) { ck._opChave = chave; ck.opcoes = null; Nuvem.api('parcelas', { itens: itensSacola().map((i) => ({ produtoId: i.produtoId, qtd: i.qtd })), cupom: cup.ok ? ck.cupom : '' }).then((r) => { ck.opcoes = r.opcoes; if (ck.passo === 3) renderCheckout(); }).catch(() => { ck.opcoes = []; }); }
      const opcoes = (NV() ? ck.opcoes : null) || (() => { const rg = LX.regraDoCarrinho(itensSacola().map((i) => ({ produtoId: i.produtoId, qtd: i.qtd })), base, 'online'); return rg.opcoes; })();
      const maxP = Math.max(1, opcoes.length || 1);
      if (ck.parcelas > maxP) ck.parcelas = maxP;
      const opSel = ck.metodo === 'credito' ? (opcoes.find((o) => o.n === ck.parcelas) || opcoes[0] || { n: 1, total: base, acrescimo: 0 }) : { n: 1, total: base, acrescimo: 0 };
      const total = opSel.total; ck.totalCartao = total;
      const semJ = opcoes.filter((o) => o.semJuros).length || 1;
      const selParc = `<div class="campo" style="margin-top:12px"><label>Parcelas</label><select id="ckParc">${opcoes.map((o) => `<option value="${o.n}" ${ck.parcelas === o.n ? 'selected' : ''}>${o.semJuros ? o.n + 'x de ' + brl(o.parcela) + ' sem juros' : o.jurosMP ? o.n + 'x com juros do cartão (calculados no pagamento)' : o.n + 'x de ' + brl(o.parcela) + ' (total ' + brl(o.total) + ', com juros)'}</option>`).join('')}</select></div>`;
      h += `<h3>Pagamento</h3><p class="sub">Ambiente seguro do Mercado Pago. Seus dados de cartão não ficam salvos com a gente.</p><div class="opcoes">
        ${p.pix ? `<button class="opcao ${ck.metodo === 'pix' ? 'on' : ''}" data-met="pix"><span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3l9 9-9 9-9-9z"/><path d="M8 12l4-4 4 4-4 4z"/></svg></span><span><b>Pix</b><small>Aprovação na hora · QR Code ou copia e cola</small></span></button>` : ''}
        ${p.cartao ? `<button class="opcao ${ck.metodo === 'credito' ? 'on' : ''}" data-met="credito"><span class="ic"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="5" width="18" height="13" rx="3"/><path d="M2 9h18"/></svg></span><span><b>Cartão de crédito</b><small>${ck.metodo === 'credito' ? 'Nesta compra: até ' + semJ + 'x sem juros' : 'Parcelado · todas as bandeiras'}</small></span></button>` : ''}
      </div>
      ${ck.metodo === 'credito' && cartaoMP() ? (ck.opcoes ? selParc + `<div id="mpCard" style="margin-top:14px;min-height:120px"></div>` : '<p class="sub" style="margin-top:14px">Calculando as parcelas…</p>') : ''}
      ${ck.metodo === 'credito' && !cartaoMP() ? `<div style="margin-top:14px;display:grid;gap:12px">${p.modoTeste || NV() ? '<div class="nota-teste"><b>Modo teste.</b> Na versão publicada, os campos do cartão abaixo são o formulário seguro do próprio Mercado Pago (o cartão vira um código e nunca passa pelo nosso servidor). Aqui nada é salvo.</div>' : ''}
        <div class="grid2"><div class="campo"><label>Número do cartão</label><input id="ccNum" inputmode="numeric" placeholder="0000 0000 0000 0000" autocomplete="off"></div><div class="campo"><label>Nome no cartão</label><input id="ccNome" autocomplete="off"></div><div class="campo"><label>Validade</label><input id="ccVal" placeholder="MM/AA" autocomplete="off"></div><div class="campo"><label>CVV</label><input id="ccCvv" inputmode="numeric" placeholder="123" autocomplete="off"></div></div>
        ${selParc}</div>` : ''}
      <div class="grid2" style="margin-top:16px;align-items:end"><div class="campo"><label>Cupom de desconto</label><input id="ckCupom" value="${esc(ck.cupom || '')}" placeholder="Ex.: BEMVINDA10" style="text-transform:uppercase"></div><button class="btn btn-linha" id="ckAplicar">Aplicar cupom</button></div>
      <small style="color:${cup.ok ? '#2e7d4f' : '#b3261e'}">${ck.cupom ? esc(cup.msg) : ''}</small>
      <div class="resumo">${itensSacola().map((i) => `<div class="linha-t"><span>${i.qtd}× ${esc(i.p.nome)}${i.tamanho ? ' (aro ' + esc(i.tamanho) + ')' : ''}</span><span>${brl(LX.precoAtual(i.p) * i.qtd)}</span></div>`).join('')}
        ${desc ? `<div class="linha-t" style="color:#2e7d4f"><span>Desconto (${esc(cup.cupom.codigo)})</span><span>− ${brl(desc)}</span></div>` : ''}
        <div class="linha-t"><span>${ck.entrega.tipo === 'visita' ? 'Consultora em casa' : 'Retirada'} · ${LX.dataBR(ck.entrega.data)} ${ck.entrega.hora || ''}</span><span>—</span></div>
        ${opSel.acrescimo ? `<div class="linha-t"><span>Juros do parcelamento (${opSel.n}x)</span><span>${brl(opSel.acrescimo)}</span></div>` : ''}
        <div class="linha-t total"><span>Total</span><span>${brl(total)}</span></div></div>
      <div class="erro" id="ckErro"></div><div style="display:flex;justify-content:space-between"><button class="btn btn-linha" id="ckVolta">Voltar</button>${ck.metodo === 'credito' && cartaoMP() ? '<span></span>' : `<button class="btn btn-rose" id="ckFinal">${ck.metodo === 'pix' ? 'Gerar Pix' : 'Pagar ' + brl(total)}</button>`}</div>`;
    }
    h += '</div>'; c.innerHTML = h;
    ligarCheckout();
    if (ck.passo === 3 && ck.metodo === 'credito' && cartaoMP() && ck.opcoes && $('#mpCard')) montarCartao(ck.totalCartao, null, null, ck.parcelas);
  }
  function ligarCheckout() {
    const erro = (t) => { $('#ckErro').textContent = t; };
    const volta = $('#ckVolta'); if (volta) volta.onclick = () => { if (NV() && ck.passo === 2) return UI.fecharTudo(); ck.passo--; renderCheckout(); };
    if (ck.passo === 1) {
      $('#ckProx').onclick = () => {
        const d = { nome: $('#ckNome').value.trim(), whatsapp: $('#ckFone').value.trim(), email: $('#ckEmail').value.trim(), aniversario: $('#ckNiver').value, consentimento: $('#ckLgpd').checked };
        if (d.nome.length < 3) return erro('Informe seu nome.');
        if (!foneOk(d.whatsapp)) return erro('Informe o WhatsApp com DDD, ex.: (66) 99999-9999.');
        if ((d.email || NV()) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return erro(NV() ? 'Informe um e-mail válido para receber o comprovante.' : 'E-mail inválido.');
        if (!d.consentimento) return erro('É preciso autorizar o uso dos dados para processar o pedido.');
        ck.dados = d; ls.set('luxvora_nome', d.nome.split(' ')[0]); ls.set('luxvora_cliente', { nome: d.nome, whatsapp: d.whatsapp, email: d.email });
        ck.passo = 2; renderCheckout();
      };
    } else if (ck.passo === 2) {
      const lerEnd = () => { if ($('#ckEnd')) { ck.entrega.endereco = $('#ckEnd').value; ck.entrega.bairro = $('#ckBairro').value; } };
      $$('[data-tipo]').forEach((b) => b.onclick = () => { lerEnd(); ck.entrega.tipo = b.dataset.tipo; renderCheckout(); });
      $$('[data-dia]').forEach((b) => b.onclick = () => { lerEnd(); ck.entrega.data = b.dataset.dia; ck.entrega.hora = ''; renderCheckout(); });
      $$('[data-hora]').forEach((b) => b.onclick = () => { lerEnd(); ck.entrega.hora = b.dataset.hora; renderCheckout(); });
      $('#ckProx').onclick = () => {
        lerEnd();
        if (ck.entrega.tipo === 'visita' && (ck.entrega.endereco || '').trim().length < 5) return erro('Informe o endereço para a visita.');
        if (proxDias().length && !ck.entrega.hora) return erro('Escolha um horário.');
        ck.passo = 3; renderCheckout();
      };
    } else if (ck.passo === 3) {
      $$('[data-met]').forEach((b) => b.onclick = () => { ck.metodo = b.dataset.met; renderCheckout(); });
      const sp = $('#ckParc'); if (sp) sp.onchange = () => { ck.parcelas = Number(sp.value); renderCheckout(); };
      $('#ckAplicar').onclick = async () => {
        ck.cupom = $('#ckCupom').value.trim().toUpperCase();
        if (NV()) { ck.cupomRes = null; if (ck.cupom) { try { const r = await Nuvem.api('cupom', { codigo: ck.cupom, subtotal: subtotal() }); ck.cupomRes = { ok: r.ok, desconto: r.desconto, msg: r.msg, cupom: { codigo: r.codigo } }; } catch (e) { ck.cupomRes = { ok: false, msg: e.message }; } } }
        renderCheckout();
      };
      const fin = $('#ckFinal'); if (fin) fin.onclick = () => {
        if (ck.metodo === 'credito' && !cartaoMP()) {
          const n = LX.soDigitos($('#ccNum').value);
          if (n.length < 13 || !$('#ccNome').value.trim() || !/^\d{2}\/\d{2}$/.test($('#ccVal').value.trim()) || LX.soDigitos($('#ccCvv').value).length < 3) return erro('Confira os dados do cartão.');
          $('#ccNum').value = ''; $('#ccCvv').value = '';
        }
        finalizar(null).catch(() => {});
      };
    }
  }
  /* cartão: formulário seguro do Mercado Pago (o número do cartão nunca passa pelo nosso servidor) */
  async function montarCartao(total, aoEnviar, mail, nParc) {
    const el = $('#mpCard'); if (!el) return;
    try {
      if (window._brickCartao) { try { await window._brickCartao.unmount(); } catch (e) { /* */ } }
      const mpI = window._mpInst || (window._mpInst = new MercadoPago(Nuvem.mpPublicKey, { locale: 'pt-BR' }));
      window._brickCartao = await mpI.bricks().create('cardPayment', 'mpCard', {
        initialization: { amount: total, payer: { email: mail || (ck && ck.dados && ck.dados.email) || '' } },
        customization: { paymentMethods: nParc ? { maxInstallments: nParc, minInstallments: nParc } : { maxInstallments: 1, minInstallments: 1 }, visual: { style: { theme: 'default' } } },
        callbacks: { onReady() {}, onError(e) { console.error('Mercado Pago', e); }, onSubmit: (formData) => (aoEnviar || finalizar)(formData) }
      });
    } catch (e) { console.error(e); el.innerHTML = '<p class="erro">Não foi possível carregar o pagamento com cartão agora. Tente o Pix.</p>'; }
  }
  async function finalizar(cartao) {
    const erro = (t) => { const e = $('#ckErro'); if (e) e.textContent = t; };
    const itensP = itensSacola().map((i) => ({ produtoId: i.produtoId, qtd: i.qtd, tamanho: i.tamanho }));
    if (!NV()) {
      let ped;
      try { ped = LX.criarPedido({ origem: 'site', cliente: ck.dados, itens: itensP, cupom: ck.cupom, entrega: ck.entrega, pagamento: { metodo: ck.metodo, parcelas: ck.parcelas } }); } catch (e) { erro(e.message); return; }
      sacola = []; salvarSacola(); ck.pedidoId = ped.id;
      if (ck.metodo === 'credito') { LX.pagarPedido(ped.id, 'credito', ck.parcelas); sucesso(LX.achar('pedidos', ped.id)); } else telaPix(ped, null);
      return;
    }
    const btn = $('#ckFinal'); if (btn) { btn.disabled = true; btn.textContent = 'Processando…'; }
    try {
      const st = subtotal(); const desc = ck.cupomRes && ck.cupomRes.ok ? ck.cupomRes.desconto : 0;
      const esperado = ck.metodo === 'credito' && ck.totalCartao ? ck.totalCartao : Math.round((st - desc) * 100) / 100;
      const r = await Nuvem.api('checkout', { cliente: ck.dados, itens: itensP, cupom: ck.cupomRes && ck.cupomRes.ok ? ck.cupom : '', entrega: ck.entrega, pagamento: { metodo: ck.metodo, parcelas: ck.metodo === 'credito' ? ck.parcelas : 1 }, cartao: cartao || null, totalEsperado: esperado });
      sacola = []; salvarSacola(); ck.pedidoId = r.pedido.id;
      if (r.modo === 'teste') { if (ck.metodo === 'credito') return UI.simularPix(r.pedido.id); return telaPix(r.pedido, null); }
      if (r.pix) return telaPix(r.pedido, r.pix);
      if (r.cartao === 'analise') return sucesso(r.pedido, 'Seu pagamento está em análise pelo Mercado Pago. Avisaremos assim que for aprovado.');
      return sucesso(r.pedido);
    } catch (e) {
      erro(e.message); if (btn) { btn.disabled = false; btn.textContent = 'Tentar novamente'; }
      if (e.status === 409 && window.Nuvem) Nuvem.atualizarHorarios();
      throw e;
    }
  }
  function telaPix(p, pix) {
    const c = $('#modalCaixa'); const teste = !pix;
    const payload = pix ? pix.qr : 'TESTE-PEDIDO-' + p.numero + '-' + Number(p.total).toFixed(2);
    c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="ck"><div class="pix-box">
      <h3>Pague com Pix</h3><p class="sub" style="margin:0">Pedido #${p.numero} · <b>${brl(p.total)}</b> · suas peças estão reservadas</p>
      <div class="qr" id="qrPix">${pix && pix.qrBase64 ? `<img src="data:image/png;base64,${pix.qrBase64}" alt="QR Code Pix" width="196" height="196">` : ''}</div>
      <div class="copia"><input readonly id="pixCod" value="${esc(payload)}"><button id="pixCopiar">Copiar</button></div>
      <span class="status-pag" id="stPix"><i></i>Aguardando confirmação do pagamento…</span>
      ${teste ? `<div class="nota-teste" style="text-align:left"><b>Modo teste.</b> Este QR é fictício. Com o Mercado Pago ligado, o Pix é real e a confirmação chega sozinha. Simule abaixo — ou confirme pelo painel de gestão.</div><button class="btn btn-escuro btn-sm" onclick="UI.simularPix('${p.id}')">Simular pagamento aprovado</button>` : '<p style="font-size:12.5px;color:var(--suave)">Abra o app do seu banco → Pix → Ler QR Code ou Pix Copia e Cola. Esta tela atualiza sozinha quando o pagamento for aprovado.</p>'}
    </div></div>`;
    $('#pixCopiar').onclick = () => { const i = $('#pixCod'); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).catch(() => document.execCommand('copy')); toast('Código Pix copiado'); };
    try { if (!pix && window.QRCode) new QRCode($('#qrPix'), { text: payload, width: 196, height: 196, colorDark: '#0E0E10', colorLight: '#ffffff' }); } catch (e) { /* sem QR */ }
    clearInterval(window._pixT);
    if (NV()) window._pixT = setInterval(async () => {
      if (!$('#stPix')) return clearInterval(window._pixT);
      try { const r = await Nuvem.api('status', { id: p.id }); if (r.pedido.pagamento.status === 'aprovado') { clearInterval(window._pixT); sucesso(r.pedido); } else if (r.pedido.status === 'cancelado') { clearInterval(window._pixT); $('#stPix').innerHTML = 'Este Pix expirou e o pedido foi cancelado. Faça um novo pedido.'; } } catch (e) { /* tenta de novo */ }
    }, 4000);
  }
  function sucesso(p, aviso) {
    if (typeof p === 'string') p = LX.achar('pedidos', p); const m = cfg().marca; clearInterval(window._pixT);
    const msg = `Olá! Acabei de fazer o pedido #${p.numero} no site da ${m.nome} (${brl(p.total)}). ✨`;
    $('#modalCaixa').innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="sucesso"><div class="ok"><svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 20l7 7 14-15"/></svg></div>
      <h3 class="serif" style="font-size:40px;font-weight:400">Pedido confirmado!</h3><p style="color:var(--suave);margin:10px 0 24px">Pedido <b>#${p.numero}</b> · ${brl(p.total)} · ${p.pagamento.status === 'aprovado' ? 'pagamento aprovado' : 'aguardando pagamento'}</p>${aviso ? `<p class="nota-teste" style="margin-bottom:16px">${esc(aviso)}</p>` : ''}
      <div class="resumo" style="text-align:left">${p.entrega.data ? `<div class="linha-t"><span>${p.entrega.tipo === 'visita' ? '🚗 Consultora em casa' : '🛍️ Retirada'}</span><span>${LX.dataBR(p.entrega.data)} às ${p.entrega.hora}</span></div>` : ''}<div class="linha-t"><span>📜 Certificado de autenticidade</span><span>${p.pagamento.status === 'aprovado' ? 'pronto — veja em Acompanhar pedido' : 'gerado após o pagamento'}</span></div></div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">${m.whatsapp ? `<a class="btn btn-rose" target="_blank" rel="noopener" href="${LX.waLink(m.whatsapp, msg)}">Avisar no WhatsApp</a>` : ''}<button class="btn btn-linha" onclick="UI.acompanhar('${p.numero}')">Acompanhar pedido</button></div></div>`;
    confete();
  }
  function confete() {
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;z-index:300;pointer-events:none'; document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
    const cores = ['#F2DCCF', '#ffffff', cfg().marca.cores.acento, '#E9D3CC'];
    const ps = Array.from({ length: 120 }, () => ({ x: innerWidth / 2, y: innerHeight / 2.2, vx: (Math.random() - .5) * 14, vy: Math.random() * -14 - 4, r: Math.random() * 5 + 2, c: cores[Math.floor(Math.random() * 4)], a: Math.random() * 6 }));
    let t = 0; (function f() { ctx.clearRect(0, 0, cv.width, cv.height); ps.forEach((p) => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.a += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r, 0); ctx.lineTo(0, p.r); ctx.lineTo(-p.r, 0); ctx.fill(); ctx.restore(); }); if (++t < 140) requestAnimationFrame(f); else cv.remove(); })();
  }

  /* ---------- medidor de aro ---------- */
  function medidor(voltarProduto) {
    let pxmm = ls.get('luxvora_pxmm', 0); let etapa = pxmm ? 2 : 1; let larg = 300; let diam = 17.3;
    const c = modal('<div id="medCorpo"></div>', 'm');
    function render() {
      const corpo = $('#medCorpo', c);
      if (etapa === 1) {
        corpo.innerHTML = `<div class="medidor"><h3 class="serif" style="font-size:32px;font-weight:500">1. Calibrar a tela</h3><p style="color:var(--suave);font-weight:300">Encoste um cartão comum (banco, fidelidade) sobre o retângulo e ajuste até ficarem do mesmo tamanho na largura.</p>
          <div class="palco"><div class="cartao-ref" id="cRef">tamanho de um<br>cartão de crédito</div></div><input type="range" min="180" max="520" value="${larg}" id="rLarg"><div style="display:flex;justify-content:flex-end"><button class="btn btn-escuro" id="bCal">Calibrado, continuar</button></div></div>`;
        const ap = () => { const r = $('#cRef', c); r.style.width = larg + 'px'; r.style.height = (larg * 53.98 / 85.6) + 'px'; }; ap();
        $('#rLarg', c).oninput = (e) => { larg = Number(e.target.value); ap(); };
        $('#bCal', c).onclick = () => { pxmm = larg / 85.6; ls.set('luxvora_pxmm', pxmm); etapa = 2; render(); };
      } else {
        corpo.innerHTML = `<div class="medidor"><h3 class="serif" style="font-size:32px;font-weight:500">2. Medir o anel</h3><p style="color:var(--suave);font-weight:300">Coloque um anel que serve bem sobre o círculo e ajuste até a borda <b>interna</b> do anel coincidir com a linha.</p>
          <div class="palco"><div class="circulo" id="circ"></div></div><input type="range" min="13" max="24" step="0.05" value="${diam}" id="rDiam">
          <div class="resultado-aro" id="resAro"></div>
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><button class="btn btn-linha btn-sm" id="bRecal">Recalibrar</button><button class="btn btn-rose" id="bUsar">Usar este aro</button></div></div>`;
        const ap = () => { const px = diam * pxmm; const ci = $('#circ', c); ci.style.width = px + 'px'; ci.style.height = px + 'px'; const aro = Math.max(8, Math.min(35, Math.round(Math.PI * diam - 40))); $('#resAro', c).innerHTML = `Aro ${aro}<small>diâmetro interno ${diam.toFixed(1).replace('.', ',')} mm</small>`; return aro; };
        let aro = ap();
        $('#rDiam', c).oninput = (e) => { diam = Number(e.target.value); aro = ap(); };
        $('#bRecal', c).onclick = () => { etapa = 1; render(); };
        $('#bUsar', c).onclick = () => { ls.set('luxvora_aro', String(aro)); toast('Aro ' + aro + ' salvo! Vamos usar nas suas compras ✦'); if (voltarProduto) UI.produto(voltarProduto); else UI.fecharTudo(); };
      }
    }
    render();
  }

  /* ---------- brilhos do hero ---------- */
  function brilhos() {
    const cv = $('#brilhos'); if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cv.getContext('2d'); let W, H, ps;
    const ini = () => { W = cv.width = cv.offsetWidth * devicePixelRatio; H = cv.height = cv.offsetHeight * devicePixelRatio; ps = Array.from({ length: Math.min(90, Math.floor(W * H / 26000)) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + .3, v: Math.random() * .25 + .05, f: Math.random() * 6.28, s: Math.random() * .03 + .01 })); };
    ini(); addEventListener('resize', ini);
    (function loop() {
      ctx.clearRect(0, 0, W, H);
      ps.forEach((p) => {
        p.y -= p.v * devicePixelRatio; p.f += p.s; if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        const a = (Math.sin(p.f) + 1) / 2; const r = p.r * devicePixelRatio;
        ctx.globalAlpha = .15 + a * .75; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.28); ctx.fill();
        if (a > .92 && p.r > 1.2) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x - r * 5, p.y); ctx.lineTo(p.x + r * 5, p.y); ctx.moveTo(p.x, p.y - r * 5); ctx.lineTo(p.x, p.y + r * 5); ctx.stroke(); }
      });
      ctx.globalAlpha = 1; requestAnimationFrame(loop);
    })();
  }
  let obs;
  function observar() {
    if (!obs) obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visivel'); obs.unobserve(e.target); } }), { threshold: .08 });
    $$('.revelar:not(.visivel)').forEach((el) => obs.observe(el));
  }

  /* ---------- API pública da página ---------- */
  const UI = window.UI = {
    toast,
    menu(on) { $('#menuMob').classList.toggle('on', on); },
    filtros() { renderChipsFiltro(); abrirCamada($('#gFiltros')); },
    limparFiltros() { Object.assign(filtro, { busca: '', ocasiao: '', estilo: '', preco: '' }); ['#fBusca', '#fOcasiao', '#fEstilo', '#fPreco'].forEach((s) => { const el = $(s); if (el) el.value = ''; }); renderChipsFiltro(); renderGrade(); },
    buscar(on) {
      const b = $('#buscaTopo'); const abrir = on === undefined ? !b.classList.contains('on') : on;
      b.classList.toggle('on', abrir);
      if (abrir) setTimeout(() => $('#fBusca').focus(), 120);
      else if (filtro.busca) { filtro.busca = ''; $('#fBusca').value = ''; renderGrade(); }
    },
    fecharTudo(silencioso) { ['#fundo', '#gSacola', '#gDesejos', '#gFiltros', '#modal'].forEach((s) => $(s).classList.remove('on')); document.body.style.overflow = ''; if (!silencioso) ck = null; },
    carrinho() { renderSacola(); abrirCamada($('#gSacola')); },
    desejos() { renderDesejos(); abrirCamada($('#gDesejos')); },
    produto(id) {
      const p = LX.achar('produtos', id); if (!p) return;
      const v = LX.precoAtual(p); const promo = v < p.preco; const esg = !(p.estoque > 0);
      const aroSalvo = ls.get('luxvora_aro', ''); let tam = (p.tamanhos || []).includes(aroSalvo) ? aroSalvo : ''; let qtd = 1;
      const fotos = (p.fotos && p.fotos.length) ? p.fotos : [LX.fotoProduto(p)];
      const c = modal(`<div class="prod-modal"><div class="galeria"><img class="principal" id="fotoPrinc" src="${fotos[0]}" alt="${esc(p.nome)}">${fotos.length > 1 ? `<div class="mini">${fotos.map((f, i) => `<img src="${f}" data-f="${i}" class="${i ? '' : 'on'}" alt="">`).join('')}</div>` : ''}</div>
        <div class="prod-info"><div class="cat-n" style="font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:var(--acento)">${esc(p.categoria)} · ${esc(p.material || 'Prata 925')}${p.banho ? ' · banho de ' + esc(p.banho) : ''}</div>
          <h2>${esc(p.nome)}</h2>
          <div class="preco"><b style="font-size:26px">${brl(v)}</b>${promo ? `<s>${brl(p.preco)}</s>` : ''}</div><div class="parc" style="margin-top:-8px">${parcelaTxt(v)}</div>
          ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ''}
          ${(p.tamanhos || []).length ? `<div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--suave)">Aro</span><button style="font-size:13px;text-decoration:underline;color:var(--acento)" id="pMedir">Não sei meu aro</button></div><div class="tamanhos">${p.tamanhos.map((t) => `<button data-t="${esc(t)}" class="${tam === t ? 'on' : ''}">${esc(t)}</button>`).join('')}</div></div>` : ''}
          <div class="chips-info">${(p.estilos || []).concat(p.ocasioes || []).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${esg ? '<button class="btn btn-escuro" disabled>Esgotado</button>' : `<div class="qtd" style="margin:0;height:52px"><button id="qM">−</button><span id="qN">1</span><button id="qP">+</button></div><button class="btn btn-escuro" style="flex:1" id="pAdd">Adicionar à sacola</button>`}
            <button class="coracao ${desejos.includes(p.id) ? 'on' : ''}" style="position:static;border:1px solid var(--linha);width:52px;height:52px" id="pDes">${ICO_CORACAO}</button></div>
          ${esg ? `<button class="btn btn-linha btn-sm" id="pAvise">Avise-me quando chegar</button>` : `<small style="color:var(--suave)">${p.estoque <= 2 ? '✦ Últimas ' + p.estoque + ' unidades' : 'Em estoque'}</small>`}
          <div class="garantias"><div>📜 Certificado digital de autenticidade</div><div>🛡️ Garantia de ${garantiaTxt()}</div><div>🚗 Retirada ou consultora em casa em ${esc(cfg().marca.cidade)}</div></div>
          ${deposDe(p.id).length ? `<div class="depo-prod"><b style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--suave)">Quem comprou conta ${estrelasHTML(Math.round(mediaDe(p.id)))} <small>(${deposDe(p.id).length})</small></b>${deposDe(p.id).slice(0, 3).map(depoHTML).join('')}</div>` : ''}
        </div></div>`);
      $$('[data-f]', c).forEach((im) => im.onclick = () => { $('#fotoPrinc', c).src = fotos[im.dataset.f]; $$('[data-f]', c).forEach((x) => x.classList.remove('on')); im.classList.add('on'); });
      $$('[data-t]', c).forEach((b) => b.onclick = () => { tam = b.dataset.t; $$('[data-t]', c).forEach((x) => x.classList.toggle('on', x === b)); });
      if ($('#pMedir', c)) $('#pMedir', c).onclick = () => medidor(p.id);
      $('#pDes', c).onclick = (e) => { alternarDesejo(p.id); e.currentTarget.classList.toggle('on', desejos.includes(p.id)); };
      if ($('#pAdd', c)) {
        $('#qM', c).onclick = () => { qtd = Math.max(1, qtd - 1); $('#qN', c).textContent = qtd; };
        $('#qP', c).onclick = () => { qtd = Math.min(p.estoque, qtd + 1); $('#qN', c).textContent = qtd; };
        $('#pAdd', c).onclick = () => { if ((p.tamanhos || []).length && !tam) return toast('Escolha o aro 💍'); if (adicionar(p.id, qtd, tam, true)) UI.carrinho(); };
      }
      if ($('#pAvise', c) && NV()) $('#pAvise', c).onclick = () => UI.aviseme(p.id);
      else if ($('#pAvise', c)) $('#pAvise', c).onclick = () => { Vora.abrir(); Vora.dizer(`Quer que eu avise quando "${p.nome}" voltar? Me passe seu nome e WhatsApp aqui, ou fale direto com a equipe.`, ['Falar com a equipe']); };
      history.replaceState(null, '', '?p=' + p.id);
    },
    checkout() {
      if (!itensSacola().length) return;
      if (NV()) { const pf = Nuvem.conta.perfil; if (!Nuvem.conta.logada() || !pf || !pf.cadastro) return UI.conta(Nuvem.conta.logada() ? 'completar' : 'entrar', () => UI.checkout(), 'Para finalizar a compra, entre ou crie sua conta — leva 1 minuto e seus dados ficam salvos para as próximas.'); }
      const pfp = NV() ? Nuvem.conta.perfil.perfil : null;
      const salvo = pfp ? { nome: pfp.nome, whatsapp: pfp.whatsapp, email: pfp.email, aniversario: pfp.aniversario, consentimento: true } : ls.get('luxvora_cliente', {});
      ck = { passo: NV() ? 2 : 1, dados: { ...salvo }, entrega: { tipo: cfg().atendimento.retirada ? 'retirada' : 'visita', data: '', hora: '', endereco: pfp ? [pfp.endereco, pfp.numero, pfp.complemento].filter(Boolean).join(', ') : '', bairro: pfp ? pfp.bairro : '' }, metodo: cfg().pagamento.pix ? 'pix' : 'credito', parcelas: 1, cupom: '' };
      modal('', 'm'); renderCheckout();
      if (NV()) Nuvem.atualizarHorarios().then(() => { if (ck && ck.passo === 2) renderCheckout(); });
    },
    async simularPix(id) {
      if (!NV()) { LX.pagarPedido(id, 'pix', 1); return; }
      try { const r = await Nuvem.api('simular', { id }); sucesso(r.pedido); } catch (e) { toast(e.message); }
    },
    medidor: () => medidor(),
    agendar() {
      const dias = LX.proximosDiasComHorario(10); let dia = dias[0] || ''; let hora = ''; const salvo = ls.get('luxvora_cliente', {});
      const c = modal('<div class="ck" id="agCorpo"></div>', 'm');
      function render() {
        const slots = dia ? LX.slotsDisponiveis(dia) : [];
        $('#agCorpo', c).innerHTML = `<h3>Atendimento em casa</h3><p class="sub">Agende um horário e uma consultora vai até você para apresentar as peças e tirar suas dúvidas.</p>
          <div class="grid2"><div class="campo"><label>Nome</label><input id="aNome" value="${esc(salvo.nome || '')}"></div><div class="campo"><label>WhatsApp</label><input id="aFone" inputmode="tel" value="${esc(salvo.whatsapp || '')}"></div><div class="campo"><label>Endereço</label><input id="aEnd"></div><div class="campo"><label>Bairro</label><input id="aBairro"></div></div>
          <div class="campo" style="margin-top:12px"><label>O que você gostaria de ver?</label><input id="aObs" placeholder="Ex.: anéis delicados aro 16, presente para minha mãe…"></div>
          <p style="margin:18px 0 8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--suave)">Dia e horário</p>
          ${dias.length ? `<div class="dias">${dias.map((iso) => { const dt = new Date(iso + 'T12:00:00'); return `<button class="dia ${dia === iso ? 'on' : ''}" data-dia="${iso}"><small>${LX.DIAS_SEMANA[dt.getDay()].slice(0, 3)}</small><b>${dt.getDate()}</b><small>${LX.MESES[dt.getMonth()].slice(0, 3)}</small></button>`; }).join('')}</div><div class="horas">${slots.map((s) => `<button class="${hora === s ? 'on' : ''}" data-hora="${s}">${s}</button>`).join('')}</div>` : '<p class="nota-teste">Sem horários livres nos próximos dias — envie assim mesmo que combinamos pelo WhatsApp.</p>'}
          <label class="check" style="margin-top:16px"><input type="checkbox" id="aLgpd"> Autorizo o contato pelo WhatsApp para confirmar a visita.</label>
          <div class="erro" id="aErro"></div><div style="display:flex;justify-content:flex-end"><button class="btn btn-rose" id="aOk">Agendar visita</button></div>`;
        const guarda = () => ({ n: $('#aNome', c).value, f: $('#aFone', c).value, e: $('#aEnd', c).value, b: $('#aBairro', c).value, o: $('#aObs', c).value });
        const repoe = (g) => { $('#aNome', c).value = g.n; $('#aFone', c).value = g.f; $('#aEnd', c).value = g.e; $('#aBairro', c).value = g.b; $('#aObs', c).value = g.o; };
        $$('[data-dia]', c).forEach((b) => b.onclick = () => { const g = guarda(); dia = b.dataset.dia; hora = ''; render(); repoe(g); });
        $$('[data-hora]', c).forEach((b) => b.onclick = () => { const g = guarda(); hora = b.dataset.hora; render(); repoe(g); });
        $('#aOk', c).onclick = () => {
          const g = guarda(); const er = (t) => ($('#aErro', c).textContent = t);
          if (g.n.trim().length < 3) return er('Informe seu nome.'); if (LX.soDigitos(g.f).length < 10) return er('WhatsApp inválido.'); if (g.e.trim().length < 5) return er('Informe o endereço.');
          if (dias.length && !hora) return er('Escolha um horário.'); if (!$('#aLgpd', c).checked) return er('Autorize o contato para confirmarmos.');
          const pronto = () => { ls.set('luxvora_cliente', { nome: g.n, whatsapp: g.f }); $('#agCorpo', c).innerHTML = `<div class="sucesso" style="padding:30px 0"><div class="ok"><svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 20l7 7 14-15"/></svg></div><h3 class="serif" style="font-size:36px;font-weight:400">Visita agendada!</h3><p style="color:var(--suave);margin-top:10px">${dia ? LX.dataBR(dia) + ' às ' + hora : 'Vamos combinar o horário'} — confirmaremos pelo WhatsApp.</p></div>`; confete(); };
          if (NV()) { $('#aOk', c).disabled = true; Nuvem.api('agendar', { nome: g.n, whatsapp: g.f, endereco: g.e, bairro: g.b, obs: g.o, data: dia, hora, consentimento: true }).then(pronto).catch((e) => { $('#aOk', c).disabled = false; er(e.message); if (e.status === 409) Nuvem.atualizarHorarios(); }); return; }
          const cli = LX.upsertCliente({ nome: g.n, whatsapp: g.f, endereco: g.e, bairro: g.b, consentimento: true, origem: 'site' });
          LX.db.agenda.push({ id: LX.uid('ag_'), criadoEm: LX.agoraISO(), tipo: 'visita', data: dia || LX.hojeISO(), hora: hora || 'a combinar', clienteId: cli.id, cliente: cli.nome, whatsapp: cli.whatsapp, endereco: g.e, bairro: g.b, vendedoraId: '', status: hora ? 'agendado' : 'solicitado', obs: g.o, origem: 'site' });
          LX.auditar('Visita solicitada pelo site', cli.nome + ' — ' + LX.dataBR(dia) + ' ' + hora); LX.salvar();
          ls.set('luxvora_cliente', { nome: g.n, whatsapp: g.f });
          $('#agCorpo', c).innerHTML = `<div class="sucesso" style="padding:30px 0"><div class="ok"><svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 20l7 7 14-15"/></svg></div><h3 class="serif" style="font-size:36px;font-weight:400">Visita agendada!</h3><p style="color:var(--suave);margin-top:10px">${dia ? LX.dataBR(dia) + ' às ' + hora : 'Vamos combinar o horário'} — confirmaremos pelo WhatsApp.</p></div>`;
          confete();
        };
      }
      render();
    },
    async aviseme(id) {
      const p = LX.achar('produtos', id);
      if (!Nuvem.conta.logada() || !(Nuvem.conta.perfil && Nuvem.conta.perfil.cadastro)) return UI.conta(Nuvem.conta.logada() ? 'completar' : 'entrar', () => UI.aviseme(id), `Entre na sua conta para avisarmos quando "${p ? p.nome : 'a peça'}" voltar.`);
      try { const r = await Nuvem.api('aviseme', { produtoId: id }); UI.fecharTudo(); toast(r.ja ? 'Você já está na lista — avisaremos pelo WhatsApp 💌' : '💌 Combinado! Avisaremos pelo WhatsApp quando chegar.'); } catch (e) { toast(e.message); }
    },
    /* Minha conta: entrar, criar, completar cadastro, dados, pedidos */
    conta(modo, depois, motivo, fresco) {
      if (!NV()) return toast('Cadastro disponível na versão publicada da loja.');
      if (typeof depois === 'function') UI._depoisConta = depois;
      if (!modo) modo = Nuvem.conta.logada() ? ((Nuvem.conta.perfil && Nuvem.conta.perfil.cadastro) ? 'dados' : 'completar') : 'entrar';
      if (modo === 'senha') modo = 'dados';
      const pf = (Nuvem.conta.perfil && Nuvem.conta.perfil.perfil) || {};
      const cPessoais = (d) => `<div class="campo"><label>Nome completo *</label><input id="cNome" value="${esc(d.nome || '')}" maxlength="80" autocomplete="name"></div>
        <div class="campo"><label>WhatsApp *</label><input id="cFone" inputmode="tel" value="${esc(d.whatsapp || '')}" placeholder="(66) 9 9999-9999" autocomplete="tel"></div>
        <div class="campo"><label>Aniversário <small>(ganhe um mimo)</small></label><input id="cNiver" type="date" value="${esc(d.aniversario || '')}"></div>
        <div class="campo"><label>Seu aro <small>(opcional)</small></label><input id="cAro" value="${esc(d.aro || '')}" maxlength="6" placeholder="ex.: 16"></div>
        <div class="campo"><label>CPF <small>(opcional — para nota fiscal)</small></label><input id="cCpf" inputmode="numeric" value="${esc(d.cpf || '')}" maxlength="14"></div>`;
      const cEndereco = (d) => `<div class="campo"><label>CEP <small id="cCepSt">(preenche o endereço sozinho)</small></label><input id="cCep" inputmode="numeric" autocomplete="postal-code" value="${esc(d.cep ? String(d.cep).replace(/^(\d{5})(\d{3})$/, '$1-$2') : '')}" maxlength="9" placeholder="78550-000"></div>
        <div class="campo"><label>Número *</label><input id="cNum" value="${esc(d.numero || '')}" maxlength="12" placeholder="nº da casa ou prédio" inputmode="numeric"></div>
        <div class="campo full"><label>Rua</label><input id="cEnd" value="${esc(d.endereco || '')}" maxlength="150" autocomplete="off" placeholder="preenchido pelo CEP"></div>
        <div class="campo"><label>Bairro</label><input id="cBairro" value="${esc(d.bairro || '')}" maxlength="60" autocomplete="off" placeholder="preenchido pelo CEP"></div>
        <div class="campo"><label>Complemento <small>(apto, bloco…)</small></label><input id="cComp" value="${esc(d.complemento || '')}" maxlength="60" placeholder="ex.: apto 302, bloco B"></div>
        <input type="hidden" id="cCidade">`;
      const cExtras = (d, novo) => `<label class="check" style="margin-top:12px"><input type="checkbox" id="cMkt" ${d.marketing ? 'checked' : ''}> Quero receber novidades e ofertas pelo WhatsApp</label>
        ${novo ? `<label class="check"><input type="checkbox" id="cLgpd"> Li e aceito a <a href="#" onclick="UI.privacidade();return false">política de privacidade</a> *</label>` : ''}`;
      const campos = (d, novo) => `<div class="grid2">${cPessoais(d)}${cEndereco(d)}</div>${cExtras(d, novo)}`;
      const v = (sel, k, f) => { const e = $(sel); return e ? (f ? f(e) : e.value.trim()) : (pf[k] != null ? pf[k] : ''); };
      const ler = () => ({ nome: v('#cNome', 'nome'), whatsapp: v('#cFone', 'whatsapp'), aniversario: v('#cNiver', 'aniversario'), aro: v('#cAro', 'aro'), cep: v('#cCep', 'cep'), bairro: v('#cBairro', 'bairro'), endereco: v('#cEnd', 'endereco'), numero: v('#cNum', 'numero'), complemento: v('#cComp', 'complemento'), cpf: v('#cCpf', 'cpf'), marketing: v('#cMkt', 'marketing', (e) => e.checked) === true, consentimento: $('#cLgpd') ? $('#cLgpd').checked : true });
      const validar = (d) => { if (d.nome.length < 3) return 'Informe seu nome completo.'; if (!foneOk(d.whatsapp)) return 'Informe o WhatsApp com DDD, ex.: (66) 99999-9999.'; if (d.cpf && LX.soDigitos(d.cpf).length !== 11) return 'CPF com 11 números (ou deixe em branco).'; if (d.endereco && !d.numero) return 'Informe o número da casa ou do prédio.'; if (!d.consentimento) return 'É preciso aceitar a política de privacidade.'; return ''; };
      const fim = () => { const f = UI._depoisConta; UI._depoisConta = null; if (f) f(); else UI.fecharTudo(); };
      const MENU_C = [['dados', 'Dados pessoais'], ['endereco', 'Endereço'], ['pedidos', 'Pedidos']];
      const casca = (on, corpo) => `<div class="conta-topo"><h3>Minha conta</h3><p class="sub">Olá, ${esc((pf.nome || '').split(' ')[0] || 'cliente')} · ${esc(pf.email || Nuvem.conta.email())}</p></div>
        <div class="conta-g"><nav class="menu-c">${MENU_C.map(([k, t]) => `<button class="${on === k ? 'on' : ''}" onclick="UI.conta('${k}')">${t}</button>`).join('')}<button class="sair-c" id="cSair">Sair</button></nav><div class="conta-corpo">${corpo}</div></div>`;
      let h = '<div class="ck conta">';
      if (modo === 'entrar' || modo === 'criar') {
        h += `<h3>${modo === 'entrar' ? 'Entrar' : 'Criar minha conta'}</h3>${motivo ? `<p class="sub">${esc(motivo)}</p>` : '<p class="sub">Acompanhe pedidos, certificados e compre mais rápido.</p>'}
          <div class="abas-c"><button class="${modo === 'entrar' ? 'on' : ''}" id="cTabE">Já tenho conta</button><button class="${modo === 'criar' ? 'on' : ''}" id="cTabC">Criar conta</button></div>
          <div class="grid2"><div class="campo"><label>E-mail *</label><input id="cEmail" type="email" autocomplete="email"></div><div class="campo"><label>Senha *${modo === 'criar' ? ' <small>(8+ com letras e números)</small>' : ''}</label><input id="cSenha" type="password" autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}"></div></div>
          ${modo === 'criar' ? campos({}, true) : '<button class="lk" id="cEsq" style="margin-top:8px">Esqueci minha senha</button>'}
          <div class="erro" id="cErro"></div><div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn btn-escuro" id="cOk">${modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button></div>`;
      } else if (modo === 'recuperar') {
        h += `<h3>Esqueci minha senha</h3><p class="sub">Digite o e-mail da sua conta. Enviamos um link para você criar uma senha nova.</p>
          <div id="rForm"><div class="campo"><label>E-mail</label><input id="cEmail" type="email" autocomplete="email" value="${esc(UI._emailRec || '')}"></div>
          <div class="erro" id="cErro"></div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:8px;flex-wrap:wrap"><button class="lk" id="cVolta">Voltar para entrar</button><button class="btn btn-escuro" id="cOk">Enviar link</button></div></div>
          <div id="rOk" style="display:none"><div class="resumo" style="margin-top:6px"><p style="font-size:15px;line-height:1.6">📩 Pronto! Se <b id="rMail"></b> tiver conta na loja, o link para criar a nova senha chega em alguns minutos.</p><p style="font-size:13px;color:var(--suave);margin-top:6px">Não chegou? Confira a caixa de spam ou promoções. O link vale por pouco tempo.</p></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-escuro" id="cVolta2">Voltar para entrar</button></div></div>`;
      } else if (modo === 'completar') {
        h += `<h3>Complete seu cadastro</h3><p class="sub">${esc(motivo || 'Só mais alguns dados para finalizar.')} <span style="color:var(--suave)">(${esc(Nuvem.conta.email())})</span></p>${campos(pf, true)}
          <div class="erro" id="cErro"></div><div style="display:flex;justify-content:space-between;margin-top:10px"><button class="btn btn-linha" id="cSair">Sair</button><button class="btn btn-escuro" id="cOk">Salvar e continuar</button></div>`;
      } else if (modo === 'dados') {
        h += casca('dados', `<h4 class="tit-c">Dados pessoais</h4><div class="grid2">${cPessoais(pf)}</div>${cExtras(pf, false)}
          <div class="erro" id="cErro"></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-escuro" id="cOk">Salvar</button></div>`);
      } else if (modo === 'endereco') {
        h += casca('endereco', `<h4 class="tit-c">Endereço de entrega</h4><div class="grid2">${cEndereco(pf)}</div>
          <div class="erro" id="cErro"></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-escuro" id="cOk">Salvar</button></div>`);
      } else {
        const ps = (Nuvem.conta.perfil && Nuvem.conta.perfil.pedidos) || []; const av = (Nuvem.conta.perfil && Nuvem.conta.perfil.avisos) || [];
        h += casca('pedidos', `<h4 class="tit-c">Pedidos</h4>
          ${ps.length ? ps.map((p) => `<div class="ped-c"><div class="linha-t"><b style="font-weight:500">Pedido #${p.numero}</b><span>${brl(p.total)}</span></div><div class="linha-t"><span>${LX.dataBR(p.criadoEm)} · ${esc(LX.STATUS_PAG[p.pagamento.status] || '')}</span><span class="st-c">${esc(LX.STATUS_PEDIDO[p.status] || p.status)}</span></div><small>${p.itens.map((i) => esc(i.qtd + '× ' + i.nome)).join(' · ')}</small>
            ${(p.certificados || []).length ? `<div style="margin-top:8px">${p.certificados.map((c) => `<button class="btn btn-linha btn-sm" style="margin:0 6px 6px 0" onclick="UI.verCertificado('${esc(c)}')">📜 ${esc(c)}</button>`).join('')}</div>` : ''}
            ${p.nf ? `<div style="margin-top:6px;font-size:13px">🧾 ${p.nf.consolidada ? 'Incluída na nota fiscal mensal' + (p.nf.numero ? ' nº ' + esc(p.nf.numero) : '') : 'Nota fiscal' + (p.nf.numero ? ' nº ' + esc(p.nf.numero) : '')}${p.nf.danfeUrl ? ` · <a href="${esc(p.nf.danfeUrl)}" target="_blank" rel="noopener" style="color:var(--acento)">baixar PDF</a>` : ''}</div>` : ''}</div>`).join('') : '<p class="nota">Você ainda não tem pedidos. Que tal escolher sua primeira peça? 💎</p>'}
          ${av.length ? `<p style="margin:16px 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--suave)">Avise-me quando chegar</p>${av.map((a) => `<div class="linha-t"><span>${esc(a.produto)}</span><span>aguardando</span></div>`).join('')}` : ''}`);
      }
      h += '</div>';
      const c = modal(h, 'm'); const erro = (t) => { const e = $('#cErro'); if (e) e.textContent = t; };
      const ocupado = (b, t) => { if (b) { b.disabled = !!t; if (t) { b.dataset.t = b.textContent; b.textContent = t; } else if (b.dataset.t) b.textContent = b.dataset.t; } };
      if ($('#cTabE')) $('#cTabE').onclick = () => UI.conta('entrar', null, motivo);
      if ($('#cTabC')) $('#cTabC').onclick = () => UI.conta('criar', null, motivo);
      if ($('#cSair')) $('#cSair').onclick = async () => { await Nuvem.conta.sair(); UI.fecharTudo(); toast('Você saiu da sua conta'); };
      if ($('#cEsq')) $('#cEsq').onclick = () => { UI._emailRec = ($('#cEmail').value || '').trim(); UI.conta('recuperar', null, motivo); };
      if ($('#cVolta')) $('#cVolta').onclick = () => UI.conta('entrar', null, motivo);
      if ($('#cVolta2')) $('#cVolta2').onclick = () => UI.conta('entrar', null, motivo);
      if (modo === 'pedidos' && !fresco) Nuvem.conta.recarregar().then(() => { const on = $('.conta .menu-c button.on'); if (on && on.textContent === 'Pedidos') UI.conta('pedidos', null, null, true); }).catch(() => {});
      const ok = $('#cOk'); if (!ok) return c;
      ok.onclick = async () => {
        erro('');
        try {
          if (modo === 'entrar') { const em = $('#cEmail').value; const se = $('#cSenha').value; if (!em || !se) return erro('Informe e-mail e senha.'); ocupado(ok, 'Entrando…'); const r = await Nuvem.conta.entrar(em, se); if (!r.cadastro) return UI.conta('completar', null, motivo); toast('Bem-vinda de volta ✨'); return fim(); }
          if (modo === 'criar') { const em = $('#cEmail').value.trim(); const se = $('#cSenha').value; const d = ler(); const v = validar(d); if (v) return erro(v); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return erro('Informe um e-mail válido.'); ocupado(ok, 'Criando…'); await Nuvem.conta.criar(em, se, d); ls.set('luxvora_nome', d.nome.split(' ')[0]); toast('Conta criada! ✨'); return fim(); }
          if (modo === 'completar') { const d = ler(); const v = validar(d); if (v) return erro(v); ocupado(ok, 'Salvando…'); await Nuvem.conta.completar(d); return fim(); }
          if (modo === 'dados' || modo === 'endereco') { const d = ler(); const vv = validar(d); if (vv) return erro(vv); ocupado(ok, 'Salvando…'); await Nuvem.conta.atualizar(d); toast(modo === 'endereco' ? 'Endereço atualizado' : 'Dados atualizados'); ocupado(ok, ''); return; }
          if (modo === 'recuperar') { const em = $('#cEmail').value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return erro('Informe o e-mail da sua conta.'); ocupado(ok, 'Enviando…'); await Nuvem.conta.recuperar(em); UI._emailRec = em; $('#rMail').textContent = em; $('#rForm').style.display = 'none'; $('#rOk').style.display = ''; return; }
        } catch (e) { erro(e.message); ocupado(ok, ''); }
      };
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') ok.click(); });
      return c;
    },
    async novaSenha(oob) {
      const c = modal(`<div class="ck conta"><h3>Criar nova senha</h3><p class="sub" id="nsSub">Conferindo o link…</p>
        <div id="nsForm" style="display:none"><div class="grid2"><div class="campo"><label>Nova senha <small>(8+ com letras e números)</small></label><input id="nsA" type="password" autocomplete="new-password"></div><div class="campo"><label>Repita a nova senha</label><input id="nsB" type="password" autocomplete="new-password"></div></div>
        <div class="erro" id="cErro"></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-escuro" id="nsOk">Salvar nova senha</button></div></div>
        <div id="nsFim" style="display:none"><div class="resumo"><p style="font-size:15px">✨ Senha nova criada! Agora é só entrar com ela.</p></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-escuro" id="nsEntrar">Entrar</button></div></div></div>`, 'm');
      const erro = (t) => { $('#cErro', c).textContent = t; };
      let email = '';
      try { email = await Nuvem.conta.codigoSenha(oob); $('#nsSub', c).innerHTML = 'Conta: <b>' + esc(email) + '</b>'; $('#nsForm', c).style.display = ''; setTimeout(() => $('#nsA', c).focus(), 50); }
      catch (e) { $('#nsSub', c).innerHTML = esc(e.message) + ' <button class="lk" id="nsNovo">Pedir novo link</button>'; $('#nsNovo', c).onclick = () => UI.conta('recuperar'); return c; }
      $('#nsOk', c).onclick = async () => {
        const a = $('#nsA', c).value, b = $('#nsB', c).value; if (a !== b) return erro('As duas senhas não estão iguais.');
        const bt = $('#nsOk', c); bt.disabled = true; bt.textContent = 'Salvando…';
        try { await Nuvem.conta.novaSenha(oob, a); $('#nsForm', c).style.display = 'none'; $('#nsFim', c).style.display = ''; $('#nsSub', c).textContent = ''; UI._emailRec = email; }
        catch (e) { erro(e.message); bt.disabled = false; bt.textContent = 'Salvar nova senha'; }
      };
      $('#nsEntrar', c).onclick = () => { UI.conta('entrar'); setTimeout(() => { const i = $('#cEmail'); if (i) i.value = email; }, 30); };
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') $('#nsOk', c).click(); });
      return c;
    },
    acompanhar(numero) {
      const salvo = ls.get('luxvora_cliente', {});
      const c = modal(`<div class="ck"><h3>Acompanhar pedido</h3><p class="sub">Digite o número do pedido e o WhatsApp usado na compra.</p><div class="grid2"><div class="campo"><label>Nº do pedido</label><input id="tNum" value="${esc(numero || '')}" inputmode="numeric"></div><div class="campo"><label>WhatsApp</label><input id="tFone" value="${esc(salvo.whatsapp || '')}" inputmode="tel"></div></div><div style="margin-top:14px"><button class="btn btn-escuro" id="tOk">Consultar</button></div><div id="tRes" style="margin-top:20px"></div></div>`, 'p');
      const ver = async () => {
        const n = Number(LX.soDigitos($('#tNum', c).value)); const f = LX.soDigitos($('#tFone', c).value);
        let p, certs;
        if (NV()) { try { const r = await Nuvem.api('acompanhar', { numero: n, whatsapp: f }); p = r.pedido; certs = r.certificados; } catch (e) { $('#tRes', c).innerHTML = `<p class="erro">${esc(e.message)}</p>`; return; } }
        else { p = LX.db.pedidos.find((x) => x.numero === n && LX.soDigitos(x.cliente.whatsapp) === f); if (p) certs = LX.db.certificados.filter((x) => x.pedidoId === p.id && !x.revogado); }
        if (!p) { $('#tRes', c).innerHTML = '<p class="erro">Pedido não encontrado. Confira os dados.</p>'; return; }
        const etapas = ['novo', 'confirmado', 'separado', 'rota', 'entregue']; if (p.status === 'agendado') p = Object.assign({}, p, { status: 'confirmado' }); const idx = p.status === 'cancelado' ? -1 : Math.max(etapas.indexOf(p.status), p.pagamento.status === 'aprovado' ? 1 : 0);
        $('#tRes', c).innerHTML = `<div class="resumo"><div class="linha-t"><b style="font-weight:500">Pedido #${p.numero}</b><span>${brl(p.total)}</span></div><div class="linha-t"><span>Pagamento</span><span>${LX.STATUS_PAG[p.pagamento.status]}</span></div><div class="linha-t"><span>Situação</span><span>${LX.STATUS_PEDIDO[p.status]}</span></div>${p.entrega.data ? `<div class="linha-t"><span>${p.entrega.tipo === 'visita' ? 'Visita' : 'Retirada'}</span><span>${LX.dataBR(p.entrega.data)} ${p.entrega.hora || ''}</span></div>` : ''}</div>
          ${idx >= 0 ? `<div style="display:flex;gap:4px;margin:6px 0 14px">${etapas.map((e, i) => `<div style="flex:1;text-align:center;font-size:11px;color:${i <= idx ? 'var(--tinta)' : '#b5aca6'}"><div style="height:4px;border-radius:4px;margin-bottom:6px;background:${i <= idx ? 'var(--acento)' : 'var(--linha)'}"></div>${LX.STATUS_PEDIDO[e]}</div>`).join('')}</div>` : ''}
          ${certs.length ? `<p style="font-size:13px;color:var(--suave);margin-bottom:6px">Seus certificados:</p>${certs.map((x) => `<button class="btn btn-linha btn-sm" style="margin:0 6px 6px 0" onclick="UI.verCertificado('${x.codigo}')">📜 ${esc(x.produto)}</button>`).join('')}` : ''}`;
      };
      $('#tOk', c).onclick = ver; if (numero) ver();
    },
    verCertificado(codigo) {
      const c = modal(`<div class="cert"><div class="ck" style="padding-bottom:0"><h3>Verificar certificado</h3><p class="sub">Digite o código que acompanha a sua peça.</p><div style="display:flex;gap:10px"><div class="campo" style="flex:1"><input id="cCod" placeholder="LX-XXXX-XXXX" value="${esc(codigo || '')}" style="text-transform:uppercase"></div><button class="btn btn-escuro" id="cOk">Verificar</button></div></div><div id="cRes"></div></div>`, 'm');
      const ver = async () => {
        const cod = $('#cCod', c).value.trim(); if (!cod) return; let x = null;
        if (NV()) { try { x = await Nuvem.certificado(cod); } catch (e) { x = null; } } else x = LX.acharCertificado(cod);
        if (!x) { $('#cRes', c).innerHTML = `<div class="doc" style="margin:28px;border-radius:20px;background:var(--escura);color:#fff;padding:40px;text-align:center"><span class="valido invalido" style="display:inline-flex;gap:8px;border-radius:20px;padding:8px 16px;background:rgba(230,100,100,.15);color:#f3a6a6">✕ Código não encontrado</span><p style="margin-top:14px;color:#aeb2b8">Confira o código ou fale com a nossa equipe.</p></div>`; return; }
        const fim = LX.addDias(x.data, x.garantiaDias); const vig = fim >= LX.hojeISO();
        $('#cRes', c).innerHTML = `<div class="doc"><div class="lg">${LX.logoHTML('full', 'escuro')}</div><small style="letter-spacing:.3em;font-size:11px;color:#9da2a9">CERTIFICADO DE AUTENTICIDADE</small><h3>${esc(x.produto)}</h3>
          <span class="valido ${x.revogado ? 'invalido' : ''}">${x.revogado ? '✕ Certificado cancelado' : '✓ Peça autêntica · ' + esc(x.material)}</span>
          <div class="dados"><div><small>Código</small>${esc(x.codigo)}</div><div><small>Categoria</small>${esc(x.categoria)}</div><div><small>Data da compra</small>${LX.dataBR(x.data)}</div><div><small>Proprietária</small>${esc(x.cliente)}</div><div><small>Garantia</small>${x.garantiaDias} dias · ${vig ? 'vigente até ' + LX.dataBR(fim) : 'encerrada em ' + LX.dataBR(fim)}</div><div><small>Pedido</small>#${x.numero}</div></div>
          <p style="font-size:12px;color:#8d9299">Verificado em ${LX.dataHoraBR(LX.agoraISO())} · ${esc(cfg().marca.nome)}</p></div>`;
        history.replaceState(null, '', '?cert=' + x.codigo);
      };
      $('#cOk', c).onclick = ver; if (codigo) ver();
    },
    compartilharLista() {
      const nome = ($('#nomeLista').value || '').trim() || 'Alguém especial'; ls.set('luxvora_nome', nome);
      const url = location.href.split('?')[0].split('#')[0] + '?lista=' + desejos.join(',') + '&de=' + encodeURIComponent(nome);
      const msg = `🎁 Dica de presente! Separei as peças que eu amaria ganhar da ${cfg().marca.nome}: ${url}`;
      if (navigator.share) navigator.share({ title: 'Minha lista de desejos', text: msg }).catch(() => {});
      else window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
    },
    privacidade() {
      const m = cfg().marca;
      modal(`<div class="ck"><h3>Política de privacidade</h3><div style="color:var(--suave);line-height:1.75;font-weight:300;display:grid;gap:12px;margin-top:10px">
        <p>A ${esc(m.nome)} coleta apenas os dados necessários para atender você: nome, WhatsApp, e-mail (opcional), aniversário (opcional) e endereço quando há visita.</p>
        <p><b>Para que usamos:</b> processar e entregar pedidos, agendar visitas, emitir certificados de autenticidade e — somente se você autorizar — enviar novidades.</p>
        <p><b>Pagamentos:</b> são processados pelo Mercado Pago. Não armazenamos números de cartão.</p>
        <p><b>Seus direitos (LGPD):</b> você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento ${m.whatsapp ? 'pelo WhatsApp ' + esc(LX.foneBR(m.whatsapp)) : 'pelos nossos canais de atendimento'}.</p>
        <p><b>Compartilhamento:</b> não vendemos nem compartilhamos seus dados com terceiros para fins de marketing.</p>
        <p style="font-size:12.5px">Texto-base — recomendamos revisão por um profissional antes da publicação.</p></div></div>`, 'm');
    }
  };

  /* =======================================================================
     VORA — consultora virtual (motor local)
     Na publicação, `pensar()` pode consultar um modelo de IA real via
     Netlify Function, mantendo estes fluxos como base e fallback.
     ======================================================================= */
  const Vora = window.Vora = (function () {
    let conversa = null; let fluxo = null; let aberto = false;
    const box = () => $('#vMsgs');
    function registrar(de, txt) {
      if (!conversa) { conversa = { id: LX.uid('cv_'), criadoEm: LX.agoraISO(), mensagens: [], intencoes: [], produtos: [], cliente: ls.get('luxvora_cliente', {}) }; LX.db.conversas.unshift(conversa); if (LX.db.conversas.length > 300) LX.db.conversas.length = 300; }
      conversa.mensagens.push({ de, txt: String(txt).slice(0, 500), ts: LX.agoraISO() }); conversa.atualizadoEm = LX.agoraISO();
      try { LX.salvar(); } catch (e) { /* ignore */ }
    }
    function intencao(t) { if (conversa && !conversa.intencoes.includes(t)) conversa.intencoes.push(t); }
    function rolar() { const b = box(); b.scrollTop = b.scrollHeight; }
    function bolha(txt, de = 'v') { const d = document.createElement('div'); d.className = 'msg ' + de; d.innerHTML = txt; box().appendChild(d); rolar(); return d; }
    function sugestoes(lista) { if (!lista || !lista.length) return; const d = document.createElement('div'); d.className = 'sugs'; lista.forEach((s) => { const b = document.createElement('button'); b.textContent = s; b.onclick = () => { d.remove(); usuario(s); }; d.appendChild(b); }); box().appendChild(d); rolar(); }
    function cartoes(ps) {
      if (!ps.length) return; const d = document.createElement('div'); d.className = 'vprods';
      d.innerHTML = ps.map((p) => `<div class="vprod" data-id="${p.id}"><img src="${LX.fotoProduto(p)}" alt=""><div>${esc(p.nome)}<b>${brl(LX.precoAtual(p))}</b></div></div>`).join('');
      $$('.vprod', d).forEach((el) => el.onclick = () => { UI.produto(el.dataset.id); });
      box().appendChild(d); rolar(); if (conversa) ps.forEach((p) => { if (!conversa.produtos.includes(p.nome)) conversa.produtos.push(p.nome); });
    }
    function dizer(txt, sugs, prods, atraso = 650) {
      const dig = bolha('<i></i><i></i><i></i>'); dig.classList.add('dig');
      setTimeout(() => { dig.remove(); bolha(txt); registrar('vora', txt.replace(/<[^>]+>/g, '')); if (prods) cartoes(prods); sugestoes(sugs); }, atraso);
    }
    function usuario(txt) { bolha(esc(txt), 'u'); registrar('cliente', txt); setTimeout(() => (usarIA() ? pensarIA(txt) : pensar(txt)), 120); }
    // Vora com IA (GPT pela Netlify). Se a IA falhar, cai nas respostas prontas.
    const usarIA = () => NV() && window.Nuvem && Nuvem.ia && !(cfg().ia && cfg().ia.vora === false) && !(fluxo && fluxo.tipo === 'lead');
    async function pensarIA(t) {
      const dig = bolha('<i></i><i></i><i></i>'); dig.classList.add('dig');
      try {
        const r = await Nuvem.ia('vora', { mensagens: (conversa && conversa.mensagens) || [{ de: 'cliente', txt: t }] });
        dig.remove(); const txt = esc(r.resposta).replace(/\n/g, '<br>'); bolha(txt); registrar('vora', r.resposta); intencao('ia');
        const ps = (r.produtos || []).map((id) => LX.achar('produtos', id)).filter((p) => p && p.estoque > 0); if (ps.length) cartoes(ps);
        const m = cfg().marca; const bt = [];
        if ((r.acoes || []).includes('medir_aro')) bt.push(['💍 Medir meu aro', () => UI.medidor()]);
        if ((r.acoes || []).includes('agendar')) bt.push(['📅 Agendar visita', () => UI.agendar()]);
        if ((r.acoes || []).includes('colecao')) bt.push(['✨ Ver a coleção', () => { window.Vora.fechar(); const c = document.getElementById('colecao'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }]);
        if ((r.acoes || []).includes('whatsapp') && m.whatsapp) bt.push(['💬 Falar no WhatsApp', () => window.open(LX.waLink(m.whatsapp, 'Olá! Vim pela Vora no site da ' + m.nome + ' ✨'), '_blank', 'noopener')]);
        if (bt.length) { const d = document.createElement('div'); d.className = 'sugs'; bt.forEach(([n, f]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; d.appendChild(b); }); box().appendChild(d); rolar(); }
      } catch (e) { dig.remove(); pensar(t); }
    }

    const MENU = ['🎁 Quero um presente', '✨ Procurando para mim', '💍 Como medir meu aro?', '💳 Formas de pagamento', '🚗 Retirada e visita', '🤍 Cuidados com a prata'];
    const temProdutos = () => LX.produtosAtivos().some((p) => p.estoque > 0);
    function recomendar(pref) {
      let ps = LX.produtosAtivos().filter((p) => p.estoque > 0);
      const mapaPessoa = { mae: { e: ['Clássico', 'Delicado'], o: ['Presente'] }, namorada: { e: ['Romântico', 'Delicado'], o: ['Namoro', 'Presente'] }, amiga: { e: ['Moderno', 'Delicado'], o: ['Presente'] }, filha: { e: ['Delicado', 'Minimalista'], o: ['Presente'] }, eu: { e: [], o: [] }, homem: { e: ['Moderno'], o: [], pub: 'Masculino' } };
      const mp = mapaPessoa[pref.pessoa] || { e: [], o: [] };
      const scored = ps.map((p) => {
        let s = 0; const v = LX.precoAtual(p);
        if (pref.max) s += v <= pref.max ? (v >= (pref.min || 0) ? 4 : 2) : -6;
        (p.estilos || []).forEach((e) => { if (pref.estilo === e) s += 3; if (mp.e.includes(e)) s += 1.5; });
        (p.ocasioes || []).forEach((o) => { if (pref.ocasiao === o) s += 3; if (mp.o.includes(o)) s += 1; });
        if (mp.pub) s += (p.publico || []).includes(mp.pub) ? 5 : -4; else if ((p.publico || []).includes('Masculino')) s -= 3;
        if (pref.cat && p.categoria === pref.cat) s += 4;
        if (p.destaque) s += .5;
        return { p, s };
      }).sort((a, b) => b.s - a.s);
      return scored.filter((x) => x.s > -3).slice(0, 4).map((x) => x.p);
    }
    function etapaPresente(t) {
      const n = LX.norm(t);
      if (!fluxo.pessoa) {
        const m = /mae|mamae/.test(n) ? 'mae' : /namorad|esposa|noiva|mulher|amor/.test(n) ? 'namorada' : /amig/.test(n) ? 'amiga' : /filh|crianca|sobrinh/.test(n) ? 'filha' : /mim|eu/.test(n) ? 'eu' : /namorado|marido|pai|homem|irmao/.test(n) ? 'homem' : null;
        if (!m) return dizer('Para quem é o presente? 💝', ['Mãe', 'Namorada / esposa', 'Amiga', 'Filha', 'Para um homem', 'Para mim']);
        fluxo.pessoa = m;
        return dizer(m === 'eu' ? 'Amo! Para qual momento? ✨' : 'Que lindo! E qual é a ocasião?', ['Aniversário', 'Namoro / Casamento', 'Dia a dia', 'Festa / Formatura', 'Só porque sim 💫']);
      }
      if (!fluxo.ocasiao) {
        fluxo.ocasiao = /namor|casa/.test(n) ? (/namor/.test(n) ? 'Namoro' : 'Casamento') : /dia a dia|todo dia/.test(n) ? 'Dia a dia' : /festa/.test(n) ? 'Festa' : /formatura/.test(n) ? 'Formatura' : 'Presente';
        return dizer('E o estilo dela' + (fluxo.pessoa === 'eu' ? ' (o seu!)' : '') + '?', ['Delicado', 'Marcante', 'Clássico', 'Moderno', 'Minimalista', 'Romântico']);
      }
      if (!fluxo.estilo) {
        const e = LX.ESTILOS.find((x) => n.includes(LX.norm(x))); fluxo.estilo = e || '';
        return dizer('Perfeito. Quanto você quer investir?', ['Até R$ 100', 'R$ 100 a 200', 'R$ 200 a 400', 'Acima de R$ 400']);
      }
      if (fluxo.max == null) {
        const nums = (t.match(/\d+/g) || []).map(Number);
        if (/acima/.test(n)) { fluxo.min = nums[0] || 400; fluxo.max = 99999; } else if (nums.length >= 2) { fluxo.min = nums[0]; fluxo.max = nums[1]; } else if (nums.length) { fluxo.min = 0; fluxo.max = nums[0]; } else { fluxo.max = 99999; }
        intencao('presente:' + fluxo.pessoa);
        const recs = recomendar(fluxo); const f = fluxo; fluxo = null;
        if (!recs.length) return dizer('Ainda não tenho peças disponíveis com esse perfil 😔 Quer falar com a nossa equipe ou ver a coleção completa?', ['Falar com a equipe', 'Ver toda a coleção']);
        return dizer(`Separei ${recs.length > 1 ? 'estas peças' : 'esta peça'} pensando ${f.pessoa === 'eu' ? 'em você' : 'nela'} — ${f.estilo ? 'estilo ' + f.estilo.toLowerCase() + ', ' : ''}${f.ocasiao.toLowerCase()}${f.max < 99999 ? ', até ' + brl(f.max) : ''}. Toque para ver detalhes:`, ['Embalagem para presente?', 'Como medir o aro?', 'Agendar consultora', 'Recomeçar'], recs);
      }
    }
    function buscarProdutos(n) {
      const termos = n.split(/\s+/).filter((w) => w.length > 2 && !['quero', 'tem', 'voces', 'algum', 'alguma', 'uma', 'um', 'para', 'com', 'que', 'ver', 'gostaria', 'procuro'].includes(w));
      if (!termos.length) return [];
      const raiz = (w) => w.replace(/(oes|aes|is|es|s)$/, '');
      return LX.produtosAtivos().filter((p) => { const h = LX.norm([p.nome, p.categoria, (p.estilos || []).join(' '), (p.ocasioes || []).join(' ')].join(' ')); return termos.some((w) => h.includes(raiz(w))); }).slice(0, 6);
    }
    function pensar(t) {
      const n = LX.norm(t); const c = cfg(); const m = c.marca;
      if (fluxo && fluxo.tipo === 'presente' && !/recomec|cancel|sair|menu/.test(n)) return etapaPresente(t);
      if (fluxo && fluxo.tipo === 'lead') {
        const fone = LX.soDigitos(t);
        if (fone.length >= 10 && NV()) { Nuvem.api('lead', { nome: fluxo.nome || 'Cliente (Vora)', whatsapp: t, motivo: fluxo.motivo || 'contato' }).catch(() => {}); conversa.cliente = { nome: fluxo.nome || '', whatsapp: t }; fluxo = null; return dizer('Anotado! ✨ A equipe vai te chamar no WhatsApp em breve.', MENU.slice(0, 3)); }
        if (fone.length >= 10) { const cli = LX.upsertCliente({ nome: fluxo.nome || 'Cliente (Vora)', whatsapp: t, origem: 'Vora', consentimento: true }); LX.db.leads.push({ id: LX.uid('ld_'), criadoEm: LX.agoraISO(), nome: cli.nome, whatsapp: cli.whatsapp, origem: 'Vora: ' + (fluxo.motivo || 'contato'), clienteId: cli.id }); conversa.cliente = { nome: cli.nome, whatsapp: cli.whatsapp }; LX.salvar(); fluxo = null; return dizer('Anotado! ✨ A equipe vai te chamar no WhatsApp em breve.', MENU.slice(0, 3)); }
        if (!fluxo.nome) { fluxo.nome = t.trim().slice(0, 60); return dizer(`Prazer, ${esc(fluxo.nome.split(' ')[0])}! Agora seu WhatsApp com DDD 📱`); }
        fluxo = null;
      }
      if (/recomec|^menu|inicio/.test(n)) { fluxo = null; return dizer('Claro! Como posso ajudar?', MENU); }
      if (/present|dica|surpreend|nao sei qual/.test(n) || /^mae$|namorada/.test(n)) {
        intencao('presente');
        if (!temProdutos()) return dizer('Nossa primeira coleção ainda está chegando 💎 Enquanto isso, posso tirar suas dúvidas ou te conectar com a equipe.', ['Falar com a equipe', 'Prata 925 é legítima?']);
        fluxo = { tipo: 'presente' }; return etapaPresente(t.replace(/present\w*/i, ''));
      }
      if (/para mim|pra mim|procurando/.test(n)) { intencao('pra mim'); if (!temProdutos()) return dizer('A coleção chega em breve! 💎 Quer falar com a equipe?', ['Falar com a equipe']); fluxo = { tipo: 'presente', pessoa: 'eu' }; return dizer('Que delícia se presentear! ✨ Para qual momento?', ['Dia a dia', 'Festa / Formatura', 'Trabalho', 'Só porque sim 💫']); }
      if (/aro|tamanho|medir|medida|numero do anel/.test(n)) { intencao('aro'); setTimeout(() => sugestoes(['Abrir medidor de aro']), 900); return dizer('É fácil! No nosso <b>medidor de aro</b> você calibra a tela com um cartão e coloca um anel seu sobre o círculo — em segundos aparece o número. Se preferir, a consultora leva um medidor físico na visita 💍'); }
      if (/abrir medidor/.test(n)) { UI.medidor(); return; }
      if (/pix|cartao|pagar|pagamento|parcel|boleto|credito|debito/.test(n)) { intencao('pagamento'); const p = c.pagamento; return dizer(`Aceitamos ${p.pix ? '<b>Pix</b> (aprovação na hora)' : ''}${p.pix && p.cartao ? ' e ' : ''}${p.cartao ? `<b>cartão de crédito</b> em até ${(c.parcelamento || {}).max || 12}x — no pagamento aparece em quantas vezes sai sem juros naquela compra` : ''}. Todo pagamento é processado pelo Mercado Pago — os dados do seu cartão não ficam com a gente 🔒`, ['Retirada e visita', 'Ver coleção']); }
      if (/entreg|retir|visita|frete|envi|correio|buscar|consultora|domicilio|casa/.test(n)) { intencao('entrega'); return dizer(`Atendemos ${esc(m.cidade)} de dois jeitos: <b>retirada</b> no horário que você escolher, ou uma <b>consultora leva o seu pedido até você</b> 🚗✨`, ['Ver coleção', 'Formas de pagamento']); }
      if (/agendar consultora|agendar/.test(n)) { UI.agendar(); return; }
      if (/escurec|limp|cuid|oxid|preta|manch/.test(n)) { intencao('cuidados'); return dizer('A prata pode escurecer com suor, perfume, cremes e cloro — é natural e tem volta 🤍 Dicas: guarde cada peça seca e separada, tire antes de piscina e banho, e limpe com flanela própria para prata.', ['Prata 925 é legítima?', 'Garantia']); }
      if (/925|legitim|verdadeir|original|autentic|banhad|folhead/.test(n)) { intencao('autenticidade'); return dizer('Prata 925 é a prata de lei: 92,5% de prata pura + 7,5% de outros metais para dar resistência. Cada peça vendida ganha um <b>certificado digital de autenticidade</b> com código único, que qualquer pessoa pode verificar aqui no site 📜', ['Verificar certificado', 'Garantia']); }
      if (/verificar certificado|certificado/.test(n)) { UI.verCertificado(); return; }
      if (/alerg/.test(n)) { return dizer('A Prata 925 costuma ser bem tolerada por quem tem sensibilidade a bijuterias comuns. Se você tem alergia conhecida a algum metal, fale com a equipe antes da compra que orientamos direitinho 🤍', ['Falar com a equipe']); }
      if (/garant|troca|defeito|devol/.test(n)) { intencao('garantia'); return dizer(`Todas as peças têm <b>garantia de ${c.regras.garantiaDias} dias</b> contra defeitos de fabricação, registrada no certificado digital. Para trocas, nossa equipe resolve com você pelo WhatsApp.`, ['Falar com a equipe']); }
      if (/embalag/.test(n)) { return dizer('Toda peça vai em embalagem especial, pronta para presentear 🎁 Se quiser um cartãozinho com mensagem, é só pedir para a equipe.', ['Falar com a equipe']); }
      if (/horari|abre|funciona|atendimento/.test(n)) { const d = c.atendimento.dias; const txt = [1, 2, 3, 4, 5, 6, 0].map((i) => d[i] ? `${LX.DIAS_SEMANA[i].slice(0, 3)} ${d[i][0]}–${d[i][1]}` : '').filter(Boolean).join(' · '); return dizer('Nossos horários de atendimento: ' + txt); }
      if (/atendente|humano|pessoa|whats|falar com|equipe/.test(n)) {
        intencao('humano');
        if (m.whatsapp) { const resumo = conversa ? conversa.mensagens.filter((x) => x.de === 'cliente').slice(-3).map((x) => x.txt).join(' / ') : ''; return dizer(`Claro! <a href="${LX.waLink(m.whatsapp, 'Olá! Vim pela Vora do site. ' + (resumo ? 'Eu estava perguntando: ' + resumo : ''))}" target="_blank" rel="noopener" style="color:var(--acento);font-weight:500">Clique aqui para falar com a equipe no WhatsApp</a> — já mandei o resumo da nossa conversa 💬`); }
        fluxo = { tipo: 'lead', motivo: 'quer atendimento' }; return dizer('Vou pedir para a equipe te chamar! Qual é o seu nome?');
      }
      if (/^(oi|ola|bom dia|boa tarde|boa noite|hey|eai)/.test(n)) return dizer('Oi! 💎 Sou a Vora. Posso te ajudar a escolher um presente, achar seu aro ou tirar dúvidas.', MENU);
      if (/obrigad|valeu|amei|perfeito/.test(n)) return dizer('Imagina! Estou aqui sempre que precisar ✨', ['Ver coleção', 'Quero um presente']);
      if (/ver colecao|colecao/.test(n)) { location.hash = 'colecao'; Vora.fechar(); return; }
      const ps = buscarProdutos(n);
      if (ps.length) { intencao('busca'); return dizer(`Encontrei ${ps.length} ${ps.length > 1 ? 'peças' : 'peça'} para você:`, ['Quero um presente', 'Formas de pagamento'], ps); }
      if (/anel|brinco|colar|pulseira|pingente|corrente|tornozeleira|choker|argola/.test(n)) return dizer('Ainda não tenho essa peça disponível 😔 Quer que eu peça para a equipe te avisar quando chegar?', ['Sim, me avise', 'Ver coleção']);
      if (/sim, me avise|me avise|avisar/.test(n)) { fluxo = { tipo: 'lead', motivo: 'avise-me' }; return dizer('Combinado! Qual é o seu nome?'); }
      intencao('nao entendeu');
      return dizer('Hum, essa eu ainda não sei responder 🙈 Posso te ajudar com uma destas opções, ou te conectar com a equipe:', ['🎁 Quero um presente', '💳 Formas de pagamento', 'Falar com a equipe']);
    }
    function boasVindas(modo) {
      box().innerHTML = '';
      const nome = ls.get('luxvora_nome', '');
      if (modo === 'presente') { dizer(`Oi${nome ? ', ' + esc(nome) : ''}! 💎 Vamos achar o presente perfeito juntas.`, null, null, 400); setTimeout(() => { if (!temProdutos()) return dizer('Nossa coleção ainda está chegando ✨ Posso te conectar com a equipe ou tirar dúvidas sobre a prata.', ['Falar com a equipe', 'Cuidados com a prata']); fluxo = { tipo: 'presente' }; etapaPresente(''); }, 900); return; }
      if (modo === 'pagamento') { dizer('Oi! 💳', null, null, 300); setTimeout(() => pensar('pagamento'), 500); return; }
      dizer(`Oi${nome ? ', ' + esc(nome) : ''}! Eu sou a <b>Vora</b>, consultora virtual da ${esc(cfg().marca.nome)} 💎 Como posso te ajudar hoje?`, MENU, null, 450);
    }
    return {
      abrir(modo) { $('#vora').classList.add('on'); $('#voraBtn').style.display = 'none'; if (!aberto || modo) { boasVindas(modo); aberto = true; } setTimeout(() => $('#vIn').focus(), 300); },
      fechar() { $('#vora').classList.remove('on'); $('#voraBtn').style.display = ''; },
      reiniciar() { fluxo = null; conversa = null; boasVindas(); },
      enviar(e) { e.preventDefault(); const v = $('#vIn').value.trim(); if (!v) return; $('#vIn').value = ''; $$('.sugs', box()).forEach((s) => s.remove()); usuario(v); },
      dizer
    };
  })();


  /* ---------- CEP: busca o endereço sozinho e deixa só o número para a cliente ---------- */
  let cepUlt = '';
  const buscarCep = async (e) => {
    const inp = e.target; if (!inp || inp.id !== 'cCep') return;
    const d = inp.value.replace(/\D/g, '').slice(0, 8); const fmt = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
    if (inp.value !== fmt) inp.value = fmt;
    const st = $('#cCepSt'); if (d.length < 8) { cepUlt = ''; if (st) st.textContent = '(preenche o endereço)'; return; }
    if (d === cepUlt || !NV()) return; cepUlt = d; if (st) st.textContent = '· buscando…';
    try {
      const r = await Nuvem.api('cep', { cep: d }); if (cepUlt !== d) return;
      if (!r.achou) { if (st) st.textContent = r.indisponivel ? '· preencha manualmente' : '· CEP não encontrado'; return; }
      const set = (id, v) => { const x = $('#' + id); if (x && v) { x.value = v; x.classList.add('auto-ok'); } };
      set('cEnd', r.rua); set('cBairro', r.bairro); const cid = $('#cCidade'); if (cid) cid.value = `${r.cidade}/${r.uf}`;
      if (st) st.textContent = `· ${r.cidade}/${r.uf}`;
      const alvo = r.rua ? $('#cNum') : $('#cEnd'); if (alvo) alvo.focus();
    } catch (x) { if (st) st.textContent = '· preencha manualmente'; }
  };
  ['input', 'change', 'blur', 'paste'].forEach((ev) => document.addEventListener(ev, (e) => setTimeout(() => buscarCep(e), ev === 'paste' ? 30 : 0), true));

  /* ---------- avaliações (depoimentos aprovados) ---------- */
  const estrelasHTML = (n) => `<span class="estr">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
  const depos = () => (LX.db.depoimentos || []);
  const deposDe = (id) => depos().filter((d) => (d.produtoIds || []).includes(id));
  const mediaDe = (id) => { const l = deposDe(id); return l.length ? l.reduce((s, d) => s + d.nota, 0) / l.length : 0; };
  const depoHTML = (d) => `<div class="depo">${d.foto ? `<img src="${esc(d.foto)}" alt="Foto de ${esc(d.nome)}" loading="lazy" onclick="UI.fotoDepo('${esc(d.foto)}')">` : ''}<div>${estrelasHTML(d.nota)}<p>${esc(d.texto || '')}</p><small>${esc(d.nome)}${d.produtos && d.produtos.length ? ' · ' + esc(d.produtos.slice(0, 2).join(', ')) : ''}</small></div></div>`;
  function renderDepos() {
    const sec = $('#secDepos'); if (!sec) return; const l = depos().filter((d) => d.nota >= 4);
    sec.style.display = l.length ? '' : 'none'; if (!l.length) return;
    const m = depos().reduce((s, d) => s + d.nota, 0) / depos().length;
    $('#deposMedia').innerHTML = `${estrelasHTML(Math.round(m))} <b>${m.toFixed(1).replace('.', ',')}</b> · ${depos().length} ${depos().length > 1 ? 'avaliações' : 'avaliação'} de clientes`;
    $('#depos').innerHTML = l.slice(0, 12).map(depoHTML).join('');
  }
  UI.fotoDepo = (src) => modal(`<img src="${esc(src)}" alt="" style="width:100%;border-radius:14px;display:block">`, 'm');

  /* ---------- link de pagamento enviado pelo WhatsApp ---------- */
  UI.pagarLink = async function (id, t) {
    const c = modal('<div class="ck"><p class="sub">Carregando seu pedido…</p></div>', 'm');
    let d; try { d = await Nuvem.api('link.ver', { id, t }); } catch (e) { c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="ck"><h3>Link indisponível</h3><p class="sub">${esc(e.message)}</p>${cfg().marca.whatsapp ? `<a class="btn btn-rose" target="_blank" rel="noopener" href="${LX.waLink(cfg().marca.whatsapp, 'Oi! Meu link de pagamento não abriu, pode me mandar outro?')}">Falar com a loja</a>` : ''}</div>`; return; }
    if (d.pago) return sucesso(d.pedido);
    const p = d.pedido; let met = cfg().pagamento.pix !== false ? 'pix' : 'credito'; let nParc = 1;
    const ops = d.opcoes && d.opcoes.length ? d.opcoes : [{ n: 1, semJuros: true, total: p.total, parcela: p.total, acrescimo: 0 }];
    const desenhar = () => {
      const maxP = ops.length; const semJ = ops.filter((o) => o.semJuros).length || 1; const op = ops.find((o) => o.n === nParc) || ops[0];
      c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="ck"><h3>Olá${d.cliente ? ', ' + esc(d.cliente) : ''}! ✨</h3><p class="sub">Pagamento da sua compra na ${esc(d.loja)} · pedido #${p.numero}</p>
        <div class="resumo">${p.itens.map((i) => `<div class="linha-t"><span>${i.qtd}× ${esc(i.nome)}${i.tamanho ? ' (aro ' + esc(i.tamanho) + ')' : ''}</span><span>${brl(i.preco * i.qtd)}</span></div>`).join('')}${p.desconto ? `<div class="linha-t" style="color:#2e7d4f"><span>Desconto</span><span>− ${brl(p.desconto)}</span></div>` : ''}${met === 'credito' && op.acrescimo ? `<div class="linha-t"><span>Juros do parcelamento (${op.n}x)</span><span>${brl(op.acrescimo)}</span></div>` : ''}<div class="linha-t total"><span>Total</span><span>${brl(met === 'credito' ? op.total : p.total)}</span></div></div>
        <div class="opcoes">${cfg().pagamento.pix !== false ? `<button class="opcao ${met === 'pix' ? 'on' : ''}" data-lm="pix"><span class="ic">◆</span><span><b>Pix</b><small>Aprovação na hora</small></span></button>` : ''}${cfg().pagamento.cartao !== false ? `<button class="opcao ${met === 'credito' ? 'on' : ''}" data-lm="credito"><span class="ic">▭</span><span><b>Cartão de crédito</b><small>Até ${maxP}x · ${semJ}x sem juros</small></span></button>` : ''}</div>
        ${met === 'credito' ? `<div class="campo" style="margin-top:12px"><label>Parcelas</label><select id="lkParc">${ops.map((o) => `<option value="${o.n}" ${o.n === nParc ? 'selected' : ''}>${o.semJuros ? o.n + 'x de ' + brl(o.parcela) + ' sem juros' : o.jurosMP ? o.n + 'x com juros do cartão' : o.n + 'x de ' + brl(o.parcela) + ' (total ' + brl(o.total) + ')'}</option>`).join('')}</select></div>` : ''}
        ${met === 'credito' && cartaoMP() ? '<div id="mpCard" style="margin-top:14px;min-height:120px"></div>' : ''}
        ${met === 'credito' && !cartaoMP() ? '<div class="nota-teste" style="margin-top:12px"><b>Modo teste.</b> Com o Mercado Pago ligado, aqui aparece o formulário seguro do cartão.</div>' : ''}
        <div class="erro" id="lkErro"></div>${met === 'pix' || !cartaoMP() ? `<button class="btn btn-rose" id="lkPagar" style="width:100%;margin-top:12px">${met === 'pix' ? 'Gerar Pix' : 'Pagar ' + brl(op.total)}</button>` : ''}
        <p style="font-size:12px;color:var(--suave);margin-top:10px;text-align:center">🔒 Pagamento processado pelo Mercado Pago. Seus dados de cartão não ficam com a loja.</p></div>`;
      $$('[data-lm]', c).forEach((b) => b.onclick = () => { met = b.dataset.lm; desenhar(); });
      const pagar = async (cartao) => {
        const b = $('#lkPagar'); if (b) { b.disabled = true; b.textContent = 'Processando…'; } $('#lkErro').textContent = '';
        try {
          const r = await Nuvem.api('link.pagar', { id, t, metodo: met, parcelas: met === 'credito' ? nParc : 1, cartao: cartao || null, email: d.email });
          if (r.cartao === 'aprovado') return sucesso(r.pedido);
          if (r.modo === 'teste') return met === 'credito' ? UI.simularPix(r.pedido.id) : telaPix(r.pedido, null);
          if (r.pix) return telaPix(r.pedido, r.pix);
          if (r.cartao === 'analise') return sucesso(r.pedido, 'Seu pagamento está em análise pelo Mercado Pago. Avisaremos assim que for aprovado.');
          sucesso(r.pedido);
        } catch (e) { $('#lkErro').textContent = e.message; if (b) { b.disabled = false; b.textContent = 'Tentar novamente'; } }
      };
      if ($('#lkPagar')) $('#lkPagar').onclick = () => pagar(null);
      const lp = $('#lkParc', c); if (lp) lp.onchange = () => { nParc = Number(lp.value); desenhar(); };
      if (met === 'credito' && cartaoMP()) montarCartao(op.total, (fd) => pagar(fd), d.email, op.n);
    };
    desenhar();
  };

  /* ---------- avaliação da compra (link enviado pela loja) ---------- */
  function comprimir(arquivo, max = 1400) {
    return new Promise((ok, falha) => {
      if (!/^image\//.test(arquivo.type)) return falha(new Error('Escolha uma foto.'));
      const img = new Image(); const url = URL.createObjectURL(arquivo);
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); ok(cv.toDataURL('image/jpeg', 0.82)); };
      img.onerror = () => falha(new Error('Não consegui ler esta foto. Tente outra.')); img.src = url;
    });
  }
  UI.avaliar = async function (id, t) {
    const c = modal('<div class="ck"><p class="sub">Carregando…</p></div>', 'm');
    let d; try { d = await Nuvem.api('avaliacao.ver', { id, t }); } catch (e) { c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="ck"><h3>Link indisponível</h3><p class="sub">${esc(e.message)}</p></div>`; return; }
    if (d.enviada) { c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="sucesso"><h3 class="serif" style="font-size:34px;font-weight:400">Obrigada! 🤍</h3><p style="color:var(--suave)">Sua avaliação já foi recebida.</p></div>`; return; }
    let nota = 0; let foto = '';
    c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="ck"><h3>Como foi sua experiência${d.cliente ? ', ' + esc(d.cliente) : ''}?</h3><p class="sub">${esc(d.itens.map((i) => i.nome).join(', '))}</p>
      <div class="estrelas-in" id="avEst">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}" aria-label="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
      <div class="campo"><label>Conte o que achou <small>(opcional)</small></label><textarea id="avTxt" rows="4" maxlength="600" placeholder="A peça, o atendimento, a embalagem…"></textarea></div>
      <div class="campo"><label>Foto usando a peça <small>(opcional — fotos reais inspiram outras clientes)</small></label><label class="foto-in" id="avFotoL"><input type="file" accept="image/*" id="avFoto" hidden><span id="avFotoT">📸 Escolher foto</span></label></div>
      <label class="check" style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin:6px 0"><input type="checkbox" id="avAnon"> Publicar sem o meu nome</label>
      <div class="erro" id="avErro"></div><button class="btn btn-rose" id="avEnviar" style="width:100%">Enviar avaliação</button>
      <p style="font-size:12px;color:var(--suave);margin-top:8px;text-align:center">A loja revisa antes de publicar. Mostramos só o primeiro nome e a inicial do sobrenome.</p></div>`;
    const pintar = () => $$('#avEst button').forEach((b) => b.classList.toggle('on', Number(b.dataset.n) <= nota));
    $$('#avEst button').forEach((b) => b.onclick = () => { nota = Number(b.dataset.n); pintar(); $('#avErro').textContent = ''; });
    const escolher = async (e) => { const f = e.target.files[0]; if (!f) return; try { foto = await comprimir(f); $('#avFotoL').innerHTML = `<img src="${foto}" alt="" style="max-height:160px;border-radius:10px"><small style="display:block;margin-top:4px">Toque para trocar</small><input type="file" accept="image/*" id="avFoto" hidden>`; $('#avFoto').onchange = escolher; } catch (x) { $('#avErro').textContent = x.message; } };
    $('#avFoto').onchange = escolher;
    $('#avEnviar').onclick = async () => {
      if (!nota) return ($('#avErro').textContent = 'Toque nas estrelas para dar sua nota.');
      const b = $('#avEnviar'); b.disabled = true; b.textContent = 'Enviando…';
      try { await Nuvem.api('avaliacao.enviar', { id, t, nota, texto: $('#avTxt').value.trim(), foto, anonimo: $('#avAnon').checked }); c.innerHTML = `<button class="fechar abs" onclick="UI.fecharTudo()">${ICO_FECHAR}</button><div class="sucesso"><div class="ok"><svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 20l7 7 14-15"/></svg></div><h3 class="serif" style="font-size:36px;font-weight:400">Obrigada! 🤍</h3><p style="color:var(--suave);margin-top:8px">Sua avaliação foi enviada. Ela ajuda muito a nossa loja.</p></div>`; confete(); }
      catch (e) { $('#avErro').textContent = e.message; b.disabled = false; b.textContent = 'Enviar avaliação'; }
    };
  };

  /* ---------- inicialização ---------- */
  function renderTudo() { LX.aplicarMarca(); textos(); renderCats(); renderGrade(); contadores(); renderDepos(); }
  function rotas() {
    const q = new URLSearchParams(location.search);
    if (q.get('mode') === 'resetPassword' && q.get('oobCode') && NV()) { const oob = q.get('oobCode'); history.replaceState(null, '', location.pathname); UI.novaSenha(oob); }
    else if (q.get('pagar') && q.get('t') && NV()) UI.pagarLink(q.get('pagar'), q.get('t'));
    else if (q.get('avaliar') && q.get('t') && NV()) UI.avaliar(q.get('avaliar'), q.get('t'));
    else if (q.get('cert')) UI.verCertificado(q.get('cert'));
    else if (q.get('p')) UI.produto(q.get('p'));
    else if (q.get('pedido')) UI.acompanhar(q.get('pedido'));
    else if (q.get('entrar') && NV()) { history.replaceState(null, '', location.pathname); setTimeout(() => { if (!Nuvem.conta.logada()) UI.conta('entrar', null, 'Senha nova criada? É só entrar com ela.'); }, 900); }
    if (q.get('lista')) {
      const ids = q.get('lista').split(','); const de = q.get('de') || 'Alguém especial';
      const ps = ids.map((id) => LX.achar('produtos', id)).filter(Boolean);
      if (ps.length) { $('#listaCompartilhada').innerHTML = `<div class="lista-comp revelar"><div><small style="letter-spacing:.2em;text-transform:uppercase;color:var(--acento);font-size:11px">🎁 Dica de presente</small><h3>${esc(de)} adoraria ganhar uma destas</h3></div><button class="btn btn-escuro btn-sm" onclick="document.getElementById('listaCompartilhada').innerHTML=''">Ver coleção completa</button></div><div class="grade" style="margin-bottom:40px">${ps.map(cardHTML).join('')}</div>`; ligarCards($('#listaCompartilhada')); setTimeout(() => $('#colecao').scrollIntoView(), 300); }
    }
  }
  addEventListener('scroll', () => $('#topo').classList.toggle('rolou', scrollY > 10), { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { UI.fecharTudo(); Vora.fechar(); } });
  let tBusca = 0;
  $('#fBusca').oninput = (e) => { filtro.busca = e.target.value; clearTimeout(tBusca); tBusca = setTimeout(() => { renderGrade(); if (filtro.busca) irParaColecao(); }, 180); };
  $('#fBusca').onkeydown = (e) => { if (e.key === 'Enter') { e.target.blur(); irParaColecao(); } };
  ['Ocasiao', 'Estilo', 'Preco', 'Ordem'].forEach((k) => { $('#f' + k).onchange = (e) => { filtro[k.toLowerCase()] = e.target.value; renderGrade(); }; });
  LX.aoMudar((externo) => {
    if (!externo) return;
    renderTudo();
    if (ck && ck.pedidoId) { const p = LX.achar('pedidos', ck.pedidoId); if (p && p.pagamento.status === 'aprovado' && $('#stPix')) sucesso(p.id); }
  });
  // atualização imediata quando o pagamento é simulado nesta mesma aba
  if (!NV()) { const pagarOrig = LX.pagarPedido; LX.pagarPedido = function (id, ...r) { const out = pagarOrig(id, ...r); if (ck && ck.pedidoId === id && $('#stPix')) setTimeout(() => sucesso(id), 400); return out; }; }
  let eraLogada = false;
  if (NV()) Nuvem.conta.aoMudar((p) => {
    const b = $('#bConta'); if (b) b.classList.toggle('logada', !!(p && p.cadastro));
    if (p && p.cadastro) {
      eraLogada = true;
      (p.sacola || []).forEach((i) => { if (!sacola.some((x) => x.produtoId === i.produtoId && (x.tamanho || '') === (i.tamanho || ''))) sacola.push({ produtoId: i.produtoId, qtd: i.qtd, tamanho: i.tamanho || '' }); });
      salvarSacola();
    } else if (!Nuvem.conta.logada() && eraLogada) { eraLogada = false; sacola = []; ls.set('luxvora_sacola', sacola); contadores(); }
  });
  if (NV()) { brilhos(); renderTudo(); Nuvem.iniciarVitrine().then(() => { renderTudo(); observar(); rotas(); }).catch((e) => { console.error(e); toast('Não foi possível carregar a coleção. Atualize a página.'); }); }
  else { renderTudo(); brilhos(); observar(); rotas(); }
})();
