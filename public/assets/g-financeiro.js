/* =========================================================================
   LUXVORA Gestão — Financeiro: lançamentos, DRE, comissões
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const CAT_REC = ['Vendas', 'Outras receitas', 'Aporte da sócia'];
  const CAT_DESP = ['Compra de mercadoria', 'Embalagens', 'Marketing', 'Transporte', 'Tecnologia', 'Fotografia', 'Contador', 'Certificado digital', 'Comissões', 'Retirada de sócia', 'Uso do reinvestimento', 'Uso da reserva', 'Taxas de pagamento', 'Impostos', 'Estornos', 'Outras despesas'];
  const FORA_DRE = ['Compra de mercadoria', 'Taxas de pagamento', 'Impostos', 'Estornos'];
  const mesAtual = () => LX.hojeISO().slice(0, 7);
  const fimDoMes = (m) => LX.fimMes(new Date(m + '-15T12:00:00'));
  const nomeMes = (m) => LX.MESES[Number(m.slice(5, 7)) - 1] + '/' + m.slice(2, 4);
  const mesMenos = (m, n) => { const d = new Date(m + '-15T12:00:00'); d.setMonth(d.getMonth() - n); return d.toISOString().slice(0, 7); };
  const dataRef = (l) => (l.status === 'pago' ? l.data : (l.vencimento || l.data)) || '';

  /* ======================= LANÇAMENTOS ======================= */
  let fFin = { mes: mesAtual(), tipo: '', status: '', cat: '' };
  G.registrar('financeiro', {
    render(el) {
      const ini = fFin.mes + '-01', fim = fimDoMes(fFin.mes);
      const doMes = LX.db.lancamentos.filter((l) => dataRef(l) >= ini && dataRef(l) <= fim);
      const pagos = doMes.filter((l) => l.status === 'pago');
      const ent = pagos.filter((l) => l.tipo === 'receita').reduce((s, l) => s + l.valor, 0); const sai = pagos.filter((l) => l.tipo === 'despesa').reduce((s, l) => s + l.valor, 0);
      const pend = LX.db.lancamentos.filter((l) => l.status === 'pendente');
      const aPagar = pend.filter((l) => l.tipo === 'despesa').reduce((s, l) => s + l.valor, 0);
      const aReceber = pend.filter((l) => l.tipo === 'receita').reduce((s, l) => s + l.valor, 0) + LX.db.pedidos.filter((p) => p.pagamento.status === 'pendente' && p.status !== 'cancelado').reduce((s, p) => s + p.total, 0);
      const vencidas = pend.filter((l) => l.tipo === 'despesa' && (l.vencimento || l.data) < LX.hojeISO());
      el.innerHTML = `<div class="ferr"><input type="month" class="f" id="fMes" value="${fFin.mes}"><select class="f" id="fTipo">${G.opts([['receita', 'Receitas'], ['despesa', 'Despesas']], fFin.tipo, 'Receitas e despesas')}</select><select class="f" id="fSt">${G.opts([['pago', 'Pagos'], ['pendente', 'Pendentes']], fFin.status, 'Todos')}</select><select class="f" id="fCat">${G.opts(CAT_REC.concat(CAT_DESP), fFin.cat, 'Todas categorias')}</select><span style="flex:1"></span><button class="btn btn-s" id="fCsv">${G.ico('baixar', 16)} Exportar</button><button class="btn btn-a" id="fNovo">${G.ico('mais', 16)} Novo lançamento</button></div>
        <div class="grid g4" style="margin-bottom:16px">${G.kpi('Entradas no mês', brl(ent), pagos.filter((l) => l.tipo === 'receita').length + ' lançamentos', 'financeiro')}${G.kpi('Saídas no mês', brl(sai), pagos.filter((l) => l.tipo === 'despesa').length + ' lançamentos', 'dre')}${G.kpi('Saldo do mês', brl(ent - sai), ent - sai >= 0 ? '<span class="sobe">positivo</span>' : '<span class="desce">negativo</span>', 'financeiro', true)}${G.kpi('A pagar / a receber', brl(aPagar) + ' / ' + brl(aReceber), vencidas.length ? `<span class="desce">${vencidas.length} conta(s) vencida(s)</span>` : 'nada vencido', 'agenda')}</div>
        <div class="card" style="margin-bottom:16px"><h3>Saldo acumulado no mês <small>regime de caixa</small></h3><div id="gCaixa"></div></div><div id="fLista"></div>`;
      const dias = []; let d = ini; while (d <= fim) { dias.push(d); d = LX.addDias(d, 1); }
      let acc = 0; const serie = dias.map((x) => { pagos.filter((l) => l.data === x).forEach((l) => (acc += l.tipo === 'receita' ? l.valor : -l.valor)); return acc; });
      const lim = fFin.mes === mesAtual() ? dias.indexOf(LX.hojeISO()) + 1 : dias.length;
      G.grafLinha($('#gCaixa'), dias.slice(0, lim).map((x) => x.slice(8)), serie.slice(0, lim).map((v) => Math.max(0, v)), brl, 180);
      let ls = doMes.concat(pend.filter((l) => dataRef(l) < ini)).filter((v, i, a) => a.indexOf(v) === i);
      if (fFin.tipo) ls = ls.filter((l) => l.tipo === fFin.tipo); if (fFin.status) ls = ls.filter((l) => l.status === fFin.status); if (fFin.cat) ls = ls.filter((l) => l.categoria === fFin.cat);
      ls.sort((a, b) => dataRef(b).localeCompare(dataRef(a)));
      $('#fLista').innerHTML = ls.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data / venc.</th><th>Descrição</th><th>Categoria</th><th>Situação</th><th class="num">Valor</th><th></th></tr></thead><tbody>${ls.map((l) => { const venc = l.status === 'pendente' && (l.vencimento || l.data) < LX.hojeISO(); return `<tr><td>${LX.dataBR(dataRef(l))}</td><td>${esc(l.descricao)}${l.auto ? ' <small style="color:var(--suave)">· automático</small>' : ''}</td><td>${esc(l.categoria)}</td><td>${l.status === 'pago' ? G.st(l.tipo === 'receita' ? 'Recebido' : 'Pago', 'ok') : venc ? G.st('Vencido', 'er') : G.st(l.tipo === 'receita' ? 'A receber' : 'A pagar', 'al')}</td><td class="num" style="color:${l.tipo === 'receita' ? 'var(--ok)' : 'var(--erro)'}"><b>${l.tipo === 'receita' ? '+' : '−'} ${brl(l.valor)}</b></td><td class="num">${l.status === 'pendente' ? `<button class="btn btn-sm btn-ok" data-pg="${l.id}">Baixar</button> ` : ''}${l.auto ? '' : `<button class="btn btn-sm btn-s" data-ed="${l.id}">Editar</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : G.vazio('Nenhum lançamento neste mês', '<br><small>Vendas pagas entram aqui automaticamente, junto com a taxa do Mercado Pago. O DAS do MEI entra sozinho todo mês.</small>', 'financeiro');
      $('#fMes').onchange = (e) => { fFin.mes = e.target.value || mesAtual(); G.recarregar(); };
      [['fTipo', 'tipo'], ['fSt', 'status'], ['fCat', 'cat']].forEach(([i, k]) => { $('#' + i).onchange = (e) => { fFin[k] = e.target.value; G.recarregar(); }; });
      $('#fNovo').onclick = () => editarLanc();
      $('#fCsv').onclick = () => G.csv('financeiro-' + fFin.mes + '.csv', ['Data', 'Vencimento', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Situação', 'Forma'], ls.map((l) => [LX.dataBR(l.data), LX.dataBR(l.vencimento), l.tipo, l.categoria, l.descricao, (l.tipo === 'receita' ? 1 : -1) * l.valor, l.status, l.forma || '']));
      $$('[data-pg]', el).forEach((b) => b.onclick = async () => { const l = LX.achar('lancamentos', b.dataset.pg); if (!(await G.confirmar(`Dar baixa em <b>${esc(l.descricao)}</b> (${brl(l.valor)}) com data de hoje?`))) return; l.status = 'pago'; l.data = LX.hojeISO(); LX.auditar('Baixa financeira', l.descricao + ' ' + brl(l.valor)); LX.salvar(); G.toast('Baixa registrada'); G.recarregar(); });
      $$('[data-ed]', el).forEach((b) => b.onclick = () => editarLanc(LX.achar('lancamentos', b.dataset.ed)));
    }
  });
  function editarLanc(l) {
    const novo = !l; l = l || { tipo: 'despesa', status: 'pago', data: LX.hojeISO(), categoria: 'Outras despesas' };
    G.modal({ titulo: novo ? 'Novo lançamento' : 'Editar lançamento', html: `<div class="fg"><div class="campo"><label>Tipo</label><select name="tipo" id="lTipo">${G.opts([['despesa', 'Despesa (saída)'], ['receita', 'Receita (entrada)']], l.tipo)}</select></div><div class="campo"><label>Categoria</label><input name="categoria" list="lCats" value="${esc(l.categoria)}"><datalist id="lCats">${CAT_REC.concat(CAT_DESP).map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div>
      <div class="campo full"><label>Descrição</label><input name="descricao" value="${esc(l.descricao || '')}"></div><div class="campo"><label>Valor (R$)</label><input type="number" step="0.01" min="0" name="valor" value="${l.valor || ''}"></div><div class="campo"><label>Situação</label><select name="status">${G.opts([['pago', 'Pago / recebido'], ['pendente', 'Pendente']], l.status)}</select></div>
      <div class="campo"><label>Data do pagamento</label><input type="date" name="data" value="${l.data || LX.hojeISO()}"></div><div class="campo"><label>Vencimento</label><input type="date" name="vencimento" value="${l.vencimento || l.data || LX.hojeISO()}"></div>
      <div class="campo"><label>Forma</label><select name="forma">${G.opts(Object.entries(LX.METODOS).concat([['transferencia', 'Transferência'], ['boleto', 'Boleto']]), l.forma, '—')}</select></div>${novo ? `<div class="campo"><label>Repetir mensalmente</label><select name="repetir">${G.opts([[0, 'Não repetir'], [3, '3 meses'], [6, '6 meses'], [12, '12 meses'], [24, '24 meses']], 0)}</select></div>` : ''}</div>`,
      botoes: [!novo ? { txt: 'Excluir', cls: 'btn-e', fn: async () => { if (!(await G.confirmar('Excluir lançamento?', 'Excluir', true))) return false; LX.remover('lancamentos', l.id); LX.auditar('Lançamento excluído', l.descricao); LX.salvar(); G.recarregar(); } } : null, { txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => {
        const f = G.lerForm(j); if (f.descricao.length < 2) throw new Error('Informe a descrição'); if (!(f.valor > 0)) throw new Error('Informe o valor');
        const rep = Number(f.repetir) || 0; delete f.repetir;
        if (novo) { const n = Math.max(1, rep); for (let i = 0; i < n; i++) { const d = new Date(f.vencimento + 'T12:00:00'); d.setMonth(d.getMonth() + i); const v = LX.hojeISO(d); LX.db.lancamentos.push(Object.assign({}, f, { id: LX.uid('lc_'), criadoEm: LX.agoraISO(), vencimento: v, data: i ? v : f.data, status: i ? 'pendente' : f.status, descricao: f.descricao + (n > 1 ? ` (${i + 1}/${n})` : '') })); } }
        else LX.atualizar('lancamentos', l.id, f);
        LX.auditar(novo ? 'Lançamento criado' : 'Lançamento editado', f.descricao + ' ' + brl(f.valor)); LX.salvar(); G.toast('Lançamento salvo'); G.recarregar();
      } }].filter(Boolean) });
  }

  /* ======================= DRE ======================= */
  let mesDre = mesAtual();
  function dreMes(m) {
    const ini = m + '-01', fim = fimDoMes(m); const k = LX.kpis(ini, fim);
    const desp = {}; LX.db.lancamentos.filter((l) => l.tipo === 'despesa' && l.status === 'pago' && l.data >= ini && l.data <= fim && !FORA_DRE.includes(l.categoria)).forEach((l) => (desp[l.categoria] = (desp[l.categoria] || 0) + l.valor));
    const outras = LX.db.lancamentos.filter((l) => l.tipo === 'receita' && l.status === 'pago' && l.data >= ini && l.data <= fim && l.categoria !== 'Vendas' && l.categoria !== 'Aporte da sócia').reduce((s, l) => s + l.valor, 0);
    const totDesp = Object.values(desp).reduce((s, v) => s + v, 0);
    const recLiq = k.faturamento - k.taxas - k.impostos; const lb = recLiq - k.cmv; const res = lb - totDesp + outras;
    const compras = LX.db.lancamentos.filter((l) => l.categoria === 'Compra de mercadoria' && l.status === 'pago' && l.data >= ini && l.data <= fim).reduce((s, l) => s + l.valor, 0);
    return { k, desp, totDesp, outras, recLiq, lb, res, compras };
  }
  let anoAn = mesAtual().slice(0, 4);
  G.registrar('dre', {
    render(el) {
      const hjM = mesAtual(); const mesesAno = Array.from({ length: 12 }, (_, i) => anoAn + '-' + LX.pad(i + 1)).filter((m) => m <= hjM);
      const linhas = mesesAno.map((m) => ({ m, d: dreMes(m) }));
      const tot = linhas.reduce((t, { d }) => { t.n += d.k.pedidos; t.fat += d.k.faturamento; t.cmv += d.k.cmv; t.tx += d.k.taxas; t.imp += d.k.impostos; t.desp += d.totDesp; t.liq += d.res; t.comp += d.compras; return t; }, { n: 0, fat: 0, cmv: 0, tx: 0, imp: 0, desp: 0, liq: 0, comp: 0 });
      const melhor = linhas.slice().sort((a, b) => b.d.k.faturamento - a.d.k.faturamento)[0];
      const anos = [...new Set(LX.db.pedidos.map((p) => p.criadoEm.slice(0, 4)).concat([hjM.slice(0, 4)]))].sort().reverse();
      const pc = (v, b) => b ? LX.num(v / b * 100, 0) + '%' : '—';
      const topo = `<div class="ferr"><select class="f" id="anAno">${G.opts(anos, anoAn)}</select><span style="color:var(--suave);font-size:13px">Análise financeira mês a mês — clique em um mês para ver o detalhe</span><span style="flex:1"></span><button class="btn btn-s" id="anCsv">${G.ico('baixar', 16)} Exportar</button><button class="btn btn-s" onclick="print()">${G.ico('imprimir', 16)} Imprimir</button></div>
        <div class="grid g4" style="margin-bottom:16px">${G.kpi('Faturado no ano', brl(tot.fat), tot.n + ' vendas pagas', 'financeiro', true)}${G.kpi('Custo das peças vendidas', brl(tot.cmv), pc(tot.cmv, tot.fat) + ' do faturado', 'estoque')}${G.kpi('Lucro líquido no ano', brl(tot.liq), 'margem líquida ' + pc(tot.liq, tot.fat), 'dre', true)}${G.kpi('Melhor mês', melhor && melhor.d.k.faturamento ? nomeMes(melhor.m) : '—', melhor ? brl(melhor.d.k.faturamento) : '', 'agenda')}</div>
        <div class="card" style="margin-bottom:16px"><h3>Faturado por mês <small>${anoAn}</small></h3><div id="anGraf"></div></div>
        <div class="tbl-wrap" style="margin-bottom:22px"><table class="tbl"><thead><tr><th>Mês</th><th class="num">Vendas</th><th class="num">Faturado</th><th class="num">Custo das peças</th><th class="num">Taxas</th><th class="num">Impostos</th><th class="num">Despesas</th><th class="num">Líquido</th><th class="num">Margem</th><th class="num">Ticket</th></tr></thead><tbody>
          ${linhas.slice().reverse().map(({ m, d }) => `<tr class="clic ${m === mesDre ? 'sel' : ''}" data-m="${m}" style="${m === mesDre ? 'background:#FBF4F2' : ''}"><td><b>${nomeMes(m)}</b></td><td class="num">${d.k.pedidos}</td><td class="num"><b>${brl(d.k.faturamento)}</b></td><td class="num">${brl(d.k.cmv)}</td><td class="num">${brl(d.k.taxas)}</td><td class="num">${brl(d.k.impostos)}</td><td class="num">${brl(d.totDesp)}</td><td class="num" style="color:${d.res < 0 ? 'var(--erro)' : 'var(--ok)'}"><b>${brl(d.res)}</b></td><td class="num">${pc(d.res, d.k.faturamento)}</td><td class="num">${brl(d.k.ticket)}</td></tr>`).join('')}
          <tr style="background:#FAFAFB;font-weight:700"><td>Total ${anoAn}</td><td class="num">${tot.n}</td><td class="num">${brl(tot.fat)}</td><td class="num">${brl(tot.cmv)}</td><td class="num">${brl(tot.tx)}</td><td class="num">${brl(tot.imp)}</td><td class="num">${brl(tot.desp)}</td><td class="num">${brl(tot.liq)}</td><td class="num">${pc(tot.liq, tot.fat)}</td><td class="num">${brl(tot.n ? tot.fat / tot.n : 0)}</td></tr></tbody></table></div>
        <h3 style="font-size:17px;margin-bottom:12px">Detalhe de ${nomeMes(mesDre)} <small style="font-weight:400;color:var(--suave);font-size:13px">comparado aos 2 meses anteriores</small></h3>`;
      const meses = [mesMenos(mesDre, 2), mesMenos(mesDre, 1), mesDre]; const ds = meses.map(dreMes);
      const cats = [...new Set(ds.flatMap((d) => Object.keys(d.desp)))];
      const pct = (v, b) => b ? `<small style="color:var(--suave)"> ${LX.num(v / b * 100, 0)}%</small>` : '';
      const linha = (rot, f, opt = {}) => `<tr style="${opt.forte ? 'background:#FAFAFB;font-weight:700' : ''}"><td style="${opt.sub ? 'padding-left:30px;color:var(--suave)' : ''}">${rot}</td>${ds.map((d) => { const v = f(d); return `<td class="num" style="${v < 0 ? 'color:var(--erro)' : ''}">${brl(v)}${opt.pct ? pct(v, d.k.faturamento) : ''}</td>`; }).join('')}</tr>`;
      const atual = ds[2];
      el.innerHTML = topo + `
        <div class="grid g4" style="margin-bottom:16px">${G.kpi('Receita bruta', brl(atual.k.faturamento), nomeMes(mesDre), 'financeiro')}${G.kpi('Lucro bruto', brl(atual.lb), atual.k.faturamento ? 'margem ' + LX.num(atual.lb / atual.k.faturamento * 100, 0) + '%' : '', 'dre')}${G.kpi('Despesas operacionais', brl(atual.totDesp), cats.length + ' categorias', 'pedidos')}${G.kpi('Resultado do mês', brl(atual.res), atual.k.faturamento ? 'margem líquida ' + LX.num(atual.res / atual.k.faturamento * 100, 0) + '%' : '', 'financeiro', true)}</div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Demonstrativo de resultado</th>${meses.map((m) => `<th class="num">${nomeMes(m)}</th>`).join('')}</tr></thead><tbody>
          ${linha('Receita bruta de vendas', (d) => d.k.faturamento, { forte: true })}
          ${linha('(−) Taxas de pagamento', (d) => -d.k.taxas, { sub: true, pct: true })}
          ${linha('(−) Impostos sobre vendas', (d) => -d.k.impostos, { sub: true, pct: true })}
          ${linha('= Receita líquida', (d) => d.recLiq, { forte: true })}
          ${linha('(−) Custo das peças vendidas (CMV)', (d) => -d.k.cmv, { sub: true, pct: true })}
          ${linha('= Lucro bruto', (d) => d.lb, { forte: true, pct: true })}
          ${cats.map((c) => linha('(−) ' + esc(c), (d) => -(d.desp[c] || 0), { sub: true, pct: true })).join('') || linha('(−) Despesas operacionais', () => 0, { sub: true })}
          ${linha('(+) Outras receitas', (d) => d.outras, { sub: true })}
          ${linha('= Resultado líquido', (d) => d.res, { forte: true, pct: true })}
        </tbody></table></div>
        <div class="grid g2" style="margin-top:16px"><div class="card"><h3>Como ler</h3><p style="font-size:13.5px;line-height:1.6;color:var(--suave)">O DRE mostra se a loja dá lucro: considera as vendas pagas, desconta as taxas do Mercado Pago, impostos, o custo das peças vendidas e as despesas do mês. Compras de mercadoria não entram como despesa aqui — elas viram custo quando a peça é vendida (CMV).</p></div>
          <div class="card"><h3>Compras de mercadoria (caixa)</h3><p style="font-size:24px;font-weight:700">${brl(atual.compras)}</p><p style="font-size:13px;color:var(--suave)">Pagas em ${nomeMes(mesDre)} — investimento em estoque.</p></div></div>`;
      G.grafLinha($('#anGraf'), linhas.map(({ m }) => LX.MESES[Number(m.slice(5)) - 1].slice(0, 3)), linhas.map(({ d }) => d.k.faturamento), brl, 200);
      $('#anAno').onchange = (e) => { anoAn = e.target.value; mesDre = anoAn === mesAtual().slice(0, 4) ? mesAtual() : anoAn + '-12'; G.recarregar(); };
      $$('[data-m]', el).forEach((tr) => tr.onclick = () => { mesDre = tr.dataset.m; G.recarregar(); setTimeout(() => { const h = [...$$('h3', el)].find((x) => x.textContent.startsWith('Detalhe')); if (h) h.scrollIntoView({ behavior: 'smooth' }); }, 50); });
      $('#anCsv').onclick = () => G.csv('analise-mensal-' + anoAn + '.csv', ['Mês', 'Vendas', 'Faturado', 'Custo das peças', 'Taxas', 'Impostos', 'Despesas', 'Líquido', 'Margem %', 'Ticket médio', 'Compras de mercadoria'], linhas.map(({ m, d }) => [nomeMes(m), d.k.pedidos, d.k.faturamento.toFixed(2), d.k.cmv.toFixed(2), d.k.taxas.toFixed(2), d.k.impostos.toFixed(2), d.totDesp.toFixed(2), d.res.toFixed(2), d.k.faturamento ? (d.res / d.k.faturamento * 100).toFixed(1) : '', d.k.ticket.toFixed(2), d.compras.toFixed(2)]));
    }
  });

  /* ======================= COMISSÕES ======================= */
  let mesCom = mesAtual();
  G.registrar('comissoes', {
    render(el) {
      const ini = mesCom + '-01', fim = fimDoMes(mesCom);
      const ps = LX.pedidosPagos(ini, fim);
      const lin = LX.db.usuarios.filter((u) => !u.tecnico).map((u) => { const pv = ps.filter((p) => p.vendedoraId === u.id); const tot = pv.reduce((s, p) => s + p.total, 0); const com = tot * (u.comissao || 0) / 100; const pago = LX.db.lancamentos.filter((l) => l.categoria === 'Comissões' && l.ref === u.id + ':' + mesCom).reduce((s, l) => s + l.valor, 0); return { u, n: pv.length, tot, com, pago }; }).filter((x) => x.n || x.u.comissao);
      const rs = LX.resumo(ini, fim > LX.hojeISO() ? LX.hojeISO() : fim); const porV = {}; rs.vendas.forEach(({ a }) => { const k = a.vendedora || 'Sem vendedora'; const o = porV[k] = porV[k] || { n: 0, fat: 0, lucro: 0 }; o.n++; o.fat += a.receita; o.lucro += a.lucro; });
      const blocoSocias = `<div class="grid g2" style="margin-bottom:16px"><div class="card"><h3>Retirada das sócias — ${nomeMes(mesCom)} ${G.i('Parte de cada sócia sobre a margem bruta do mês (faturado − custo das peças). O pagamento é registrado no Fechamento mensal.')}</h3>${rs.socias.map((x) => { const pago = LX.db.lancamentos.filter((l) => l.categoria === 'Retirada de sócia' && (l.ref || '').startsWith('fm:' + mesCom + ':socia_' + x.id)).reduce((a, l) => a + l.valor, 0); return `<div class="dt-lin"><span>👩 ${esc(x.nome)} (${x.pct}%)${x.titular ? ' · titular' : ''}</span><span><b>${brl(x.valor)}</b> ${pago ? G.st('Pago', 'ok') : ''}</span></div>`; }).join('')}${G.pode('fechamento') ? '<a class="btn btn-s btn-sm" href="#/fechamento" style="margin-top:10px">Fechamento mensal</a>' : ''}</div>
        <div class="card"><h3>Quem vendeu — lucro gerado</h3>${Object.keys(porV).length ? Object.entries(porV).sort((a, b) => b[1].lucro - a[1].lucro).map(([k, o]) => `<div class="dt-lin"><span>${esc(k)} · ${o.n} venda(s) · ${brl(o.fat)}</span><span>lucro <b>${brl(o.lucro)}</b></span></div>`).join('') : '<p style="color:var(--suave);font-size:13px">Sem vendas no mês.</p>'}</div></div>`;
      el.innerHTML = `${blocoSocias}${mesCom === LX.hojeISO().slice(0, 7) && G.blocoMetasMEI ? G.blocoMetasMEI().replace('margin-top:16px', 'margin-bottom:16px') : ''}<div class="ferr"><input type="month" class="f" id="cMes" value="${mesCom}"><span style="flex:1"></span>${G.i('Comissão por vendedora (opcional): % definida em Usuários, base nas vendas pagas do mês. Como as sócias são as vendedoras, normalmente fica zerada.')}</div>
        <div class="grid g-2-1"><div>${lin.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Consultora</th><th class="num">Vendas</th><th class="num">Faturado</th><th class="num">%</th><th class="num">Comissão</th><th>Situação</th><th></th></tr></thead><tbody>${lin.map((x) => `<tr><td><div class="linha" style="gap:8px">${G.av(x.u.nome, 28)}<b>${esc(x.u.nome)}</b></div></td><td class="num">${x.n}</td><td class="num">${brl(x.tot)}</td><td class="num">${x.u.comissao || 0}%</td><td class="num"><b>${brl(x.com)}</b></td><td>${x.com <= 0 ? '—' : x.pago >= x.com - .01 ? G.st('Paga', 'ok') : G.st('A pagar', 'al')}</td><td class="num">${x.com > 0 && x.pago < x.com - .01 ? `<button class="btn btn-sm btn-p" data-pg="${x.u.id}">Registrar pagamento</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhuma comissão no mês', '<br><small>Defina a % de cada consultora em Usuários e atribua a consultora nos pedidos.</small>', 'comissoes')}</div>
        <div class="card"><h3>Ranking de vendas</h3>${G.barrasH(lin.map((x) => ({ rotulo: x.u.nome, valor: x.tot })).sort((a, b) => b.valor - a.valor))}</div></div>`;
      $('#cMes').onchange = (e) => { mesCom = e.target.value || mesAtual(); G.recarregar(); };
      $$('[data-pg]', el).forEach((b) => b.onclick = async () => { const x = lin.find((y) => y.u.id === b.dataset.pg); const v = Math.round((x.com - x.pago) * 100) / 100; if (!(await G.confirmar(`Registrar pagamento de comissão de <b>${brl(v)}</b> para ${esc(x.u.nome)} (${nomeMes(mesCom)})?`))) return; LX.db.lancamentos.push({ id: LX.uid('lc_'), criadoEm: LX.agoraISO(), tipo: 'despesa', categoria: 'Comissões', descricao: `Comissão ${x.u.nome} — ${nomeMes(mesCom)}`, valor: v, data: LX.hojeISO(), status: 'pago', ref: x.u.id + ':' + mesCom }); LX.auditar('Comissão paga', x.u.nome + ' ' + brl(v)); LX.salvar(); G.toast('Comissão registrada no financeiro'); G.recarregar(); });
    }
  });

  /* ======================= MEI E NOTAS FISCAIS ======================= */
  let anoFiscal = new Date().getFullYear();
  G.registrar('fiscal', {
    render(el) {
      const s = LX.situacaoMEI(anoFiscal); const me = LX.config.mei; const corT = s.pct >= 90 ? 'var(--erro)' : s.pct >= 75 ? 'var(--alerta)' : 'var(--ok)';
      const nomes = LX.MESES.map((m) => m[0].toUpperCase() + m.slice(1)); let acum = 0;
      const doMes = LX.pedidosPagos(LX.inicioMes(), LX.hojeISO());
      el.innerHTML = `<div class="ferr"><select class="f" id="fAno">${G.opts([anoFiscal - 1, anoFiscal, anoFiscal + 1].map((a) => [a, a]), anoFiscal)}</select><span style="flex:1"></span><button class="btn btn-s btn-sm" id="fCsv">${G.ico('baixar', 15)} Relatório para a declaração anual (CSV)</button></div>
        <div class="grid g4" style="margin-bottom:16px">${G.kpi('Faturado em ' + s.ano, brl(s.faturado), LX.num(s.pct, 1) + '% do teto de ' + brl(s.teto), 'dre', true)}${G.kpi('Projeção do ano', brl(s.projecao), s.projecao > s.teto ? '⚠️ passa do teto — fale com a contadora' : 'dentro do teto', 'financeiro')}${G.kpi('Pode faturar ainda', brl(Math.max(0, s.restante)), 'média permitida ' + brl(s.mediaMensalPermitida) + '/mês', 'financeiro')}${G.kpi('DAS no ano', brl(s.das), brl(me.dasMensal) + ' por mês · vence dia 20', 'fiscal')}</div>
        <div class="card" style="margin-bottom:16px"><h3>Termômetro do teto</h3>${G.barra(s.pct, corT)}<p style="font-size:13px;color:var(--suave);margin-top:8px">Até 20% acima do teto o MEI paga a diferença e muda de regime no ano seguinte; acima disso o desenquadramento é retroativo ao início do ano. Acompanhe aqui e combine com a contadora antes de chegar perto.</p></div>
        <div class="grid g-2-1" style="margin-bottom:16px"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mês</th><th class="num">Faturado</th><th class="num">Com nota</th><th class="num">Sem nota</th><th class="num">Acumulado</th><th class="num">% do teto</th></tr></thead><tbody>${s.meses.map((v, m) => { acum += v; const k = s.ano + '-' + String(m + 1).padStart(2, '0'); const ps = LX.pedidosPagos(k + '-01', k + '-31'); const cnf = ps.filter((p) => p.nf && p.nf.numero).reduce((a, p) => a + p.total, 0); return `<tr><td>${nomes[m]}</td><td class="num">${brl(v)}</td><td class="num">${brl(cnf)}</td><td class="num">${brl(v - cnf)}</td><td class="num">${brl(acum)}</td><td class="num">${LX.num(acum / s.teto * 100, 1)}%</td></tr>`; }).join('')}</tbody></table></div>
          <div class="card"><h3>Notas fiscais em 2027</h3><div style="font-size:13.5px;line-height:1.6">
            <p><b>O que mudou:</b> a Reforma Tributária previa nota para toda venda do MEI a partir de 2027. Em outubro de 2026, o <b>Decreto 13.140/2026</b> e a <b>Resolução CGSN 195/2026</b> passaram a permitir que a <b>declaração anual do MEI (DASN-Simei)</b> valha como documento fiscal nas vendas para <b>pessoa física</b>. Para empresas (CNPJ) a nota continua obrigatória.</p>
            <p style="margin-top:8px"><b>Na prática:</b> mantenha cada venda registrada aqui (o sistema já faz) e use o relatório CSV na declaração. Emita nota quando a cliente pedir ou quando vender para empresa.</p>
            <p style="margin-top:8px"><b>Para emitir de graça:</b> <a class="lk" href="${esc(LX.config.fiscal.emissorUrl)}" target="_blank" rel="noopener">emissor gratuito do Sebrae</a> (NF-e e NFC-e). Precisa de certificado digital A1 (~R$ 100–200/ano) e inscrição estadual na SEFAZ-MT. Em cada venda, o botão <b>“Dados para emitir”</b> monta tudo pronto para copiar.</p>
            <p style="margin-top:8px;color:var(--suave)">Regras podem ter detalhes por estado — confirme com a contadora.</p>
            ${LX.config.fiscal.emiteNF ? '' : `<button class="btn btn-s btn-sm" style="margin-top:10px" id="fLigar">Ligar o passo "nota fiscal" nas vendas</button>`}</div></div></div>
        <div class="card"><h3>Vendas do mês e notas</h3>${doMes.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th class="num">Total</th><th>Nota</th></tr></thead><tbody>${doMes.map((p) => `<tr class="clic" data-ped="${p.id}"><td>#${p.numero}</td><td>${LX.dataBR(p.pagamento.pagoEm || p.criadoEm)}</td><td>${esc(p.cliente.nome)}</td><td class="num">${brl(p.total)}</td><td>${p.nf && p.nf.numero ? `<span class="st st-ok">NF ${esc(p.nf.numero)}</span>` : '<span class="st st-ne">sem nota</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<p style="color:var(--suave)">Nenhuma venda paga neste mês.</p>'}</div>`;
      $('#fAno').onchange = (e) => { anoFiscal = Number(e.target.value); G.recarregar(); };
      $$('[data-ped]', el).forEach((tr) => tr.onclick = () => G.abrirPedido(tr.dataset.ped));
      if ($('#fLigar')) $('#fLigar').onclick = () => { LX.config.fiscal.emiteNF = true; LX.auditar('Configurações alteradas', 'nota fiscal nas vendas'); LX.salvar(); G.toast('Pronto: cada venda paga mostra o bloco de nota fiscal'); G.recarregar(); };
      $('#fCsv').onclick = () => { let ac = 0; G.csv(`faturamento-mei-${s.ano}.csv`, ['Mês', 'Receita bruta', 'Com nota fiscal', 'Sem nota fiscal', 'Acumulado'], s.meses.map((v, m) => { ac += v; const k = s.ano + '-' + String(m + 1).padStart(2, '0'); const cnf = LX.pedidosPagos(k + '-01', k + '-31').filter((p) => p.nf && p.nf.numero).reduce((a, p) => a + p.total, 0); return [nomes[m], v.toFixed(2).replace('.', ','), cnf.toFixed(2).replace('.', ','), (v - cnf).toFixed(2).replace('.', ','), ac.toFixed(2).replace('.', ',')]; }).concat([['Total', s.faturado.toFixed(2).replace('.', ','), s.comNF.toFixed(2).replace('.', ','), s.semNF.toFixed(2).replace('.', ','), '']])); };
    }
  });
})();
