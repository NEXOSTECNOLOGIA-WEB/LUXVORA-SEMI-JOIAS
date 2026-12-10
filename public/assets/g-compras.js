/* =========================================================================
   LUXVORA Gestão — Compras: entrada de mercadoria pela NF-e (XML) ou manual,
   custo real por peça, preço de venda com cálculo MEI e contas a pagar.
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sitCompra = (c) => {
    const ls = LX.db.lancamentos.filter((l) => l.compraId === c.id && !l.ref); const pago = ls.filter((l) => l.status === 'pago').reduce((s, l) => s + l.valor, 0);
    if (ls.some((l) => l.aDefinir && l.status !== 'pago')) return ['A definir', 'st-al'];
    if (pago >= c.total - 0.01) return ['Pago', 'st-ok'];
    if (pago > 0) return ['Parcial', 'st-al'];
    const venc = ls.filter((l) => l.status !== 'pago').some((l) => (l.vencimento || '') < LX.hojeISO()); return venc ? ['Vencida', 'st-er'] : ['A pagar', 'st-ne'];
  };

  G.registrar('compras', {
    render(el, params) {
      const cs = LX.db.compras || [];
      const mes = LX.inicioMes(); const doMes = cs.filter((c) => c.data >= mes);
      const aPagar = LX.db.lancamentos.filter((l) => l.compraId && l.status !== 'pago').reduce((s, l) => s + l.valor, 0);
      const aDefinir = LX.db.lancamentos.filter((l) => l.compraId && l.aDefinir && l.status !== 'pago').length;
      el.innerHTML = `<div class="linha entre" style="margin-bottom:14px;flex-wrap:wrap;gap:10px"><p style="color:var(--suave);max-width:640px">Lance a compra com a nota do fornecedor: as peças entram no estoque com o custo real (frete rateado), o preço de venda já sai calculado para MEI e o pagamento vira conta a pagar no financeiro.</p>
        <div class="linha"><label class="btn btn-s" style="cursor:pointer">${G.ico('fiscal', 16)} Importar XML da NF-e<input type="file" accept=".xml,text/xml" id="cpXml" hidden></label><button class="btn btn-a" id="cpNova">${G.ico('mais', 16)} Nova compra</button></div></div>
        <div class="grid g3" style="margin-bottom:16px">${G.kpi('Compras no mês', brl(doMes.reduce((s, c) => s + c.total, 0)), doMes.length + ' nota(s) · ' + doMes.reduce((s, c) => s + c.itens.reduce((a, i) => a + i.qtd, 0), 0) + ' peças', 'compras')}${G.kpi('Contas de compras a pagar', brl(aPagar), 'parcelas em aberto', 'financeiro')}${G.kpi('Pagamento a definir', aDefinir, aDefinir ? 'clique na compra e informe se foi à vista ou parcelado' : 'tudo definido ✨', 'chave')}</div>
        ${cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nº</th><th>Data</th><th>Fornecedor</th><th>NF</th><th class="num">Peças</th><th class="num">Total</th><th>Pagamento</th></tr></thead><tbody>${cs.map((c) => { const [t, k] = sitCompra(c); return `<tr class="clic" data-id="${c.id}"><td>#${c.numero}</td><td>${LX.dataBR(c.data)}</td><td>${esc(c.fornecedorNome || '—')}</td><td>${esc((c.nf && c.nf.numero) || '—')}</td><td class="num">${c.itens.reduce((a, i) => a + i.qtd, 0)}</td><td class="num"><b>${brl(c.total)}</b></td><td><span class="st ${k}">${t}</span></td></tr>`; }).join('')}</tbody></table></div>` : G.vazio('Nenhuma compra lançada', '<br><small>Importe o XML da nota do fornecedor ou lance manualmente.</small>', 'compras')}`;
      $('#cpNova').onclick = () => G.novaCompra();
      $('#cpXml').onchange = (e) => { const f = e.target.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { try { G.novaCompra(lerNFe(fr.result)); } catch (x) { G.toast(x.message, 'er'); } }; fr.readAsText(f); e.target.value = ''; };
      $$('tr[data-id]', el).forEach((tr) => tr.onclick = () => abrirCompra(tr.dataset.id));
      if (params && params.id) abrirCompra(params.id);
    }
  });

  /* ---------- leitura do XML da NF-e (modelo 55) ---------- */
  function lerNFe(xml) {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('Arquivo XML inválido.');
    const q = (sel, r = doc) => { const e = r.getElementsByTagName(sel)[0]; return e ? e.textContent.trim() : ''; };
    const inf = doc.getElementsByTagName('infNFe')[0]; if (!inf) throw new Error('Este XML não parece ser uma NF-e (não achei infNFe).');
    const emit = doc.getElementsByTagName('emit')[0]; const tot = doc.getElementsByTagName('ICMSTot')[0];
    const itens = Array.from(doc.getElementsByTagName('det')).map((d) => { const p = d.getElementsByTagName('prod')[0]; const im = d.getElementsByTagName('ICMS')[0]; return { nome: q('xProd', p), qtd: Math.round(Number(q('qCom', p)) || 1), custoUnit: r2(Number(q('vUnCom', p))), vProd: r2(Number(q('vProd', p))), ean: /^\d{8,14}$/.test(q('cEAN', p)) ? q('cEAN', p) : '', codFornecedor: q('cProd', p), ncm: q('NCM', p), pICMS: im ? Number(q('pICMS', im)) || 0 : 0, orig: im ? q('orig', im) : '' }; });
    const ufEmit = q('UF', doc.getElementsByTagName('enderEmit')[0] || doc);
    const dups = Array.from(doc.getElementsByTagName('dup')).map((d) => ({ venc: q('dVenc', d), valor: r2(Number(q('vDup', d))) })).filter((d) => d.valor > 0);
    const tpag = Array.from(doc.getElementsByTagName('tPag')).map((e) => e.textContent.trim());
    const fr = r2(Number(q('vFrete', tot))); const icms = LX.icmsEntrada({ ufEmit, frete: fr, itens });
    return { importado: true, ufEmit, icmsEntrada: icms.total, icmsDet: icms, fornecedorNome: q('xNome', emit), cnpj: q('CNPJ', emit) || q('CPF', emit), nf: { numero: q('nNF'), serie: q('serie'), chave: (inf.getAttribute('Id') || '').replace(/^NFe/, ''), emissao: q('dhEmi').slice(0, 10) || q('dEmi') }, data: (q('dhEmi') || q('dEmi')).slice(0, 10) || LX.hojeISO(),
      frete: r2(Number(q('vFrete', tot))), outras: r2(Number(q('vOutro', tot)) + Number(q('vSeg', tot)) + Number(q('vIPI', tot))), desconto: r2(Number(q('vDesc', tot))), totalNota: r2(Number(q('vNF', tot))), itens,
      pagamento: dups.length ? { forma: 'parcelado', parcelas: dups } : (tpag.length && !tpag.includes('15') && !tpag.includes('90') ? { forma: 'avista' } : { forma: 'definir' }) };
  }

  /* ---------- formulário da compra ---------- */
  G.novaCompra = function (pre) {
    pre = pre || {};
    const forn = LX.db.fornecedores;
    let fornId = pre.fornecedorId || ''; if (!fornId && pre.cnpj) { const f = forn.find((x) => LX.soDigitos(x.cnpj) === LX.soDigitos(pre.cnpj)); if (f) fornId = f.id; } if (!fornId && pre.fornecedorNome) { const f = forn.find((x) => LX.norm(x.nome) === LX.norm(pre.fornecedorNome)); if (f) fornId = f.id; }
    const acharPeca = (i) => { if (i.produtoId) return i.produtoId; const p = LX.db.produtos.find((x) => (i.ean && x.ean === i.ean) || (i.codFornecedor && x.codFornecedor === i.codFornecedor && (!fornId || x.fornecedorId === fornId))); return p ? p.id : ''; };
    const itens = (pre.itens && pre.itens.length ? pre.itens : [{ qtd: 1 }]).map((i) => { const pid = acharPeca(i); const p = pid ? LX.achar('produtos', pid) : null; return Object.assign({ qtd: 1, custoUnit: 0, precoVenda: 0, categoria: LX.config.categorias[0] }, i, { produtoId: pid, precoVenda: i.precoVenda || (p ? p.preco : 0), nome: p ? p.nome : (i.nome || '') }); });
    const st = { pg: pre.pagamento && pre.pagamento.forma || 'avista', parcelas: (pre.pagamento && pre.pagamento.parcelas) || null, qtdParc: (pre.pagamento && pre.pagamento.parcelas && pre.pagamento.parcelas.length) || 2 };
    const optsPecas = (sel) => G.opts(LX.db.produtos.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map((p) => [p.id, p.nome + (p.sku ? ' · ' + p.sku : '') + ' (estoque ' + (p.estoque || 0) + ')']), sel, '➕ Peça nova (cadastrar)');
    G.modal({ titulo: pre.importado ? `NF-e ${esc(pre.nf.numero || '')} — ${esc(pre.fornecedorNome || '')}` : 'Nova compra', tam: 'g', html: `
      ${pre.importado ? `<p class="info-t" style="margin-bottom:12px">📄 Nota lida: ${itens.length} item(ns), total da nota ${brl(pre.totalNota)}. ${itens.filter((i) => i.produtoId).length} peça(s) reconhecida(s) no seu catálogo — confira as outras e defina o preço de venda.</p>` : ''}
      <div class="fg"><div class="campo"><label>Fornecedor</label><select name="fornecedorId" id="cfForn">${G.opts(forn.map((f) => [f.id, f.nome]), fornId, pre.fornecedorNome ? '➕ Cadastrar "' + esc(pre.fornecedorNome) + '"' : 'Selecione ou digite abaixo')}</select></div>
        <div class="campo"><label>Novo fornecedor <small>(se não estiver na lista)</small></label><input name="fornecedorNovo" value="${fornId ? '' : esc(pre.fornecedorNome || '')}"></div>
        <div class="campo"><label>Data da compra</label><input type="date" name="data" value="${esc(pre.data || LX.hojeISO())}"></div>
        <div class="campo"><label>Nº da nota <small>(opcional)</small></label><input name="nfNumero" value="${esc((pre.nf && pre.nf.numero) || '')}"></div>
        <div class="campo full"><label>Chave de acesso <small>(44 números — opcional)</small></label><input name="nfChave" value="${esc((pre.nf && pre.nf.chave) || '')}" inputmode="numeric"></div></div>
      <h4 style="margin:16px 0 8px">Peças</h4><div id="cfItens"></div><button class="btn btn-g btn-sm" id="cfAdd" style="margin-top:6px">${G.ico('mais', 14)} Adicionar peça</button>
      <div class="fg" style="margin-top:14px"><div class="campo"><label>Frete (R$)</label><input type="number" step="0.01" min="0" name="frete" value="${pre.frete || ''}"></div><div class="campo"><label>Outras despesas (R$) <small>impostos da nota, seguro</small></label><input type="number" step="0.01" min="0" name="outras" value="${pre.outras || ''}"></div><div class="campo"><label>Desconto (R$)</label><input type="number" step="0.01" min="0" name="desconto" value="${pre.desconto || ''}"></div><div class="campo"><label>ICMS de entrada (R$) ${G.i('Compra de outro estado: o Mato Grosso cobra a diferença entre a alíquota interna (' + LX.config.icms.aliquotaInterna + '%) e a interestadual da nota. O sistema calcula pelo XML, soma no custo das peças e lança a guia em Contas a pagar. Confirme o regime com o contador.')}</label><input type="number" step="0.01" min="0" name="icms" value="${pre.icmsEntrada || ''}">${pre.ufEmit ? `<span class="ajuda">Nota de ${esc(pre.ufEmit)} → ${esc(LX.config.icms.uf)}${pre.icmsEntrada ? ' · ' + LX.config.icms.aliquotaInterna + '% interna − interestadual' : ' · mesma UF: sem diferencial'}</span>` : ''}</div><div class="campo" style="align-self:end"><div class="kpi" style="padding:10px 14px"><div class="rot">Total da compra</div><div class="val" id="cfTotal" style="font-size:22px">R$ 0,00</div></div></div></div>
      <h4 style="margin:16px 0 8px">Como foi pago?</h4><div class="linha" style="gap:14px;flex-wrap:wrap">${[['avista', 'À vista (já pago)'], ['parcelado', 'Parcelado / boleto'], ['definir', 'Ainda não sei — definir depois']].map(([k, n]) => `<label class="check"><input type="radio" name="pgForma" value="${k}" ${st.pg === k ? 'checked' : ''}> ${n}</label>`).join('')}</div><div id="cfPg" style="margin-top:10px"></div>
      <p class="ajuda" style="margin-top:12px">💡 O custo de cada peça inclui frete, despesas e ICMS de entrada rateados pelo valor. O lucro por peça já desconta a taxa do Mercado Pago, o kit de embalagem e a parte do DAS do MEI.</p>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Lançar compra', cls: 'btn-p', fn: (j) => salvar(j) }],
      aoAbrir: (j) => {
        const extra = () => { const f = G.lerForm(j); return (Number(f.frete) || 0) + (Number(f.outras) || 0) + (Number(f.icms) || 0) - (Number(f.desconto) || 0); };
        const extraPago = () => { const f = G.lerForm(j); return (Number(f.frete) || 0) + (Number(f.outras) || 0) - (Number(f.desconto) || 0); };
        const bruto = () => itens.reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.custoUnit) || 0), 0);
        const custoFinal = (i) => { const b = bruto(); const q = Number(i.qtd) || 0; return q && b ? r2(Number(i.custoUnit) + extra() * (q * Number(i.custoUnit) / b) / q) : r2(i.custoUnit); };
        const linhaCalc = (i) => { const cf = custoFinal(i); const pr = LX.precificar(cf, Number(i.precoVenda) || 0); return Number(i.precoVenda) > 0 ? `custo real ${brl(cf)} · lucro <b style="color:${pr.lucro > 0 ? 'var(--ok)' : 'var(--erro)'}">${brl(pr.lucro)}</b> por peça (${LX.num(pr.margem, 0)}%) · markup ${LX.num(pr.markup, 1)}x` : `custo real ${brl(cf)} · mínimo sem prejuízo ${brl(pr.equilibrio)} · sugerido <b>${brl(pr.sugerido)}</b>`; };
        const desenhar = () => {
          $('#cfItens', j).innerHTML = itens.map((i, k) => `<div class="card" style="padding:10px 12px;margin-bottom:8px" data-k="${k}"><div class="fg" style="grid-template-columns:2fr .6fr .9fr .9fr auto;align-items:end;gap:8px">
            <div class="campo"><label>Peça</label><select data-f="produtoId">${optsPecas(i.produtoId)}</select>${!i.produtoId ? `<div class="linha" style="gap:6px;margin-top:6px"><input data-f="nome" placeholder="Nome da peça nova" value="${esc(i.nome || '')}" style="flex:2"><select data-f="categoria" style="flex:1">${G.opts(LX.config.categorias, i.categoria)}</select></div>` : ''}</div>
            <div class="campo"><label>Qtd</label><input type="number" min="1" step="1" data-f="qtd" value="${i.qtd}"></div>
            <div class="campo"><label>Custo unit.</label><input type="number" min="0" step="0.01" data-f="custoUnit" value="${i.custoUnit || ''}"></div>
            <div class="campo"><label>Preço de venda</label><input type="number" min="0" step="0.01" data-f="precoVenda" value="${i.precoVenda || ''}"></div>
            <div class="linha" style="gap:4px"><button class="btn btn-g btn-sm" data-sug="${k}" title="Usar preço sugerido">Sugerir</button>${itens.length > 1 ? `<button class="btn btn-g btn-sm" data-rm="${k}" title="Remover">✕</button>` : ''}</div></div>
            <small class="calc" style="color:var(--suave);display:block;margin-top:6px">${linhaCalc(i)}</small></div>`).join('');
          $$('[data-k]', j).forEach((box) => { const i = itens[box.dataset.k]; $$('[data-f]', box).forEach((inp) => { inp.oninput = inp.onchange = () => { const f = inp.dataset.f; i[f] = ['qtd', 'custoUnit', 'precoVenda'].includes(f) ? Number(inp.value) : inp.value; if (f === 'produtoId') { const p = LX.achar('produtos', inp.value); if (p) { i.nome = p.nome; if (!i.precoVenda) i.precoVenda = p.preco; } desenhar(); return; } atualizar(); }; }); });
          $$('[data-sug]', j).forEach((b) => b.onclick = () => { const i = itens[b.dataset.sug]; i.precoVenda = LX.precificar(custoFinal(i), 0).sugerido; desenhar(); });
          $$('[data-rm]', j).forEach((b) => b.onclick = () => { itens.splice(Number(b.dataset.rm), 1); desenhar(); });
          atualizar();
        };
        const total = () => r2(bruto() + extraPago());
        const atualizar = () => { $('#cfTotal', j).textContent = brl(total()); $$('[data-k]', j).forEach((box) => { $('.calc', box).innerHTML = linhaCalc(itens[box.dataset.k]); }); desenharPg(); };
        const desenharPg = () => {
          const forma = ($('[name=pgForma]:checked', j) || {}).value; st.pg = forma; const box = $('#cfPg', j);
          if (forma === 'parcelado') {
            if (!st.parcelas || st.parcelas.length !== st.qtdParc || st._tot !== total()) { const tot = total(); const v = Math.floor(tot / st.qtdParc * 100) / 100; st.parcelas = Array.from({ length: st.qtdParc }, (_, k) => ({ venc: (st.parcelas && st.parcelas[k] && st.parcelas[k].venc) || LX.addDias(G.lerForm(j).data || LX.hojeISO(), 30 * (k + 1)), valor: k === st.qtdParc - 1 ? r2(tot - v * (st.qtdParc - 1)) : v })); st._tot = tot; }
            box.innerHTML = `<div class="linha" style="gap:8px;margin-bottom:8px"><label>Parcelas</label><input type="number" min="1" max="24" id="cfQtdP" value="${st.qtdParc}" style="width:70px"></div><div class="fg" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${st.parcelas.map((x, k) => `<div class="campo"><label>${k + 1}ª parcela</label><div class="linha" style="gap:6px"><input type="date" data-pv="${k}" value="${x.venc}"><input type="number" step="0.01" data-pval="${k}" value="${x.valor}" style="width:100px"></div></div>`).join('')}</div>`;
            $('#cfQtdP', j).onchange = (e) => { st.qtdParc = Math.max(1, Math.min(24, Number(e.target.value) || 1)); st.parcelas = null; desenharPg(); };
            $$('[data-pv]', j).forEach((x) => x.onchange = () => { st.parcelas[x.dataset.pv].venc = x.value; });
            $$('[data-pval]', j).forEach((x) => x.onchange = () => { st.parcelas[x.dataset.pval].valor = Number(x.value) || 0; st._tot = total(); });
          } else box.innerHTML = forma === 'definir' ? '<p class="ajuda">Fica como conta a pagar "a definir" (vencimento em 30 dias) e aparece nos avisos até você informar.</p>' : '<p class="ajuda">Lança como despesa paga na data da compra.</p>';
        };
        $$('[name=pgForma]', j).forEach((r) => r.onchange = desenharPg);
        ['frete', 'outras', 'desconto', 'icms'].forEach((n) => $(`[name=${n}]`, j).oninput = atualizar);
        $('#cfAdd', j).onclick = () => { itens.push({ qtd: 1, custoUnit: 0, precoVenda: 0, categoria: LX.config.categorias[0] }); desenhar(); };
        desenhar();
      }
    });
    function salvar(j) {
      const f = G.lerForm(j);
      let fornecedorId = f.fornecedorId; let fornecedorNome = '';
      if (!fornecedorId && (f.fornecedorNovo || pre.fornecedorNome)) { const nome = (f.fornecedorNovo || pre.fornecedorNome).trim(); const nf = LX.inserir('fornecedores', { nome, cnpj: pre.cnpj || '', contato: '', cidade: '', obs: 'Cadastrado pela compra' }); fornecedorId = nf.id; fornecedorNome = nome; }
      if (fornecedorId) fornecedorNome = (LX.achar('fornecedores', fornecedorId) || {}).nome || fornecedorNome;
      for (const i of itens) { if (!i.produtoId && !(i.nome || '').trim()) throw new Error('Dê um nome para cada peça nova'); if (!(Number(i.qtd) > 0)) throw new Error('Quantidade inválida em "' + (i.nome || 'peça') + '"'); if (!(Number(i.custoUnit) >= 0)) throw new Error('Custo inválido'); }
      const ch = LX.soDigitos(f.nfChave); if (ch && ch.length !== 44) throw new Error('A chave de acesso tem 44 números');
      const c = LX.registrarCompra({ fornecedorId, fornecedorNome, data: f.data, nf: { numero: (f.nfNumero || '').trim(), chave: ch, serie: (pre.nf && pre.nf.serie) || '' }, frete: f.frete, outras: f.outras, desconto: f.desconto, icms: f.icms, ufEmit: pre.ufEmit || '', itens, pagamento: { forma: st.pg, parcelas: st.pg === 'parcelado' ? st.parcelas : null } });
      const novas = c.itens.filter((i) => i.novo).length;
      G.toast(`Compra #${c.numero} lançada · ${c.itens.reduce((a, i) => a + i.qtd, 0)} peças no estoque${novas ? ` · ${novas} peça(s) nova(s) criada(s) como rascunho — adicione fotos e ative na vitrine` : ''}`);
      G.ir('#/compras');
    }
  };

  /* ---------- detalhe da compra ---------- */
  function abrirCompra(id) {
    const c = LX.achar('compras', id); if (!c) return; const [t, k] = sitCompra(c);
    const ls = LX.db.lancamentos.filter((l) => l.compraId === id).sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || ''));
    G.gaveta(`Compra #${c.numero}`, `<div class="linha" style="margin-bottom:12px"><span class="st ${k}">${t}</span>${c.nf && c.nf.numero ? `<span class="st st-ne">NF ${esc(c.nf.numero)}</span>` : ''}</div>
      <div class="card" style="margin-bottom:12px"><p><b>${esc(c.fornecedorNome || 'Fornecedor não informado')}</b><br><small style="color:var(--suave)">${LX.dataBR(c.data)} · lançada por ${esc(c.usuario || '—')}${c.nf && c.nf.chave ? '<br>Chave ' + esc(c.nf.chave) : ''}</small></p></div>
      <div class="card" style="margin-bottom:12px"><h3>Peças</h3>${c.itens.map((i) => { const pr = LX.precificar(i.custoFinal, i.precoVenda); return `<div class="lista-it" style="cursor:pointer" data-prod="${i.produtoId}"><div style="flex:1"><b>${i.qtd}× ${esc(i.nome)}</b>${i.novo ? ' <span class="st st-al">nova</span>' : ''}<br><small style="color:var(--suave)">custo ${brl(i.custoUnit)} + rateio = ${brl(i.custoFinal)} · venda ${brl(i.precoVenda)} · lucro ${brl(pr.lucro)}/peça</small></div></div>`; }).join('')}
        <div style="display:grid;gap:4px;margin-top:10px;font-size:14px"><div class="linha entre"><span>Peças</span><span>${brl(c.bruto)}</span></div>${c.frete ? `<div class="linha entre"><span>Frete</span><span>${brl(c.frete)}</span></div>` : ''}${c.outras ? `<div class="linha entre"><span>Outras despesas</span><span>${brl(c.outras)}</span></div>` : ''}${c.desconto ? `<div class="linha entre"><span>Desconto</span><span>− ${brl(c.desconto)}</span></div>` : ''}<div class="linha entre"><b>Total</b><b>${brl(c.total)}</b></div></div></div>
      <div class="card" style="margin-bottom:12px"><h3>Pagamento</h3>${ls.map((l) => `<div class="linha entre" style="padding:6px 0;border-bottom:1px solid #F0F1F3;font-size:13.5px"><span>${esc(l.descricao.replace(/^Compra #\d+ — /, ''))}<br><small style="color:var(--suave)">vence ${LX.dataBR(l.vencimento)}</small></span><span style="text-align:right">${brl(l.valor)}<br>${l.status === 'pago' ? '<span class="st st-ok">pago</span>' : `<button class="btn btn-ok btn-sm" data-pagar="${l.id}">Marcar pago</button>`}</span></div>`).join('')}
        ${ls.some((l) => l.status !== 'pago') ? '<button class="btn btn-s btn-sm" id="cdPg" style="margin-top:10px">Definir / alterar forma de pagamento</button>' : ''}</div>
      <button class="btn btn-e btn-sm" id="cdExc">${G.ico('lixo', 14)} Excluir compra</button><p class="ajuda" style="margin-top:6px">Excluir tira as peças do estoque e apaga as contas desta compra.</p>`,
    (g) => {
      $$('[data-prod]', g).forEach((x) => x.onclick = () => G.historicoProduto && G.historicoProduto(x.dataset.prod));
      $$('[data-pagar]', g).forEach((b) => b.onclick = () => { const l = LX.achar('lancamentos', b.dataset.pagar); l.status = 'pago'; l.data = LX.hojeISO(); l.aDefinir = false; LX.auditar('Conta paga', l.descricao); LX.salvar(); G.recarregar(); abrirCompra(id); });
      if ($('#cdPg', g)) $('#cdPg', g).onclick = () => definirPagamento(c);
      $('#cdExc', g).onclick = async () => { if (!(await G.confirmar(`Excluir a compra #${c.numero}? As peças saem do estoque e as contas desta compra são apagadas.`, 'Excluir', true))) return; try { LX.excluirCompra(id); G.fecharGaveta(); G.toast('Compra excluída'); G.recarregar(); } catch (e) { G.toast(e.message, 'er'); } };
    });
  }
  function definirPagamento(c) {
    G.modal({ titulo: `Pagamento da compra #${c.numero}`, tam: 'p', html: `<div class="grid"><div class="campo"><label>Forma</label><select name="forma">${G.opts([['avista', 'À vista (já pago)'], ['parcelado', 'Parcelado / boleto']], 'avista')}</select></div><div class="campo"><label>Nº de parcelas <small>(se parcelado)</small></label><input type="number" name="qtd" min="1" max="24" value="2"></div><div class="campo"><label>1º vencimento <small>(se parcelado)</small></label><input type="date" name="venc" value="${LX.addDias(LX.hojeISO(), 30)}"></div></div><p class="ajuda">Valores já pagos desta compra são mantidos.</p>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); let pg = { forma: f.forma }; if (f.forma === 'parcelado') { const pago = LX.db.lancamentos.filter((l) => l.compraId === c.id && l.status === 'pago').reduce((s, l) => s + l.valor, 0); const resta = r2(c.total - pago); const n = Math.max(1, Math.min(24, Number(f.qtd) || 1)); const v = Math.floor(resta / n * 100) / 100; pg.parcelas = Array.from({ length: n }, (_, k) => { const d = new Date(f.venc + 'T12:00:00'); d.setMonth(d.getMonth() + k); return { venc: LX.hojeISO(d), valor: k === n - 1 ? r2(resta - v * (n - 1)) : v }; }); } LX.definirPagamentoCompra(c.id, pg); G.toast('Pagamento definido'); G.recarregar(); abrirCompra(c.id); } }] });
  }
})();
