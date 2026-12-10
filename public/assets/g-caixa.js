/* =========================================================================
   LUXVORA Gestão — Caixa do dia, conciliação Mercado Pago e avaliações
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const diaLocal = (iso) => LX.hojeISO(new Date(iso));

  /* ======================= CAIXA DO DIA ======================= */
  let fCx = { dia: LX.hojeISO(), aba: 'dia', de: LX.addDias(LX.hojeISO(), -7), ate: LX.hojeISO() };
  let ultimaConc = null;
  function resumoDia(dia) {
    const ps = G.meus(LX.db.pedidos).filter((p) => p.pagamento.status === 'aprovado' && diaLocal(p.pagamento.pagoEm || p.criadoEm) === dia);
    const met = {}; Object.keys(LX.METODOS).forEach((m) => (met[m] = { n: 0, v: 0, t: 0 }));
    const vend = {};
    ps.forEach((p) => { const m = met[p.pagamento.metodo] || (met[p.pagamento.metodo] = { n: 0, v: 0, t: 0 }); m.n++; m.v += p.total; m.t += p.pagamento.taxa || 0; const k = p.vendedoraId || 'site'; const x = vend[k] = vend[k] || { n: 0, v: 0 }; x.n++; x.v += p.total; });
    const desp = LX.db.lancamentos.filter((l) => l.tipo === 'despesa' && l.status === 'pago' && !l.auto && l.data === dia);
    const bruto = ps.reduce((s, p) => s + p.total, 0); const taxas = ps.reduce((s, p) => s + (p.pagamento.taxa || 0), 0);
    return { ps, met, vend, desp, bruto, taxas, liquido: bruto - taxas, dinheiro: met.dinheiro ? met.dinheiro.v : 0 };
  }
  G.registrar('caixa', {
    render(el) {
      el.innerHTML = `<div class="tabs"><button data-a="dia" class="${fCx.aba === 'dia' ? 'on' : ''}">Fechamento do dia</button><button data-a="conc" class="${fCx.aba === 'conc' ? 'on' : ''}">Conciliação Mercado Pago</button><button data-a="hist" class="${fCx.aba === 'hist' ? 'on' : ''}">Fechamentos anteriores</button></div><div id="cxC"></div>`;
      $$('[data-a]', el).forEach((b) => b.onclick = () => { fCx.aba = b.dataset.a; G.recarregar(); });
      const c = $('#cxC');
      if (fCx.aba === 'dia') dia(c); else if (fCx.aba === 'conc') conc(c); else hist(c);
    },
    vivo: true
  });

  function dia(c) {
    const r = resumoDia(fCx.dia); const fech = (LX.db.fechamentos || []).find((f) => f.data === fCx.dia);
    const linhasMet = Object.entries(r.met).filter(([, x]) => x.n);
    c.innerHTML = `<div class="ferr"><button class="btn btn-s btn-sm" id="cxAnt">‹</button><input type="date" id="cxDia" value="${fCx.dia}" max="${LX.hojeISO()}" style="width:auto"><button class="btn btn-s btn-sm" id="cxProx" ${fCx.dia >= LX.hojeISO() ? 'disabled' : ''}>›</button>${fCx.dia !== LX.hojeISO() ? '<button class="btn btn-g btn-sm" id="cxHoje">Hoje</button>' : ''}<span style="flex:1"></span>${fech ? G.st('Caixa fechado por ' + fech.usuario, 'ok') : ''}</div>
      <div class="grid g4" style="margin:12px 0">${G.kpi('Recebido no dia', brl(r.bruto), r.ps.length + ' venda(s)', 'caixa', true)}${G.kpi('Taxas', brl(r.taxas), 'cartão / Pix', 'financeiro')}${G.kpi('Líquido', brl(r.liquido), 'o que fica para a loja', 'dre')}${G.kpi('Em dinheiro', brl(r.dinheiro), 'deve estar na gaveta', 'caixa')}</div>
      <div class="grid g2">
        <div class="card"><h3>Por forma de pagamento</h3>${linhasMet.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Forma</th><th class="num">Vendas</th><th class="num">Bruto</th><th class="num">Taxa</th><th class="num">Líquido</th></tr></thead><tbody>${linhasMet.map(([m, x]) => `<tr><td>${esc(LX.METODOS[m] || m)}</td><td class="num">${x.n}</td><td class="num">${brl(x.v)}</td><td class="num">${brl(x.t)}</td><td class="num"><b>${brl(x.v - x.t)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p style="color:var(--suave);font-size:13px">Nenhuma venda paga neste dia.</p>'}</div>
        <div class="card"><h3>Por vendedora</h3>${Object.keys(r.vend).length ? G.barrasH(Object.entries(r.vend).map(([k, x]) => ({ rotulo: (k === 'site' ? 'Vitrine (site)' : G.nomeUsuario(k)) + ` · ${x.n}`, valor: x.v }))) : '<p style="color:var(--suave);font-size:13px">—</p>'}</div>
      </div>
      <div class="card" style="margin-top:14px"><h3>Vendas do dia</h3>${r.ps.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Hora</th><th>Venda</th><th>Cliente</th><th>Forma</th><th>Vendedora</th><th class="num">Total</th></tr></thead><tbody>${r.ps.sort((a, b) => String(a.pagamento.pagoEm).localeCompare(String(b.pagamento.pagoEm))).map((p) => `<tr style="cursor:pointer" onclick="location.hash='#/pedidos?id=${p.id}'"><td>${new Date(p.pagamento.pagoEm || p.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</td><td>#${p.numero}</td><td>${esc(p.cliente.nome)}</td><td>${esc(LX.METODOS[p.pagamento.metodo] || '')}${p.pagamento.parcelas > 1 ? ' ' + p.pagamento.parcelas + 'x' : ''}</td><td>${esc(p.vendedoraId ? G.nomeUsuario(p.vendedoraId) : 'Site')}</td><td class="num"><b>${brl(p.total)}</b></td></tr>`).join('')}</tbody></table></div>` : G.vazio('Sem vendas pagas neste dia', '', 'caixa')}
      ${r.desp.length ? `<h4 style="margin:14px 0 6px">Despesas pagas no dia</h4><div style="font-size:13.5px">${r.desp.map((l) => `${esc(l.descricao)} · <b>${brl(l.valor)}</b>`).join('<br>')}</div>` : ''}</div>
      <div class="card" style="margin-top:14px"><h3>Conferência do caixa</h3>${fech ? `<div class="grid g4">${G.kpi('Troco inicial', brl(fech.troco))}${G.kpi('Retiradas', brl(fech.retiradas))}${G.kpi('Esperado na gaveta', brl(fech.esperado))}${G.kpi('Contado', brl(fech.contado), fech.diferenca ? (fech.diferenca > 0 ? 'sobra ' : 'falta ') + brl(Math.abs(fech.diferenca)) : 'bateu certinho ✓')}</div>${fech.obs ? `<p style="margin-top:10px;font-size:13.5px">📝 ${esc(fech.obs)}</p>` : ''}<p style="font-size:12px;color:var(--suave);margin-top:8px">Fechado em ${LX.dataHoraBR(fech.criadoEm)} · total do dia na hora: ${brl(fech.bruto)}${Math.abs(fech.bruto - r.bruto) > 0.01 ? ` <b style="color:var(--alerta,#b7791f)">(mudou depois: agora ${brl(r.bruto)})</b>` : ''}</p>${G.usuario().papel === 'dona' ? '<button class="btn btn-g btn-sm" id="cxReabrir" style="margin-top:8px">Reabrir caixa</button>' : ''}`
        : `<form id="fCx" class="fg"><div class="campo"><label>Troco inicial (R$)</label><input type="number" step="0.01" min="0" name="troco" value="0"></div><div class="campo"><label>Retiradas / sangria (R$)</label><input type="number" step="0.01" min="0" name="retiradas" value="0"></div><div class="campo"><label>Dinheiro contado na gaveta (R$)</label><input type="number" step="0.01" min="0" name="contado" required></div><div class="campo"><label>Esperado</label><input id="cxEsp" disabled></div><div class="campo full"><label>Observação</label><input name="obs" maxlength="300" placeholder="opcional"></div><div class="campo full"><div class="linha"><span id="cxDif" style="font-weight:700"></span><span style="flex:1"></span><button class="btn btn-p">Fechar caixa do dia</button></div></div></form>`}</div>`;
    $('#cxDia').onchange = (e) => { fCx.dia = e.target.value || LX.hojeISO(); G.recarregar(); };
    $('#cxAnt').onclick = () => { fCx.dia = LX.addDias(fCx.dia, -1); G.recarregar(); };
    $('#cxProx').onclick = () => { fCx.dia = LX.addDias(fCx.dia, 1); G.recarregar(); };
    if ($('#cxHoje')) $('#cxHoje').onclick = () => { fCx.dia = LX.hojeISO(); G.recarregar(); };
    if ($('#cxReabrir')) $('#cxReabrir').onclick = async () => { if (!(await G.confirmar('Reabrir o caixa deste dia? A conferência registrada será apagada.', 'Reabrir', true))) return; LX.remover('fechamentos', fech.id); LX.auditar('Caixa reaberto', LX.dataBR(fech.data)); LX.salvar(); G.recarregar(); };
    const f = $('#fCx'); if (!f) return;
    const calc = () => { const v = G.lerForm(f); const esp = (Number(v.troco) || 0) + r.dinheiro - (Number(v.retiradas) || 0); $('#cxEsp').value = brl(esp); if (v.contado === '' || v.contado == null) { $('#cxDif').textContent = ''; return esp; } const d = (Number(v.contado) || 0) - esp; $('#cxDif').innerHTML = Math.abs(d) < 0.01 ? '<span style="color:var(--ok)">Bateu certinho ✓</span>' : `<span style="color:var(--erro)">${d > 0 ? 'Sobra' : 'Falta'} de ${brl(Math.abs(d))}</span>`; return esp; };
    f.oninput = calc; calc();
    f.onsubmit = (e) => {
      e.preventDefault(); const v = G.lerForm(f); const esp = calc(); const contado = Number(v.contado) || 0; const dif = Math.round((contado - esp) * 100) / 100;
      const reg = LX.inserir('fechamentos', { data: fCx.dia, usuario: G.usuario().nome, usuarioId: G.usuario().id, troco: Number(v.troco) || 0, retiradas: Number(v.retiradas) || 0, contado, esperado: Math.round(esp * 100) / 100, diferenca: dif, obs: String(v.obs || '').slice(0, 300), bruto: r.bruto, taxas: r.taxas, vendas: r.ps.length, porMetodo: Object.fromEntries(Object.entries(r.met).filter(([, x]) => x.n).map(([m, x]) => [m, Math.round(x.v * 100) / 100])) });
      LX.auditar('Caixa fechado', `${LX.dataBR(reg.data)} · ${brl(reg.bruto)}${dif ? ' · diferença ' + brl(dif) : ''}`); LX.salvar(); G.toast('Caixa do dia fechado'); G.recarregar();
    };
  }

  function hist(c) {
    const fs = (LX.db.fechamentos || []).slice().sort((a, b) => b.data.localeCompare(a.data));
    c.innerHTML = fs.length ? `<div class="ferr"><span style="flex:1"></span><button class="btn btn-s" id="cxCsv">${G.ico('baixar', 16)} Exportar</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Dia</th><th>Fechado por</th><th class="num">Vendas</th><th class="num">Bruto</th><th class="num">Taxas</th><th class="num">Esperado</th><th class="num">Contado</th><th class="num">Diferença</th></tr></thead><tbody>${fs.map((f) => `<tr style="cursor:pointer" data-d="${f.data}"><td>${LX.dataBR(f.data)}</td><td>${esc(f.usuario)}</td><td class="num">${f.vendas}</td><td class="num">${brl(f.bruto)}</td><td class="num">${brl(f.taxas)}</td><td class="num">${brl(f.esperado)}</td><td class="num">${brl(f.contado)}</td><td class="num">${Math.abs(f.diferenca) < 0.01 ? '<span style="color:var(--ok)">✓</span>' : `<b style="color:var(--erro)">${brl(f.diferenca)}</b>`}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhum caixa fechado ainda', 'Feche o caixa no fim do dia na aba "Fechamento do dia".', 'caixa');
    $$('[data-d]', c).forEach((tr) => tr.onclick = () => { fCx.dia = tr.dataset.d; fCx.aba = 'dia'; G.recarregar(); });
    if ($('#cxCsv')) $('#cxCsv').onclick = () => G.csv('fechamentos-caixa.csv', ['Dia', 'Fechado por', 'Vendas', 'Bruto', 'Taxas', 'Troco', 'Retiradas', 'Esperado', 'Contado', 'Diferença', 'Obs'], fs.map((f) => [LX.dataBR(f.data), f.usuario, f.vendas, f.bruto, f.taxas, f.troco, f.retiradas, f.esperado, f.contado, f.diferenca, f.obs]));
  }

  function conc(c) {
    const r = ultimaConc;
    c.innerHTML = `<p class="info-t" style="margin-bottom:12px">🔄 O sistema confere sozinho todo dia às 6h os últimos 3 dias: venda paga no Mercado Pago que ficou pendente aqui é corrigida automaticamente, e o que precisar da sua atenção aparece no sininho. Aqui você pode conferir qualquer período quando quiser.</p>
      <div class="ferr"><label style="font-size:13px;color:var(--suave)">De</label><input type="date" id="ccDe" value="${fCx.de}" style="width:auto"><label style="font-size:13px;color:var(--suave)">até</label><input type="date" id="ccAte" value="${fCx.ate}" max="${LX.hojeISO()}" style="width:auto"><button class="btn btn-p" id="ccIr">Conciliar agora</button></div><div id="ccR" style="margin-top:12px"></div>`;
    $('#ccDe').onchange = (e) => (fCx.de = e.target.value); $('#ccAte').onchange = (e) => (fCx.ate = e.target.value);
    $('#ccIr').onclick = async () => {
      if (!G.nuvem()) return G.toast('A conciliação funciona com o sistema publicado na nuvem', 'er');
      const b = $('#ccIr'); b.disabled = true; b.textContent = 'Conferindo…';
      try { ultimaConc = await Nuvem.api('conciliar', { de: fCx.de, ate: fCx.ate }); desenhar(ultimaConc); if (ultimaConc.corrigidos) G.toast(ultimaConc.corrigidos + ' venda(s) corrigida(s) automaticamente'); }
      catch (e) { G.toast(e.message, 'er'); } finally { b.disabled = false; b.textContent = 'Conciliar agora'; }
    };
    if (r) desenhar(r);
  }
  function desenhar(r) {
    const prob = r.linhas.filter((l) => l.problema); const ok = r.linhas.length - prob.length;
    $('#ccR').innerHTML = `<div class="grid g4" style="margin-bottom:12px">${G.kpi('Pagamentos aprovados no MP', r.totais.aprovados, LX.dataBR(r.de) + ' a ' + LX.dataBR(r.ate), 'caixa', true)}${G.kpi('Bruto no MP', brl(r.totais.bruto))}${G.kpi('Taxas reais do MP', brl(r.totais.taxas))}${G.kpi('Líquido a receber', brl(r.totais.liquido))}</div>
      <div class="linha" style="gap:8px;margin-bottom:10px;flex-wrap:wrap">${G.st(ok + ' batendo', 'ok')}${prob.length ? G.st(prob.length + ' para conferir', 'al') : ''}${r.corrigidos ? G.st(r.corrigidos + ' corrigida(s) agora', 'in') : ''}${r.semPedido.length ? G.st(r.semPedido.length + ' pagamento(s) sem venda', 'er') : ''}</div>
      ${r.linhas.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Venda</th><th>Cliente</th><th>Sistema</th><th>Mercado Pago</th><th class="num">Valor</th><th class="num">Taxa real</th><th class="num">Líquido</th><th>Situação</th></tr></thead><tbody>${r.linhas.map((l) => `<tr style="cursor:pointer" onclick="location.hash='#/pedidos?id=${l.pedidoId}'"><td>#${l.numero}</td><td>${esc(l.cliente)}</td><td>${G.stPag(l.statusSistema)}</td><td>${esc(l.statusMP === 'approved' ? 'Aprovado' : l.statusMP)}${l.mpId ? `<br><small style="color:var(--suave)">${esc(l.mpId)}</small>` : ''}</td><td class="num">${brl(l.valorMP || l.total)}</td><td class="num">${brl(l.taxaReal || 0)}</td><td class="num">${brl(l.liquido || 0)}</td><td>${l.problema ? `<span style="color:${/corrigido/.test(l.problema) ? 'var(--ok)' : 'var(--erro)'};font-size:12.5px">${esc(l.problema)}</span>` : '<span style="color:var(--ok)">✓ ok</span>'}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhum pagamento do Mercado Pago no período', '', 'caixa')}
      ${r.semPedido.length ? `<div class="card" style="margin-top:12px"><h3>Pagamentos aprovados sem venda no sistema</h3><p style="font-size:13px;color:var(--suave)">Pode ser uma venda excluída. Confira no app do Mercado Pago:</p>${r.semPedido.map((x) => `<div style="font-size:13.5px">MP ${esc(x.mpId)} · ${brl(x.valor)}</div>`).join('')}</div>` : ''}
      <div style="margin-top:10px"><button class="btn btn-s btn-sm" id="ccCsv">${G.ico('baixar', 16)} Exportar</button></div>`;
    $('#ccCsv').onclick = () => G.csv('conciliacao-mp.csv', ['Venda', 'Cliente', 'Status sistema', 'Status MP', 'ID MP', 'Valor', 'Taxa sistema', 'Taxa real', 'Líquido', 'Situação'], r.linhas.map((l) => [l.numero, l.cliente, l.statusSistema, l.statusMP, l.mpId, l.valorMP || l.total, l.taxaSistema, l.taxaReal, l.liquido, l.problema || 'ok']));
  }

  /* ======================= AVALIAÇÕES ======================= */
  let fAv = 'pendente';
  const estrelas = (n) => '<span style="color:#C9A227;letter-spacing:1px">' + '★'.repeat(n) + '<span style="color:#ddd">' + '★'.repeat(5 - n) + '</span></span>';
  G.registrar('avaliacoes', {
    render(el) {
      const todas = (LX.db.avaliacoes || []).slice().sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
      const pub = LX.db.depoimentos || []; const pubIds = new Set(pub.map((d) => d.id));
      const lista = todas.filter((a) => (fAv === 'pendente' ? a.status === 'pendente' : fAv === 'aprovada' ? a.status === 'aprovada' : a.status === 'recusada'));
      const media = todas.filter((a) => a.status === 'aprovada'); const m = media.length ? media.reduce((s, a) => s + a.nota, 0) / media.length : 0;
      el.innerHTML = `<div class="grid g4" style="margin-bottom:14px">${G.kpi('Nota média publicada', m ? m.toFixed(1) + ' ★' : '—', media.length + ' avaliação(ões) na vitrine', 'avaliacoes', true)}${G.kpi('Aguardando sua aprovação', todas.filter((a) => a.status === 'pendente').length, 'só aparecem no site depois de aprovadas', 'sino')}${G.kpi('Com foto', todas.filter((a) => a.foto).length, 'fotos reais de clientes vendem mais', 'social')}${G.kpi('Pedidos entregues sem avaliação', LX.db.pedidos.filter((p) => p.status === 'entregue' && !p.avaliacao).length, 'peça pelo WhatsApp na venda', 'whats')}</div>
        <div class="tabs">${[['pendente', 'Para aprovar'], ['aprovada', 'Publicadas'], ['recusada', 'Recusadas']].map(([k, n]) => `<button data-f="${k}" class="${fAv === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        ${lista.length ? `<div class="grid g3">${lista.map((a) => `<div class="card" style="display:flex;flex-direction:column;gap:8px">${a.foto ? `<img src="${esc(a.foto)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px" loading="lazy">` : ''}<div class="linha"><b>${esc(a.nome)}</b><span style="flex:1"></span>${estrelas(a.nota)}</div>${a.produtos && a.produtos.length ? `<small style="color:var(--suave)">${esc(a.produtos.map((x) => x.nome || x).join(', '))}</small>` : ''}<p style="font-size:13.5px;line-height:1.5;flex:1">${esc(a.texto || '')}</p><small style="color:var(--suave)">Venda #${esc(String(a.numero || ''))} · ${LX.dataHoraBR(a.criadoEm)}</small>
          <div class="linha" style="gap:6px;flex-wrap:wrap">${a.status !== 'aprovada' ? `<button class="btn btn-ok btn-sm" data-ap="${a.id}">Publicar</button>` : `<button class="btn btn-s btn-sm" data-des="${a.id}">Tirar do site</button>`}${a.status === 'pendente' ? `<button class="btn btn-s btn-sm" data-rec="${a.id}">Recusar</button>` : ''}<span style="flex:1"></span><button class="btn btn-e btn-sm" data-del="${a.id}">${G.ico('lixo', 14)}</button></div>${a.status === 'aprovada' && !pubIds.has(a.id) ? '<small style="color:var(--erro)">Não está na vitrine — clique em Tirar e Publicar de novo.</small>' : ''}</div>`).join('')}</div>` : G.vazio(fAv === 'pendente' ? 'Nenhuma avaliação aguardando' : 'Nada por aqui', fAv === 'pendente' ? 'Depois da entrega, abra a venda e toque em "Pedir avaliação" para mandar o link pelo WhatsApp.' : '', 'avaliacoes')}`;
      $$('[data-f]', el).forEach((b) => b.onclick = () => { fAv = b.dataset.f; G.recarregar(); });
      const achar = (id) => (LX.db.avaliacoes || []).find((x) => x.id === id);
      $$('[data-ap]', el).forEach((b) => b.onclick = () => { const a = achar(b.dataset.ap); a.status = 'aprovada'; a.aprovadaEm = LX.agoraISO(); LX.db.depoimentos = (LX.db.depoimentos || []).filter((d) => d.id !== a.id); LX.db.depoimentos.push({ id: a.id, nome: a.nome, nota: a.nota, texto: a.texto || '', foto: a.foto || '', produtos: (a.produtos || []).map((x) => x.nome || x), produtoIds: (a.produtos || []).map((x) => x.produtoId).filter(Boolean), data: (a.criadoEm || '').slice(0, 10) }); LX.auditar('Avaliação publicada', a.nome); LX.salvar(); G.toast('Publicada na vitrine'); G.recarregar(); });
      $$('[data-des]', el).forEach((b) => b.onclick = () => { const a = achar(b.dataset.des); a.status = 'pendente'; LX.db.depoimentos = (LX.db.depoimentos || []).filter((d) => d.id !== a.id); LX.salvar(); G.toast('Retirada da vitrine'); G.recarregar(); });
      $$('[data-rec]', el).forEach((b) => b.onclick = () => { const a = achar(b.dataset.rec); a.status = 'recusada'; LX.salvar(); G.recarregar(); });
      $$('[data-del]', el).forEach((b) => b.onclick = async () => { if (!(await G.confirmar('Excluir esta avaliação definitivamente?', 'Excluir', true))) return; const id = b.dataset.del; LX.db.depoimentos = (LX.db.depoimentos || []).filter((d) => d.id !== id); LX.remover('avaliacoes', id); LX.auditar('Avaliação excluída', ''); LX.salvar(); G.recarregar(); });
    },
    vivo: true
  });

  /* ======================= LINKS PELO WHATSAPP (venda) ======================= */
  const foneCli = (p) => String((p.cliente && (p.cliente.whatsapp || p.cliente.telefone)) || '').replace(/\D/g, '');
  G.linkPagamento = async (pedidoId) => {
    const p = LX.achar('pedidos', pedidoId); if (!p) return;
    if (!G.nuvem()) return G.toast('O link de pagamento funciona com o sistema publicado na nuvem', 'er');
    try {
      const r = await Nuvem.api('link.criar', { id: pedidoId });
      const nome = (p.cliente.nome || '').split(' ')[0];
      const txt = `Oi${nome ? ' ' + nome : ''}! 💖 Aqui está o link para pagar sua compra na ${LX.config.marca.nome} (venda #${p.numero} · ${brl(p.total)}).\nPode pagar no Pix ou no cartão${LX.config.pagamento.parcelasMax > 1 ? ` em até ${LX.config.pagamento.parcelasMax}x` : ''}:\n${r.url}\n\nO link vale por 3 dias. Qualquer dúvida é só me chamar!`;
      G.modal({ titulo: 'Link de pagamento', tam: 'p', html: `<p style="font-size:13.5px;margin-bottom:10px">Envie para a cliente. Assim que ela pagar, a venda é aprovada sozinha aqui no sistema.</p><textarea rows="7" id="lkTxt" style="width:100%">${esc(txt)}</textarea>`,
        botoes: [{ txt: 'Copiar', fn: () => { G.copiar($('#lkTxt').value); return false; } }, { txt: 'Abrir WhatsApp', cls: 'btn-ok', fn: () => { window.open(LX.linkWhats(foneCli(p), $('#lkTxt').value), '_blank'); } }] });
    } catch (e) { G.toast(e.message, 'er'); }
  };
  G.pedirAvaliacao = async (pedidoId) => {
    const p = LX.achar('pedidos', pedidoId); if (!p) return;
    if (!G.nuvem()) return G.toast('O pedido de avaliação funciona com o sistema publicado na nuvem', 'er');
    try {
      const r = await Nuvem.api('avaliacao.link', { id: pedidoId });
      const nome = (p.cliente.nome || '').split(' ')[0];
      const txt = `Oi${nome ? ' ' + nome : ''}! ✨ Que alegria ter você como cliente da ${LX.config.marca.nome}.\nPode contar o que achou da sua peça? Leva 1 minutinho e, se quiser, dá para mandar uma foto usando 📸\n${r.url}\n\nObrigada! 💖`;
      G.modal({ titulo: 'Pedir avaliação', tam: 'p', html: `<p style="font-size:13.5px;margin-bottom:10px">A avaliação chega para você aprovar antes de aparecer na vitrine.</p><textarea rows="7" id="avTxt" style="width:100%">${esc(txt)}</textarea>`,
        botoes: [{ txt: 'Copiar', fn: () => { G.copiar($('#avTxt').value); return false; } }, { txt: 'Abrir WhatsApp', cls: 'btn-ok', fn: () => { window.open(LX.linkWhats(foneCli(p), $('#avTxt').value), '_blank'); } }] });
    } catch (e) { G.toast(e.message, 'er'); }
  };

  /* ======================= MAQUININHA (Point) E TAP NO CELULAR ======================= */
  const ST_POINT = { created: 'Enviando para a maquininha…', at_terminal: 'Na maquininha — a cliente pode pagar', processed: 'Pago ✓', canceled: 'Cobrança cancelada', cancelando: 'Cancelando…', expired: 'Cobrança expirou (15 min)', failed: 'Pagamento recusado na maquininha', refunded: 'Pagamento estornado', action_required: 'A maquininha pediu uma ação — confira a tela dela' };
  G.temMaquininha = () => G.nuvem() && !!(LX.config.pagamento.point && LX.config.pagamento.point.terminal);
  G.cobrarPoint = async (pedidoId, metodo) => {
    const p = LX.achar('pedidos', pedidoId); if (!p) return;
    let vivo = true; let tm = 0;
    const fim = () => { vivo = false; clearTimeout(tm); };
    G.modal({ titulo: 'Cobrar na maquininha', tam: 'p', html: `<div style="text-align:center;padding:6px 0"><div style="font-size:46px">💳</div><div class="total-g" style="margin:6px 0">${brl(p.total)}</div><p style="color:var(--suave);font-size:13px">Venda #${p.numero} · ${esc(LX.METODOS[metodo || p.pagamento.metodo] || '')}</p><p id="ptSt" style="font-weight:700;margin-top:12px">Enviando para a maquininha…</p><p style="font-size:12.5px;color:var(--suave);margin-top:6px">A cobrança aparece sozinha na maquininha. Assim que a cliente pagar, a venda é aprovada aqui.</p></div>`,
      botoes: [{ txt: 'Cancelar cobrança', fn: async () => { fim(); try { await Nuvem.api('point.cancelar', { id: pedidoId }); G.toast('Cobrança cancelada'); } catch (e) { G.toast(e.message, 'er'); } } }, { txt: 'Fechar (continua na maquininha)', cls: 'btn-s', fn: () => { fim(); } }] });
    const st = (t, cor) => { const el = document.getElementById('ptSt'); if (el) { el.textContent = t; el.style.color = cor || ''; } };
    try { await Nuvem.api('point.cobrar', { id: pedidoId, metodo }); st(ST_POINT.at_terminal); }
    catch (e) { st(e.message, 'var(--erro)'); return; }
    const t0 = Date.now();
    const checar = async () => {
      if (!vivo || !document.getElementById('ptSt')) return;
      try {
        const r = await Nuvem.api('point.status', { id: pedidoId });
        if (r.pago) { st('Pago ✓', 'var(--ok)'); G.toast('Venda #' + p.numero + ' paga na maquininha'); setTimeout(() => { if (document.getElementById('ptSt')) G.fecharModal(); }, 1400); return; }
        if (['canceled', 'expired', 'failed', 'refunded'].includes(r.status)) { st(ST_POINT[r.status], 'var(--erro)'); return; }
        st(ST_POINT[r.status] || ST_POINT.at_terminal);
      } catch (e) { /* tenta de novo */ }
      if (Date.now() - t0 < 16 * 60000) tm = setTimeout(checar, 3000);
    };
    tm = setTimeout(checar, 3000);
  };
  // parcelado: até onde a loja assume → "parcelado vendedor" (sem juros para a cliente); acima → "parcelado cliente" (juros do cartão)
  const parc = (p) => (p.pagamento.metodo === 'credito' && p.pagamento.parcelas > 1 ? ` em <b>${p.pagamento.parcelas}x</b> — <b>${p.pagamento.jurosCliente ? 'Parcelado cliente' : 'Parcelado vendedor'}</b> <small>(${p.pagamento.jurosCliente ? 'a maquininha soma os juros do cartão para a cliente' : 'sem juros para a cliente' + (p.acrescimo ? '; o acréscimo já está no valor' : '')})</small>` : '');
  G.cobrarTap = (pedidoId, tipo) => {
    const p = LX.achar('pedidos', pedidoId); if (!p) return;
    const maq = tipo === 'maquininha'; const met = LX.METODOS[p.pagamento.metodo] || 'crédito';
    G.modal({ titulo: maq ? 'Cobrar na maquininha' : 'Cobrar por aproximação no celular', tam: 'p', html: `<div style="text-align:center"><div style="font-size:42px">${maq ? '💳' : '📱'}</div><div class="total-g" style="margin:6px 0">${brl(p.total)}</div><p style="color:var(--suave);font-size:13px">Venda #${p.numero} · ${esc(met)}</p></div>
      ${maq ? `<ol style="font-size:14px;line-height:1.7;padding-left:20px;margin:12px 0"><li>Na <b>Point Smart</b>, toque em <b>Cobrar</b> (ou "Vender").</li><li>Digite <b>${brl(p.total)}</b> e escolha <b>${esc(met)}</b>${parc(p)}.</li><li>A cliente passa, insere ou aproxima o cartão${p.pagamento.metodo === 'pix' ? ' (ou lê o QR do Pix)' : ''}.</li><li>Quando aparecer <b>aprovado</b>, toque em <b>Já recebi</b> aqui embaixo.</li></ol>`
      : `<ol style="font-size:14px;line-height:1.7;padding-left:20px;margin:12px 0"><li>Abra o app <b>Mercado Pago</b> (conta da loja).</li><li>Toque em <b>Cobrar</b> → <b>Point Tap</b>.</li><li>Digite <b>${brl(p.total)}</b>${parc(p)} e peça para a cliente aproximar o cartão ou o celular.</li><li>Depois de aprovado, toque em <b>Já recebi</b> aqui embaixo.</li></ol>`}
      <p id="tpSt" style="font-size:13px;color:var(--suave)">O sistema procura o pagamento desse valor na conta Mercado Pago e aprova a venda com a taxa real.</p>`,
      botoes: [{ txt: 'Fechar', cls: 'btn-s' }, { txt: 'Já recebi — confirmar', cls: 'btn-ok', fn: () => { confirmarTap(pedidoId, 0); return false; } }] });
  };
  async function confirmarTap(pedidoId, tentativa) {
    const st = document.getElementById('tpSt'); if (!st) return;
    st.style.color = ''; st.textContent = 'Procurando o pagamento no Mercado Pago…';
    try {
      const r = await Nuvem.api('mp.localizar', { id: pedidoId });
      if (r.pago) { st.style.color = 'var(--ok)'; st.textContent = 'Pagamento encontrado ✓ venda aprovada'; G.toast('Venda paga por aproximação'); setTimeout(() => { if (document.getElementById('tpSt')) G.fecharModal(); }, 1400); return; }
      if (tentativa < 4) { st.textContent = 'Ainda não apareceu… tentando de novo'; return setTimeout(() => confirmarTap(pedidoId, tentativa + 1), 4000); }
      st.style.color = 'var(--erro)'; st.innerHTML = 'Não encontrei um pagamento aprovado de ' + brl(LX.achar('pedidos', pedidoId).total) + ' depois desta venda. Confira no app se foi aprovado. Se recebeu de outra forma, use "Registrar pagamento" na venda.';
    } catch (e) { st.style.color = 'var(--erro)'; st.textContent = e.message; }
  }

  /* configuração da maquininha (Configurações → Pagamentos) */
  G.cfgMaquininha = async (box) => {
    const p = LX.config.pagamento; p.point = p.point || {};
    if (!G.nuvem()) { box.innerHTML = '<p style="font-size:13px;color:var(--suave)">A maquininha integrada funciona com o sistema publicado na nuvem.</p>'; return; }
    box.innerHTML = '<p style="font-size:13px;color:var(--suave)">Buscando maquininhas na conta Mercado Pago…</p>';
    let ts = [];
    try { ts = (await Nuvem.api('point.terminais', {})).terminais; } catch (e) { box.innerHTML = `<p style="color:var(--erro);font-size:13px">${esc(e.message)}</p>`; return; }
    if (!ts.length) { box.innerHTML = '<p style="font-size:13.5px">Nenhuma maquininha encontrada nesta conta. Confira se ela foi vinculada pelo app Mercado Pago a uma <b>loja e caixa</b> (Seu negócio → Lojas e caixas).</p><button type="button" class="btn btn-s btn-sm" id="mqRe">Buscar de novo</button>'; $('#mqRe').onclick = () => G.cfgMaquininha(box); return; }
    if (!p.point.terminal && ts.length === 1) p.point.terminal = ts[0].id;
    box.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Usar</th><th>Maquininha</th><th>Modo</th><th></th></tr></thead><tbody>${ts.map((t) => `<tr><td><input type="radio" name="mqTerm" value="${esc(t.id)}" ${p.point.terminal === t.id ? 'checked' : ''}></td><td><b>${esc(t.id.split('__')[0].replace(/_/g, ' '))}</b><br><small style="color:var(--suave)">Série final ${esc(t.id.slice(-6))}${t.caixa ? ' · caixa ' + esc(t.caixa) : ''}</small></td><td>${t.modo === 'PDV' ? G.st('PDV (integrada)', 'ok') : G.st(t.modo || '—', 'al')}</td><td>${t.modo !== 'PDV' ? `<button type="button" class="btn btn-p btn-sm" data-pdv="${esc(t.id)}">Ativar modo PDV</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      <label class="check" style="margin-top:10px"><input type="checkbox" id="mqImp" ${p.point.imprimir ? 'checked' : ''}> Imprimir comprovante da loja na maquininha</label>
      <p style="font-size:12px;color:var(--suave);margin-top:8px">Em modo PDV a maquininha recebe a cobrança sozinha quando a venda é feita no sistema (inclusive pelo celular). Depois de ativar, <b>reinicie a maquininha</b> e confira em Mais opções → Configurações → Modo de vinculação = Ponto de Venda (PDV).</p>`;
    $$('[name=mqTerm]', box).forEach((r) => r.onchange = () => { p.point.terminal = r.value; LX.salvar(); G.toast('Maquininha padrão escolhida'); });
    $('#mqImp').onchange = (e) => { p.point.imprimir = e.target.checked; LX.salvar(); };
    $$('[data-pdv]', box).forEach((b) => b.onclick = async () => { if (!(await G.confirmar('Ativar o modo PDV nesta maquininha? Ela passa a receber as cobranças do sistema. Depois reinicie a maquininha.', 'Ativar'))) return; b.disabled = true; try { await Nuvem.api('point.modo', { id: b.dataset.pdv, modo: 'PDV' }); p.point.terminal = p.point.terminal || b.dataset.pdv; LX.salvar(); G.toast('Modo PDV ativado — reinicie a maquininha'); G.cfgMaquininha(box); } catch (e) { G.toast(e.message, 'er'); b.disabled = false; } });
  };

  /* ======================= SACOLAS EM ABERTO (clientes logadas na vitrine) ======================= */
  const ha = (iso) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dia(s)`; };
  G.sacolasAbertas = () => (LX.db.sacolas || []).filter((x) => (x.itens || []).length).sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)));
  G.blocoSacolas = (el) => {
    const l = G.sacolasAbertas(); if (!l.length) { el.innerHTML = ''; return; }
    const aberto = G._sacAberto !== false;
    el.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="linha entre" style="cursor:pointer" id="scTog"><h3 style="margin:0">🛍️ Sacolas em aberto <small>${l.length} cliente(s) escolhendo peças agora na vitrine</small></h3><span>${aberto ? '▲' : '▼'}</span></div>
      ${aberto ? `<div style="margin-top:10px">${l.map((x) => `<div class="lista-it" style="align-items:flex-start;gap:10px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:200px"><b>${esc(x.nome)}</b> <small style="color:var(--suave)">${ha(x.atualizadoEm)}${x.contatadoEm ? ' · ✓ contatada por ' + esc(x.contatadoPor || '') : ''}</small><small style="display:block;margin-top:2px">${x.itens.map((i) => `${i.qtd}× ${esc(i.nome)}${i.tamanho ? ' (aro ' + esc(i.tamanho) + ')' : ''}`).join(' · ')}</small></div><b style="white-space:nowrap">${brl(x.total)}</b><div class="linha" style="gap:6px;flex-wrap:wrap">${x.whatsapp ? `<button class="btn btn-ok btn-sm" data-scw="${x.id}">${G.ico('whats', 14)} Chamar</button>` : ''}${!x.contatadoEm ? `<button class="btn btn-s btn-sm" data-scc="${x.id}">Marcar contatada</button>` : ''}${G.pode('pedidos') ? `<button class="btn btn-e btn-sm" data-scx="${x.id}" title="Remover">${G.ico('lixo', 14)}</button>` : ''}</div></div>`).join('')}</div>` : ''}</div>`;
    $('#scTog').onclick = () => { G._sacAberto = !aberto; G.blocoSacolas(el); };
    const achar = (id) => (LX.db.sacolas || []).find((x) => x.id === id);
    $$('[data-scw]', el).forEach((b) => b.onclick = () => { const x = achar(b.dataset.scw); const nome = (x.nome || '').split(' ')[0]; const pecas = x.itens.map((i) => i.nome).join(', ');
      const txt = `Oi${nome ? ' ' + nome : ''}! 💖 Aqui é da ${LX.config.marca.nome}. Vi que você separou ${x.itens.length > 1 ? 'algumas peças lindas' : 'uma peça linda'} na sacola (${pecas}). Ficou alguma dúvida sobre tamanho, material ou entrega? Posso te ajudar a finalizar ou te mandar mais fotos 😊`;
      window.open(LX.linkWhats(String(x.whatsapp).replace(/\D/g, ''), txt), '_blank'); x.contatadoEm = LX.agoraISO(); x.contatadoPor = G.usuario().nome; LX.salvar(); G.blocoSacolas(el); });
    $$('[data-scc]', el).forEach((b) => b.onclick = () => { const x = achar(b.dataset.scc); x.contatadoEm = LX.agoraISO(); x.contatadoPor = G.usuario().nome; LX.salvar(); G.blocoSacolas(el); });
    $$('[data-scx]', el).forEach((b) => b.onclick = async () => { if (!(await G.confirmar('Remover esta sacola da lista? A cliente continua vendo as peças dela no site até mexer de novo.', 'Remover', true))) return; LX.remover('sacolas', b.dataset.scx); LX.salvar(); G.blocoSacolas(el); });
  };
})();
