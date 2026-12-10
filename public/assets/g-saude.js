/* =========================================================================
   LUXVORA Gestão — Saúde do negócio, Análise financeira, Fechamento mensal,
   livro-caixa e relatório para imprimir. Todas as contas vêm de LX.resumo(),
   então Painel, Financeiro, Fechamento e Relatório mostram os mesmos números.
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const pct = (v, d = 0) => (isFinite(v) ? LX.num(v, d) : '0') + '%';
  const mesAtual = () => LX.hojeISO().slice(0, 7);
  const fimDoMes = (m) => LX.fimMes(new Date(m + '-15T12:00:00'));
  const mesMais = (m, n) => { const d = new Date(m + '-15T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 7); };
  const nomeMes = (m) => LX.MESES[Number(m.slice(5, 7)) - 1] + ' de ' + m.slice(0, 4);
  const nomeMesCurto = (m) => LX.MESES[Number(m.slice(5, 7)) - 1].slice(0, 3) + '/' + m.slice(2, 4);
  const primeiraVenda = () => (LX.db.pedidos.map((p) => (p.pagamento.pagoEm || p.criadoEm || '').slice(0, 10)).filter(Boolean).sort()[0]) || LX.hojeISO();
  G.navMes = (id, mes) => `<span class="mes-sel" id="${id}"><button type="button" data-d="-1" aria-label="Mês anterior">◀</button><b>${esc(nomeMes(mes))}</b><button type="button" data-d="1" aria-label="Próximo mês" ${mes >= mesAtual() ? 'disabled style="opacity:.3"' : ''}>▶</button></span>`;
  G.ligarNavMes = (el, id, mes, fn) => { $$('#' + id + ' [data-d]', el).forEach((b) => b.onclick = () => { const n = mesMais(mes, Number(b.dataset.d)); if (n > mesAtual()) return; fn(n); }); };
  const card = (rot, val, det, cls = '', dica = '') => `<div class="sd-c ${cls}"><div class="r">${rot}${dica ? G.i(dica) : ''}</div><div class="v">${val}</div><div class="d">${det || ''}</div></div>`;
  const variacao = (a, b) => { if (!b) return ''; const v = (a - b) / Math.abs(b) * 100; return `<span class="${v >= 0 ? 'sobe' : 'desce'}">${v >= 0 ? '▲' : '▼'} ${LX.num(Math.abs(v), 0)}%</span>`; };
  // a gestão mantém a média de peças/mês na config (o servidor usa no rateio do DAS e no parcelamento)
  G.sincronizarMedias = function () {
    try {
      if (!G.pode('config')) return; const m = LX.config.mei; const de = LX.addDias(LX.hojeISO(), -90);
      const pecas = LX.pedidosPagos(de).reduce((s, p) => s + p.itens.reduce((a, i) => a + i.qtd, 0), 0); if (pecas < 20) return;
      const media = Math.round(pecas / 3); if (Math.abs((m.pecasMesEst || 0) - media) / Math.max(1, media) > 0.2) { m.pecasMesEst = media; LX.salvar(); }
    } catch (e) { console.warn(e); }
  };
  G.garantirRecorrentes = function () { try { if (!G.pode('financeiro')) return; if (LX.garantirDAS()) LX.salvar(); } catch (e) { console.warn(e); } };

  /* ======================= CONFIGURAÇÃO FINANCEIRA ======================= */
  G.cfgFinanceira = function () {
    if (!G.pode('config')) return G.toast('Só quem tem acesso às Configurações altera estes valores', 'er');
    const c = LX.config; const d = c.divisao; const pc = c.parcelamento; const m = c.mei; const us = LX.db.usuarios.filter((u) => u.ativo !== false && !u.tecnico);
    const anos = Object.keys(m.dasAnos || {}).sort();
    G.modal({ titulo: 'Regras financeiras', tam: 'g', html: `
      <h4 style="margin-bottom:8px">Divisão da margem bruta ${G.i('Margem bruta = faturamento − custo das peças. O custo das peças volta para a reposição do estoque; sobre o que sobra acontece a divisão. Empresa (custos + reserva + reinvestimento) + sócias precisa somar 100%.')}</h4>
      <div class="fg" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))"><div class="campo"><label>Impostos e custos %</label><input type="number" step="0.5" name="custos" value="${d.custos}"></div><div class="campo"><label>Reserva %</label><input type="number" step="0.5" name="reserva" value="${d.reserva}"></div><div class="campo"><label>Reinvestimento %</label><input type="number" step="0.5" name="reinvest" value="${d.reinvest}"></div><div class="campo"><label>Teto do fundo de custos (meses)</label><input type="number" min="1" name="tetoFundoMeses" value="${d.tetoFundoMeses || 3}"></div></div>
      <div id="cfSoc" style="margin-top:8px">${(d.socias || []).map((s, k) => `<div class="fg" data-s="${k}" style="grid-template-columns:2fr .7fr 1.4fr 1.4fr;align-items:end;gap:8px;margin-bottom:6px"><div class="campo"><label>Sócia ${k + 1}${s.titular ? ' (titular do MEI)' : ''}</label><input data-f="nome" value="${esc(s.nome)}"></div><div class="campo"><label>%</label><input type="number" step="0.5" data-f="pct" value="${s.pct}"></div><div class="campo"><label>Chave Pix</label><input data-f="pix" value="${esc(s.pix || '')}" placeholder="para a retirada"></div><div class="campo"><label>Usuária no sistema</label><select data-f="usuarioId">${G.opts(us.map((u) => [u.id, u.nome]), s.usuarioId, '—')}</select></div></div>`).join('')}</div>
      <p id="cfSoma" style="font-size:13px;margin:4px 0 14px"></p>
      <h4 style="margin-bottom:8px">Provisões mensais ${G.i('Valores guardados todo mês dentro do fundo de custos, mesmo sem gasto ainda — ex.: o sistema, a renovação do certificado digital.')}</h4>
      <div id="cfProv">${(d.provisoes || []).map((p, k) => `<div class="linha" data-p="${k}" style="gap:8px;margin-bottom:6px"><input data-f="nome" value="${esc(p.nome)}" style="flex:2"><input type="number" step="0.01" data-f="valor" value="${p.valor}" style="flex:1" placeholder="R$ por mês"><button type="button" class="btn btn-g btn-sm" data-rmp="${k}">✕</button></div>`).join('')}</div>
      <button type="button" class="btn btn-g btn-sm" id="cfAddP">+ provisão</button>
      <h4 style="margin:16px 0 8px">Preço e MEI</h4>
      <div class="fg" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="campo"><label>Markup ideal (x)</label><input type="number" step="0.05" name="markup" value="${c.precif.markup}"></div><div class="campo"><label>Markup mínimo (x)</label><input type="number" step="0.05" name="markupMin" value="${c.precif.markupMin}"></div><div class="campo"><label>Peças vendidas/mês (estimativa)</label><input type="number" name="pecasMesEst" value="${m.pecasMesEst || 50}"></div><div class="campo"><label>Embalagem estimada por peça (R$)</label><input type="number" step="0.01" name="embalagemPeca" value="${m.embalagemPeca || 0}"><span class="ajuda">Usada só enquanto não houver kits de embalagem cadastrados.</span></div>
        ${anos.map((a) => `<div class="campo"><label>DAS mensal ${a} (R$)</label><input type="number" step="0.01" data-das="${a}" value="${m.dasAnos[a]}"></div>`).join('')}<div class="campo"><label>Titular do CNPJ</label><input name="titular" value="${esc(m.titular || '')}"></div><div class="campo"><label>Reserva para IR (% do lucro)</label><input type="number" step="0.5" name="irPct" value="${d.irPct || 0}"><span class="ajuda">Com o livro-caixa em dia, o lucro distribuído tende a ser isento. Deixe 0 ou um valor de segurança combinado com o contador.</span></div><div class="campo"><label>ICMS interno de ${esc(c.icms.uf)} (%)</label><input type="number" step="0.5" name="aliquotaInterna" value="${c.icms.aliquotaInterna}"></div></div>
      <h4 style="margin:16px 0 8px">Parcelamento ${G.i('Em cada venda o sistema calcula até quantas vezes a loja assume os juros sem prejuízo (cabe nos custos daquela compra). Até o limite "parcelado vendedor" a cliente paga o acréscimo calculado pelo sistema; acima dele os juros são do Mercado Pago, cobrados da cliente. O limite precisa ser igual ao configurado no Mercado Pago.')}</h4>
      <div class="fg" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="campo"><label>Parcelado vendedor até — maquininha</label><input type="number" min="1" max="12" name="vendedorAte" value="${pc.vendedorAte}"></div><div class="campo"><label>Parcelado vendedor até — online</label><input type="number" min="1" max="12" name="vendedorAteOnline" value="${pc.vendedorAteOnline}"></div><div class="campo"><label>Parcela mínima (R$)</label><input type="number" name="parcelaMinima" value="${pc.parcelaMinima}"></div><div class="campo"><label>Máximo de parcelas</label><input type="number" min="1" max="12" name="max" value="${pc.max}"></div><div class="campo"><label>Limite fixo que a loja assume (%)</label><input type="number" step="0.1" name="limitePct" value="${pc.limitePct || 0}"><span class="ajuda">0 = automático, calculado pela margem de cada compra (recomendado).</span></div></div>
      <small style="color:var(--suave)">Taxa total da loja por nº de parcelas — maquininha/Tap</small><div class="parc-g" style="margin:4px 0 8px">${Array.from({ length: 12 }, (_, k) => `<div><small>${k + 1}x</small><input type="number" step="0.01" data-tx="${k + 1}" value="${pc.taxas[k + 1] != null ? pc.taxas[k + 1] : ''}" style="width:100%;text-align:center"></div>`).join('')}</div>
      <small style="color:var(--suave)">Online (vitrine e link de pagamento)</small><div class="parc-g" style="margin-top:4px">${Array.from({ length: 12 }, (_, k) => `<div><small>${k + 1}x</small><input type="number" step="0.01" data-txo="${k + 1}" value="${(pc.taxasOnline || {})[k + 1] != null ? pc.taxasOnline[k + 1] : ''}" style="width:100%;text-align:center"></div>`).join('')}</div>
      <p style="font-size:12.5px;color:var(--suave);margin-top:6px">Taxas: ${pc.fonte === 'mercadopago' ? 'puxadas do Mercado Pago em ' + LX.dataBR(pc.atualizadoEm) : 'estimadas'} · <button type="button" class="btn btn-g btn-sm" id="cfMp">Atualizar pelo Mercado Pago</button></p>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => {
        const f = G.lerForm(j); const soc = $$('[data-s]', j).map((b, k) => Object.assign({}, d.socias[k], { nome: $('[data-f=nome]', b).value.trim() || 'Sócia ' + (k + 1), pct: Number($('[data-f=pct]', b).value) || 0, pix: $('[data-f=pix]', b).value.trim(), usuarioId: $('[data-f=usuarioId]', b).value }));
        const soma = Number(f.custos) + Number(f.reserva) + Number(f.reinvest) + soc.reduce((s, x) => s + x.pct, 0); if (Math.abs(soma - 100) > 0.01) throw new Error('A divisão precisa somar 100% (está em ' + LX.num(soma, 1) + '%)');
        Object.assign(d, { custos: Number(f.custos), reserva: Number(f.reserva), reinvest: Number(f.reinvest), tetoFundoMeses: Number(f.tetoFundoMeses) || 3, socias: soc, irPct: Number(f.irPct) || 0, provisoes: $$('[data-p]', j).map((b) => ({ id: LX.norm($('[data-f=nome]', b).value).replace(/\W+/g, '-') || LX.uid('pv'), nome: $('[data-f=nome]', b).value.trim(), valor: Number($('[data-f=valor]', b).value) || 0 })).filter((x) => x.nome) });
        Object.assign(c.precif, { markup: Number(f.markup) || 3, markupMin: Number(f.markupMin) || 2.5 });
        Object.assign(m, { pecasMesEst: Number(f.pecasMesEst) || 50, embalagemPeca: Number(f.embalagemPeca) || 0, titular: f.titular }); $$('[data-das]', j).forEach((x) => { m.dasAnos[x.dataset.das] = Number(x.value) || 0; }); m.dasMensal = LX.dasDoAno(new Date().getFullYear());
        c.icms.aliquotaInterna = Number(f.aliquotaInterna) || 17;
        Object.assign(pc, { limitePct: Number(f.limitePct) || 0, parcelaMinima: Number(f.parcelaMinima) || 0, max: Math.max(1, Math.min(12, Number(f.max) || 12)), vendedorAte: Math.max(1, Math.min(12, Number(f.vendedorAte) || 1)), vendedorAteOnline: Math.max(1, Math.min(12, Number(f.vendedorAteOnline) || 1)) }); $$('[data-tx]', j).forEach((x) => { if (x.value !== '') pc.taxas[x.dataset.tx] = Number(x.value); }); pc.taxasOnline = pc.taxasOnline || {}; $$('[data-txo]', j).forEach((x) => { if (x.value !== '') pc.taxasOnline[x.dataset.txo] = Number(x.value); });
        const t = (d.socias.find((s) => s.titular) || {}); if (t && f.titular && !t.nome) t.nome = f.titular;
        LX.auditar('Regras financeiras alteradas', `divisão ${d.custos}/${d.reserva}/${d.reinvest} + sócias ${soc.map((s) => s.pct).join('/')}`); LX.salvar(); G.toast('Regras salvas — todos os números já foram recalculados'); G.recarregar();
      } }],
      aoAbrir: (j) => {
        const somar = () => { const f = G.lerForm(j); const s = Number(f.custos) + Number(f.reserva) + Number(f.reinvest) + $$('[data-s] [data-f=pct]', j).reduce((a, x) => a + (Number(x.value) || 0), 0); $('#cfSoma', j).innerHTML = `Soma: <b style="color:${Math.abs(s - 100) < 0.01 ? 'var(--ok)' : 'var(--erro)'}">${LX.num(s, 1)}%</b> · empresa ${LX.num(Number(f.custos) + Number(f.reserva) + Number(f.reinvest), 1)}% / sócias ${LX.num(s - Number(f.custos) - Number(f.reserva) - Number(f.reinvest), 1)}%`; };
        $$('input', j).forEach((x) => x.addEventListener('input', somar)); somar();
        $('#cfAddP', j).onclick = () => { const b = document.createElement('div'); b.className = 'linha'; b.dataset.p = 'n'; b.style.cssText = 'gap:8px;margin-bottom:6px'; b.innerHTML = '<input data-f="nome" placeholder="Ex.: Contador" style="flex:2"><input type="number" step="0.01" data-f="valor" style="flex:1" placeholder="R$ por mês">'; $('#cfProv', j).appendChild(b); };
        $$('[data-rmp]', j).forEach((b) => b.onclick = () => b.parentElement.remove());
        $('#cfMp', j).onclick = async () => { try { G.toast('Consultando o Mercado Pago…'); await G.atualizarTaxasMP(); G.fecharModal(); G.cfgFinanceira(); } catch (e) { G.toast(e.message, 'er'); } };
      } });
  };
  G.atualizarTaxasMP = async function () {
    if (!G.nuvem()) throw new Error('Disponível no sistema publicado');
    const r = await Nuvem.api('mp.taxas', {}); const pc = LX.config.parcelamento;
    if (r.taxas && Object.keys(r.taxas).length) { Object.assign(pc.taxas, r.taxas); pc.fonte = 'mercadopago'; pc.atualizadoEm = LX.hojeISO(); }
    if (r.metodos) Object.entries(r.metodos).forEach(([k, v]) => { if (v > 0) LX.config.pagamento.taxas[k] = v; });
    LX.salvar(); G.toast(r.msg || 'Taxas atualizadas'); return r;
  };

  /* ======================= SAÚDE DO NEGÓCIO ======================= */
  let perSd = 'mes';
  function intervalo(per) {
    const h = LX.hojeISO(); const m = mesAtual();
    if (per === 'hoje') return [h, h, 'Hoje'];
    if (per === 'ant') { const a = mesMais(m, -1); return [a + '-01', fimDoMes(a), nomeMes(a)]; }
    if (per === 'ano') return [h.slice(0, 4) + '-01-01', h, 'Ano de ' + h.slice(0, 4)];
    if (per === 'tudo') return [primeiraVenda(), h, 'Desde o início'];
    return [m + '-01', h, nomeMes(m)];
  }
  const faixa = (rot, v, alvo, menorMelhor, dica) => { const bom = menorMelhor ? v <= alvo : v >= alvo; const meio = menorMelhor ? v <= alvo * 1.5 : v >= alvo * 0.75; const cor = bom ? 'var(--ok)' : meio ? 'var(--alerta)' : 'var(--erro)'; return `<div class="saude-b"><div class="l"><span>${rot}${dica ? G.i(dica) : ''}</span><b style="color:${cor}">${pct(v, 1)}</b></div>${G.barra(menorMelhor ? Math.min(100, v / (alvo * 2) * 100) : Math.min(100, v), cor)}<div class="ideal">ideal ${menorMelhor ? 'até ' : 'acima de '}${pct(alvo)}</div></div>`; };
  G.registrar('saude', {
    render(el) {
      G.garantirRecorrentes(); G.sincronizarMedias();
      const [de, ate, rotulo] = intervalo(perSd); const r = LX.resumo(de, ate);
      const h = LX.hojeISO(); const hoje = LX.resumo(h, h); const m = mesAtual(); const mes = LX.resumo(m + '-01', h);
      const ma = mesMais(m, -1); const diaHoje = Number(h.slice(8)); const mesAntParcial = LX.resumo(ma + '-01', LX.addDias(ma + '-01', Math.min(diaHoje, Number(fimDoMes(ma).slice(8))) - 1));
      const diasMes = Number(fimDoMes(m).slice(8)); const proj = perSd === 'mes' ? LX.r2(mes.faturamento / diaHoje * diasMes) : 0;
      const cx = LX.saldosCaixinhas(); const d = LX.config.divisao;
      const mc = r.faturamento ? (r.faturamento - r.cmv - r.taxas - r.embalagens) / r.faturamento : 0; const fixosMes = LX.dasDoAno(Number(h.slice(0, 4))) + (d.provisoes || []).reduce((s, x) => s + (Number(x.valor) || 0), 0) + (perSd === 'mes' ? r.fixas : 0);
      const equilibrio = mc > 0 ? LX.r2(fixosMes / mc) : 0;
      const pend = LX.db.lancamentos.filter((l) => l.status === 'pendente' && (l.vencimento || l.data) <= LX.addDias(h, 30));
      const aPagar = pend.filter((l) => l.tipo === 'despesa'); const aReceber = pend.filter((l) => l.tipo === 'receita');
      const prods = LX.produtosAtivos(); const ult = {}; LX.db.pedidos.filter((p) => p.status !== 'cancelado').forEach((p) => p.itens.forEach((i) => { const k = (p.pagamento.pagoEm || p.criadoEm).slice(0, 10); if (!ult[i.produtoId] || ult[i.produtoId] < k) ult[i.produtoId] = k; }));
      const parado = prods.filter((p) => (p.estoque || 0) > 0 && LX.diasEntre(ult[p.id] || (p.criadoEm || h).slice(0, 10), h) > 60); const valParado = parado.reduce((s, p) => s + p.estoque * (p.custo || 0), 0);
      const sinal = (v) => (v < 0 ? 'neg' : '');
      el.innerHTML = `<div class="ferr"><select class="f" id="sdPer">${G.opts([['hoje', 'Hoje'], ['mes', 'Mês atual'], ['ant', 'Mês anterior'], ['ano', 'Este ano'], ['tudo', 'Desde o início']], perSd)}</select><span style="color:var(--suave);font-size:13px">${esc(rotulo)} · ${LX.dataBR(de)} a ${LX.dataBR(ate)}</span><span style="flex:1"></span>${G.pode('config') ? `<button class="btn btn-s btn-sm" id="sdCfg">⚙️ Regras</button>` : ''}<button class="btn btn-s btn-sm" id="sdRel">${G.ico('imprimir', 15)} Relatório</button></div>
        <div class="sd-top" style="margin-bottom:12px">
          ${card('Faturado hoje', brl(hoje.faturamento), hoje.pedidos + ' venda(s)')}
          ${card('Faturado no mês', brl(mes.faturamento), `${mes.pedidos} vendas ${variacao(mes.faturamento, mesAntParcial.faturamento)}${proj ? ' · projeção ' + brl(proj) : ''}`, '', 'Comparação com o mesmo número de dias do mês anterior. A projeção estima o fechamento do mês no ritmo atual.')}
        </div>
        <h3 style="font-size:15px;margin:6px 0 10px">${esc(rotulo)}: para onde foi cada real</h3>
        <div class="sd-top" style="margin-bottom:12px">
          ${card('Faturado', brl(r.faturamento), r.pedidos + ' vendas · ' + r.pecas + ' peças · ticket ' + brl(r.ticket))}
          ${card('− Mercado Pago', brl(r.taxas), pct(r.faturamento ? r.taxas / r.faturamento * 100 : 0, 1) + ' do faturado' + (r.juros ? ' · juros assumidos ' + brl(r.juros) : ''), 'menos', 'Taxas reais da conciliação; vendas ainda não conciliadas usam a taxa estimada da forma de pagamento.')}
          ${card('− Imposto (DAS)', brl(r.das), pct(r.faturamento ? r.das / r.faturamento * 100 : 0, 1) + ' · ' + brl(LX.dasDoAno(Number(ate.slice(0, 4)))) + '/mês', 'menos', 'O MEI paga um valor fixo por mês. Quanto mais vende, menor o peso dele em cada peça.')}
          ${card('− Mercadoria', brl(r.cmv), pct(r.faturamento ? r.cmv / r.faturamento * 100 : 0, 1) + ' · volta para a reposição', 'menos', 'Custo real das peças vendidas (com frete e ICMS de entrada rateados).')}
          ${card('− Embalagens', brl(r.embalagens), r.pecas ? brl(r.embalagens / r.pecas) + ' por peça' : '', 'menos', 'Baixa automática dos kits de embalagem a cada venda.')}
          ${r.fixas ? card('− Custos fixos', brl(r.fixas), 'lançamentos pagos no período', 'menos') : ''}
          ${card('Lucro real', brl(r.lucro), 'margem líquida ' + pct(r.margemLiq, 1), 'lucro ' + sinal(r.lucro), 'Faturado − Mercado Pago − DAS − mercadoria − embalagens − custos fixos. É a saúde de verdade do negócio.')}
        </div>
        <div class="sd-top" style="margin-bottom:16px">
          ${card('Separar para impostos', brl(r.separarImpostos), `DAS ${brl(r.das)}${r.icms ? ' · ICMS entrada ' + brl(r.icms) : ''}${r.ir ? ' · IR ' + brl(r.ir) : ''}`, 'sep', 'No fechamento do mês, transfira este valor para a caixinha de impostos. O DAS já entra sozinho em Contas a pagar.')}
          ${card('Cupons concedidos', brl(r.cupons), pct(r.faturamento ? r.cupons / (r.faturamento + r.cupons) * 100 : 0, 1) + ' das vendas', r.cupons ? 'menos' : '')}
          ${card('Margem bruta', brl(r.margemBruta), pct(r.margemBrutaPct, 1) + ' — base da divisão 60/40', '', 'Faturado − custo das peças. É sobre ela que acontece a divisão da empresa e das sócias.')}
          ${card('Ponto de equilíbrio', brl(equilibrio), equilibrio ? `por mês · ${mes.faturamento >= equilibrio ? '✅ já atingido' : 'faltam ' + brl(equilibrio - mes.faturamento)}` : 'sem vendas', '', 'Quanto precisa vender no mês para pagar DAS, provisões e custos fixos com a margem atual.')}
        </div>
        <div class="grid g2" style="margin-bottom:16px">
          <div class="card"><h3>Divisão da margem bruta <small>${d.custos + d.reserva + d.reinvest}% empresa / ${LX.socias().reduce((s, x) => s + Number(x.pct), 0)}% sócias</small></h3>
            <div class="dt-lin"><span>🏛️ Impostos e custos (${d.custos}%)</span><span>${brl(r.fundo)}</span></div>
            <div class="dt-lin" style="padding-left:16px;color:var(--suave)"><span>gasto real: MP + DAS + embalagens + fixos + provisões</span><span>${brl(r.gastosFundo)}</span></div>
            <div class="dt-lin" style="padding-left:16px"><span>${r.sobraFundo >= 0 ? 'sobra (imprevistos)' : '⚠️ falta no fundo'}</span><span style="color:${r.sobraFundo >= 0 ? 'var(--ok)' : 'var(--erro)'}">${brl(r.sobraFundo)}</span></div>
            <div class="dt-lin"><span>🛟 Reserva (${d.reserva}%)</span><span>${brl(r.reserva)}</span></div>
            <div class="dt-lin"><span>📈 Reinvestimento (${d.reinvest}%)</span><span>${brl(r.reinvest)}</span></div>
            ${r.socias.map((s) => `<div class="dt-lin"><span>👩 ${esc(s.nome)} (${s.pct}%)</span><span><b>${brl(s.valor)}</b></span></div>`).join('')}
            ${r.sobraFundo < 0 ? `<p class="aviso-t" style="margin-top:10px">Os custos passaram dos ${d.custos}% neste período. Veja na Análise financeira quais peças estão com margem baixa ou taxa alta.</p>` : ''}</div>
          <div class="card"><h3>Saúde ${G.i('Faixas de referência para loja de semijoias. Verde = saudável, amarelo = atenção, vermelho = agir.')}</h3>
            ${faixa('Margem bruta', r.margemBrutaPct, 60)}${faixa('Margem líquida (lucro real)', r.margemLiq, 30)}${faixa('Taxas do Mercado Pago', r.faturamento ? r.taxas / r.faturamento * 100 : 0, 5, true)}${faixa('Cupons e descontos', r.faturamento ? r.cupons / (r.faturamento + r.cupons) * 100 : 0, 5, true)}${faixa('Embalagens', r.faturamento ? r.embalagens / r.faturamento * 100 : 0, 3, true)}${faixa('DAS + custos fixos', r.faturamento ? (r.das + r.fixas) / r.faturamento * 100 : 0, 8, true)}</div>
        </div>
        <div class="grid g3" style="margin-bottom:16px">
          <div class="card"><h3>Caixinhas <small>saldo acumulado</small></h3><div class="cx3" style="grid-template-columns:1fr">${Object.entries(LX.CAIXINHAS).map(([k, n]) => `<div class="c"><small>${n}</small><b>${brl(cx[k])}</b></div>`).join('')}</div>${G.pode('fechamento') ? '<a class="btn btn-s btn-sm" href="#/fechamento" style="margin-top:10px">Fechamento mensal</a>' : ''}</div>
          <div class="card"><h3>Próximos 30 dias</h3><div class="dt-lin menos"><span>A pagar (${aPagar.length})</span><span>${brl(aPagar.reduce((s, l) => s + l.valor, 0))}</span></div><div class="dt-lin"><span>A receber (${aReceber.length})</span><span>${brl(aReceber.reduce((s, l) => s + l.valor, 0))}</span></div>${aPagar.sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || '')).slice(0, 5).map((l) => `<div class="dt-lin" style="font-size:12.5px;color:var(--suave)"><span>${LX.dataBR(l.vencimento)} · ${esc(l.descricao.slice(0, 38))}</span><span>${brl(l.valor)}</span></div>`).join('')}</div>
          <div class="card"><h3>Formas de pagamento</h3>${G.barrasH(Object.entries(r.porMetodo).map(([k, v]) => ({ rotulo: (LX.METODOS[k] || k) + ' · taxa ' + pct(v.valor ? v.taxa / v.valor * 100 : 0, 1), valor: v.valor })).sort((a, b) => b.valor - a.valor))}</div>
        </div>
        <div class="grid g2">
          <div class="card"><h3>Lucro real por mês <small>últimos 12 meses</small></h3><div id="sdGraf"></div></div>
          <div class="card"><h3>Dinheiro parado no estoque ${G.i('Peças com estoque que não vendem há mais de 60 dias, a preço de custo.')}</h3><p style="font-size:24px;font-weight:700">${brl(valParado)}</p><p style="font-size:13px;color:var(--suave);margin-bottom:8px">${parado.length} peça(s) sem venda há 60+ dias</p>${parado.sort((a, b) => b.estoque * b.custo - a.estoque * a.custo).slice(0, 5).map((p) => `<div class="dt-lin" style="font-size:13px"><span>${esc(p.nome)} · ${p.estoque} un.</span><span>${brl(p.estoque * (p.custo || 0))}</span></div>`).join('')}${G.pode('estoque') ? '<a class="btn btn-s btn-sm" href="#/estoque" style="margin-top:10px">Curva ABC e giro</a>' : ''}</div>
        </div>`;
      $('#sdPer').onchange = (e) => { perSd = e.target.value; G.recarregar(); };
      if ($('#sdCfg')) $('#sdCfg').onclick = () => G.cfgFinanceira();
      $('#sdRel').onclick = () => G.pedirRelatorio();
      const ms = Array.from({ length: 12 }, (_, k) => mesMais(m, k - 11)); const vals = ms.map((x) => LX.resumo(x + '-01', x === m ? h : fimDoMes(x)).lucro);
      G.grafLinha($('#sdGraf'), ms.map(nomeMesCurto), vals.map((v) => Math.max(0, v)), brl, 190);
    }
  });

  /* ======================= ANALÍTICO DA VENDA (gaveta do pedido) ======================= */
  G.blocoAnaliticoVenda = function (p) {
    if (!(G.pode('dre') || G.pode('financeiro') || G.pode('saude'))) return '';
    const a = LX.analiseVenda(p); const lin = (r, v, cls = '') => `<div class="dt-lin ${cls}"><span>${r}</span><span>${brl(v)}</span></div>`;
    const emb = a.itens.flatMap((i) => i.emb); const semEmb = a.itens.filter((i) => i.semEmb).map((i) => i.nome);
    return `<details class="card" style="margin-top:12px" ${p.pagamento.status === 'aprovado' ? '' : ''}><summary style="cursor:pointer;font-weight:600">📊 Analítico da venda — lucro real ${brl(a.lucro)} (${pct(a.margem, 0)})</summary><div style="margin-top:10px">
      ${lin('Valor das peças', a.produtos)}${a.cupom ? lin('− Cupom ' + esc(a.cupomCod || 'desconto'), -a.cupom, 'menos') : ''}${a.acrescimo ? lin('+ Juros do parcelamento (cliente)', a.acrescimo) : ''}${lin('= Faturado', a.receita, 'f')}
      ${lin('− Custo das peças (reposição)', -a.cmv, 'menos')}${lin('= Margem bruta', a.margemBruta, 'f')}
      ${lin('− Mercado Pago' + (a.taxaReal ? ' (real)' : ' (estimada)'), -a.taxa, 'menos')}${lin('− Embalagens', -a.embalagem, 'menos')}
      ${emb.length ? `<div style="padding-left:14px;font-size:12px;color:var(--suave)">${emb.map((e) => `${e.qtd}× ${esc(e.nome)} ${brl(e.custo)}`).join(' · ')}</div>` : ''}${semEmb.length ? `<div style="padding-left:14px;font-size:12px;color:var(--suave)">sem embalagem: ${semEmb.map(esc).join(', ')}</div>` : ''}
      ${lin('− DAS rateado', -a.das, 'menos')}${lin('= Lucro real', a.lucro, 'f')}
      <h4 style="margin:12px 0 4px;font-size:13px">Divisão desta venda</h4>
      ${lin('🏛️ Impostos e custos', a.fundo)}${lin('🛟 Reserva', a.reserva)}${lin('📈 Reinvestimento', a.reinvest)}${a.socias.map((s) => lin('👩 ' + esc(s.nome), s.valor)).join('')}
      ${a.vendedora ? `<p style="font-size:12.5px;color:var(--suave);margin-top:6px">Venda feita por <b>${esc(a.vendedora)}</b></p>` : ''}</div></details>`;
  };

  /* ======================= ANÁLISE FINANCEIRA (substitui o DRE) ======================= */
  let an = { aba: 'mes', ano: mesAtual().slice(0, 4), mes: mesAtual(), dim: 'categoria', de: LX.inicioMes(), ate: LX.hojeISO() };
  const DIMS = [['categoria', 'Categoria'], ['peca', 'Peça'], ['socia', 'Sócia que vendeu'], ['canal', 'Canal'], ['forma', 'Forma de pagamento'], ['cliente', 'Cliente']];
  const ORIG = { site: 'Vitrine online', visita: 'Visita', whatsapp: 'WhatsApp', loja: 'Presencial', instagram: 'Instagram' };
  function porDimensao(r, dim) {
    const g = {}; const add = (k, f, x) => { const o = g[k] = g[k] || { rotulo: k, n: 0, receita: 0, cmv: 0, taxa: 0, emb: 0, das: 0, lucro: 0, pecas: 0 }; o.n += x.n; ['receita', 'cmv', 'taxa', 'emb', 'das', 'lucro', 'pecas'].forEach((c) => (o[c] += x[c] * f)); };
    r.vendas.forEach(({ p, a }) => {
      const tot = a.receita || 1; const base = { n: 1, receita: a.receita, cmv: a.cmv, taxa: a.taxa, emb: a.embalagem, das: a.das, lucro: a.lucro, pecas: a.pecas };
      if (['categoria', 'peca'].includes(dim)) { const k0 = p.subtotal ? p.total / p.subtotal : 1; p.itens.forEach((i, idx) => { const rec = i.preco * i.qtd * k0; const f = rec / tot; const cm = (i.custo || 0) * i.qtd; const it = a.itens[idx]; const em = it ? it.emb.reduce((s, e) => s + e.custo, 0) : 0; const k = dim === 'peca' ? i.nome : (i.categoria || 'Outros'); const o = g[k] = g[k] || { rotulo: k, n: 0, receita: 0, cmv: 0, taxa: 0, emb: 0, das: 0, lucro: 0, pecas: 0 }; o.n += 1; o.receita += rec; o.cmv += cm; o.taxa += a.taxa * f; o.emb += em; o.das += a.das * (i.qtd / Math.max(1, a.pecas)); o.pecas += i.qtd; o.lucro += rec - cm - a.taxa * f - em - a.das * (i.qtd / Math.max(1, a.pecas)); }); return; }
      const k = dim === 'socia' ? (a.vendedora || 'Sem vendedora') : dim === 'canal' ? (ORIG[p.origem] || p.origem || 'Outro') : dim === 'forma' ? (LX.METODOS[p.pagamento.metodo] || p.pagamento.metodo) + ((p.pagamento.parcelas || 1) > 1 ? ' ' + p.pagamento.parcelas + 'x' : '') : (p.cliente.nome || 'Cliente');
      add(k, 1, base);
    });
    return Object.values(g).map((o) => Object.assign(o, { margem: o.receita ? o.lucro / o.receita * 100 : 0 })).sort((a, b) => b.lucro - a.lucro);
  }
  G.registrar('dre', {
    render(el) {
      const abas = [['mes', 'Mês a mês'], ['analise', 'Análise detalhada'], ['simulador', 'Simulador "e se"'], ['livro', 'Livro-caixa']];
      el.innerHTML = `<div class="ferr"><div class="seg-c">${abas.map(([k, n]) => `<button class="${an.aba === k ? 'on' : ''}" data-aba="${k}">${n}</button>`).join('')}</div><span style="flex:1"></span>${G.pode('config') ? `<button class="btn btn-s btn-sm" id="anCfg">⚙️ Regras</button>` : ''}<button class="btn btn-a btn-sm" id="anRel">${G.ico('imprimir', 15)} Imprimir relatório</button></div><div id="anCorpo"></div>`;
      $$('[data-aba]', el).forEach((b) => b.onclick = () => { an.aba = b.dataset.aba; G.recarregar(); });
      if ($('#anCfg')) $('#anCfg').onclick = () => G.cfgFinanceira(); $('#anRel').onclick = () => G.pedirRelatorio();
      const c = $('#anCorpo', el);
      if (an.aba === 'mes') return abaMes(c);
      if (an.aba === 'analise') return abaAnalise(c);
      if (an.aba === 'simulador') return abaSimulador(c);
      return abaLivro(c);
    }
  });
  function abaMes(c) {
    const hjM = mesAtual(); const meses = Array.from({ length: 12 }, (_, i) => an.ano + '-' + LX.pad(i + 1)).filter((m) => m <= hjM);
    const lin = meses.map((m) => ({ m, r: LX.resumo(m + '-01', m === hjM ? LX.hojeISO() : fimDoMes(m)) }));
    const tot = LX.resumo(an.ano + '-01-01', an.ano === hjM.slice(0, 4) ? LX.hojeISO() : an.ano + '-12-31');
    const anos = [...new Set(LX.db.pedidos.map((p) => (p.criadoEm || '').slice(0, 4)).filter(Boolean).concat([hjM.slice(0, 4)]))].sort().reverse();
    const sel = an.mes.slice(0, 4) === an.ano ? an.mes : meses[meses.length - 1]; const r = LX.resumo(sel + '-01', sel === hjM ? LX.hojeISO() : fimDoMes(sel)); const ant = LX.resumo(mesMais(sel, -1) + '-01', fimDoMes(mesMais(sel, -1)));
    const ln = (rot, f, o = {}) => `<tr style="${o.forte ? 'background:#FAFAFB;font-weight:700' : ''}"><td style="${o.sub ? 'padding-left:26px;color:var(--suave)' : ''}">${rot}</td>${[ant, r].map((x) => { const v = f(x); return `<td class="num" style="${v < 0 ? 'color:var(--erro)' : ''}">${brl(v)}${o.pct && x.faturamento ? `<small style="color:var(--suave)"> ${pct(Math.abs(v) / x.faturamento * 100)}</small>` : ''}</td>`; }).join('')}<td class="num">${variacao(Math.abs(f(r)), Math.abs(f(ant)))}</td></tr>`;
    c.innerHTML = `<div class="ferr"><select class="f" id="anAno">${G.opts(anos, an.ano)}</select><span style="flex:1"></span><button class="btn btn-s btn-sm" id="anCsv">${G.ico('baixar', 15)} Exportar</button></div>
      <div class="sd-top" style="margin-bottom:16px">${card('Faturado no ano', brl(tot.faturamento), tot.pedidos + ' vendas')}${card('Mercadoria', brl(tot.cmv), pct(tot.faturamento ? tot.cmv / tot.faturamento * 100 : 0) + ' do faturado', 'menos')}${card('Taxas + DAS + embalagens', brl(tot.taxas + tot.das + tot.embalagens), '', 'menos')}${card('Lucro real no ano', brl(tot.lucro), 'margem ' + pct(tot.margemLiq, 1), 'lucro')}${card('Sócias no ano', brl(tot.socias.reduce((s, x) => s + x.valor, 0)), tot.socias.map((s) => esc(s.nome.split(' ')[0]) + ' ' + brl(s.valor)).join(' · '))}</div>
      <div class="card" style="margin-bottom:16px"><h3>Faturado × lucro real <small>${an.ano}</small></h3><div id="anGraf"></div></div>
      <div class="tbl-wrap" style="margin-bottom:18px"><table class="tbl"><thead><tr><th>Mês</th><th class="num">Vendas</th><th class="num">Faturado</th><th class="num">Mercadoria</th><th class="num">Mercado Pago</th><th class="num">DAS</th><th class="num">Embalagens</th><th class="num">Fixos</th><th class="num">Lucro real</th><th class="num">Margem</th></tr></thead><tbody>
        ${lin.slice().reverse().map(({ m, r: x }) => `<tr class="clic" data-m="${m}" style="${m === sel ? 'background:#FBF4F2' : ''}"><td><b>${nomeMesCurto(m)}</b></td><td class="num">${x.pedidos}</td><td class="num"><b>${brl(x.faturamento)}</b></td><td class="num">${brl(x.cmv)}</td><td class="num">${brl(x.taxas)}</td><td class="num">${brl(x.das)}</td><td class="num">${brl(x.embalagens)}</td><td class="num">${brl(x.fixas)}</td><td class="num" style="color:${x.lucro < 0 ? 'var(--erro)' : 'var(--ok)'}"><b>${brl(x.lucro)}</b></td><td class="num">${pct(x.margemLiq)}</td></tr>`).join('')}
        <tr style="background:#FAFAFB;font-weight:700"><td>Total</td><td class="num">${tot.pedidos}</td><td class="num">${brl(tot.faturamento)}</td><td class="num">${brl(tot.cmv)}</td><td class="num">${brl(tot.taxas)}</td><td class="num">${brl(tot.das)}</td><td class="num">${brl(tot.embalagens)}</td><td class="num">${brl(tot.fixas)}</td><td class="num">${brl(tot.lucro)}</td><td class="num">${pct(tot.margemLiq)}</td></tr></tbody></table></div>
      <h3 style="font-size:16px;margin-bottom:10px">Demonstrativo de ${nomeMes(sel)} <small style="font-weight:400;color:var(--suave)">× mês anterior</small></h3>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Linha</th><th class="num">${nomeMesCurto(mesMais(sel, -1))}</th><th class="num">${nomeMesCurto(sel)}</th><th class="num">Variação</th></tr></thead><tbody>
        ${ln('Faturado', (x) => x.faturamento, { forte: true })}${ln('(−) Custo das peças', (x) => -x.cmv, { sub: true, pct: true })}${ln('= Margem bruta', (x) => x.margemBruta, { forte: true, pct: true })}
        ${ln('(−) Mercado Pago', (x) => -x.taxas, { sub: true, pct: true })}${ln('(−) DAS do MEI', (x) => -x.das, { sub: true, pct: true })}${ln('(−) Embalagens', (x) => -x.embalagens, { sub: true, pct: true })}${ln('(−) Custos fixos pagos', (x) => -x.fixas, { sub: true, pct: true })}
        ${ln('= Lucro real', (x) => x.lucro, { forte: true, pct: true })}${ln('Cupons concedidos', (x) => x.cupons, { sub: true })}${ln('Juros de parcelamento assumidos', (x) => x.juros, { sub: true })}</tbody></table></div>`;
    $('#anAno', c).onchange = (e) => { an.ano = e.target.value; an.mes = an.ano === hjM.slice(0, 4) ? hjM : an.ano + '-12'; G.recarregar(); };
    $$('[data-m]', c).forEach((tr) => tr.onclick = () => { an.mes = tr.dataset.m; G.recarregar(); });
    $('#anCsv', c).onclick = () => G.csv('analise-' + an.ano + '.csv', ['Mês', 'Vendas', 'Faturado', 'Custo das peças', 'Mercado Pago', 'DAS', 'Embalagens', 'Custos fixos', 'Lucro real', 'Margem %'], lin.map(({ m, r: x }) => [nomeMesCurto(m), x.pedidos, x.faturamento, x.cmv, x.taxas, x.das, x.embalagens, x.fixas, x.lucro, x.margemLiq.toFixed(1)]));
    // gráfico com duas séries sobrepostas (faturado e lucro) — usa a linha simples para o faturado e marca o lucro em barras finas
    G.grafLinha($('#anGraf', c), lin.map(({ m }) => nomeMesCurto(m)), lin.map(({ r: x }) => x.faturamento), brl, 190);
    const lb = lin.map(({ m, r: x }) => ({ rotulo: nomeMesCurto(m) + ' — lucro', valor: Math.max(0, x.lucro) })); $('#anGraf', c).insertAdjacentHTML('beforeend', `<details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px;color:var(--suave)">Ver lucro real de cada mês</summary>${G.barrasH(lb)}</details>`);
  }
  function abaAnalise(c) {
    const r = LX.resumo(an.de, an.ate); const g = porDimensao(r, an.dim); const tot = g.reduce((s, x) => s + x.lucro, 0);
    c.innerHTML = `<div class="ferr"><label style="font-size:13px">De</label><input type="date" class="f" id="aDe" value="${an.de}"><label style="font-size:13px">até</label><input type="date" class="f" id="aAte" value="${an.ate}"><select class="f" id="aAtalho">${G.opts([['', 'Atalhos…'], ['mes', 'Mês atual'], ['ant', 'Mês anterior'], ['3m', 'Últimos 3 meses'], ['ano', 'Este ano'], ['tudo', 'Desde o início']], '')}</select><select class="f" id="aDim">${G.opts(DIMS, an.dim)}</select><span style="flex:1"></span><button class="btn btn-s btn-sm" id="aCsv">${G.ico('baixar', 15)} Exportar</button></div>
      <div class="sd-top" style="margin-bottom:14px">${card('Faturado', brl(r.faturamento), r.pedidos + ' vendas')}${card('Margem bruta', brl(r.margemBruta), pct(r.margemBrutaPct, 1))}${card('Lucro real', brl(r.lucro), pct(r.margemLiq, 1), 'lucro')}${card('Ticket médio', brl(r.ticket), r.pecas + ' peças')}</div>
      ${g.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(DIMS.find((d) => d[0] === an.dim)[1])}</th><th class="num">${['categoria', 'peca'].includes(an.dim) ? 'Peças' : 'Vendas'}</th><th class="num">Faturado</th><th class="num">Custo</th><th class="num">Taxas</th><th class="num">Embal.</th><th class="num">Lucro real</th><th class="num">Margem</th><th class="num">% do lucro</th></tr></thead><tbody>${g.map((x) => `<tr class="clic" data-k="${esc(x.rotulo)}"><td><b>${esc(x.rotulo)}</b></td><td class="num">${['categoria', 'peca'].includes(an.dim) ? x.pecas : x.n}</td><td class="num">${brl(x.receita)}</td><td class="num">${brl(x.cmv)}</td><td class="num">${brl(x.taxa)}</td><td class="num">${brl(x.emb)}</td><td class="num" style="color:${x.lucro < 0 ? 'var(--erro)' : ''}"><b>${brl(x.lucro)}</b></td><td class="num"><span class="semaf ${x.margem >= 30 ? 'verde' : x.margem >= 15 ? 'amarelo' : 'vermelho'}">${pct(x.margem)}</span></td><td class="num">${pct(tot ? x.lucro / tot * 100 : 0)}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Sem vendas pagas no período', '', 'dre')}
      <p style="font-size:12.5px;color:var(--suave);margin-top:8px">Toque numa linha para ver as vendas.</p>`;
    const setar = (de, ate) => { an.de = de; an.ate = ate; G.recarregar(); };
    $('#aDe', c).onchange = (e) => setar(e.target.value || an.de, an.ate); $('#aAte', c).onchange = (e) => setar(an.de, e.target.value || an.ate);
    $('#aDim', c).onchange = (e) => { an.dim = e.target.value; G.recarregar(); };
    $('#aAtalho', c).onchange = (e) => { const h = LX.hojeISO(); const m = mesAtual(); const v = e.target.value; if (v === 'mes') setar(m + '-01', h); if (v === 'ant') setar(mesMais(m, -1) + '-01', fimDoMes(mesMais(m, -1))); if (v === '3m') setar(mesMais(m, -2) + '-01', h); if (v === 'ano') setar(h.slice(0, 4) + '-01-01', h); if (v === 'tudo') setar(primeiraVenda(), h); };
    $('#aCsv', c).onclick = () => G.csv('analise-' + an.dim + '.csv', ['Grupo', 'Qtd', 'Faturado', 'Custo', 'Taxas', 'Embalagens', 'Lucro real', 'Margem %'], g.map((x) => [x.rotulo, ['categoria', 'peca'].includes(an.dim) ? x.pecas : x.n, x.receita.toFixed(2), x.cmv.toFixed(2), x.taxa.toFixed(2), x.emb.toFixed(2), x.lucro.toFixed(2), x.margem.toFixed(1)]));
    $$('[data-k]', c).forEach((tr) => tr.onclick = () => {
      const k = tr.dataset.k; const vs = r.vendas.filter(({ p, a }) => { if (an.dim === 'categoria') return p.itens.some((i) => (i.categoria || 'Outros') === k); if (an.dim === 'peca') return p.itens.some((i) => i.nome === k); if (an.dim === 'socia') return (a.vendedora || 'Sem vendedora') === k; if (an.dim === 'canal') return (ORIG[p.origem] || p.origem || 'Outro') === k; if (an.dim === 'forma') return ((LX.METODOS[p.pagamento.metodo] || p.pagamento.metodo) + ((p.pagamento.parcelas || 1) > 1 ? ' ' + p.pagamento.parcelas + 'x' : '')) === k; return (p.cliente.nome || 'Cliente') === k; });
      G.modal({ titulo: esc(k) + ' — ' + vs.length + ' venda(s)', tam: 'g', html: `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th class="num">Faturado</th><th class="num">Lucro real</th></tr></thead><tbody>${vs.map(({ p, a }) => `<tr class="clic" data-ped="${p.id}"><td>#${p.numero}</td><td>${LX.dataBR(p.pagamento.pagoEm || p.criadoEm)}</td><td>${esc(p.cliente.nome)}</td><td class="num">${brl(a.receita)}</td><td class="num">${brl(a.lucro)}</td></tr>`).join('')}</tbody></table></div>`, botoes: [{ txt: 'Fechar' }], aoAbrir: (j) => $$('[data-ped]', j).forEach((x) => x.onclick = () => { G.fecharModal(); G.abrirPedido(x.dataset.ped); }) });
    });
  }
  let sim = { preco: 0, custo: 0, volume: 0, cupom: 0, credito: 0 };
  function abaSimulador(c) {
    const m = mesAtual(); const base = LX.resumo(mesMais(m, -3) + '-01', fimDoMes(mesMais(m, -1))); const nM = 3;
    const b = { fat: base.faturamento / nM, cmv: base.cmv / nM, taxas: base.taxas / nM, emb: base.embalagens / nM, das: LX.dasDoAno(Number(m.slice(0, 4))), fixas: base.fixas / nM, pecas: base.pecas / nM };
    const semBase = !b.fat;
    if (semBase) { const r = LX.resumo(m + '-01', LX.hojeISO()); Object.assign(b, { fat: r.faturamento, cmv: r.cmv, taxas: r.taxas, emb: r.embalagens, fixas: r.fixas, pecas: r.pecas }); }
    const calc = () => {
      const vol = 1 + sim.volume / 100; const fat = b.fat * (1 + sim.preco / 100) * vol * (1 - sim.cupom / 100); const cmv = b.cmv * (1 + sim.custo / 100) * vol; const taxaPct = b.fat ? b.taxas / b.fat : 0.03; const taxas = fat * (taxaPct + sim.credito / 100 * 0.03); const emb = b.emb * vol;
      const lucro = fat - cmv - taxas - emb - b.das - b.fixas; const mb = fat - cmv; const d = LX.config.divisao;
      return { fat, cmv, taxas, emb, lucro, mb, socias: LX.socias().map((s) => ({ nome: s.nome, valor: mb * s.pct / 100 })), reserva: mb * d.reserva / 100, reinvest: mb * d.reinvest / 100 };
    };
    const atual = (() => { const s0 = sim; sim = { preco: 0, custo: 0, volume: 0, cupom: 0, credito: 0 }; const r = calc(); sim = s0; return r; })();
    const ctl = (k, rot, min, max, dica) => `<div class="campo"><label>${rot} ${G.i(dica)} <b id="sv_${k}">${sim[k] > 0 ? '+' : ''}${sim[k]}%</b></label><input type="range" min="${min}" max="${max}" step="1" data-sim="${k}" value="${sim[k]}"></div>`;
    c.innerHTML = `<p style="color:var(--suave);font-size:13.5px;margin-bottom:12px">Base: média mensal ${semBase ? 'do mês atual' : 'dos últimos 3 meses'} — ${brl(b.fat)} faturados, ${Math.round(b.pecas)} peças. Mexa nos controles e veja o efeito no lucro e na retirada das sócias.</p>
      <div class="grid g2"><div class="card"><div class="fg" style="grid-template-columns:1fr">${ctl('preco', 'Subir/baixar preços', -30, 50, 'Variação média dos preços de venda.')}${ctl('custo', 'Custo das peças', -30, 50, 'Ex.: fornecedor reajustou 10%.')}${ctl('volume', 'Peças vendidas', -50, 200, 'Mais ou menos vendas no mês.')}${ctl('cupom', 'Desconto médio (cupons)', 0, 30, 'Desconto médio aplicado em todas as vendas.')}${ctl('credito', 'Mais vendas parceladas', 0, 100, 'Aumento da parcela de vendas no crédito parcelado (taxa maior).')}</div><button class="btn btn-g btn-sm" id="simZero">Zerar</button></div>
        <div class="card" id="simRes"></div></div>`;
    const desenhar = () => { const r = calc(); const lin = (rot, a, n, f = true) => `<div class="dt-lin ${f ? '' : 'menos'}"><span>${rot}</span><span>${brl(a)} → <b>${brl(n)}</b></span></div>`;
      $('#simRes', c).innerHTML = `<h3>Resultado por mês</h3>${lin('Faturado', atual.fat, r.fat)}${lin('Custo das peças', atual.cmv, r.cmv, false)}${lin('Taxas', atual.taxas, r.taxas, false)}${lin('Embalagens', atual.emb, r.emb, false)}<div class="dt-lin f"><span>Lucro real</span><span>${brl(atual.lucro)} → <b style="color:${r.lucro >= atual.lucro ? 'var(--ok)' : 'var(--erro)'}">${brl(r.lucro)}</b> ${variacao(r.lucro, atual.lucro)}</span></div>
        <h4 style="margin:12px 0 4px;font-size:13px">Divisão</h4>${r.socias.map((s, k) => lin('👩 ' + esc(s.nome), atual.socias[k].valor, s.valor)).join('')}${lin('🛟 Reserva', atual.reserva, r.reserva)}${lin('📈 Reinvestimento', atual.reinvest, r.reinvest)}`; };
    $$('[data-sim]', c).forEach((x) => x.oninput = () => { sim[x.dataset.sim] = Number(x.value); $('#sv_' + x.dataset.sim, c).textContent = (sim[x.dataset.sim] > 0 ? '+' : '') + sim[x.dataset.sim] + '%'; desenhar(); });
    $('#simZero', c).onclick = () => { sim = { preco: 0, custo: 0, volume: 0, cupom: 0, credito: 0 }; G.recarregar(); };
    desenhar();
  }
  let lvMes = mesAtual();
  function abaLivro(c) {
    const lc = LX.livroCaixa(lvMes + '-01', fimDoMes(lvMes));
    c.innerHTML = `<div class="ferr">${G.navMes('lvNav', lvMes)}<span style="flex:1"></span><button class="btn btn-s btn-sm" id="lvCsv">${G.ico('baixar', 15)} CSV para o contador</button><button class="btn btn-s btn-sm" id="lvAno">${G.ico('baixar', 15)} Ano inteiro</button></div>
      <div class="sd-top" style="margin-bottom:14px">${card('Entradas', brl(lc.entradas), lc.linhas.filter((l) => l.entrada).length + ' lançamentos')}${card('Saídas', brl(lc.saidas), lc.linhas.filter((l) => l.saida).length + ' lançamentos', 'menos')}${card('Saldo do mês', brl(lc.saldo), '', lc.saldo < 0 ? 'neg' : '')}</div>
      ${lc.linhas.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Histórico</th><th>Categoria</th><th class="num">Entrada</th><th class="num">Saída</th><th class="num">Saldo</th></tr></thead><tbody>${lc.linhas.map((l) => `<tr><td>${LX.dataBR(l.data)}</td><td>${esc(l.descricao)}</td><td>${esc(l.categoria)}</td><td class="num" style="color:var(--ok)">${l.entrada ? brl(l.entrada) : ''}</td><td class="num" style="color:var(--erro)">${l.saida ? brl(l.saida) : ''}</td><td class="num">${brl(l.saldo)}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhuma movimentação paga neste mês', '', 'financeiro')}
      <p class="ajuda">O livro-caixa registra entradas e saídas efetivamente pagas (regime de caixa). Guardado em dia, ele comprova o lucro do MEI e ajuda a manter a retirada das sócias isenta de imposto de renda — entregue ao contador uma vez por ano.</p>`;
    G.ligarNavMes(c, 'lvNav', lvMes, (n) => { lvMes = n; G.recarregar(); });
    const exp = (de, ate, nome) => { const x = LX.livroCaixa(de, ate); G.csv(nome, ['Data', 'Histórico', 'Categoria', 'Entrada', 'Saída', 'Saldo'], x.linhas.map((l) => [LX.dataBR(l.data), l.descricao, l.categoria, l.entrada ? l.entrada.toFixed(2).replace('.', ',') : '', l.saida ? l.saida.toFixed(2).replace('.', ',') : '', l.saldo.toFixed(2).replace('.', ',')]).concat([['', 'TOTAL', '', x.entradas.toFixed(2).replace('.', ','), x.saidas.toFixed(2).replace('.', ','), x.saldo.toFixed(2).replace('.', ',')]])); };
    $('#lvCsv', c).onclick = () => exp(lvMes + '-01', fimDoMes(lvMes), 'livro-caixa-' + lvMes + '.csv');
    $('#lvAno', c).onclick = () => exp(lvMes.slice(0, 4) + '-01-01', lvMes.slice(0, 4) + '-12-31', 'livro-caixa-' + lvMes.slice(0, 4) + '.csv');
  }

  /* ======================= FECHAMENTO MENSAL ======================= */
  let fmMes = mesMais(mesAtual(), LX.hojeISO().slice(8) >= '25' ? 0 : -1);
  const salvarFech = (f, patch) => {
    let doc = LX.db.fechamentosMes.find((x) => x.id === f.id);
    if (!doc) { doc = { id: f.id, mes: f.mes, criadoEm: LX.agoraISO(), linhas: [] }; LX.db.fechamentosMes.push(doc); }
    Object.assign(doc, patch, { atualizadoEm: LX.agoraISO() }); LX.salvar(); return doc;
  };
  G.registrar('fechamento', {
    render(el) {
      G.garantirRecorrentes();
      const f = LX.fechamentoMes(fmMes); const r = f.resumo; const d = LX.config.divisao; const cx = LX.saldosCaixinhas();
      const emAndamento = fmMes === mesAtual(); const total = f.linhas.filter((l) => l.tipo !== 'conferir').reduce((s, l) => s + l.valor, 0);
      const provs = (d.provisoes || []); const obrig = LX.r2(r.taxas + r.das + r.embalagens + r.fixas);
      el.innerHTML = `<div class="ferr">${G.navMes('fmNav', fmMes)}<span style="flex:1"></span>${f.travado ? G.st('Mês fechado em ' + LX.dataBR(f.travadoEm), 'ok') : emAndamento ? G.st('Mês em andamento', 'al') : G.st(f.feitos + ' de ' + f.linhas.length + ' feitos', f.feitos === f.linhas.length ? 'ok' : 'al')}<button class="btn btn-s btn-sm" id="fmRel">${G.ico('imprimir', 15)} PDF</button>${G.pode('config') ? `<button class="btn btn-s btn-sm" id="fmCfg">⚙️ Regras</button>` : ''}</div>
        <div class="sd-top" style="margin-bottom:14px">${card('Faturado', brl(r.faturamento), r.pedidos + ' vendas')}${card('Margem bruta', brl(r.margemBruta), 'faturado − custo das peças')}${card('Lucro real', brl(r.lucro), pct(r.margemLiq, 1), 'lucro')}${card('A separar e pagar', brl(total), 'caixinhas + retiradas', 'sep')}</div>
        ${emAndamento ? `<p class="info-t" style="margin-bottom:12px">O mês ainda está correndo — os valores mudam a cada venda. O fechamento fica disponível no último dia do mês.</p>` : ''}
        <div id="fmLinhas">${f.linhas.map((l, k) => `<div class="fm-l ${l.feito ? 'ok' : ''}" data-l="${l.id}"><span class="n">${l.feito ? '✓' : k}</span><div><b>${esc(l.nome)}</b><br><small style="color:var(--suave)">${esc(l.sub)}${l.feito ? ' · feito ' + LX.dataBR(l.feitoEm) + (l.por ? ' por ' + esc(l.por) : '') : ''}${l.comprovante ? ' · <a class="lk" href="' + esc(l.comprovante) + '" target="_blank" rel="noopener">comprovante</a>' : ''}</small></div><span class="val">${brl(l.valor)}</span>
          <span class="ac linha" style="gap:6px;flex-wrap:wrap">${l.tipo === 'retirada' ? `<button class="btn btn-s btn-sm" data-pix="${l.id}">${l.pix ? 'Copiar Pix' : 'Copiar valor'}</button>` : `<button class="btn btn-g btn-sm" data-cv="${l.id}">Copiar valor</button>`}${f.travado ? '' : l.feito ? `<button class="btn btn-g btn-sm" data-desf="${l.id}">Desfazer</button>` : `<button class="btn btn-ok btn-sm" data-ok="${l.id}">✔ ${l.tipo === 'conferir' ? 'Conferido' : l.tipo === 'retirada' ? 'Pago' : 'Transferido'}</button>`}</span></div>`).join('')}</div>
        <div style="margin:10px 0 20px" class="linha">${!f.travado && !emAndamento ? `<button class="btn btn-p" id="fmTravar" ${f.feitos < f.linhas.length ? 'disabled title="Marque todas as linhas primeiro"' : ''}>🔒 Concluir e travar o mês</button>` : ''}${f.travado && G.pode('config') ? '<button class="btn btn-g btn-sm" id="fmDestravar">Destravar</button>' : ''}</div>
        <div class="grid g2" style="margin-bottom:16px">
          <div class="card"><h3>Caixinha de impostos e custos — ${nomeMes(fmMes)} ${G.i('Os 15% da margem bruta pagam primeiro os obrigatórios; as provisões vão sendo guardadas; o que sobra fica para imprevistos.')}</h3>
            <div class="dt-lin"><span>Entrou (${d.custos}% da margem bruta)</span><span><b>${brl(r.fundo)}</b></span></div>
            <div class="dt-lin menos"><span>1. Obrigatórios: Mercado Pago ${brl(r.taxas)} · DAS ${brl(r.das)} · embalagens ${brl(r.embalagens)}${r.fixas ? ' · fixos ' + brl(r.fixas) : ''}</span><span>${brl(-obrig)}</span></div>
            <div class="dt-lin menos"><span>2. Provisões: ${provs.map((p) => esc(p.nome) + ' ' + brl(p.valor)).join(' · ') || '—'}</span><span>${brl(-r.provisoes)}</span></div>
            <div class="dt-lin f"><span>3. ${r.sobraFundo >= 0 ? 'Sobra para imprevistos' : '⚠️ Faltou no fundo'}</span><span style="color:${r.sobraFundo >= 0 ? 'var(--ok)' : 'var(--erro)'}">${brl(r.sobraFundo)}</span></div>
            ${r.sobraFundo < 0 ? '<p class="aviso-t" style="margin-top:8px">Os custos passaram dos 15% este mês. Causas comuns: muitas vendas parceladas, peças com markup baixo ou embalagem cara. Confira a Análise detalhada por peça.</p>' : ''}
            ${cx.custos > (obrig + r.provisoes) * (d.tetoFundoMeses || 3) && obrig > 0 ? `<p class="info-t" style="margin-top:8px">A caixinha de custos já tem mais de ${d.tetoFundoMeses || 3} meses de gastos (${brl(cx.custos)}). Considere mover o excedente para a Reserva.</p>` : ''}</div>
          <div class="card"><h3>Saldo das caixinhas</h3><div class="cx3">${Object.entries(LX.CAIXINHAS).map(([k, n]) => `<div class="c"><small>${n}</small><b>${brl(cx[k])}</b></div>`).join('')}</div>
            <div class="linha" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="btn btn-s btn-sm" data-uso="reinvest">Usar reinvestimento</button><button class="btn btn-s btn-sm" data-uso="reserva">Usar reserva</button><button class="btn btn-g btn-sm" data-uso="custos">Usar caixinha de custos</button></div>
            <div id="fmUsos" style="margin-top:10px"></div></div>
        </div>`;
      G.ligarNavMes(el, 'fmNav', fmMes, (n) => { fmMes = n; G.recarregar(); });
      $('#fmRel').onclick = () => G.relatorio('mes', fmMes); if ($('#fmCfg')) $('#fmCfg').onclick = () => G.cfgFinanceira();
      const linha = (id) => f.linhas.find((l) => l.id === id);
      const gravar = (id, patch) => { const doc = LX.db.fechamentosMes.find((x) => x.id === f.id) || salvarFech(f, {}); const ls = f.linhas.map((l) => { const g = (doc.linhas || []).find((x) => x.id === l.id) || { id: l.id }; return Object.assign({ id: l.id, valor: l.valor }, g, l.id === id ? patch : {}); }); salvarFech(f, { linhas: ls }); };
      $$('[data-cv]', el).forEach((b) => b.onclick = () => G.copiar(linha(b.dataset.cv).valor.toFixed(2).replace('.', ',')));
      $$('[data-pix]', el).forEach((b) => b.onclick = () => { const l = linha(b.dataset.pix); G.copiar(l.pix ? l.pix : l.valor.toFixed(2).replace('.', ',')); if (l.pix) G.toast('Chave Pix copiada — valor: ' + brl(l.valor)); });
      $$('[data-ok]', el).forEach((b) => b.onclick = async () => {
        const l = linha(b.dataset.ok);
        const ok = await new Promise((res) => G.modal({ titulo: esc(l.nome), html: `<p style="margin-bottom:10px">${l.tipo === 'retirada' ? 'Confirmar o pagamento de' : l.tipo === 'conferir' ? 'Conferido que fica na conta' : 'Confirmar a transferência de'} <b>${brl(l.valor)}</b>?</p>${l.tipo !== 'conferir' ? '<div class="campo"><label>Comprovante (opcional)</label><input type="file" accept="image/*,application/pdf" id="fmComp"></div>' : ''}`, botoes: [{ txt: 'Cancelar', fn: () => res(null) }, { txt: 'Confirmar', cls: 'btn-p', fn: async (j) => { const a = $('#fmComp', j); let comp = ''; if (a && a.files[0]) { try { comp = await LX.comprimirImagem(a.files[0], 1400, 0.8); if (G.nuvem()) comp = await Nuvem.enviarFoto(comp); } catch (e) { comp = ''; } } res({ comp }); } }] }));
        if (!ok) return;
        gravar(l.id, { feito: true, feitoEm: LX.agoraISO(), por: G.usuario().nome, comprovante: ok.comp, valor: l.valor });
        if (l.tipo === 'retirada') { LX.db.lancamentos.push({ id: LX.uid('lc_'), criadoEm: LX.agoraISO(), tipo: 'despesa', categoria: 'Retirada de sócia', descricao: (l.titular ? 'Retirada da titular — ' : 'Repasse à sócia — ') + l.nome.replace('👩 Retirada — ', '') + ' — ' + nomeMesCurto(fmMes), valor: l.valor, data: LX.hojeISO(), status: 'pago', ref: 'fm:' + fmMes + ':' + l.id, auto: true }); }
        LX.auditar('Fechamento mensal', nomeMesCurto(fmMes) + ' — ' + l.nome + ' ' + brl(l.valor)); LX.salvar(); G.toast('Registrado'); G.recarregar();
      });
      $$('[data-desf]', el).forEach((b) => b.onclick = async () => { const l = linha(b.dataset.desf); if (!(await G.confirmar('Desfazer "' + esc(l.nome) + '"?'))) return; gravar(l.id, { feito: false, feitoEm: '', comprovante: '' }); LX.db.lancamentos = LX.db.lancamentos.filter((x) => x.ref !== 'fm:' + fmMes + ':' + l.id); LX.salvar(); G.recarregar(); });
      if ($('#fmTravar')) $('#fmTravar').onclick = async () => { if (!(await G.confirmar('Concluir o fechamento de <b>' + nomeMes(fmMes) + '</b>? Os valores ficam congelados.'))) return; gravar('_', {}); const doc = LX.db.fechamentosMes.find((x) => x.id === f.id); doc.linhas = f.linhas.map((l) => ({ id: l.id, valor: l.valor, feito: true, feitoEm: l.feitoEm || LX.agoraISO(), por: l.por || G.usuario().nome, comprovante: l.comprovante || '' })); salvarFech(f, { travado: true, travadoEm: LX.agoraISO(), resumo: { faturamento: r.faturamento, cmv: r.cmv, lucro: r.lucro, margemBruta: r.margemBruta } }); LX.auditar('Mês fechado', nomeMes(fmMes)); LX.salvar(); G.toast('Mês fechado'); G.recarregar(); };
      if ($('#fmDestravar')) $('#fmDestravar').onclick = async () => { if (!(await G.confirmar('Destravar o mês? Os valores voltam a ser recalculados.'))) return; salvarFech(f, { travado: false }); LX.auditar('Mês destravado', nomeMes(fmMes)); G.recarregar(); };
      $$('[data-uso]', el).forEach((b) => b.onclick = () => usarCaixinha(b.dataset.uso));
      const usos = LX.db.lancamentos.filter((l) => l.caixinha && l.tipo === 'despesa').sort((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 8);
      $('#fmUsos').innerHTML = usos.length ? usos.map((u) => { const roi = u.campanha ? retornoCampanha(u.campanha) : null; return `<div class="dt-lin" style="font-size:13px"><span>${LX.dataBR(u.data)} · ${esc(LX.CAIXINHAS[u.caixinha] || u.caixinha)} · ${esc(u.descricao)}${roi ? `<br><small style="color:var(--suave)">campanha: vendas ${brl(roi.durante)} vs ${brl(roi.antes)} antes (${roi.var >= 0 ? '+' : ''}${LX.num(roi.var, 0)}%)</small>` : ''}</span><span>${brl(u.valor)}</span></div>`; }).join('') : '<p style="font-size:13px;color:var(--suave)">Nenhum uso registrado.</p>';
    }
  });
  function retornoCampanha(c) { if (!c || !c.de || !c.ate) return null; const n = LX.diasEntre(c.de, c.ate) + 1; const dur = LX.resumo(c.de, c.ate).faturamento; const ant = LX.resumo(LX.addDias(c.de, -n), LX.addDias(c.de, -1)).faturamento; return { durante: dur, antes: ant, var: ant ? (dur - ant) / ant * 100 : 0 }; }
  function usarCaixinha(cx) {
    const cats = { reinvest: ['Peças extras', 'Embalagem personalizada', 'Tráfego pago', 'Equipamento', 'Fotografia', 'Outro'], reserva: ['Emergência', 'Cobrir mês fraco', 'Outro'], custos: ['Conta / custo fixo', 'Imprevisto', 'Outro'] }[cx];
    G.modal({ titulo: 'Usar ' + LX.CAIXINHAS[cx], html: `<div class="fg"><div class="campo"><label>Para quê</label><select name="cat" id="ucCat">${G.opts(cats)}</select></div><div class="campo"><label>Valor (R$)</label><input type="number" step="0.01" min="0" name="valor"></div><div class="campo full"><label>Descrição</label><input name="descricao" placeholder="Ex.: anúncio no Instagram — coleção Natal"></div><div class="campo"><label>Data</label><input type="date" name="data" value="${LX.hojeISO()}"></div><div class="campo" id="ucCamp" style="display:none"><label>Campanha de</label><div class="linha" style="gap:6px"><input type="date" name="cde" value="${LX.hojeISO()}"><input type="date" name="cate" value="${LX.addDias(LX.hojeISO(), 7)}"></div></div></div>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Registrar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); if (!(f.valor > 0)) throw new Error('Informe o valor'); const lc = { id: LX.uid('lc_'), criadoEm: LX.agoraISO(), tipo: 'despesa', categoria: cx === 'reinvest' ? 'Uso do reinvestimento' : cx === 'reserva' ? 'Uso da reserva' : 'Outras despesas', descricao: f.cat + (f.descricao ? ' — ' + f.descricao : ''), valor: f.valor, data: f.data || LX.hojeISO(), status: 'pago', caixinha: cx }; if (f.cat === 'Tráfego pago') lc.campanha = { de: f.cde, ate: f.cate }; LX.db.lancamentos.push(lc); LX.auditar('Uso de caixinha', LX.CAIXINHAS[cx] + ' ' + brl(f.valor)); LX.salvar(); G.toast('Uso registrado'); G.recarregar(); } }],
      aoAbrir: (j) => { const s = () => { $('#ucCamp', j).style.display = $('#ucCat', j).value === 'Tráfego pago' ? '' : 'none'; }; $('#ucCat', j).onchange = s; s(); } });
  }

  /* ======================= RELATÓRIO PARA IMPRIMIR (PDF) ======================= */
  G.pedirRelatorio = function () {
    const anos = [...new Set(LX.db.pedidos.map((p) => (p.criadoEm || '').slice(0, 4)).filter(Boolean).concat([mesAtual().slice(0, 4)]))].sort().reverse();
    G.modal({ titulo: 'Relatório de movimentação', html: `<div class="fg"><div class="campo full"><label>Tipo</label><div class="linha" style="gap:14px"><label class="check"><input type="radio" name="tipo" value="mes" checked> Mensal</label><label class="check"><input type="radio" name="tipo" value="ano"> Anual</label></div></div><div class="campo"><label>Mês</label><input type="month" name="mes" value="${mesAtual()}"></div><div class="campo"><label>Ano</label><select name="ano">${G.opts(anos, anos[0])}</select></div></div><p style="font-size:13px;color:var(--suave);margin-top:8px">Abre o relatório pronto para imprimir ou salvar em PDF (no celular: Compartilhar → Imprimir → Salvar PDF).</p>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Gerar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); G.relatorio(f.tipo, f.tipo === 'mes' ? f.mes : f.ano); } }] });
  };
  G.relatorio = function (tipo, ref) {
    const ano = tipo === 'ano'; const de = ano ? ref + '-01-01' : ref + '-01'; const fim = ano ? ref + '-12-31' : fimDoMes(ref); const ate = fim > LX.hojeISO() ? LX.hojeISO() : fim;
    const r = LX.resumo(de, ate); const lc = LX.livroCaixa(de, ate); const m = LX.config.marca; const d = LX.config.divisao; const s = LX.situacaoMEI(Number(de.slice(0, 4)));
    const titulo = ano ? 'Relatório anual ' + ref : 'Relatório mensal — ' + nomeMes(ref);
    const linhas = ano ? Array.from({ length: 12 }, (_, k) => ref + '-' + LX.pad(k + 1)).filter((x) => x <= mesAtual()).map((x) => ({ m: x, r: LX.resumo(x + '-01', x === mesAtual() ? LX.hojeISO() : fimDoMes(x)) })) : [];
    const notas = (LX.db.notas || []).filter((n) => n.status === 'autorizada' && (n.emitidaEm || '').slice(0, 10) >= de && (n.emitidaEm || '').slice(0, 10) <= ate);
    const est = LX.produtosAtivos(); const estCusto = est.reduce((a, p) => a + (p.estoque || 0) * (p.custo || 0), 0); const estVenda = est.reduce((a, p) => a + (p.estoque || 0) * LX.precoAtual(p), 0);
    const fech = !ano ? LX.fechamentoMes(ref) : null; const cx = LX.saldosCaixinhas();
    const L = (rot, v, b) => `<tr${b ? ' class="b"' : ''}><td>${rot}</td><td class="n">${brl(v)}</td><td class="n">${r.faturamento ? LX.num(Math.abs(v) / r.faturamento * 100, 1) + '%' : ''}</td></tr>`;
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)} — ${esc(m.nome)}</title><style>
      body{font:12.5px/1.45 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#2b2321;margin:28px}h1{font-size:20px;margin:0}h2{font-size:14px;margin:22px 0 8px;border-bottom:2px solid #7E6155;padding-bottom:4px;color:#7E6155}
      .cab{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #ddd;padding-bottom:10px}.cab small{color:#777}
      .k{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}.k div{border:1px solid #e3dcd8;border-radius:8px;padding:8px 10px}.k small{color:#777;font-size:11px;text-transform:uppercase}.k b{display:block;font-size:16px;margin-top:2px}
      table{width:100%;border-collapse:collapse}td,th{padding:5px 6px;border-bottom:1px solid #eee;text-align:left}th{background:#f6f1ee;font-size:11.5px}.n{text-align:right;font-variant-numeric:tabular-nums}tr.b td{font-weight:700;background:#faf7f5}
      .rod{margin-top:26px;color:#888;font-size:11px;border-top:1px solid #ddd;padding-top:8px}@media print{body{margin:12mm}button{display:none}h2{break-after:avoid}tr{break-inside:avoid}}
    </style></head><body><button onclick="print()" style="float:right;padding:8px 14px">Imprimir / salvar PDF</button>
      <div class="cab"><div style="display:flex;align-items:center;gap:16px"><img src="${LX.logoSrc('full', 'claro', true)}" alt="${esc(m.nome)}" style="height:64px"><div><h1>${esc(m.nome)} — ${esc(titulo)}</h1><small>${esc(LX.config.mei.titular || '')}${LX.config.fiscal.cnpj ? ' · CNPJ ' + esc(LX.config.fiscal.cnpj) : ''} · período ${LX.dataBR(de)} a ${LX.dataBR(ate)}</small></div></div><small>Gerado em ${LX.dataHoraBR(LX.agoraISO())}</small></div>
      <div class="k"><div><small>Faturado</small><b>${brl(r.faturamento)}</b>${r.pedidos} vendas</div><div><small>Margem bruta</small><b>${brl(r.margemBruta)}</b>${LX.num(r.margemBrutaPct, 1)}%</div><div><small>Lucro real</small><b>${brl(r.lucro)}</b>${LX.num(r.margemLiq, 1)}%</div><div><small>Separar p/ impostos</small><b>${brl(r.separarImpostos)}</b>DAS ${brl(r.das)}</div></div>
      <h2>Resultado</h2><table><tbody>${L('Faturado', r.faturamento, 1)}${L('(−) Custo das peças vendidas', -r.cmv)}${L('= Margem bruta', r.margemBruta, 1)}${L('(−) Taxas Mercado Pago', -r.taxas)}${L('(−) DAS do MEI', -r.das)}${L('(−) Embalagens', -r.embalagens)}${L('(−) Custos fixos pagos', -r.fixas)}${L('= Lucro real', r.lucro, 1)}${r.cupons ? L('Cupons concedidos (já descontados do faturado)', r.cupons) : ''}</tbody></table>
      ${ano ? `<h2>Mês a mês</h2><table><thead><tr><th>Mês</th><th class="n">Vendas</th><th class="n">Faturado</th><th class="n">Custo peças</th><th class="n">Taxas</th><th class="n">DAS</th><th class="n">Lucro real</th></tr></thead><tbody>${linhas.map(({ m: x, r: y }) => `<tr><td>${nomeMesCurto(x)}</td><td class="n">${y.pedidos}</td><td class="n">${brl(y.faturamento)}</td><td class="n">${brl(y.cmv)}</td><td class="n">${brl(y.taxas)}</td><td class="n">${brl(y.das)}</td><td class="n">${brl(y.lucro)}</td></tr>`).join('')}</tbody></table>` : ''}
      <h2>Divisão da margem bruta (${d.custos + d.reserva + d.reinvest}/${LX.socias().reduce((a, x) => a + Number(x.pct), 0)})</h2><table><tbody><tr><td>Reposição de estoque (custo das peças)</td><td class="n">${brl(r.cmv)}</td></tr><tr><td>Impostos e custos (${d.custos}%)</td><td class="n">${brl(r.fundo)}</td></tr><tr><td>Reserva (${d.reserva}%)</td><td class="n">${brl(r.reserva)}</td></tr><tr><td>Reinvestimento (${d.reinvest}%)</td><td class="n">${brl(r.reinvest)}</td></tr>${r.socias.map((x) => `<tr><td>Retirada — ${esc(x.nome)} (${x.pct}%)</td><td class="n">${brl(x.valor)}</td></tr>`).join('')}</tbody></table>
      ${fech ? `<p style="margin-top:6px">Fechamento: ${fech.travado ? 'concluído em ' + LX.dataBR(fech.travadoEm) : fech.feitos + ' de ' + fech.linhas.length + ' itens feitos'}.</p>` : ''}
      <h2>Formas de pagamento e taxas</h2><table><thead><tr><th>Forma</th><th class="n">Vendas</th><th class="n">Valor</th><th class="n">Taxas</th></tr></thead><tbody>${Object.entries(r.porMetodo).map(([k, v]) => `<tr><td>${esc(LX.METODOS[k] || k)}</td><td class="n">${v.n}</td><td class="n">${brl(v.valor)}</td><td class="n">${brl(v.taxa)}</td></tr>`).join('') || '<tr><td colspan="4">Sem vendas</td></tr>'}</tbody></table>
      <h2>Impostos e MEI</h2><table><tbody><tr><td>DAS do período</td><td class="n">${brl(r.das)}</td></tr><tr><td>ICMS de entrada (compras de fora do estado)</td><td class="n">${brl(r.icms)}</td></tr><tr><td>Faturado no ano ${s.ano} / teto do MEI</td><td class="n">${brl(s.faturado)} de ${brl(s.teto)} (${LX.num(s.pct, 1)}%)</td></tr><tr><td>Notas fiscais autorizadas no período</td><td class="n">${notas.length} · ${brl(notas.reduce((a, n) => a + (n.valor || 0), 0))}</td></tr></tbody></table>
      <h2>Caixinhas e estoque (hoje)</h2><table><tbody>${Object.entries(LX.CAIXINHAS).map(([k, n]) => `<tr><td>${n}</td><td class="n">${brl(cx[k])}</td></tr>`).join('')}<tr><td>Estoque a preço de custo</td><td class="n">${brl(estCusto)}</td></tr><tr><td>Estoque a preço de venda</td><td class="n">${brl(estVenda)}</td></tr></tbody></table>
      <h2>Livro-caixa — entradas e saídas</h2><table><thead><tr><th>Data</th><th>Histórico</th><th>Categoria</th><th class="n">Entrada</th><th class="n">Saída</th><th class="n">Saldo</th></tr></thead><tbody>${lc.linhas.map((l) => `<tr><td>${LX.dataBR(l.data)}</td><td>${esc(l.descricao)}</td><td>${esc(l.categoria)}</td><td class="n">${l.entrada ? brl(l.entrada) : ''}</td><td class="n">${l.saida ? brl(l.saida) : ''}</td><td class="n">${brl(l.saldo)}</td></tr>`).join('') || '<tr><td colspan="6">Sem movimentação paga</td></tr>'}<tr class="b"><td colspan="3">Total</td><td class="n">${brl(lc.entradas)}</td><td class="n">${brl(lc.saidas)}</td><td class="n">${brl(lc.saldo)}</td></tr></tbody></table>
      <div class="rod">${esc(m.nome)} · sistema de gestão · valores calculados com as regras financeiras configuradas (divisão ${d.custos}/${d.reserva}/${d.reinvest} + sócias). Livro-caixa em regime de caixa.</div>
      <script>setTimeout(function(){try{print()}catch(e){}},400)<\/script></body></html>`;
    const w = window.open('', '_blank'); if (!w) { G.baixar('relatorio-' + ref + '.html', html, 'text/html'); G.toast('Relatório baixado — abra o arquivo e imprima'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  };
})();
