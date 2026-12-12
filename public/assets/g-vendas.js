/* =========================================================================
   LUXVORA Gestão — Painel e Vendas
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const ORIGENS = { site: 'Vitrine online', visita: 'Visita', whatsapp: 'WhatsApp', loja: 'Presencial', instagram: 'Instagram' };
  const vendedoras = () => LX.db.usuarios.filter((u) => u.ativo && !u.tecnico);
  const optsVend = (sel, vazio = 'Sem consultora') => G.opts(vendedoras().map((u) => [u.id, u.nome]), sel, vazio);
  const dataPag = (p) => (p.pagamento.pagoEm || p.criadoEm).slice(0, 10);

  /* ======================= PAINEL ======================= */
  let periodo = 'mes';
  function intervalo(per) {
    const h = LX.hojeISO();
    if (per === 'hoje') return [h, h];
    if (per === '7') return [LX.addDias(h, -6), h];
    if (per === '30') return [LX.addDias(h, -29), h];
    if (per === 'ano') return [h.slice(0, 4) + '-01-01', h];
    return [LX.inicioMes(), h];
  }
  function anterior(de, ate) { const n = LX.diasEntre(de, ate) + 1; return [LX.addDias(de, -n), LX.addDias(de, -1)]; }
  function calc(de, ate) {
    const ps = G.meus(LX.pedidosPagos(de, ate));
    const fat = ps.reduce((s, p) => s + p.total, 0);
    const cmv = ps.reduce((s, p) => s + p.itens.reduce((a, i) => a + i.custo * i.qtd, 0), 0);
    const taxas = ps.reduce((s, p) => s + (p.pagamento.taxa || 0), 0);
    const imp = fat * (LX.config.regras.impostoPct || 0) / 100;
    const lucro = G.verTudo() ? LX.resumo(de, ate).lucro : LX.resumo(de, ate, (p) => ps.includes(p)).lucro;
    return { ps, fat, n: ps.length, ticket: ps.length ? fat / ps.length : 0, lucro, pecas: ps.reduce((s, p) => s + p.itens.reduce((a, i) => a + i.qtd, 0), 0) };
  }
  const variacao = (a, b) => { if (!b) return a ? '<span class="sobe">novo</span>' : ''; const v = (a - b) / b * 100; return `<span class="${v >= 0 ? 'sobe' : 'desce'}">${v >= 0 ? '▲' : '▼'} ${LX.num(Math.abs(v), 0)}%</span> vs. período anterior`; };
  G.registrar('dashboard', {
    render(el) {
      if (G.garantirRecorrentes) G.garantirRecorrentes();
      const [de, ate] = intervalo(periodo); const c = calc(de, ate); const [ad, aa] = anterior(de, ate); const ca = calc(ad, aa);
      const prods = LX.produtosAtivos();
      const estCusto = prods.reduce((s, p) => s + (p.estoque || 0) * (p.custo || 0), 0); const estVenda = prods.reduce((s, p) => s + (p.estoque || 0) * LX.precoAtual(p), 0);
      const pend = G.meus(LX.db.pedidos).filter((p) => p.pagamento.status === 'pendente' && p.status !== 'cancelado');
      const meta = LX.config.regras.metaMensal; const fatMes = calc(LX.inicioMes(), LX.hojeISO()).fat;
      const nome = G.usuario().nome.split(' ')[0]; const hora = new Date().getHours();
      const hj = LX.hojeISO(); const hoje = calc(hj, hj); const ontem = calc(LX.addDias(hj, -1), LX.addDias(hj, -1));
      const mes = calc(LX.inicioMes(), hj); const dAnt = new Date(); dAnt.setDate(0); const mesAnt = calc(LX.inicioMes(dAnt), LX.addDias(LX.inicioMes(dAnt), new Date().getDate() - 1));
      const meusP = G.meus(LX.db.pedidos); const abertos = meusP.filter((p) => !['entregue', 'cancelado'].includes(p.status));
      const entregues = meusP.filter((p) => p.status === 'entregue' && (p.entregueEm || p.criadoEm).slice(0, 10) >= LX.inicioMes()); const entreguesHoje = entregues.filter((p) => (p.entregueEm || p.criadoEm).slice(0, 10) === hj).length;
      el.innerHTML = `
        <div class="linha entre" style="margin-bottom:16px"><div><h2 style="font-size:22px">${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}, ${esc(nome)} ✨</h2><p style="color:var(--suave)">${G.verTudo() ? 'Visão geral da loja' : 'Seus resultados'} · ${LX.dataBR(de)} a ${LX.dataBR(ate)}</p></div>
          <div class="linha"><select class="f" id="dPer">${G.opts([['hoje', 'Hoje'], ['7', 'Últimos 7 dias'], ['mes', 'Mês atual'], ['30', 'Últimos 30 dias'], ['ano', 'Este ano']], periodo)}</select></div></div>
        ${!LX.db.produtos.length ? `<div class="info-t" style="margin-bottom:16px">✨ Sistema pronto! Comece cadastrando as peças em <b>Catálogo → Produtos</b> e confira os dados da loja em <b>Configurações</b>.</div>` : ''}
        <div class="grid g4">
          ${G.kpi('Faturado hoje', brl(hoje.fat), hoje.n + ' venda(s) paga(s) · ontem ' + brl(ontem.fat), 'financeiro', true)}
          ${G.kpi('Faturado no mês', brl(mes.fat), mes.n + ' venda(s) · ' + variacao(mes.fat, mesAnt.fat).replace(' vs. período anterior', ' vs. mês anterior'), 'dre', true)}
          ${G.kpi('Pedidos em aberto', abertos.length, brl(abertos.reduce((s, p) => s + p.total, 0)) + ' · ' + abertos.filter((p) => p.pagamento.status === 'pendente').length + ' aguardando pagamento', 'pedidos')}
          ${G.kpi('Pedidos entregues', entregues.length, 'no mês · ' + entreguesHoje + ' hoje', 'entregas')}
        </div>
        <div class="grid g4" style="margin-top:16px">
          ${G.kpi('Faturamento no período', brl(c.fat), variacao(c.fat, ca.fat), 'financeiro')}
          ${G.kpi('Lucro real', brl(c.lucro), (c.fat ? `margem de ${LX.num(c.lucro / c.fat * 100, 0)}% · ` : '') + (G.pode('saude') ? '<a class="lk" href="#/saude">ver saúde do negócio</a>' : 'após peças, taxas, DAS e embalagens'), 'dre')}
          ${G.kpi('Ticket médio', brl(c.ticket), c.pecas + ' peças vendidas no período', 'cupons')}
          ${meta ? G.kpi('Meta do mês', LX.num(fatMes / meta * 100, 0) + '%', `<div style="height:6px;background:var(--fundo);border-radius:3px;margin:6px 0 4px"><div style="height:100%;width:${Math.min(100, fatMes / meta * 100)}%;background:var(--acento);border-radius:3px"></div></div>${brl(fatMes)} de ${brl(meta)}`, 'dre') : G.kpi('Estoque a preço de venda', brl(estVenda), 'custo: ' + brl(estCusto), 'estoque')}
        </div>
        ${G.blocoMetasMEI ? G.blocoMetasMEI() : ''}
        <div class="grid g-2-1" style="margin-top:16px">
          <div class="card"><h3>Faturamento por dia <small>pedidos pagos</small></h3><div id="gFat"></div></div>
          <div class="card"><h3>Agenda <small>próximos compromissos</small></h3><div id="dAgenda"></div></div>
        </div>
        <div class="grid g3" style="margin-top:16px">
          <div class="card"><h3>Vendas por categoria</h3>${G.barrasH(agrupar(c.ps, (i) => i.categoria))}</div>
          <div class="card"><h3>Vendas por canal</h3>${G.barrasH(Object.entries(c.ps.reduce((o, p) => { const k = ORIGENS[p.origem] || p.origem; o[k] = (o[k] || 0) + p.total; return o; }, {})).map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor))}</div>
          <div class="card"><h3>Peças mais vendidas</h3>${G.barrasH(agrupar(c.ps, (i) => i.nome, true).slice(0, 6), (v) => v + ' un.')}</div>
        </div>
        <div class="grid g2" style="margin-top:16px">
          <div class="ia-box"><div class="linha entre"><h3 style="font-size:15.5px">${G.ico('brilho', 17)} Ações sugeridas pela IA</h3>${G.pode('acoes') ? '<a class="btn btn-sm btn-a" href="#/acoes">Ver todas</a>' : ''}</div><div id="dAcoes" style="margin-top:10px"></div></div>
          <div class="card"><h3>Aniversariantes do mês 🎂</h3><div id="dNiver"></div></div>
        </div>`;
      $('#dPer').onchange = (e) => { periodo = e.target.value; G.recarregar(); };
      const dias = []; let d = periodo === 'hoje' ? LX.addDias(ate, -6) : de; if (periodo === 'ano') d = LX.addDias(ate, -89);
      while (d <= ate) { dias.push(d); d = LX.addDias(d, 1); }
      const porDia = {}; G.meus(LX.pedidosPagos(dias[0], ate)).forEach((p) => { const k = dataPag(p); porDia[k] = (porDia[k] || 0) + p.total; });
      G.grafLinha($('#gFat'), dias.map((x) => x.slice(8, 10) + '/' + x.slice(5, 7)), dias.map((x) => porDia[x] || 0));
      const ag = G.meus(LX.db.agenda).filter((e) => e.data >= LX.hojeISO() && ['agendado', 'solicitado'].includes(e.status)).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).slice(0, 6);
      $('#dAgenda').innerHTML = ag.length ? ag.map((e) => `<div class="lista-it"><span class="av" style="background:${e.tipo === 'retirada' ? '#3D4A5C' : '#C49A8F'};font-size:11px">${LX.dataBR(e.data).slice(0, 5)}</span><div class="tx"><b>${esc(e.cliente)}</b><small>${esc(e.hora)} · ${{ visita: 'Visita', retirada: 'Retirada', outro: 'Compromisso' }[e.tipo] || e.tipo}${e.status === 'solicitado' ? ' · <b style="color:var(--alerta)">solicitado</b>' : ''}</small></div></div>`).join('') + '<a class="btn btn-s btn-sm" href="#/agenda" style="margin-top:10px">Abrir agenda</a>' : G.vazio('Nada agendado', '<br><small>As visitas e retiradas aparecem aqui.</small>', 'agenda');
      const acoes = G.telas.acoes && G.telas.acoes.lista ? G.telas.acoes.lista().slice(0, 4) : [];
      $('#dAcoes').innerHTML = acoes.length ? acoes.map((a) => `<div class="lista-it" style="border-color:rgba(255,255,255,.08)"><span style="font-size:18px">${a.ic}</span><div class="tx"><b style="color:#fff">${esc(a.titulo)}</b><small style="color:#a9adb3">${esc(a.sub)}</small></div>${a.wa ? `<a class="btn btn-sm btn-a" target="_blank" rel="noopener" href="${a.wa}">${G.ico('wa', 14)}</a>` : ''}</div>`).join('') : '<p style="color:#a9adb3;font-size:13px">Nenhuma ação pendente. A IA analisa pedidos, clientes, estoque e agenda o tempo todo.</p>';
      const mesN = LX.pad(new Date().getMonth() + 1);
      const niv = LX.db.clientes.filter((x) => x.aniversario && x.aniversario.slice(5, 7) === mesN).sort((a, b) => a.aniversario.slice(8).localeCompare(b.aniversario.slice(8)));
      $('#dNiver').innerHTML = niv.length ? niv.slice(0, 6).map((x) => `<div class="lista-it">${G.av(x.nome, 30)}<div class="tx"><b>${esc(x.nome)}</b><small>dia ${x.aniversario.slice(8, 10)}</small></div>${x.whatsapp ? `<a class="btn btn-s btn-sm" target="_blank" rel="noopener" href="${LX.waLink(x.whatsapp, `Feliz aniversário, ${x.nome.split(' ')[0]}! 🎂✨ A ${LX.config.marca.nome} preparou um mimo especial para você este mês. Quer conhecer?`)}">Parabenizar</a>` : ''}</div>`).join('') : G.vazio('Nenhum aniversário este mês', '', 'clientes');
    }
  });
  function agrupar(ps, chave, qtd) { const o = {}; ps.forEach((p) => p.itens.forEach((i) => { const k = chave(i) || 'Outros'; o[k] = (o[k] || 0) + (qtd ? i.qtd : i.preco * i.qtd); })); return Object.entries(o).map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor); }

  /* ======================= PEDIDOS ======================= */
  let fPed = { status: '', pag: '', origem: '', per: 'todos' };
  G.registrar('pedidos', {
    render(el, params) {
      el.innerHTML = `<div class="ferr"><div class="busca">${G.ico('busca', 16)}<input id="pBusca" placeholder="Buscar nº, cliente, peça…"></div>
        <select class="f" id="pSt">${G.opts(Object.entries(LX.STATUS_PEDIDO), fPed.status, 'Todos os status')}</select>
        <select class="f" id="pPag">${G.opts(Object.entries(LX.STATUS_PAG), fPed.pag, 'Todo pagamento')}</select>
        <select class="f" id="pOr">${G.opts(Object.entries(ORIGENS), fPed.origem, 'Todos os canais')}</select>
        <select class="f" id="pPer">${G.opts([['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias'], ['todos', 'Todo período']], fPed.per)}</select>
        <span style="flex:1"></span><button class="btn btn-s" id="pCsv">${G.ico('baixar', 16)} Exportar</button>${G.pode('pdv') ? `<a class="btn btn-a" href="#/pdv">${G.ico('mais', 16)} Nova venda</a>` : ''}</div><div id="pLista"></div>`;
      el.insertAdjacentHTML('afterbegin', '<div id="pSacolas"></div>'); if (G.blocoSacolas) G.blocoSacolas($('#pSacolas'));
      const lista = () => {
        let ps = G.meus(LX.db.pedidos).slice().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
        if (fPed.status) ps = ps.filter((p) => p.status === fPed.status);
        if (fPed.pag) ps = ps.filter((p) => p.pagamento.status === fPed.pag);
        if (fPed.origem) ps = ps.filter((p) => p.origem === fPed.origem);
        if (fPed.per !== 'todos') { const lim = LX.addDias(LX.hojeISO(), -Number(fPed.per)); ps = ps.filter((p) => p.criadoEm.slice(0, 10) >= lim); }
        return ps;
      };
      const desenhar = () => {
        const ps = lista();
        $('#pLista').innerHTML = ps.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nº</th><th>Data</th><th>Cliente</th><th>Peças</th><th>Canal</th><th>Entrega</th><th>Pagamento</th><th>Status</th><th class="num">Total</th></tr></thead><tbody>${ps.map((p) => `<tr class="clic" data-id="${p.id}"><td><b>#${p.numero}</b></td><td>${LX.dataHoraBR(p.criadoEm)}</td><td><a class="lk" data-cli="${p.clienteId}" title="Ver histórico da cliente">${esc(p.cliente.nome)}</a><br><small style="color:var(--suave)">${esc(LX.foneBR(p.cliente.whatsapp))}</small></td><td>${p.itens.map((i) => `<a class="lk" data-prod="${i.produtoId}" title="Ver histórico da peça">${i.qtd > 1 ? i.qtd + '× ' : ''}${esc(i.nome)}</a>`).join('<br>')}</td><td>${esc(ORIGENS[p.origem] || p.origem)}</td><td>${p.entrega.tipo === 'imediata' ? 'Na hora' : (p.entrega.tipo === 'visita' ? 'Visita' : 'Retirada') + (p.entrega.data ? '<br><small style="color:var(--suave)">' + LX.dataBR(p.entrega.data) + ' ' + (p.entrega.hora || '') + '</small>' : '')}</td><td>${G.stPag(p.pagamento.status)}<br><small style="color:var(--suave)">${LX.METODOS[p.pagamento.metodo] || ''}</small></td><td>${G.stPedido(p.status)}</td><td class="num"><b>${brl(p.total)}</b></td></tr>`).join('')}</tbody></table></div><p style="margin-top:10px;color:var(--suave);font-size:13px">${ps.length} venda(s), da mais recente para a mais antiga · total ${brl(ps.filter((p) => p.status !== 'cancelado').reduce((s, p) => s + p.total, 0))}</p>` : G.vazio('Nenhuma venda encontrada', '<br><small>As compras da vitrine e as vendas manuais aparecem aqui.</small>', 'pedidos');
        $$('#pLista tr[data-id]').forEach((tr) => tr.onclick = (e) => { const c = e.target.closest('[data-cli]'), pr = e.target.closest('[data-prod]'); if (c) return G.abrirCliente(c.dataset.cli); if (pr) return G.historicoProduto(pr.dataset.prod); G.abrirPedido(tr.dataset.id); });
        G.filtroTexto($('#pBusca'), '#pLista tbody tr');
      };
      [['pSt', 'status'], ['pPag', 'pag'], ['pOr', 'origem'], ['pPer', 'per']].forEach(([id, k]) => { $('#' + id).onchange = (e) => { fPed[k] = e.target.value; desenhar(); }; });
      $('#pCsv').onclick = () => G.csv('vendas.csv', ['Número', 'Data', 'Cliente', 'WhatsApp', 'Canal', 'Itens', 'Subtotal', 'Desconto', 'Total', 'Pagamento', 'Método', 'Status', 'Consultora'], lista().map((p) => [p.numero, LX.dataHoraBR(p.criadoEm), p.cliente.nome, p.cliente.whatsapp, ORIGENS[p.origem] || p.origem, p.itens.map((i) => i.qtd + 'x ' + i.nome).join(' | '), p.subtotal, p.desconto, p.total, LX.STATUS_PAG[p.pagamento.status], LX.METODOS[p.pagamento.metodo], LX.STATUS_PEDIDO[p.status], G.nomeUsuario(p.vendedoraId)]));
      desenhar();
      if (params.id) G.abrirPedido(params.id);
    }
  });
  function msgStatus(p) {
    const n = p.cliente.nome.split(' ')[0]; const m = LX.config.marca.nome;
    if (p.pagamento.status === 'pendente') return `Oi, ${n}! Aqui é da ${m} ✨ Seu pedido #${p.numero} (${brl(p.total)}) está reservado aguardando o pagamento. Posso te ajudar a finalizar?`;
    if (p.status === 'entregue') return `Oi, ${n}! Esperamos que esteja amando suas peças da ${m} 💎 Seu certificado de autenticidade pode ser consultado no nosso site. Qualquer coisa, estamos aqui!`;
    if (p.entrega.data) return `Oi, ${n}! Pagamento do pedido #${p.numero} confirmado ✅ ${p.entrega.tipo === 'visita' ? 'Nossa consultora vai até você' : 'Sua retirada está agendada'} em ${LX.dataBR(p.entrega.data)} às ${p.entrega.hora}. Até lá! ✨`;
    return `Oi, ${n}! Pagamento do pedido #${p.numero} confirmado ✅ Obrigada por escolher a ${m}! 💎`;
  }
  G.abrirPedido = function (id) {
    const p = LX.achar('pedidos', id); if (!p) return;
    const certs = LX.db.certificados.filter((c) => c.pedidoId === p.id);
    const prox = G.proximoStatus(p);
    const lucro = p.total - p.itens.reduce((s, i) => s + i.custo * i.qtd, 0) - (p.pagamento.taxa || 0);
    G.gaveta(`Pedido #${p.numero}`, `
      <div class="linha" style="margin-bottom:14px">${G.stPedido(p.status)} ${G.stPag(p.pagamento.status)} <span class="st st-ne">${esc(ORIGENS[p.origem] || p.origem)}</span></div>
      <div class="card" style="margin-bottom:12px"><div class="linha entre"><div class="linha">${G.av(p.cliente.nome, 40)}<div><a class="lk" data-cli="${p.clienteId}"><b>${esc(p.cliente.nome)}</b></a><br><small style="color:var(--suave)">${esc(LX.foneBR(p.cliente.whatsapp))} ${p.cliente.email ? '· ' + esc(p.cliente.email) : ''}</small></div></div>${p.cliente.whatsapp ? `<a class="btn btn-sm btn-ok" target="_blank" rel="noopener" href="${LX.waLink(p.cliente.whatsapp, msgStatus(p))}">${G.ico('wa', 14)} WhatsApp</a>` : ''}</div></div>
      <div class="card" style="margin-bottom:12px"><h3>Itens</h3>${p.itens.map((i) => { const pr = LX.achar('produtos', i.produtoId); return `<div class="lista-it"><img class="mini" style="width:44px;height:44px;border-radius:8px;object-fit:cover" src="${pr ? LX.fotoProduto(pr) : LX.placeholderProduto(i.categoria)}"><div class="tx"><a class="lk" data-prod="${i.produtoId}"><b>${i.qtd}× ${esc(i.nome)}</b></a><small>${i.tamanho ? 'Aro ' + esc(i.tamanho) + ' · ' : ''}${brl(i.preco)} un.</small></div><b>${brl(i.preco * i.qtd)}</b></div>`; }).join('')}
        <div style="display:grid;gap:4px;margin-top:10px;font-size:14px"><div class="linha entre"><span>Subtotal</span><span>${brl(p.subtotal)}</span></div>${p.desconto ? `<div class="linha entre" style="color:var(--ok)"><span>Desconto ${p.cupom ? '(' + esc(p.cupom) + ')' : ''}</span><span>− ${brl(p.desconto)}</span></div>` : ''}<div class="linha entre" style="font-size:17px"><b>Total</b><b>${brl(p.total)}</b></div>${p.acrescimo ? `<div class="linha entre" style="color:var(--suave);font-size:12.5px"><span>inclui juros do parcelamento pagos pela cliente</span><span>${brl(p.acrescimo)}</span></div>` : ''}</div></div>
      ${G.blocoAnaliticoVenda ? G.blocoAnaliticoVenda(p) : ''}
      <div class="grid g2" style="margin-bottom:12px"><div class="card"><h3>Pagamento</h3><p>${LX.METODOS[p.pagamento.metodo] || '—'}${p.pagamento.parcelas > 1 ? ' · ' + p.pagamento.parcelas + 'x' : ''}</p><p style="color:var(--suave);font-size:13px">${p.pagamento.pagoEm ? 'Pago em ' + LX.dataHoraBR(p.pagamento.pagoEm) : 'Não pago'}${p.pagamento.taxa ? ' · taxa ' + brl(p.pagamento.taxa) : ''}</p>
        ${p.pagamento.status === 'pendente' && p.status !== 'cancelado' ? `<div class="linha" style="margin-top:10px"><select class="f" id="dMet">${G.opts(Object.entries(LX.METODOS), p.pagamento.metodo)}</select><button class="btn btn-ok btn-sm" id="dPagar">Confirmar pagamento</button></div><p style="font-size:12px;color:var(--suave);margin-top:6px">Na versão publicada, pagamentos do site são confirmados automaticamente pelo Mercado Pago.</p>` : ''}</div>
        <div class="card"><h3>Entrega</h3><p>${p.entrega.tipo === 'imediata' ? 'Entregue na hora' : p.entrega.tipo === 'visita' ? 'Entrega em casa' : 'Retirada'}</p><p style="color:var(--suave);font-size:13px">${p.entrega.data ? LX.dataBR(p.entrega.data) + ' às ' + (p.entrega.hora || '') : ''}${p.entrega.endereco ? '<br>' + esc(p.entrega.endereco) + (p.entrega.bairro ? ' — ' + esc(p.entrega.bairro) : '') : ''}</p>
        <div class="campo" style="margin-top:10px"><label>Consultora responsável</label><select id="dVend">${optsVend(p.vendedoraId)}</select></div></div></div>
      ${p.status === 'cancelado' && G.usuario().papel === 'dona' ? `<div class="linha" style="margin-bottom:14px"><button class="btn btn-e" id="dExc">${G.ico('lixo', 16)} Excluir esta venda cancelada</button></div>` : ''}
      ${p.status !== 'cancelado' ? `<div class="linha" style="margin-bottom:14px">${prox ? `<button class="btn btn-p" id="dProx">Marcar como ${LX.STATUS_PEDIDO[prox].toLowerCase()}</button>` : ''}<button class="btn btn-s" id="dComp">${G.ico('imprimir', 16)} Comprovante</button>${certs.length ? `<button class="btn btn-s" id="dCert">📜 Certificados (${certs.length})</button>` : ''}<span style="flex:1"></span><button class="btn btn-e" id="dCanc">Cancelar pedido</button></div>` : ''}
      ${p.cliente.whatsapp ? `<div class="card" style="margin-bottom:12px"><h3>${G.ico('whats', 16)} Avisar a cliente no WhatsApp</h3><div class="linha" style="flex-wrap:wrap;gap:6px">${[['confirmado', 'Pagamento confirmado'], ['agendado', 'Agendamento'], ['separado', 'Pedido pronto'], ['rota', 'Saiu para entrega'], ['entregue', 'Obrigada + certificado'], ['pos', 'Pós-venda (cuidados)']].concat(p.pagamento.status === 'pendente' ? [['pix', 'Lembrar do Pix']] : []).map(([k, n]) => `<button class="btn btn-g btn-sm" data-wa="${k}">${n}</button>`).join('')}</div>${G.nuvem() && p.status !== 'cancelado' && (p.pagamento.status === 'pendente' || (p.pagamento.status === 'aprovado' && !(p.avaliacao && p.avaliacao.enviada))) ? `<div class="linha" style="flex-wrap:wrap;gap:6px;margin-top:8px">${p.pagamento.status === 'pendente' ? `<button class="btn btn-p btn-sm" onclick="${G.temMaquininha() ? `G.cobrarPoint('${p.id}')` : `G.cobrarTap('${p.id}','maquininha')`}">💳 Cobrar na maquininha</button><button class="btn btn-s btn-sm" onclick="G.cobrarTap('${p.id}')">📱 Recebi por aproximação</button><button class="btn btn-ok btn-sm" onclick="G.linkPagamento('${p.id}')">🔗 Enviar link de pagamento</button>` : `<button class="btn btn-a btn-sm" onclick="G.pedirAvaliacao('${p.id}')">⭐ Pedir avaliação</button>`}${p.pagamento.point && p.pagamento.status === 'pendente' ? `<small style="width:100%;color:var(--suave)">Maquininha: ${esc({ created: 'cobrança criada', at_terminal: 'aguardando pagamento', canceled: 'cancelada', cancelando: 'cancelando', expired: 'expirou', failed: 'recusado' }[p.pagamento.point.status] || p.pagamento.point.status)}</small>` : ''}</div>` : ''}<small style="color:var(--suave);display:block;margin-top:6px">Abre o WhatsApp com a mensagem pronta — você revisa e envia.</small></div>` : ''}
      ${G.blocoNFVenda ? G.blocoNFVenda(p) : ''}
      <div class="campo" style="margin-bottom:14px"><label>Observações internas</label><textarea id="dObs" placeholder="Visível só para a equipe">${esc(p.obs || '')}</textarea></div>
      <div class="card"><h3>Histórico</h3><div class="tempo">${p.linhaTempo.slice().reverse().map((t) => `<div>${esc(t.txt)}<small>${LX.dataHoraBR(t.ts)}</small></div>`).join('')}</div></div>`,
    (g) => {
      const b = (s) => $(s, g);
      $$('[data-cli]', g).forEach((x) => x.onclick = () => G.abrirCliente(x.dataset.cli));
      if (G.ligarNFVenda) G.ligarNFVenda(g, p);
      $$('[data-prod]', g).forEach((x) => x.onclick = () => G.historicoProduto(x.dataset.prod));
      if (b('#dPagar')) b('#dPagar').onclick = async () => { if (await G.confirmar(`Confirmar o recebimento de <b>${brl(p.total)}</b> via ${LX.METODOS[b('#dMet').value]}? Isso lança a receita e a taxa no financeiro e gera os certificados.`)) { LX.pagarPedido(p.id, b('#dMet').value); G.toast('Pagamento confirmado'); G.recarregar(); G.abrirPedido(p.id); } };
      b('#dVend').onchange = (e) => { p.vendedoraId = e.target.value; db_agenda(p); p.linhaTempo.push({ ts: LX.agoraISO(), txt: 'Consultora: ' + G.nomeUsuario(e.target.value) }); LX.salvar(); G.toast('Consultora definida'); };
      if (b('#dProx')) b('#dProx').onclick = () => { LX.mudarStatusPedido(p.id, prox); G.toast('Status atualizado'); G.recarregar(); G.abrirPedido(p.id); };
      if (b('#dCanc')) b('#dCanc').onclick = async () => { const mot = await G.pedirTexto('Cancelar pedido #' + p.numero, 'Motivo do cancelamento (as peças voltam ao estoque' + (p.pagamento.status === 'aprovado' ? ' e o estorno é lançado no financeiro' : '') + ')'); if (mot === null) return; LX.cancelarPedido(p.id, mot); G.toast('Pedido cancelado', 'er'); G.recarregar(); G.abrirPedido(p.id); };
      if (b('#dComp')) b('#dComp').onclick = () => imprimirComprovante(p);
      if (b('#dCert')) b('#dCert').onclick = () => G.certificados(p.id);
      b('#dObs').onchange = (e) => { p.obs = e.target.value; LX.salvar(); G.toast('Observação salva'); };
      $$('[data-wa]', g).forEach((x) => x.onclick = () => { window.open(LX.linkWhats(p.cliente.whatsapp, LX.mensagemPedido(p, x.dataset.wa)), '_blank', 'noopener'); p.linhaTempo.push({ ts: LX.agoraISO(), txt: 'WhatsApp enviado: ' + x.textContent }); LX.salvar(); });
      if (b('#dExc')) b('#dExc').onclick = async () => { if (!(await G.confirmar(`Excluir definitivamente a venda #${p.numero}? Os certificados dela também saem. Use só para vendas canceladas que não devem aparecer no histórico.`, 'Excluir', true))) return; LX.db.certificados = LX.db.certificados.filter((c) => c.pedidoId !== p.id); LX.db.lancamentos = LX.db.lancamentos.filter((l) => !(l.pedidoId === p.id && l.auto)); LX.db.agenda = LX.db.agenda.filter((a) => a.pedidoId !== p.id); LX.remover('pedidos', p.id); LX.auditar('Venda excluída', '#' + p.numero + ' — ' + p.cliente.nome); LX.salvar(); G.fecharGaveta && G.fecharGaveta(); G.toast('Venda excluída'); G.recarregar(); };
      if (b('#dNfDados')) b('#dNfDados').onclick = () => G.dadosNF(p);
      if (b('#dNfReg')) b('#dNfReg').onclick = async () => { G.modal({ titulo: 'Nota fiscal do pedido #' + p.numero, tam: 'p', html: `<div class="grid"><div class="campo"><label>Número da nota</label><input name="numero" value="${esc((p.nf && p.nf.numero) || '')}"></div><div class="campo"><label>Data de emissão</label><input type="date" name="data" value="${(p.nf && p.nf.data) || LX.hojeISO()}"></div><div class="campo"><label>Chave de acesso (44 números, opcional)</label><input name="chave" value="${esc((p.nf && p.nf.chave) || '')}"></div></div>`, botoes: [p.nf && p.nf.numero ? { txt: 'Remover nota', cls: 'btn-e', fn: () => { delete p.nf; LX.salvar(); G.recarregar(); G.abrirPedido(p.id); } } : null, { txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); if (!f.numero) throw new Error('Informe o número'); const ch = LX.soDigitos(f.chave); if (ch && ch.length !== 44) throw new Error('A chave tem 44 números'); p.nf = { numero: f.numero.trim(), data: f.data, chave: ch }; p.linhaTempo.push({ ts: LX.agoraISO(), txt: 'Nota fiscal registrada: nº ' + p.nf.numero }); LX.auditar('Nota fiscal registrada', '#' + p.numero + ' — NF ' + p.nf.numero); LX.salvar(); G.recarregar(); G.abrirPedido(p.id); } }].filter(Boolean) }); };
    });
  };
  // dados prontos para copiar no emissor de notas (Sebrae ou outro)
  G.dadosNF = function (p) {
    const fi = LX.config.fiscal; const cli = LX.achar('clientes', p.clienteId) || {};
    const ncm = (i) => { const pr = LX.achar('produtos', i.produtoId) || {}; return pr.ncm || (/semijoia|folhead|banhad/i.test((pr.material || '') + ' ' + (pr.nome || '')) ? fi.ncmSemijoia : fi.ncmPrata); };
    const linhas = [`Destinatário: ${p.cliente.nome}`, cli.cpf ? `CPF: ${LX.soDigitos(cli.cpf).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}` : 'CPF: (não informado — consumidor final)', cli.endereco ? `Endereço: ${[cli.endereco, cli.numero, cli.complemento, cli.bairro].filter(Boolean).join(', ')}${cli.cep ? ' · CEP ' + cli.cep : ''}` : '', `Natureza: Venda de mercadoria · CFOP ${fi.cfop}`, '', 'Itens:'].concat(p.itens.map((i) => `• ${i.nome} — NCM ${ncm(i)} — ${i.qtd} un × R$ ${i.preco.toFixed(2).replace('.', ',')} = R$ ${(i.preco * i.qtd).toFixed(2).replace('.', ',')}`), [p.desconto ? `Desconto: R$ ${p.desconto.toFixed(2).replace('.', ',')}` : '', `Total: R$ ${p.total.toFixed(2).replace('.', ',')}`, `Pagamento: ${LX.METODOS[p.pagamento.metodo] || ''}`, 'Informação complementar: Documento emitido por ME/MEI optante pelo Simples Nacional. Não gera direito a crédito fiscal de IPI.']).filter((x) => x !== '');
    const txt = linhas.join('\n');
    G.modal({ titulo: 'Dados para a nota — pedido #' + p.numero, html: `<p style="color:var(--suave);font-size:13px;margin-bottom:10px">Copie e preencha no emissor. Depois registre aqui o número da nota.</p><textarea style="width:100%;min-height:260px;font-family:Consolas,monospace;font-size:12.5px" readonly id="nfTxt">${esc(txt)}</textarea>`, botoes: [{ txt: 'Fechar' }, { txt: 'Abrir emissor', fn: () => { window.open(fi.emissorUrl, '_blank', 'noopener'); return false; } }, { txt: 'Copiar', cls: 'btn-p', fn: async () => { try { await navigator.clipboard.writeText(txt); G.toast('Copiado'); } catch (e) { $('#nfTxt').select(); document.execCommand('copy'); G.toast('Copiado'); } return false; } }] });
  };
  function db_agenda(p) { LX.db.agenda.filter((a) => a.pedidoId === p.id).forEach((a) => (a.vendedoraId = p.vendedoraId)); }
  function janelaImpressao(titulo, corpo) {
    const w = window.open('', '_blank', 'width=720,height=900'); if (!w) return G.toast('Libere pop-ups para imprimir', 'er');
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Calibri,Arial,sans-serif;color:#1c1d20;padding:30px;max-width:680px;margin:auto}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #e4e6ea;text-align:left}.r{text-align:right}.lg{height:120px;margin:0 auto 12px}h2{text-align:center}.cert{background:#0E0E10;color:#fff;border-radius:16px;padding:36px;text-align:center;margin-bottom:24px;page-break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cert small{color:#9da2a9;letter-spacing:.2em;font-size:10px}.cert h3{font-family:'Times New Roman',serif;font-style:italic;font-weight:400;font-size:28px;margin:8px 0 16px}.cert .g{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:left;font-size:13px;margin:16px 0}.cert .g span{display:block;color:#9da2a9;font-size:10px;letter-spacing:.15em;text-transform:uppercase}.qr{background:#fff;display:inline-block;padding:8px;border-radius:8px}@media print{button{display:none}}</style></head><body>${corpo}<p style="text-align:center;margin-top:20px"><button onclick="print()" style="padding:10px 20px;font-size:15px">Imprimir</button></p></body></html>`);
    w.document.close(); return w;
  }
  function imprimirComprovante(p) {
    const m = LX.config.marca;
    janelaImpressao('Pedido #' + p.numero, `<div class="lg"><img src="${LX.logoSrc('full', 'claro', true)}" alt="LUXVORA" style="height:100%;display:block;margin:auto"></div><h2 style="font-weight:400">Comprovante do pedido #${p.numero}</h2><p style="text-align:center;color:#6b7078">${LX.dataHoraBR(p.criadoEm)} · ${esc(p.cliente.nome)}</p>
      <table><thead><tr><th>Peça</th><th>Qtd</th><th class="r">Valor</th></tr></thead><tbody>${p.itens.map((i) => `<tr><td>${esc(i.nome)}${i.tamanho ? ' (aro ' + esc(i.tamanho) + ')' : ''}</td><td>${i.qtd}</td><td class="r">${brl(i.preco * i.qtd)}</td></tr>`).join('')}
      ${p.desconto ? `<tr><td colspan="2">Desconto</td><td class="r">− ${brl(p.desconto)}</td></tr>` : ''}<tr><td colspan="2"><b>Total</b></td><td class="r"><b>${brl(p.total)}</b></td></tr></tbody></table>
      <p>Pagamento: ${LX.METODOS[p.pagamento.metodo]} ${p.pagamento.parcelas > 1 ? p.pagamento.parcelas + 'x' : ''} — ${LX.STATUS_PAG[p.pagamento.status]}</p><p style="font-size:12px;color:#6b7078">Documento sem valor fiscal. ${esc(m.nome)} · ${esc(m.cidade)} ${m.whatsapp ? '· ' + esc(LX.foneBR(m.whatsapp)) : ''}</p>`);
  }
  G.certificados = function (pedidoId) {
    const certs = LX.db.certificados.filter((c) => c.pedidoId === pedidoId);
    const base = location.href.replace(/gestao\.html.*$/, 'index.html');
    const w = janelaImpressao('Certificados', certs.map((c, i) => `<div class="cert"><div class="lg"><img src="${LX.logoSrc('full', 'escuro', true)}" alt="LUXVORA" style="height:100%;display:block;margin:auto"></div><small>CERTIFICADO DE AUTENTICIDADE</small><h3>${esc(c.produto)}</h3><div class="g"><div><span>Código</span>${esc(c.codigo)}</div><div><span>Material</span>${esc(c.material)}</div><div><span>Data</span>${LX.dataBR(c.data)}</div><div><span>Garantia</span>${c.garantiaDias} dias</div></div><div class="qr" id="q${i}"></div><p style="font-size:11px;color:#9da2a9;margin-top:10px">Verifique em: ${esc(base)}?cert=${esc(c.codigo)}</p>${c.revogado ? '<p style="color:#f3a6a6">CANCELADO</p>' : ''}</div>`).join(''));
    if (w && window.QRCode) setTimeout(() => certs.forEach((c, i) => { const el = w.document.getElementById('q' + i); if (el) { const tmp = document.createElement('div'); new QRCode(tmp, { text: base + '?cert=' + c.codigo, width: 110, height: 110 }); setTimeout(() => { const img = tmp.querySelector('img') || tmp.querySelector('canvas'); if (img) el.innerHTML = `<img src="${img.src || img.toDataURL()}" width="110" height="110">`; }, 120); } }), 100);
  };

  /* ======================= NOVA VENDA (PDV) ======================= */
  let car = null;
  G.registrar('pdv', {
    render(el, params) {
      if (!car || params.novo) car = { itens: [], clienteId: params.cliente || '', novo: {}, metodo: 'pix', parcelas: 1, pago: true, entrega: 'imediata', data: LX.hojeISO(), hora: '', desconto: 0, cupom: '', vendedoraId: G.usuario().tecnico ? '' : G.usuario().id, origem: 'loja', obs: '' };
      const cats = LX.config.categorias;
      el.innerHTML = `<div class="pdv"><div class="card"><div class="ferr"><div class="busca">${G.ico('busca', 16)}<input id="vBusca" placeholder="Buscar peça ou código (SKU)"></div><select class="f" id="vCat">${G.opts(cats, '', 'Todas categorias')}</select></div><div class="prods" id="vProds"></div></div>
        <div class="card" id="vCar"></div></div><button class="pdv-ir" id="vIr" style="display:none"></button>`;
      const desenharProds = () => {
        const t = LX.norm($('#vBusca').value); const c = $('#vCat').value;
        const ps = LX.produtosAtivos().filter((p) => (!c || p.categoria === c) && (!t || LX.norm(p.nome + ' ' + (p.sku || '')).includes(t)));
        $('#vProds').innerHTML = ps.length ? ps.map((p) => `<button class="pp ${p.estoque > 0 ? '' : 'sem'}" data-id="${p.id}"><img src="${LX.fotoProduto(p)}" alt=""><div><b style="display:block;font-size:13px">${esc(p.nome)}</b>${brl(LX.precoAtual(p))}<br><small style="color:var(--suave)">estoque ${p.estoque || 0}</small></div></button>`).join('') : G.vazio('Nenhuma peça', '<br><small>Cadastre peças em Catálogo → Produtos.</small>');
        $$('#vProds .pp').forEach((b) => b.onclick = () => adicionarPdv(b.dataset.id));
      };
      $('#vBusca').oninput = desenharProds; $('#vCat').onchange = desenharProds; desenharProds(); desenharCar();
    }
  });
  async function adicionarPdv(id) {
    const p = LX.achar('produtos', id); let tam = '';
    if ((p.tamanhos || []).length) { tam = await new Promise((ok) => G.modal({ titulo: 'Aro — ' + esc(p.nome), tam: 'p', html: `<div class="chips">${p.tamanhos.map((t) => `<label><input type="radio" name="aro" value="${esc(t)}">${esc(t)}</label>`).join('')}</div>`, botoes: [{ txt: 'Cancelar', fn: () => ok(null) }, { txt: 'Adicionar', cls: 'btn-p', fn: (j) => ok(G.lerForm(j).aro || '') }] })); if (tam === null) return; }
    const ja = car.itens.find((i) => i.produtoId === id && i.tamanho === tam);
    const total = car.itens.filter((i) => i.produtoId === id).reduce((s, i) => s + i.qtd, 0);
    if (total + 1 > (p.estoque || 0)) return G.toast('Sem estoque suficiente', 'er');
    if (ja) ja.qtd++; else car.itens.push({ produtoId: id, qtd: 1, tamanho: tam, preco: LX.precoAtual(p) });
    desenharCar();
  }
  function cobrarAtual() { if (!G.nuvem() || !['credito', 'debito', 'pix'].includes(car.metodo)) return 'manual'; const op = ['maquininha', car.metodo !== 'pix' ? 'tap' : null, 'manual'].filter(Boolean); let pref = car.cobrar; if (!pref) { try { pref = localStorage.getItem('luxvora_cobrar') || ''; } catch (e) { pref = ''; } } return op.includes(pref) ? pref : op[0]; }
  function desenharCar() {
    const el = $('#vCar'); if (!el) return;
    const sub = car.itens.reduce((s, i) => s + i.preco * i.qtd, 0); const cup = car.cupom ? LX.validarCupom(car.cupom, sub) : { ok: false };
    const base = Math.max(0, sub - (Number(car.desconto) || 0) - (cup.ok ? cup.desconto : 0));
    const itensCalc = car.itens.map((i) => { const p = LX.achar('produtos', i.produtoId) || {}; return { produtoId: i.produtoId, qtd: i.qtd, custo: p.custo, categoria: p.categoria, emb: i.semEmb ? [] : LX.kitDe(p.categoria, car.entrega === 'envio') }; });
    const rg = LX.regraDoCarrinho(itensCalc, base, car.metodo === 'link' ? 'online' : 'presencial'); const opParc = rg.opcoes.length ? rg.opcoes : [{ n: 1, semJuros: true, acrescimo: 0, total: base, parcela: base }];
    if (car.parcelas > opParc.length) car.parcelas = opParc.length;
    const opSel = car.metodo === 'credito' ? (opParc.find((o) => o.n === Number(car.parcelas)) || opParc[0]) : null;
    const total = LX.r2(base + (opSel ? opSel.acrescimo : 0));
    // aviso de prejuízo: alguma peça ficou abaixo do preço mínimo com desconto/cupom?
    const fatorDesc = sub ? base / sub : 1; const abaixo = car.itens.filter((i) => { const p = LX.achar('produtos', i.produtoId) || {}; const a = LX.analisePeca(p.custo, i.preco * fatorDesc, { categoria: p.categoria, metodo: car.metodo, parcelas: opSel && opSel.semJuros ? opSel.n : 1 }); return a.lucro < 0 || (fatorDesc < 1 && a.preco < a.minimo); });
    const clis = LX.db.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome));
    const slots = car.data ? LX.horariosDoDia(car.data) : [];
    const ir = $('#vIr'); if (ir && !ir._obs && 'IntersectionObserver' in window) { ir._obs = new IntersectionObserver((es) => { ir.classList.toggle('oculto', es[0].isIntersecting); }, { threshold: 0.05 }); ir._obs.observe(el); }
    if (ir) { const n = car.itens.reduce((s, i) => s + i.qtd, 0); ir.style.display = n ? '' : 'none'; ir.innerHTML = `<span>🛍️ ${n} peça(s) · ${brl(total)}</span><span>Ver venda ›</span>`; ir.onclick = () => el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    el.innerHTML = `<h3>Venda <small>${car.itens.length ? car.itens.reduce((s, i) => s + i.qtd, 0) + ' peça(s)' : 'adicione peças'}</small></h3>
      <div class="campo"><label>Cliente</label><select id="cCli">${G.opts(clis.map((c) => [c.id, c.nome + (c.whatsapp ? ' · ' + LX.foneBR(c.whatsapp) : '')]), car.clienteId, '+ Nova cliente')}</select></div>
      ${!car.clienteId ? `<div class="fg" style="margin-top:8px"><div class="campo"><label>Nome</label><input id="nNome" value="${esc(car.novo.nome || '')}"></div><div class="campo"><label>WhatsApp</label><input id="nFone" value="${esc(car.novo.whatsapp || '')}"></div></div>` : ''}
      <div style="margin:12px 0">${car.itens.map((i, k) => { const p = LX.achar('produtos', i.produtoId); return `<div class="lista-it"><div class="tx"><b>${esc(p.nome)}</b><small>${i.tamanho ? 'Aro ' + esc(i.tamanho) + ' · ' : ''}<input type="number" step="0.01" value="${i.preco}" data-preco="${k}" style="width:108px;height:26px;border:1px solid var(--linha);border-radius:6px;padding:0 6px" ${G.pode('config') ? '' : 'disabled title="Somente a gestão altera preço"'}></small></div><div class="linha" style="gap:4px"><button class="btn btn-s btn-sm" data-m="${k}">−</button><b style="min-width:20px;text-align:center">${i.qtd}</b><button class="btn btn-s btn-sm" data-p="${k}">+</button></div><b style="min-width:80px;text-align:right">${brl(i.preco * i.qtd)}</b></div><div style="margin:-4px 0 6px;font-size:12px"><label class="check" style="font-size:12px"><input type="checkbox" data-emb="${k}" ${i.semEmb ? '' : 'checked'}> 🎁 com embalagem${i.semEmb ? '' : ' (' + brl(LX.custoKit(LX.kitDe(p.categoria, car.entrega === 'envio')) || (LX.config.mei.embalagemPeca || 0)) + ')'}</label></div>`; }).join('') || '<p style="color:var(--suave);font-size:13px;padding:10px 0">Clique nas peças ao lado para adicionar.</p>'}</div>
      <div class="fg"><div class="campo"><label>Desconto (R$)</label><input type="number" step="0.01" min="0" id="cDesc" value="${car.desconto || ''}"></div><div class="campo"><label>Cupom</label><input id="cCup" value="${esc(car.cupom)}" placeholder="opcional" style="text-transform:uppercase"></div>
        <div class="campo"><label>Forma de pagamento</label><select id="cMet">${G.opts(Object.entries(LX.METODOS), car.metodo)}</select></div><div class="campo"><label>Parcelas ${G.i('Nesta venda: até ' + rg.semJuros + 'x sem juros (a loja assume, cabe nos custos). Até ' + rg.vendedorAte + 'x o sistema soma o acréscimo e a cliente paga; acima de ' + rg.vendedorAte + 'x os juros são do Mercado Pago, calculados na maquininha.')}</label><select id="cParc" ${car.metodo === 'credito' ? '' : 'disabled'}>${G.opts(opParc.map((o) => [o.n, o.n + 'x ' + (o.semJuros ? 'de ' + brl(o.parcela) + ' sem juros' : o.jurosMP ? '+ juros do Mercado Pago' : 'de ' + brl(o.parcela) + ' (+' + brl(o.acrescimo) + ' juros)')]), car.parcelas)}</select></div>
        <div class="campo"><label>Canal da venda</label><select id="cOr">${G.opts(Object.entries(ORIGENS).filter(([k]) => k !== 'site'), car.origem)}</select></div><div class="campo"><label>Consultora</label><select id="cVend">${optsVend(car.vendedoraId)}</select></div>
        <div class="campo full"><label>Entrega</label><select id="cEnt">${G.opts([['imediata', 'Entregue agora'], ['retirada', 'Retirada agendada'], ['visita', 'Entrega em visita']], car.entrega)}</select></div>
        ${car.entrega !== 'imediata' ? `<div class="campo"><label>Data</label><input type="date" id="cData" value="${car.data}"></div><div class="campo"><label>Horário</label><select id="cHora">${G.opts(slots, car.hora, 'Escolha')}</select></div>` : ''}
      </div>
      ${G.nuvem() && ['credito', 'debito', 'pix'].includes(car.metodo) ? `<div class="campo" style="margin-top:10px"><label>Como cobrar</label><div class="seg-c">${[['maquininha', car.metodo === 'pix' ? '💳 Pix na maquininha' : '💳 Maquininha'], car.metodo !== 'pix' ? ['tap', '📱 Aproximação no celular'] : null, ['manual', '✓ Já recebi / depois']].filter(Boolean).map(([k, n]) => `<button type="button" class="${cobrarAtual() === k ? 'on' : ''}" data-cob="${k}">${n}</button>`).join('')}</div></div>` : ''}
      ${cobrarAtual() === 'manual' ? `<label class="check" style="margin:12px 0"><input type="checkbox" id="cPago" ${car.pago ? 'checked' : ''}> Pagamento já recebido</label>` : '<p style="font-size:12.5px;color:var(--suave);margin:10px 0">' + (cobrarAtual() === 'maquininha' ? (G.temMaquininha() ? 'Ao finalizar, a cobrança vai direto para a maquininha e a venda é aprovada sozinha quando a cliente pagar.' : 'Ao finalizar, digite o valor na maquininha e cobre normalmente. Depois toque em "Já recebi": o sistema acha o pagamento no Mercado Pago e aprova a venda.') : 'Ao finalizar, cobre pelo app Mercado Pago (Cobrar → Point Tap) e toque em "Já recebi" — o sistema acha o pagamento e aprova.') + '</p>'}
      ${cup.ok ? `<p style="color:var(--ok);font-size:13px">Cupom ${esc(cup.cupom.codigo)}: − ${brl(cup.desconto)}</p>` : car.cupom ? `<p style="color:var(--erro);font-size:13px">${esc(cup.msg)}</p>` : ''}
      ${abaixo.length ? `<p class="aviso-t" style="margin:8px 0">⚠️ Com este desconto, ${abaixo.length === 1 ? 'a peça' : abaixo.length + ' peças'} ${abaixo.map((i) => esc((LX.achar('produtos', i.produtoId) || {}).nome || '')).join(', ')} ${abaixo.length === 1 ? 'fica' : 'ficam'} abaixo do preço mínimo (prejuízo ou custos sem cobertura).</p>` : ''}
      ${car.metodo === 'credito' && opParc.length > 1 ? `<p style="font-size:12.5px;color:var(--suave);margin:4px 0">💳 Sem juros até <b>${rg.semJuros}x</b>${opParc.length > rg.semJuros ? ` · ${rg.semJuros + 1}x a ${Math.min(rg.vendedorAte, opParc.length)}x com acréscimo da loja` : ''}${opParc.length > rg.vendedorAte ? ` · acima de ${rg.vendedorAte}x juros do Mercado Pago` : ''}</p>` : ''}
      ${opSel && opSel.acrescimo ? `<p style="font-size:12.5px;color:var(--suave)">Inclui ${brl(opSel.acrescimo)} de juros do parcelamento (${opSel.n}x de ${brl(opSel.parcela)}).</p>` : ''}${opSel && opSel.jurosMP ? `<p style="font-size:12.5px;color:var(--suave)">${opSel.n}x: a cliente paga os juros do Mercado Pago, que a maquininha soma na hora. Aqui fica o valor sem juros.</p>` : ''}
      <div class="linha entre" style="border-top:1px solid var(--linha);padding-top:12px;margin-top:6px"><span style="color:var(--suave)">Total</span><span class="total-g">${brl(total)}</span></div>
      <div class="linha" style="margin-top:12px"><button class="btn btn-s" id="cLimpar">Limpar</button><button class="btn btn-a" style="flex:1;height:44px" id="cFin" ${car.itens.length ? '' : 'disabled'}>Finalizar venda</button></div>`;
    const v = (s) => $(s, el);
    const lerNovo = () => { if (v('#nNome')) car.novo = { nome: v('#nNome').value, whatsapp: v('#nFone').value }; };
    v('#cCli').onchange = (e) => { lerNovo(); car.clienteId = e.target.value; desenharCar(); };
    $$('[data-m]', el).forEach((b) => b.onclick = () => { lerNovo(); const i = car.itens[b.dataset.m]; i.qtd--; if (i.qtd <= 0) car.itens.splice(b.dataset.m, 1); desenharCar(); });
    $$('[data-p]', el).forEach((b) => b.onclick = () => { lerNovo(); const i = car.itens[b.dataset.p]; const p = LX.achar('produtos', i.produtoId); if (car.itens.filter((x) => x.produtoId === i.produtoId).reduce((s, x) => s + x.qtd, 0) + 1 > p.estoque) return G.toast('Sem estoque suficiente', 'er'); i.qtd++; desenharCar(); });
    $$('[data-emb]', el).forEach((cb) => cb.onchange = () => { lerNovo(); car.itens[cb.dataset.emb].semEmb = !cb.checked; desenharCar(); });
    $$('[data-preco]', el).forEach((inp) => inp.onchange = () => { lerNovo(); car.itens[inp.dataset.preco].preco = Math.max(0, Number(inp.value) || 0); desenharCar(); });
    [['#cDesc', 'desconto', Number], ['#cCup', 'cupom', (x) => x.trim().toUpperCase()], ['#cMet', 'metodo'], ['#cParc', 'parcelas', Number], ['#cOr', 'origem'], ['#cVend', 'vendedoraId'], ['#cEnt', 'entrega'], ['#cData', 'data'], ['#cHora', 'hora']].forEach(([s, k, f]) => { const i = v(s); if (i) i.onchange = () => { lerNovo(); car[k] = f ? f(i.value) : i.value; if (k === 'metodo' && i.value !== 'credito') car.parcelas = 1; desenharCar(); }; });
    if (v('#cPago')) v('#cPago').onchange = (e) => { car.pago = e.target.checked; };
    $$('[data-cob]', el).forEach((b) => b.onclick = () => { lerNovo(); car.cobrar = b.dataset.cob; try { localStorage.setItem('luxvora_cobrar', car.cobrar); } catch (e) { /* */ } if (car.cobrar !== 'manual') car.pago = false; desenharCar(); });
    v('#cLimpar').onclick = () => { car = null; G.recarregar(); };
    v('#cFin').onclick = () => {
      lerNovo();
      let cliente;
      if (car.clienteId) { const c = LX.achar('clientes', car.clienteId); cliente = { nome: c.nome, whatsapp: c.whatsapp, email: c.email }; }
      else { if (!car.novo.nome || car.novo.nome.length < 2) return G.toast('Informe o nome da cliente', 'er'); cliente = { nome: car.novo.nome, whatsapp: car.novo.whatsapp, consentimento: true }; }
      if (car.entrega !== 'imediata' && !car.hora) return G.toast('Escolha o horário da entrega', 'er');
      const cobrar = cobrarAtual();
      const dadosVenda = { origem: car.origem, cliente, itens: car.itens, cupom: car.cupom, descontoManual: car.desconto, entrega: car.entrega === 'imediata' ? { tipo: 'imediata' } : { tipo: car.entrega, data: car.data, hora: car.hora }, pagamento: { metodo: car.metodo, parcelas: car.parcelas }, vendedoraId: car.vendedoraId, pagoAgora: cobrar === 'manual' ? car.pago : false, obs: car.obs };
      if (G.nuvem()) {
        const bt = v('#cFin'); bt.disabled = true; bt.textContent = 'Registrando…';
        Nuvem.api('venda', dadosVenda).then(async (r) => { const mandarLink = !dadosVenda.pagoAgora && dadosVenda.pagamento.metodo === 'link'; car = null; await Nuvem.esperarPedido(r.pedido.id); G.toast('Venda #' + r.pedido.numero + ' registrada'); G.ir('#/pedidos?id=' + r.pedido.id); if (mandarLink) setTimeout(() => G.linkPagamento(r.pedido.id), 600); else if (cobrar === 'maquininha') setTimeout(() => (G.temMaquininha() ? G.cobrarPoint(r.pedido.id, dadosVenda.pagamento.metodo) : G.cobrarTap(r.pedido.id, 'maquininha')), 600); else if (cobrar === 'tap') setTimeout(() => G.cobrarTap(r.pedido.id), 600); }).catch((e) => { G.toast(e.message, 'er'); bt.disabled = false; bt.textContent = 'Finalizar venda'; });
        return;
      }
      try {
        const ped = LX.criarPedido(dadosVenda);
        car = null; G.toast('Venda #' + ped.numero + ' registrada'); G.ir('#/pedidos?id=' + ped.id);
      } catch (e) { G.toast(e.message, 'er'); }
    };
  }

  /* ======================= AGENDA ======================= */
  let semanaBase = null; let fVend = '';
  const TIPOS_AG = { visita: 'Visita / entrega', retirada: 'Retirada', outro: 'Compromisso' };
  G.registrar('agenda', {
    render(el) {
      if (!semanaBase) semanaBase = LX.hojeISO();
      const dias = Array.from({ length: 7 }, (_, i) => LX.addDias(semanaBase, i));
      let evs = G.meus(LX.db.agenda); if (fVend) evs = evs.filter((e) => e.vendedoraId === fVend);
      const sol = G.meus(LX.db.agenda).filter((e) => e.status === 'solicitado');
      el.innerHTML = `<div class="ferr"><button class="btn btn-s" id="aAnt">‹</button><b style="min-width:180px;text-align:center">${LX.dataBR(dias[0])} — ${LX.dataBR(dias[6])}</b><button class="btn btn-s" id="aProx">›</button><button class="btn btn-g" id="aHoje">Hoje</button>
        ${G.verTudo() ? `<select class="f" id="aVend">${G.opts(vendedoras().map((u) => [u.id, u.nome]), fVend, 'Todas as consultoras')}</select>` : ''}<span style="flex:1"></span><button class="btn btn-a" id="aNovo">${G.ico('mais', 16)} Novo compromisso</button></div>
        ${sol.length ? `<div class="card" style="margin-bottom:14px;border-color:#f0d9a8;background:#FFFBF2"><h3>📥 Solicitações do site <small>defina dia e horário</small></h3>${sol.map((e) => `<div class="lista-it"><div class="tx"><b>${esc(e.cliente)}</b><small>${esc(e.bairro || '')} · ${esc(e.obs || 'sem observação')}</small></div><button class="btn btn-sm btn-p" data-ev="${e.id}">Agendar</button></div>`).join('')}</div>` : ''}
        <div class="semana">${dias.map((d) => { const dt = new Date(d + 'T12:00:00'); const lst = evs.filter((e) => e.data === d && e.status !== 'solicitado').sort((a, b) => a.hora.localeCompare(b.hora)); return `<div class="dia ${d === LX.hojeISO() ? 'hoje' : ''}"><div class="dc"><span>${LX.DIAS_SEMANA[dt.getDay()].slice(0, 3)}</span><b>${dt.getDate()}</b></div>${lst.map((e) => `<div class="ev ${e.tipo} ${e.status === 'cancelado' ? 'cancelado' : ''}" data-ev="${e.id}"><b>${esc(e.hora)} · ${TIPOS_AG[e.tipo] || e.tipo}</b>${esc(e.cliente)}${e.status === 'concluido' ? ' ✓' : ''}<br><small style="color:var(--suave)">${esc(e.vendedoraId ? G.nomeUsuario(e.vendedoraId).split(' ')[0] : 'sem consultora')}</small></div>`).join('')}</div>`; }).join('')}</div>
        <p style="margin-top:10px;font-size:12.5px;color:var(--suave)">Legenda: <span style="color:var(--acento)">■</span> visita · <span style="color:var(--info)">■</span> retirada · horários de atendimento em Configurações.</p>`;
      $('#aAnt').onclick = () => { semanaBase = LX.addDias(semanaBase, -7); G.recarregar(); };
      $('#aProx').onclick = () => { semanaBase = LX.addDias(semanaBase, 7); G.recarregar(); };
      $('#aHoje').onclick = () => { semanaBase = null; G.recarregar(); };
      if ($('#aVend')) $('#aVend').onchange = (e) => { fVend = e.target.value; G.recarregar(); };
      $('#aNovo').onclick = () => editarEvento();
      $$('[data-ev]', el).forEach((x) => x.onclick = () => editarEvento(LX.achar('agenda', x.dataset.ev)));
    }
  });
  function editarEvento(e) {
    const novo = !e; e = e || { tipo: 'visita', data: LX.hojeISO(), hora: '', vendedoraId: G.usuario().tecnico ? '' : G.usuario().id, status: 'agendado' };
    const clis = LX.db.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome));
    const maps = e.endereco ? 'https://www.google.com/maps/search/' + encodeURIComponent(e.endereco + ' ' + (e.bairro || '') + ' ' + LX.config.marca.cidade) : '';
    G.modal({ titulo: novo ? 'Novo compromisso' : (TIPOS_AG[e.tipo] || 'Compromisso') + ' — ' + esc(e.cliente), html: `<div class="fg">
      <div class="campo"><label>Tipo</label><select name="tipo">${G.opts(Object.entries(TIPOS_AG), e.tipo)}</select></div>
      <div class="campo"><label>Cliente</label><select name="clienteId">${G.opts(clis.map((c) => [c.id, c.nome]), e.clienteId, 'Selecione')}</select></div>
      <div class="campo"><label>Data</label><input type="date" name="data" value="${e.data || LX.hojeISO()}"></div><div class="campo"><label>Horário</label><input type="time" name="hora" value="${/^\d\d:\d\d$/.test(e.hora) ? e.hora : ''}"></div>
      <div class="campo"><label>Consultora</label><select name="vendedoraId">${optsVend(e.vendedoraId)}</select></div><div class="campo"><label>Situação</label><select name="status">${G.opts([['solicitado', 'Solicitado'], ['agendado', 'Agendado'], ['concluido', 'Concluído'], ['cancelado', 'Cancelado']], e.status)}</select></div>
      <div class="campo"><label>Endereço</label><input name="endereco" value="${esc(e.endereco || '')}"></div><div class="campo"><label>Bairro</label><input name="bairro" value="${esc(e.bairro || '')}"></div>
      <div class="campo full"><label>Observações</label><textarea name="obs">${esc(e.obs || '')}</textarea></div></div>
      ${!novo ? `<div class="linha" style="margin-top:12px">${e.whatsapp ? `<a class="btn btn-sm btn-ok" target="_blank" rel="noopener" href="${LX.waLink(e.whatsapp, `Oi, ${(e.cliente || '').split(' ')[0]}! Aqui é da ${LX.config.marca.nome} ✨ Confirmando ${e.tipo === 'retirada' ? 'sua retirada' : 'nossa visita'} em ${LX.dataBR(e.data)} às ${e.hora}. Tudo certo?`)}">${G.ico('wa', 14)} Confirmar com a cliente</a>` : ''}${maps ? `<a class="btn btn-sm btn-s" target="_blank" rel="noopener" href="${maps}">📍 Abrir no mapa</a>` : ''}${e.pedidoId ? `<a class="btn btn-sm btn-s" href="#/pedidos?id=${e.pedidoId}" onclick="G.fecharModal()">Ver venda</a>` : ''}</div>` : ''}`,
      botoes: [!novo && G.pode('agenda') ? { txt: 'Excluir', cls: 'btn-e', fn: async () => { if (!(await G.confirmar('Excluir este compromisso?', 'Excluir', true))) return false; LX.remover('agenda', e.id); G.recarregar(); } } : null, { txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => {
        const f = G.lerForm(j); if (!f.clienteId) throw new Error('Selecione a cliente'); if (!f.hora && f.status === 'agendado') throw new Error('Informe o horário');
        const c = LX.achar('clientes', f.clienteId); Object.assign(f, { cliente: c.nome, whatsapp: c.whatsapp });
        if (novo) LX.inserir('agenda', f); else { LX.atualizar('agenda', e.id, f); }
        LX.auditar(novo ? 'Compromisso criado' : 'Compromisso atualizado', c.nome + ' ' + LX.dataBR(f.data) + ' ' + f.hora); LX.salvar(); G.toast('Agenda atualizada'); G.recarregar();
      } }].filter(Boolean)
    });
  }

  /* ======================= CLIENTES ======================= */
  let fTag = '';
  G.registrar('clientes', {
    render(el) {
      const tags = [...new Set(LX.db.clientes.flatMap((c) => (c.tags || []).filter((t) => t !== 'Lista VIP')))];
      el.innerHTML = `<div class="ferr"><div class="busca">${G.ico('busca', 16)}<input id="cBusca" placeholder="Buscar nome, WhatsApp, bairro…"></div><select class="f" id="cTag">${G.opts(tags, fTag, 'Todas as etiquetas')}</select><span style="flex:1"></span><button class="btn btn-s" id="cCsv">${G.ico('baixar', 16)} Exportar</button><button class="btn btn-a" id="cNova">${G.ico('mais', 16)} Nova cliente</button></div><div id="cLista"></div>`;
      let cs = LX.db.clientes.map((c) => ({ c, s: LX.statsCliente(c.id) }));
      if (fTag) cs = cs.filter(({ c }) => (c.tags || []).includes(fTag));
      cs.sort((a, b) => b.s.total - a.s.total || a.c.nome.localeCompare(b.c.nome));
      $('#cLista').innerHTML = cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Cliente</th><th>WhatsApp</th><th>Bairro</th><th>Compras</th><th class="num">Total gasto</th><th>Última compra</th><th>Origem</th></tr></thead><tbody>${cs.map(({ c, s }) => `<tr class="clic" data-id="${c.id}"><td><div class="linha" style="gap:10px">${G.av(c.nome, 30)}<div><b>${esc(c.nome)}</b> ${(c.tags || []).filter((t) => t !== 'Lista VIP').map((t) => ' ' + G.st(t, 'ne')).join('')}</div></div></td><td>${esc(LX.foneBR(c.whatsapp))}</td><td>${esc(c.bairro || '—')}</td><td>${s.pedidos}</td><td class="num"><b>${brl(s.total)}</b></td><td>${s.ultima ? LX.dataBR(s.ultima) : '—'}</td><td>${esc(c.origem || '—')}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhuma cliente ainda', '<br><small>Clientes entram sozinhas pelas compras da vitrine e pela Vora — ou cadastre aqui.</small>', 'clientes');
      $$('#cLista tr[data-id]').forEach((tr) => tr.onclick = () => G.abrirCliente(tr.dataset.id));
      G.filtroTexto($('#cBusca'), '#cLista tbody tr');
      $('#cTag').onchange = (e) => { fTag = e.target.value; G.recarregar(); };
      $('#cNova').onclick = () => editarCliente();
      $('#cCsv').onclick = () => G.csv('clientes.csv', ['Nome', 'WhatsApp', 'E-mail', 'Bairro', 'Aniversário', 'Aro', 'Compras', 'Total', 'Origem', 'Consentimento'], cs.map(({ c, s }) => [c.nome, c.whatsapp, c.email, c.bairro, LX.dataBR(c.aniversario), c.aro, s.pedidos, s.total, c.origem, c.consentimento ? 'sim' : 'não']));
    }
  });
  function editarCliente(c) {
    const novo = !c; c = c || { estilos: [], tags: [] };
    G.modal({ titulo: novo ? 'Nova cliente' : 'Editar — ' + esc(c.nome), html: `<div class="fg"><div class="campo"><label>Nome</label><input name="nome" value="${esc(c.nome || '')}"></div><div class="campo"><label>WhatsApp</label><input name="whatsapp" value="${esc(c.whatsapp || '')}"></div>
      <div class="campo"><label>E-mail</label><input name="email" value="${esc(c.email || '')}"></div><div class="campo"><label>Instagram</label><input name="instagram" value="${esc(c.instagram || '')}" placeholder="@"></div>
      <div class="campo"><label>Aniversário</label><input type="date" name="aniversario" value="${esc(c.aniversario || '')}"></div><div class="campo"><label>Aro do anel</label><input name="aro" value="${esc(c.aro || '')}"></div>
      <div class="campo"><label>Endereço</label><input name="endereco" value="${esc(c.endereco || '')}"></div><div class="campo"><label>Bairro</label><input name="bairro" value="${esc(c.bairro || '')}"></div>
      <div class="campo full"><label>Estilos preferidos</label>${G.chipsMulti('estilos', LX.ESTILOS, c.estilos || [])}</div>
      <div class="campo"><label>Etiquetas <small>(separe por vírgula)</small></label><input name="tags" value="${esc((c.tags || []).join(', '))}"></div><div class="campo"></div>
      <div class="campo full"><label>Observações</label><textarea name="obs">${esc(c.obs || '')}</textarea></div>
      <div class="campo full"><label class="check"><input type="checkbox" name="consentimento" ${c.consentimento ? 'checked' : ''}> Autorizou receber contato/novidades (LGPD)</label></div></div>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); if (f.nome.length < 2) throw new Error('Informe o nome'); f.tags = f.tags ? f.tags.split(',').map((t) => t.trim()).filter(Boolean) : []; if (novo) { f.origem = 'cadastro manual'; const n = LX.inserir('clientes', f); LX.auditar('Cliente cadastrada', n.nome); } else { LX.atualizar('clientes', c.id, f); LX.auditar('Cliente editada', f.nome); } LX.salvar(); G.toast('Cliente salva'); G.recarregar(); if (!novo) G.abrirCliente(c.id); } }] });
  }
  G.abrirCliente = function (id) {
    const c = LX.achar('clientes', id); if (!c) return; const s = LX.statsCliente(id);
    const ps = LX.db.pedidos.filter((p) => p.clienteId === id).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    const conv = LX.db.conversas.filter((v) => v.cliente && LX.soDigitos(v.cliente.whatsapp) && LX.soDigitos(v.cliente.whatsapp) === LX.soDigitos(c.whatsapp));
    const inativa = s.ultima ? LX.diasEntre(s.ultima.slice(0, 10), LX.hojeISO()) : null;
    G.gaveta(esc(c.nome), `<div class="linha entre" style="margin-bottom:14px"><div class="linha">${G.av(c.nome, 48)}<div><b style="font-size:17px">${esc(c.nome)}</b> <br><small style="color:var(--suave)">${esc(LX.foneBR(c.whatsapp))} ${c.email ? '· ' + esc(c.email) : ''}</small></div></div><button class="btn btn-s btn-sm" id="clEd">${G.ico('editar', 14)} Editar</button></div>
      <div class="grid g3" style="margin-bottom:12px">${G.kpi('Total gasto', brl(s.total))}${G.kpi('Compras', s.pedidos, 'ticket ' + brl(s.ticket))}${G.kpi('Última compra', s.ultima ? LX.dataBR(s.ultima) : '—', inativa != null ? 'há ' + inativa + ' dias' : '')}</div>
      <div class="linha" style="margin-bottom:14px">${c.whatsapp ? `<a class="btn btn-ok btn-sm" target="_blank" rel="noopener" href="${LX.waLink(c.whatsapp, 'Oi, ' + c.nome.split(' ')[0] + '! Aqui é da ' + LX.config.marca.nome + ' ✨')}">${G.ico('wa', 14)} WhatsApp</a>` : ''}${G.pode('pdv') ? `<a class="btn btn-s btn-sm" href="#/pdv?novo=1&cliente=${c.id}">Nova venda</a>` : ''}</div>
      ${c.contaSite ? `<div class="info-t" style="margin-bottom:12px">🌐 Tem cadastro no site${c.email ? ' · ' + esc(c.email) : ''}${c.marketing ? ' · aceita receber novidades' : ''}${c.endereco ? `<br><small>${esc([c.endereco, c.numero, c.complemento, c.bairro].filter(Boolean).join(', '))}${c.cep ? ' · CEP ' + esc(c.cep) : ''}</small>` : ''}</div>` : ''}
      <div class="card" style="margin-bottom:12px"><h3>Perfil</h3><div class="grid g2" style="font-size:13.5px;gap:8px"><div><small style="color:var(--suave)">Aniversário</small><br>${c.aniversario ? LX.dataBR(c.aniversario) : '—'}</div><div><small style="color:var(--suave)">Aro</small><br>${esc(c.aro || '—')}</div><div><small style="color:var(--suave)">Estilos</small><br>${esc((c.estilos || []).join(', ') || '—')}</div><div><small style="color:var(--suave)">Bairro</small><br>${esc(c.bairro || '—')}</div><div><small style="color:var(--suave)">Origem</small><br>${esc(c.origem || '—')}</div><div><small style="color:var(--suave)">LGPD</small><br>${c.consentimento ? 'Autorizou contato' : 'Sem autorização de marketing'}</div></div>${c.obs ? `<p style="margin-top:10px;font-size:13.5px">${esc(c.obs)}</p>` : ''}</div>
      <div class="card" style="margin-bottom:12px"><h3>Histórico de compras <small>da mais recente para a mais antiga</small></h3>${ps.length ? ps.map((p) => `<div style="border-bottom:1px solid #F0F1F3;padding:10px 0"><div class="linha entre" style="cursor:pointer" data-ped="${p.id}"><b>${LX.dataBR(p.criadoEm)} · venda #${p.numero}</b><span class="linha" style="gap:6px">${G.stPedido(p.status)}<b>${brl(p.total)}</b></span></div>${p.itens.map((i) => `<div class="linha entre" style="font-size:13px;color:#41454b;margin-top:4px"><a class="lk" data-prod="${i.produtoId}">${i.qtd}× ${esc(i.nome)}${i.tamanho ? ' (aro ' + esc(i.tamanho) + ')' : ''}</a><span>${brl(i.preco * i.qtd)}</span></div>`).join('')}<small style="color:var(--suave)">${LX.METODOS[p.pagamento.metodo] || ''} · ${LX.STATUS_PAG[p.pagamento.status]}</small></div>`).join('') : '<p style="color:var(--suave);font-size:13px">Nenhuma compra ainda.</p>'}</div>
      ${G.blocoNotasCliente ? G.blocoNotasCliente(c) : ''}
      ${conv.length ? `<div class="card" style="margin-bottom:12px"><h3>Conversas com a Vora</h3>${conv.slice(0, 3).map((v) => `<p style="font-size:13px;margin-bottom:6px">${LX.dataHoraBR(v.criadoEm)} · ${v.mensagens.length} mensagens · interesses: ${esc((v.intencoes || []).join(', ') || '—')}</p>`).join('')}</div>` : ''}
      <div class="card"><h3>Privacidade (LGPD)</h3><div class="linha"><button class="btn btn-s btn-sm" id="clExp">Exportar dados da cliente</button>${G.pode('config') ? '<button class="btn btn-e btn-sm" id="clDel">Anonimizar dados</button>' : ''}${G.usuario().papel === 'dona' ? '<button class="btn btn-e btn-sm" id="clExc">Excluir cliente</button>' : ''}</div><p style="font-size:12px;color:var(--suave);margin-top:8px">Anonimizar apaga os dados pessoais e mantém os pedidos para o financeiro. Excluir remove a cliente${c.contaSite ? ' e a conta dela no site' : ''} — os pedidos continuam com o nome registrado na venda.</p></div>`,
    (g) => {
      $('#clEd', g).onclick = () => editarCliente(c);
      $$('[data-ped]', g).forEach((x) => x.onclick = () => G.abrirPedido(x.dataset.ped));
      $$('[data-prod]', g).forEach((x) => x.onclick = () => G.historicoProduto(x.dataset.prod));
      $('#clExp', g).onclick = () => G.baixar('dados-' + LX.norm(c.nome).replace(/\s+/g, '-') + '.json', JSON.stringify({ cliente: c, pedidos: ps, conversas: conv }, null, 2), 'application/json');
      if ($('#clExc', g)) $('#clExc', g).onclick = async () => { if (!(await G.confirmar('Excluir <b>' + esc(c.nome) + '</b> definitivamente?' + (c.contaSite ? ' A conta dela no site também será apagada.' : ''), 'Excluir', true))) return; try { if (G.nuvem()) await Nuvem.api('clientes.excluir', { id: c.id }); else { LX.remover('clientes', c.id); LX.auditar('Cliente excluída', c.nome); LX.salvar(); } G.fecharGaveta(); G.toast('Cliente excluída'); G.recarregar(); } catch (e) { G.toast(e.message, 'er'); } };
      if ($('#clDel', g)) $('#clDel', g).onclick = async () => { if (!(await G.confirmar('Anonimizar <b>' + esc(c.nome) + '</b>? Nome, contato e endereço serão apagados de forma definitiva (os pedidos ficam para o financeiro).', 'Anonimizar', true))) return; const nn = 'Cliente anonimizada'; Object.assign(c, { nome: nn, whatsapp: '', email: '', endereco: '', bairro: '', aniversario: '', instagram: '', obs: '', tags: [], consentimento: false, anonimizado: true }); LX.db.pedidos.filter((p) => p.clienteId === id).forEach((p) => (p.cliente = { nome: nn, whatsapp: '', email: '' })); LX.db.agenda.filter((a) => a.clienteId === id).forEach((a) => { a.cliente = nn; a.whatsapp = ''; a.endereco = ''; }); LX.auditar('Cliente anonimizada (LGPD)', id); LX.salvar(); G.fecharGaveta(); G.recarregar(); G.toast('Dados anonimizados'); };
    });
  };

  /* ======================= CUPONS ======================= */
  G.registrar('cupons', {
    render(el) {
      const cs = LX.db.cupons.slice().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      el.innerHTML = `<div class="linha entre" style="margin-bottom:14px"><p style="color:var(--suave)">Cupons valem na vitrine e no balcão. Dica: crie um cupom de primeira compra para divulgar no Instagram.</p><button class="btn btn-a" id="cuNovo">${G.ico('mais', 16)} Novo cupom</button></div>
        ${cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Código</th><th>Desconto</th><th>Pedido mínimo</th><th>Validade</th><th>Usos</th><th>Custo concedido</th><th>Situação</th><th></th></tr></thead><tbody>${cs.map((c) => { const exp = c.validade && c.validade < LX.hojeISO(); const usados = LX.db.pedidos.filter((p) => p.cupom === c.codigo && p.status !== 'cancelado'); const custo = usados.reduce((s2, p) => s2 + (p.desconto || 0), 0); const im = LX.impactoCupom(c); return `<tr><td><b>${esc(c.codigo)}</b>${im.abaixoMin.length ? ` <span class="semaf vermelho" style="font-size:11px" title="peças abaixo do mínimo">⚠️ ${im.abaixoMin.length} peça(s)</span>` : ''}</td><td>${c.tipo === 'pct' ? c.valor + '%' : brl(c.valor)}</td><td>${c.minimo ? brl(c.minimo) : '—'}</td><td>${c.validade ? LX.dataBR(c.validade) : 'sem prazo'}</td><td>${c.usos || 0}${c.limite ? ' / ' + c.limite : ''}</td><td>${brl(custo)}</td><td>${!c.ativo ? G.st('Inativo', 'ne') : exp ? G.st('Expirado', 'er') : G.st('Ativo', 'ok')}</td><td class="num"><button class="btn btn-sm btn-s" data-ed="${c.id}">Editar</button></td></tr>`; }).join('')}</tbody></table></div>` : G.vazio('Nenhum cupom', '', 'cupons')}`;
      const editar = (c) => { const novo = !c; c = c || { tipo: 'pct', ativo: true };
        G.modal({ titulo: novo ? 'Novo cupom' : 'Editar cupom', html: `<div class="fg"><div class="campo"><label>Código</label><input name="codigo" value="${esc(c.codigo || '')}" style="text-transform:uppercase"></div><div class="campo"><label>Tipo</label><select name="tipo">${G.opts([['pct', 'Porcentagem (%)'], ['valor', 'Valor fixo (R$)']], c.tipo)}</select></div><div class="campo"><label>Valor</label><input type="number" step="0.01" name="valor" value="${c.valor || ''}" data-sem-mascara></div><div class="campo"><label>Pedido mínimo (R$)</label><input type="number" step="0.01" name="minimo" value="${c.minimo || ''}"></div><div class="campo"><label>Validade</label><input type="date" name="validade" value="${c.validade || ''}"></div><div class="campo"><label>Limite de usos</label><input type="number" name="limite" value="${c.limite || ''}"></div><div class="campo full"><label class="check"><input type="checkbox" name="ativo" ${c.ativo ? 'checked' : ''}> Ativo</label></div></div><div id="cuImp" style="margin-top:12px"></div>`,
          aoAbrir: (j) => { const imp = () => { const f = G.lerForm(j); if (!(f.valor > 0)) { $('#cuImp', j).innerHTML = ''; return; } const r = LX.impactoCupom({ tipo: f.tipo, valor: f.valor }); const ruins = r.abaixoMin; $('#cuImp', j).innerHTML = ruins.length ? `<div class="aviso-t"><b>🔴 Com este cupom, ${ruins.length} peça(s) ficam abaixo do preço mínimo${r.prejuizo.length ? ` (${r.prejuizo.length} com prejuízo real)` : ''}.</b><br>${ruins.slice(0, 6).map((x) => `${esc(x.nome)}: ${brl(x.preco)} → ${brl(x.final)} · lucro ${brl(x.lucro)}`).join('<br>')}${ruins.length > 6 ? '<br>…' : ''}<br><small>Desconto máximo seguro para todas as peças: <b>${r.maxSeguroPct}%</b>. Dica: use pedido mínimo ou limite o cupom.</small></div>` : `<div class="info-t">🟢 Nenhuma peça fica abaixo do preço mínimo. Custo médio do cupom por venda: ${f.tipo === 'pct' ? f.valor + '% do valor' : brl(f.valor)}. Desconto máximo seguro: ${r.maxSeguroPct}%.</div>`; }; $$('[name=valor],[name=tipo]', j).forEach((x) => (x.oninput = x.onchange = imp)); imp(); },
          botoes: [!novo ? { txt: 'Excluir', cls: 'btn-e', fn: () => { LX.remover('cupons', c.id); G.recarregar(); } } : null, { txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); f.codigo = f.codigo.toUpperCase().replace(/\s/g, ''); if (f.codigo.length < 3) throw new Error('Código muito curto'); if (!(f.valor > 0)) throw new Error('Informe o valor'); if (f.tipo === 'pct' && f.valor > 90) throw new Error('Máximo 90%'); if (LX.db.cupons.some((x) => x.codigo === f.codigo && x.id !== c.id)) throw new Error('Código já existe'); const rIm = LX.impactoCupom(f); if (rIm.abaixoMin.length && !c._ok) { c._ok = true; throw new Error('Atenção: ' + rIm.abaixoMin.length + ' peça(s) ficam abaixo do mínimo com este cupom. Clique em Salvar de novo para confirmar.'); } delete c._ok; if (novo) LX.inserir('cupons', Object.assign(f, { usos: 0 })); else LX.atualizar('cupons', c.id, f); LX.auditar('Cupom salvo', f.codigo); LX.salvar(); G.recarregar(); } }].filter(Boolean) }); };
      $('#cuNovo').onclick = () => editar();
      $$('[data-ed]', el).forEach((b) => b.onclick = () => editar(LX.achar('cupons', b.dataset.ed)));
    }
  });

  /* ======================= FLUXO DE ENTREGA ======================= */
  G.proximoStatus = (p) => {
    if (['entregue', 'cancelado'].includes(p.status)) return null;
    if (['novo', 'confirmado', 'agendado'].includes(p.status)) return 'separado';
    if (p.status === 'separado') return p.entrega.tipo === 'visita' ? 'rota' : 'entregue';
    if (p.status === 'rota') return 'entregue';
    return null;
  };
  G.entregasPendentes = () => G.meus(LX.db.pedidos).filter((p) => p.entrega.tipo !== 'imediata' && !['entregue', 'cancelado'].includes(p.status) && (p.pagamento.status === 'aprovado' || p.origem !== 'site'));
  const rotuloAcao = { separado: 'Marcar como separado', rota: 'Saiu para entrega', entregue: 'Confirmar entrega' };
  let fEnt = 'todas';
  G.registrar('entregas', {
    render(el) {
      const hj = LX.hojeISO(); let ps = G.entregasPendentes().sort((a, b) => ((a.entrega.data || '9') + (a.entrega.hora || '')).localeCompare((b.entrega.data || '9') + (b.entrega.hora || '')));
      const atras = ps.filter((p) => p.entrega.data && p.entrega.data < hj);
      if (fEnt === 'hoje') ps = ps.filter((p) => !p.entrega.data || p.entrega.data <= hj); if (fEnt === '7') ps = ps.filter((p) => !p.entrega.data || p.entrega.data <= LX.addDias(hj, 7));
      const entreguesHoje = G.meus(LX.db.pedidos).filter((p) => p.status === 'entregue' && p.entrega.tipo !== 'imediata' && (p.entregueEm || '').slice(0, 10) === hj);
      const casaHoje = ps.filter((p) => p.entrega.tipo === 'visita' && p.entrega.endereco && (p.entrega.data || hj) <= hj);
      const cidade = LX.config.marca.cidade;
      const rota = casaHoje.length ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(casaHoje[casaHoje.length - 1].entrega.endereco + ' ' + (casaHoje[casaHoje.length - 1].entrega.bairro || '') + ' ' + cidade) + (casaHoje.length > 1 ? '&waypoints=' + casaHoje.slice(0, -1).map((p) => encodeURIComponent(p.entrega.endereco + ' ' + (p.entrega.bairro || '') + ' ' + cidade)).join('%7C') : '') : '';
      const col = (titulo, st, cor) => { const l = ps.filter((p) => st.includes(p.status)); return `<div class="colk"><h4>${titulo}<span>${l.length}</span></h4>${l.map((p) => cartao(p, cor)).join('') || '<p style="font-size:12.5px;color:var(--suave);padding:8px 4px">Nada aqui.</p>'}</div>`; };
      const cartao = (p) => { const prox = G.proximoStatus(p); const end = p.entrega.endereco ? p.entrega.endereco + (p.entrega.bairro ? ' — ' + p.entrega.bairro : '') : ''; const atr = p.entrega.data && p.entrega.data < hj;
        const msg = p.status === 'rota' || prox === 'rota' ? `Oi, ${p.cliente.nome.split(' ')[0]}! Aqui é da ${LX.config.marca.nome} ✨ Seu pedido #${p.numero} saiu para entrega e chega em breve! 🚗` : `Oi, ${p.cliente.nome.split(' ')[0]}! Aqui é da ${LX.config.marca.nome} ✨ Seu pedido #${p.numero} está pronto${p.entrega.tipo === 'retirada' ? ' para retirada' : ''}${p.entrega.data ? ' — ' + LX.dataBR(p.entrega.data) + ' às ' + p.entrega.hora : ''}. Até logo!`;
        return `<div class="ent ${atr ? 'atrasada' : ''}"><div class="linha entre"><b>#${p.numero} · ${esc(p.cliente.nome)}</b><span class="st ${p.entrega.tipo === 'visita' ? 'st-in' : 'st-ne'}">${p.entrega.tipo === 'visita' ? '🚗 Entrega' : '🛍️ Retirada'}</span></div>
          <div class="ent-q">${p.entrega.data ? `<b style="color:${atr ? 'var(--erro)' : 'inherit'}">${p.entrega.data === hj ? 'Hoje' : p.entrega.data === LX.addDias(hj, 1) ? 'Amanhã' : LX.dataBR(p.entrega.data)} · ${esc(p.entrega.hora || '')}${atr ? ' · atrasada' : ''}</b>` : '<b>Sem data definida</b>'}${end ? `<br>📍 ${esc(end)}` : ''}</div>
          <div style="font-size:12.5px;color:#41454b;margin:6px 0">${p.itens.map((i) => `${i.qtd}× ${esc(i.nome)}${i.tamanho ? ' (aro ' + esc(i.tamanho) + ')' : ''}`).join('<br>')}</div>
          <div class="linha entre" style="font-size:12.5px"><span>${p.pagamento.status === 'aprovado' ? G.st('Pago', 'ok') : G.st('Cobrar na entrega: ' + brl(p.total), 'al')}</span><span style="color:var(--suave)">${p.vendedoraId ? esc(G.nomeUsuario(p.vendedoraId).split(' ')[0]) : 'sem responsável'}</span></div>
          <div class="linha" style="gap:6px;margin-top:10px">${prox ? `<button class="btn btn-sm btn-p" data-av="${p.id}" data-st="${prox}">${rotuloAcao[prox]}</button>` : ''}${p.cliente.whatsapp ? `<a class="btn btn-sm btn-ok" target="_blank" rel="noopener" href="${LX.waLink(p.cliente.whatsapp, msg)}" title="Avisar cliente">${G.ico('wa', 14)}</a>` : ''}${end ? `<a class="btn btn-sm btn-s" target="_blank" rel="noopener" title="Mapa" href="https://www.google.com/maps/search/${encodeURIComponent(end + ' ' + cidade)}">📍</a>` : ''}${!p.vendedoraId ? `<button class="btn btn-sm btn-s" data-assumir="${p.id}">Assumir</button>` : ''}<button class="btn btn-sm btn-g" data-ver="${p.id}">Detalhes</button></div></div>`; };
      el.innerHTML = `<div class="grid g4" style="margin-bottom:16px">${G.kpi('Para separar', G.entregasPendentes().filter((p) => ['novo', 'confirmado', 'agendado'].includes(p.status)).length, 'compras pagas aguardando', 'pedidos', true)}${G.kpi('Prontas / em rota', G.entregasPendentes().filter((p) => ['separado', 'rota'].includes(p.status)).length, 'separadas ou saindo', 'entregas')}${G.kpi('Entregues hoje', entreguesHoje.length, brl(entreguesHoje.reduce((s, p) => s + p.total, 0)), 'entregas')}${G.kpi('Atrasadas', atras.length, atras.length ? '<span class="desce">reagende ou conclua</span>' : 'nenhuma 🎉', 'agenda')}</div>
        <div class="ferr"><select class="f" id="eFil">${G.opts([['todas', 'Todas as pendentes'], ['hoje', 'Até hoje'], ['7', 'Próximos 7 dias']], fEnt)}</select><span style="flex:1"></span>${rota ? `<a class="btn btn-a" target="_blank" rel="noopener" href="${rota}">🗺️ Rota do dia no Google Maps (${casaHoje.length} ${casaHoje.length > 1 ? 'endereços' : 'endereço'})</a>` : ''}</div>
        <p class="info-t" style="margin-bottom:14px">Toda compra paga na vitrine cai aqui automaticamente. Fluxo: <b>separar</b> → <b>saiu para entrega</b> (ou retirada) → <b>entregue</b>. A cliente acompanha cada etapa pelo site.</p>
        ${ps.length ? `<div class="kanban" style="grid-template-columns:repeat(3,minmax(260px,1fr))">${col('📦 Separar', ['novo', 'confirmado', 'agendado'])}${col('✅ Pronto para entregar / retirar', ['separado'])}${col('🚗 Saiu para entrega', ['rota'])}</div>` : G.vazio('Nenhuma entrega pendente', '<br><small>Quando uma compra for paga na vitrine, ela aparece aqui para separar e entregar.</small>', 'entregas')}`;
      $('#eFil').onchange = (e) => { fEnt = e.target.value; G.recarregar(); };
      $$('[data-av]', el).forEach((b) => b.onclick = () => { LX.mudarStatusPedido(b.dataset.av, b.dataset.st); G.toast(LX.STATUS_PEDIDO[b.dataset.st]); G.recarregar(); });
      $$('[data-assumir]', el).forEach((b) => b.onclick = () => { const p = LX.achar('pedidos', b.dataset.assumir); p.vendedoraId = G.usuario().id; LX.db.agenda.filter((a) => a.pedidoId === p.id).forEach((a) => (a.vendedoraId = p.vendedoraId)); p.linhaTempo.push({ ts: LX.agoraISO(), txt: 'Entrega assumida por ' + G.usuario().nome }); LX.salvar(); G.toast('Entrega assumida'); G.recarregar(); });
      $$('[data-ver]', el).forEach((b) => b.onclick = () => G.abrirPedido(b.dataset.ver));
    }
  });

  /* ======================= HISTÓRICO DO PRODUTO ======================= */
  G.historicoProduto = function (id) {
    const p = LX.achar('produtos', id); if (!p) return G.toast('Peça não encontrada (pode ter sido excluída)', 'er');
    const vendas = LX.db.pedidos.filter((x) => x.pagamento.status === 'aprovado' && x.itens.some((i) => i.produtoId === id)).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    const lin = vendas.flatMap((v) => v.itens.filter((i) => i.produtoId === id).map((i) => ({ v, i })));
    const qtd = lin.reduce((s, x) => s + x.i.qtd, 0); const fat = lin.reduce((s, x) => s + x.i.qtd * x.i.preco, 0); const lucro = lin.reduce((s, x) => s + x.i.qtd * (x.i.preco - x.i.custo), 0);
    const porMes = {}; lin.forEach((x) => { const m = x.v.criadoEm.slice(0, 7); porMes[m] = (porMes[m] || 0) + x.i.qtd; });
    const movs = LX.db.movimentos.filter((m) => m.produtoId === id).slice(0, 15);
    const edita = G.pode('produtos') && (G.pode('estoque') || G.pode('config'));
    const espera = (LX.db.avisos || []).filter((v) => v.produtoId === id && v.status === 'aguardando');
    G.gaveta(esc(p.nome), `${espera.length ? `<div class="info-t" style="margin-bottom:12px">💌 <b>${espera.length} cliente(s) esperando esta peça:</b> ${espera.map((v) => v.whatsapp ? `<a class="lk" target="_blank" rel="noopener" href="${LX.waLink(v.whatsapp, 'Oi, ' + v.nome.split(' ')[0] + '! ✨ A peça "' + p.nome + '" que você pediu chegou na ' + LX.config.marca.nome + '!')}">${esc(v.nome)}</a>` : esc(v.nome)).join(', ')}</div>` : ''}<div class="linha" style="margin-bottom:14px;align-items:flex-start"><img src="${LX.fotoProduto(p)}" style="width:96px;height:96px;border-radius:12px;object-fit:cover"><div style="flex:1"><small style="color:var(--suave)">${esc(p.sku || '')} · ${esc(p.categoria)}</small><b style="display:block;font-size:17px">${esc(p.nome)}</b><span>${brl(LX.precoAtual(p))}</span> · <small>estoque <b>${p.estoque || 0}</b></small><div class="linha" style="margin-top:8px;gap:6px">${edita ? `<button class="btn btn-sm btn-p" id="hpEd">${G.ico('editar', 14)} Editar peça</button>` : ''}${G.pode('social') ? `<a class="btn btn-sm btn-s" href="#/social?prod=${p.id}">📸 Criar post</a>` : ''}</div></div></div>
      <div class="grid g3" style="margin-bottom:12px">${G.kpi('Unidades vendidas', qtd, vendas.length + ' venda(s)')}${G.kpi('Faturado', brl(fat), lin.length ? 'preço médio ' + brl(fat / Math.max(1, qtd)) : '')}${G.pode('dre') ? G.kpi('Lucro bruto', brl(lucro), fat ? LX.num(lucro / fat * 100, 0) + '% de margem' : '') : G.kpi('Última venda', vendas[0] ? LX.dataBR(vendas[0].criadoEm) : '—')}</div>
      ${Object.keys(porMes).length ? `<div class="card" style="margin-bottom:12px"><h3>Unidades vendidas por mês</h3>${G.barrasH(Object.entries(porMes).sort().reverse().slice(0, 6).map(([m, v]) => ({ rotulo: LX.MESES[Number(m.slice(5)) - 1] + '/' + m.slice(2, 4), valor: v })), (v) => v + ' un.')}</div>` : ''}
      <div class="card" style="margin-bottom:12px"><h3>Histórico de vendas <small>mais recente primeiro</small></h3>${lin.length ? lin.map(({ v, i }) => `<div class="lista-it" style="cursor:pointer" data-ped="${v.id}"><div class="tx"><b>${LX.dataBR(v.criadoEm)} · ${esc(v.cliente.nome)}</b><small>venda #${v.numero} · ${i.qtd}× ${brl(i.preco)}${i.tamanho ? ' · aro ' + esc(i.tamanho) : ''} · ${LX.METODOS[v.pagamento.metodo] || ''}</small></div><b>${brl(i.qtd * i.preco)}</b></div>`).join('') : '<p style="color:var(--suave);font-size:13px">Esta peça ainda não foi vendida.</p>'}</div>
      ${movs.length ? `<div class="card"><h3>Movimentações de estoque</h3>${movs.map((m) => `<div class="linha entre" style="font-size:13px;padding:5px 0;border-bottom:1px solid #F0F1F3"><span>${LX.dataHoraBR(m.ts)} · ${esc(m.motivo || m.tipo)}</span><b style="color:${m.qtd > 0 ? 'var(--ok)' : 'var(--erro)'}">${m.qtd > 0 ? '+' : ''}${m.qtd} → ${m.saldo}</b></div>`).join('')}</div>` : ''}`,
    (g) => { $$('[data-ped]', g).forEach((x) => x.onclick = () => G.abrirPedido(x.dataset.ped)); const e = $('#hpEd', g); if (e) e.onclick = () => { G.fecharGaveta(); G.editarProduto(id); }; });
  };

  /* metas por vendedora + termômetro do teto do MEI (painel e comissões) */
  G.barra = (pct, cor) => `<div style="height:8px;background:var(--fundo);border-radius:4px;overflow:hidden"><div style="height:100%;width:${Math.min(100, Math.max(0, pct))}%;background:${cor || 'var(--escura)'};border-radius:4px"></div></div>`;
  G.blocoMetasMEI = function () {
    const eu = G.usuario(); const verTudo = eu.papel === 'dona' || eu.verTudo;
    const metas = LX.metasMes().filter((m) => verTudo || m.id === eu.id).filter((m) => m.meta > 0 || m.vendido > 0);
    const s = LX.situacaoMEI(); const corT = s.pct >= 90 ? 'var(--erro)' : s.pct >= 75 ? 'var(--alerta)' : 'var(--ok)';
    const mostrarMEI = G.pode('fiscal') || G.pode('dre');
    if (!metas.length && !mostrarMEI) return '';
    return `<div class="grid ${metas.length && mostrarMEI ? 'g2' : ''}" style="margin-top:16px">
      ${metas.length ? `<div class="card"><h3>Metas do mês <small>${verTudo ? 'ranking da equipe' : 'sua meta'}</small></h3>${metas.map((m, i) => `<div style="margin-bottom:12px"><div class="linha entre" style="font-size:13.5px;margin-bottom:4px"><span>${verTudo ? (i === 0 && m.vendido ? '🥇 ' : i === 1 && m.vendido ? '🥈 ' : i === 2 && m.vendido ? '🥉 ' : '') : ''}<b>${esc(m.nome)}</b> · ${m.vendas} venda(s)</span><span>${brl(m.vendido)}${m.meta ? ' de ' + brl(m.meta) : ''}</span></div>${m.meta ? G.barra(m.pct, m.pct >= 100 ? 'var(--ok)' : 'var(--escura)') + `<small style="color:var(--suave)">${m.pct >= 100 ? '🎉 Meta batida!' : 'faltam ' + brl(m.falta)} · comissão prevista ${brl(m.comissao)}</small>` : `<small style="color:var(--suave)">sem meta definida · comissão prevista ${brl(m.comissao)}</small>`}</div>`).join('')}</div>` : ''}
      ${mostrarMEI ? `<div class="card"><h3>Teto do MEI em ${s.ano} <small>faturamento acumulado</small></h3><div class="linha entre" style="margin-bottom:6px"><b style="font-size:20px">${brl(s.faturado)}</b><span style="color:var(--suave)">de ${brl(s.teto)} · ${LX.num(s.pct, 0)}%</span></div>${G.barra(s.pct, corT)}<p style="font-size:13px;color:var(--suave);margin-top:8px">Projeção para o ano: <b>${brl(s.projecao)}</b>${s.projecao > s.teto ? ' — <b style="color:var(--erro)">acima do teto: fale com a contadora</b>' : ''} · sobram ${brl(Math.max(0, s.restante))}. ${G.pode('fiscal') ? '<a class="lk" href="#/fiscal">Ver detalhes</a>' : ''}</p></div>` : ''}
    </div>`;
  };
})();
