/* =========================================================================
   LUXVORA Gestão — Catálogo: produtos, estoque, fornecedores
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const AROS = Array.from({ length: 21 }, (_, i) => String(i + 10));

  /* gerador de descrição (IA local) */
  G.gerarDescricao = function (p) {
    const cat = (p.categoria || 'peça').toLowerCase(); const est = (p.estilos || []).map((e) => e.toLowerCase()); const oc = (p.ocasioes || []).map((o) => o.toLowerCase());
    const sing = { 'anéis': 'anel', 'brincos': 'brinco', 'colares': 'colar', 'pulseiras': 'pulseira', 'pingentes': 'pingente', 'tornozeleiras': 'tornozeleira', 'conjuntos': 'conjunto', 'piercings': 'piercing', 'masculino': 'peça masculina' }[cat] || cat;
    const abre = [`Um ${sing} ${est[0] || 'atemporal'} que conquista no primeiro olhar.`, `Delicadeza e brilho na medida certa: assim é ${p.nome ? 'o ' + p.nome : 'esta peça'}.`, `Feito para quem valoriza detalhes, este ${sing} une ${est.slice(0, 2).join(' e ') || 'elegância e conforto'}.`, `${p.nome || 'Esta peça'} traduz o brilho da prata em um design ${est[0] || 'sofisticado'}.`];
    const corpo = `Produzido em ${p.material || 'Prata 925'}${p.banho ? ' com banho de ' + p.banho.toLowerCase() : ''}, tem acabamento impecável${p.peso ? ' e ' + p.peso + 'g' : ''}, pensado para durar.`;
    const uso = oc.length ? `Perfeito para ${oc.slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' e $1')}${oc.includes('presente') ? ' — e um presente inesquecível' : ''}.` : 'Combina com o dia a dia e com ocasiões especiais.';
    const fim = ['Acompanha certificado digital de autenticidade.', 'Vai com certificado de autenticidade e embalagem para presente.', 'Com certificado de autenticidade e garantia.'];
    const r = (a) => a[Math.floor(Math.random() * a.length)];
    return `${r(abre)} ${corpo} ${uso} ${r(fim)}`;
  };

  /* ======================= PRODUTOS ======================= */
  let fProd = { cat: '', st: '', modo: 'grade' };
  G.registrar('produtos', {
    render(el) {
      const edita = G.pode('estoque') || G.pode('config');
      el.innerHTML = `<div class="ferr"><div class="busca">${G.ico('busca', 16)}<input id="prBusca" placeholder="Buscar nome ou SKU"></div><select class="f" id="prCat">${G.opts(LX.config.categorias, fProd.cat, 'Todas categorias')}</select><select class="f" id="prSt">${G.opts([['ativo', 'Ativos'], ['inativo', 'Inativos'], ['esgotado', 'Esgotados'], ['baixo', 'Estoque baixo'], ['promo', 'Em promoção']], fProd.st, 'Todos')}</select>
        <button class="btn btn-g" id="prModo">${fProd.modo === 'grade' ? 'Ver em lista' : 'Ver em grade'}</button><span style="flex:1"></span>${edita ? `<button class="btn btn-a" id="prNovo">${G.ico('mais', 16)} Novo produto</button>` : ''}</div><div id="prLista"></div>`;
      let ps = LX.db.produtos.slice().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      if (fProd.cat) ps = ps.filter((p) => p.categoria === fProd.cat);
      const min = (p) => p.estoqueMinimo ?? LX.config.regras.estoqueMinimo;
      if (fProd.st === 'ativo') ps = ps.filter((p) => p.ativo !== false); if (fProd.st === 'inativo') ps = ps.filter((p) => p.ativo === false);
      if (fProd.st === 'esgotado') ps = ps.filter((p) => !(p.estoque > 0)); if (fProd.st === 'baixo') ps = ps.filter((p) => p.estoque > 0 && p.estoque <= min(p));
      if (fProd.st === 'promo') ps = ps.filter((p) => LX.precoAtual(p) < p.preco);
      const stTag = (p) => p.ativo === false ? G.st('Inativo', 'ne') : !(p.estoque > 0) ? G.st('Esgotado', 'er') : p.estoque <= min(p) ? G.st('Estoque baixo', 'al') : G.st('Ativo', 'ok');
      if (!ps.length) $('#prLista').innerHTML = G.vazio(LX.db.produtos.length ? 'Nenhum produto com esses filtros' : 'Nenhuma peça cadastrada', LX.db.produtos.length ? '' : '<br><small>Cadastre a primeira peça — fotos, preço, custo, aros e a IA escreve a descrição.</small>', 'produtos', edita && !LX.db.produtos.length ? `<button class="btn btn-a" onclick="G.editarProduto()">Cadastrar primeira peça</button>` : '');
      else if (fProd.modo === 'grade') $('#prLista').innerHTML = `<div class="grade-prod">${ps.map((p) => { const m = LX.analisePeca(p.custo, LX.precoAtual(p), { categoria: p.categoria }); m.pct = m.margem; return `<div class="card clic" data-id="${p.id}" style="padding:0;overflow:hidden;cursor:pointer;${p.ativo === false ? 'opacity:.55' : ''}"><img src="${LX.fotoProduto(p)}" style="width:100%;aspect-ratio:1;object-fit:cover"><div style="padding:12px"><div class="linha entre"><small style="color:var(--suave)">${esc(p.sku || '')} · ${esc(p.categoria)}</small>${p.destaque ? '⭐' : ''}</div><b style="display:block;margin:4px 0">${esc(p.nome)}</b><div class="linha entre"><span><b>${brl(LX.precoAtual(p))}</b>${LX.precoAtual(p) < p.preco ? ` <s style="color:var(--suave);font-size:12px">${brl(p.preco)}</s>` : ''}</span><small>est. <b>${p.estoque || 0}</b></small></div>${G.pode('dre') ? `<small style="color:var(--suave)">lucro ${brl(m.lucro)} · ${LX.num(m.pct, 0)}%</small> ${m.semaforo === 'vermelho' ? '<span class="semaf vermelho" style="font-size:11px">margem baixa</span>' : ''}` : ''}<div style="margin-top:6px">${stTag(p)}</div></div></div>`; }).join('')}</div>`;
      else $('#prLista').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>Produto</th><th>SKU</th><th>Categoria</th><th class="num">Preço</th>${G.pode('dre') ? '<th class="num">Custo</th><th class="num">Margem</th>' : ''}<th class="num">Estoque</th><th>Situação</th></tr></thead><tbody>${ps.map((p) => `<tr class="clic" data-id="${p.id}"><td><img class="mini" src="${LX.fotoProduto(p)}"></td><td><b>${esc(p.nome)}</b></td><td>${esc(p.sku || '')}</td><td>${esc(p.categoria)}</td><td class="num">${brl(LX.precoAtual(p))}</td>${G.pode('dre') ? `<td class="num">${brl(p.custo)}</td><td class="num">${(() => { const a = LX.analisePeca(p.custo, LX.precoAtual(p), { categoria: p.categoria }); return `<span class="semaf ${a.semaforo}">${LX.num(a.margem, 0)}%</span>`; })()}</td>` : ''}<td class="num">${p.estoque || 0}</td><td>${stTag(p)}</td></tr>`).join('')}</tbody></table></div>`;
      $$('#prLista [data-id]').forEach((x) => x.onclick = () => G.historicoProduto(x.dataset.id));
      $('#prBusca').oninput = () => { const t = LX.norm($('#prBusca').value); $$('#prLista [data-id]').forEach((x) => { const p = LX.achar('produtos', x.dataset.id); x.style.display = LX.norm(p.nome + ' ' + (p.sku || '')).includes(t) ? '' : 'none'; }); };
      $('#prCat').onchange = (e) => { fProd.cat = e.target.value; G.recarregar(); };
      $('#prSt').onchange = (e) => { fProd.st = e.target.value; G.recarregar(); };
      $('#prModo').onclick = () => { fProd.modo = fProd.modo === 'grade' ? 'lista' : 'grade'; G.recarregar(); };
      if ($('#prNovo')) $('#prNovo').onclick = () => G.editarProduto();
    }
  });
  G.editarProduto = function (id) {
    const novo = !id; const p = novo ? { categoria: LX.config.categorias[0], material: 'Prata 925', estilos: [], ocasioes: [], publico: ['Feminino'], tamanhos: [], fotos: [], ativo: true, estoque: 0, estoqueMinimo: LX.config.regras.estoqueMinimo, sku: 'LX' + String(100 + LX.db.produtos.length + 1) } : LX.clone(LX.achar('produtos', id));
    let fotos = (p.fotos || []).slice();
    const forn = LX.db.fornecedores;
    const html = `<div class="fg">
      <div class="campo full"><label>Fotos <small>(até 5 · a primeira é a capa · arraste a ordem clicando em ★)</small></label><div class="fotos-up" id="epFotos"></div></div>
      <div class="campo"><label>Nome da peça</label><input name="nome" value="${esc(p.nome || '')}" maxlength="70"></div>
      <div class="campo"><label>Categoria</label><div class="linha" style="gap:6px;flex-wrap:nowrap"><select name="categoria" style="flex:1">${G.opts(LX.config.categorias, p.categoria)}</select><button type="button" class="btn btn-s btn-sm" id="epCat" title="Nova categoria">+</button></div></div>
      <div class="campo"><label>Código (SKU)</label><input name="sku" value="${esc(p.sku || '')}"></div>
      <div class="campo"><label>Material</label><input name="material" value="${esc(p.material || 'Prata 925')}"></div>
      <div class="campo"><label>Banho <small>(opcional)</small></label><select name="banho">${G.opts(['Ródio', 'Ródio negro', 'Ouro 18k', 'Ouro rosé'], p.banho, 'Sem banho')}</select></div>
      <div class="campo"><label>Peso (g) <small>opcional</small></label><input name="peso" value="${esc(p.peso || '')}"></div>
      <div class="campo"><label>Preço de venda (R$)</label><input type="number" step="0.01" min="0" name="preco" value="${p.preco || ''}"></div>
      <div class="campo"><label>Preço promocional (R$) <small>opcional</small></label><input type="number" step="0.01" min="0" name="precoPromo" value="${p.precoPromo || ''}"></div>
      <div class="campo"><label>Custo unitário (R$)</label><input type="number" step="0.01" min="0" name="custo" value="${p.custo || ''}"></div>
      <div class="campo"><label>Fornecedor</label><select name="fornecedorId">${G.opts(forn.map((f) => [f.id, f.nome]), p.fornecedorId, 'Não informado')}</select></div>
      <div class="campo full" id="epPreco"></div>
      ${novo ? `<div class="campo"><label>Estoque inicial</label><input type="number" min="0" name="estoque" value="0"></div>` : `<div class="campo"><label>Estoque atual</label><input value="${p.estoque || 0}" disabled><span class="ajuda">Altere pelo módulo Estoque (fica registrado).</span></div>`}
      <div class="campo"><label>Estoque mínimo (alerta)</label><input type="number" min="0" name="estoqueMinimo" value="${p.estoqueMinimo ?? ''}"></div>
      <div class="campo full"><label>Aros disponíveis <small>(só para anéis)</small></label>${G.chipsMulti('tamanhos', AROS, p.tamanhos || [])}</div>
      <div class="campo full"><label>Estilo</label>${G.chipsMulti('estilos', LX.ESTILOS, p.estilos || [])}</div>
      <div class="campo full"><label>Ocasiões</label>${G.chipsMulti('ocasioes', LX.OCASIOES, p.ocasioes || [])}</div>
      <div class="campo full"><label>Público</label>${G.chipsMulti('publico', LX.PUBLICOS, p.publico || [])}</div>
      <div class="campo full"><div class="linha entre"><label>Descrição</label><button type="button" class="btn btn-sm btn-a" id="epIA">${G.ico('brilho', 14)} Escrever com IA</button></div><textarea name="descricao" rows="4">${esc(p.descricao || '')}</textarea></div>
      <div class="campo full"><div class="linha"><label class="check"><input type="checkbox" name="ativo" ${p.ativo !== false ? 'checked' : ''}> Visível na vitrine</label><label class="check"><input type="checkbox" name="destaque" ${p.destaque ? 'checked' : ''}> Destaque</label><label class="check"><input type="checkbox" name="novidade" ${p.novidade ? 'checked' : ''}> Novidade</label></div></div></div>`;
    G.modal({ titulo: novo ? 'Novo produto' : 'Editar — ' + esc(p.nome), tam: 'g', html,
      botoes: [!novo ? { txt: 'Excluir', cls: 'btn-e', fn: async () => { const vendas = LX.db.pedidos.filter((x) => x.itens.some((i) => i.produtoId === id)).length; const msg = vendas ? `Excluir "${p.nome}" definitivamente? Ela tem ${vendas} venda(s): os pedidos, valores, lucro e certificados continuam guardados normalmente — a peça só sai do catálogo, do estoque e da vitrine.` : `Excluir "${p.nome}" definitivamente?`; if (!(await G.confirmar(msg, 'Excluir', true))) return false; (LX.db.avisos || []).filter((v) => v.produtoId === id && v.status === 'aguardando').forEach((v) => LX.remover('avisos', v.id)); LX.remover('produtos', id); LX.auditar('Produto excluído', p.nome + (vendas ? ` (${vendas} venda(s) mantidas no histórico)` : '')); LX.salvar(); G.toast('Peça excluída'); G.recarregar(); } } : null,
        !novo ? { txt: 'Duplicar', fn: () => { const c = LX.clone(LX.achar('produtos', id)); delete c.id; c.nome += ' (cópia)'; c.estoque = 0; c.sku += '-C'; c.demo = false; LX.inserir('produtos', c); G.toast('Peça duplicada (estoque zerado)'); G.recarregar(); } } : null,
        !novo && G.pode('social') ? { txt: '📸 Criar post', fn: () => { G.ir('#/social?prod=' + id); } } : null,
        { txt: 'Cancelar' },
        { txt: 'Salvar', cls: 'btn-p', fn: async (j) => {
          const f = G.lerForm(j);
          if (f.nome.length < 3) throw new Error('Informe o nome da peça'); if (!(f.preco > 0)) throw new Error('Informe o preço de venda');
          if (f.precoPromo && f.precoPromo >= f.preco) throw new Error('O preço promocional precisa ser menor que o preço');
          if (LX.db.produtos.some((x) => x.sku && x.sku === f.sku && x.id !== id)) throw new Error('Já existe peça com este SKU');
          if (G.nuvem() && fotos.some((u) => String(u).startsWith('data:'))) { G.toast('Enviando fotos…'); fotos = await Promise.all(fotos.map((u) => (String(u).startsWith('data:') ? Nuvem.enviarFoto(u) : u))); } f.fotos = fotos; f.custo = f.custo || 0; f.precoPromo = f.precoPromo || 0; f.estoqueMinimo = f.estoqueMinimo === '' ? LX.config.regras.estoqueMinimo : f.estoqueMinimo;
          if (novo) { const ini = Number(f.estoque) || 0; f.estoque = 0; const n = LX.inserir('produtos', f); if (ini) { LX.movEstoque(n.id, ini, 'entrada', 'Estoque inicial'); } LX.auditar('Produto criado', n.nome); }
          else { delete f.estoque; LX.atualizar('produtos', id, f); LX.auditar('Produto editado', f.nome); }
          LX.salvar(); G.toast('Produto salvo'); G.recarregar();
        } }].filter(Boolean),
      aoAbrir: (j) => {
        const desenharFotos = () => {
          $('#epFotos', j).innerHTML = fotos.map((f, i) => `<div class="f ${i ? '' : 'cap'}"><img src="${f}"><button type="button" data-rm="${i}">✕</button>${i ? `<button type="button" data-cap="${i}" style="left:4px;right:auto">★</button>` : ''}</div>`).join('') + (fotos.length < 5 ? `<label class="add">+ foto<input type="file" accept="image/*" multiple id="epArq"></label>` : '');
          $$('[data-rm]', j).forEach((b) => b.onclick = () => { fotos.splice(b.dataset.rm, 1); desenharFotos(); });
          $$('[data-cap]', j).forEach((b) => b.onclick = () => { const [x] = fotos.splice(b.dataset.cap, 1); fotos.unshift(x); desenharFotos(); });
          const a = $('#epArq', j); if (a) a.onchange = async () => { for (const file of Array.from(a.files).slice(0, 5 - fotos.length)) { try { fotos.push(await LX.comprimirImagem(file, 1000, .8)); } catch (e) { G.toast('Não foi possível ler a imagem', 'er'); } } desenharFotos(); };
        };
        desenharFotos();
        let cen27 = false;
        const preco = () => {
          const f = G.lerForm(j); const v = (f.precoPromo && f.precoPromo < f.preco) ? f.precoPromo : f.preco; const c = f.custo || 0; const cat = f.categoria;
          if (!v && !c) { $('#epPreco', j).innerHTML = ''; return; }
          const das27 = cen27 ? LX.r2(LX.dasDoAno(2027) / LX.pecasPorMes()) : null;
          const r = LX.analisePeca(c, v || 0, { categoria: cat, das: das27 });
          const lin = (rot, val, cls = '') => `<div class="dt-lin ${cls}"><span>${rot}</span><span>${brl(val)}</span></div>`;
          const formas = [['pix', 1, 'Pix'], ['debito', 1, 'Débito'], ['credito', 1, 'Crédito 1x'], ['credito', 2, '2x s/ juros'], ['credito', 4, '4x s/ juros'], ['credito', 1, 'Online 1x', 'online']].map(([m, n, rot, canal]) => { const x = LX.analisePeca(c, v || 0, { categoria: cat, metodo: m, parcelas: n, das: das27, canal }); return `<div class="${x.lucro > 0 ? 'sj' : ''}"><small>${rot} · ${LX.num(x.taxaPct, 1)}%</small><br><b style="color:${x.lucro > 0 ? 'var(--ok)' : 'var(--erro)'}">${brl(x.lucro)}</b></div>`; }).join('');
          const sem = { verde: '🟢 Saudável', amarelo: '🟡 Apertado', vermelho: '🔴 Prejuízo ou custos sem cobertura' }[r.semaforo] || '';
          $('#epPreco', j).innerHTML = `<div class="card" style="padding:12px 14px;background:#fdfaf8"><div class="linha entre" style="flex-wrap:wrap;gap:8px;margin-bottom:8px"><b>Precificação em tempo real ${G.i('Custo da peça (com frete e ICMS de entrada quando lançada pela compra) + taxa do Mercado Pago + kit de embalagem + DAS rateado por peça. A margem bruta é dividida: ' + LX.config.divisao.custos + '% custos, ' + LX.config.divisao.reserva + '% reserva, ' + LX.config.divisao.reinvest + '% reinvestimento e o restante às sócias.')}</b>${v ? `<span class="semaf ${r.semaforo}">${sem}</span>` : ''}</div>
            ${c ? `<div class="linha" style="gap:14px;flex-wrap:wrap;margin-bottom:10px;font-size:13.5px"><span>Sugerido (${LX.num(LX.config.precif.markup, 1)}x): <b>${brl(r.sugerido)}</b> <button type="button" class="btn btn-g btn-sm" id="epSug">usar</button></span><span>Mínimo saudável: <b>${brl(r.minimo)}</b> ${G.i('Abaixo disso, os ' + LX.config.divisao.custos + '% da margem não cobrem taxa + embalagem + DAS.')}</span><span>Sem prejuízo: <b>${brl(r.equilibrio)}</b></span></div>` : ''}
            ${v ? `<div class="grid g2" style="gap:14px"><div>${lin('Preço de venda', r.preco)}${lin('− Custo da peça', -r.custo, 'menos')}${lin('= Margem bruta · ' + LX.num(r.margemBrutaPct, 0) + '%', r.margemBruta, 'f')}${lin('− Mercado Pago (' + LX.num(r.taxaPct, 2) + '% crédito 1x maquininha)', -r.taxa, 'menos')}${lin('− Embalagem', -r.embalagem, 'menos')}${lin('− DAS por peça' + (cen27 ? ' (2027)' : ''), -r.das, 'menos')}${lin('= Lucro real · ' + LX.num(r.margem, 0) + '%', r.lucro, 'f')}<div style="font-size:12px;color:var(--suave);margin-top:4px">markup ${LX.num(r.markup, 2)}x</div></div>
              <div>${lin('🏛️ Custos (' + LX.config.divisao.custos + '%)', r.fundo)}<div class="dt-lin" style="font-size:12px;color:var(--suave)"><span>gasto desta peça / ${r.sobraFundo >= 0 ? 'sobra' : 'falta'}</span><span>${brl(r.gastos)} / <b style="color:${r.sobraFundo >= 0 ? 'var(--ok)' : 'var(--erro)'}">${brl(r.sobraFundo)}</b></span></div>${lin('🛟 Reserva', r.reserva)}${lin('📈 Reinvestimento', r.reinvest)}${r.socias.map((x) => lin('👩 ' + esc(x.nome.split(' ')[0]), x.valor)).join('')}</div></div>
              <div style="margin-top:10px"><small style="color:var(--suave)">Lucro real por forma de pagamento</small><div class="parc-g" style="margin-top:4px">${formas}</div></div>` : ''}
            <label class="check" style="margin-top:8px;font-size:12.5px"><input type="checkbox" id="ep27" ${cen27 ? 'checked' : ''}> Ver cenário 2027 (DAS ${brl(LX.dasDoAno(2027))})</label></div>`;
          const sb = $('#epSug', j); if (sb) sb.onclick = () => { $('[name=preco]', j).value = r.sugerido.toFixed(2); preco(); };
          const c27 = $('#ep27', j); if (c27) c27.onchange = () => { cen27 = c27.checked; preco(); };
        };
        $('[name=categoria]', j).onchange = preco;
        ['preco', 'precoPromo', 'custo'].forEach((n) => $(`[name=${n}]`, j).oninput = preco); preco();
        $('#epIA', j).onclick = () => { const f = G.lerForm(j); if (!f.nome) return G.toast('Preencha o nome primeiro', 'er'); $('[name=descricao]', j).value = G.gerarDescricao(f); G.toast('Descrição criada — revise e ajuste se quiser'); };
        $('#epCat', j).onclick = async () => { const n = await G.pedirTexto('Nova categoria', 'Nome da categoria'); if (!n) return G.editarProduto(id); if (!LX.config.categorias.includes(n)) { LX.config.categorias.push(n); LX.salvar(); } G.editarProduto(id); };
      }
    });
  };

  /* ======================= ESTOQUE ======================= */
  let abaEst = 'saldo';
  G.registrar('estoque', {
    render(el) {
      const ps = LX.produtosAtivos(); const min = (p) => p.estoqueMinimo ?? LX.config.regras.estoqueMinimo;
      const baixo = ps.filter((p) => (p.estoque || 0) <= min(p));
      
      el.innerHTML = `<div class="grid g4" style="margin-bottom:16px">${G.kpi('Unidades em estoque', ps.reduce((s, p) => s + (p.estoque || 0), 0), ps.length + ' peças ativas', 'estoque', true)}${G.kpi('Valor a custo', brl(ps.reduce((s, p) => s + (p.estoque || 0) * (p.custo || 0), 0)), 'capital investido', 'financeiro')}${G.kpi('Valor a preço de venda', brl(ps.reduce((s, p) => s + (p.estoque || 0) * LX.precoAtual(p), 0)), 'potencial de faturamento', 'dre')}${G.kpi('Abaixo do mínimo', baixo.length, 'peças para repor', 'produtos')}</div>
        <div class="tabs"><button data-a="saldo" class="${abaEst === 'saldo' ? 'on' : ''}">Saldo por peça</button><button data-a="mov" class="${abaEst === 'mov' ? 'on' : ''}">Movimentações</button><button data-a="giro" class="${abaEst === 'giro' ? 'on' : ''}">Curva ABC e giro</button></div><div id="estC"></div>`;
      $$('[data-a]', el).forEach((b) => b.onclick = () => { abaEst = b.dataset.a; G.recarregar(); });
      const c = $('#estC');
      if (abaEst === 'saldo') {
        c.innerHTML = `<div class="ferr"><div class="busca">${G.ico('busca', 16)}<input id="eBusca" placeholder="Buscar peça"></div><span style="flex:1"></span><button class="btn btn-s" id="eCsv">${G.ico('baixar', 16)} Exportar inventário</button></div>` + (ps.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>Peça</th><th>SKU</th><th class="num">Custo</th><th class="num">Saldo</th><th class="num">Mínimo</th><th>Situação</th><th></th></tr></thead><tbody>${ps.sort((a, b) => (a.estoque || 0) - (b.estoque || 0)).map((p) => `<tr><td><img class="mini" src="${LX.fotoProduto(p)}"></td><td><b>${esc(p.nome)}</b></td><td>${esc(p.sku || '')}</td><td class="num">${brl(p.custo)}</td><td class="num"><b>${p.estoque || 0}</b></td><td class="num">${min(p)}</td><td>${!(p.estoque > 0) ? G.st('Zerado', 'er') : p.estoque <= min(p) ? G.st('Repor', 'al') : G.st('OK', 'ok')}</td><td class="num"><button class="btn btn-sm btn-p" data-ent="${p.id}">+ Entrada</button> <button class="btn btn-sm btn-s" data-aj="${p.id}">Ajuste</button></td></tr>`).join('')}</tbody></table></div>` : G.vazio('Sem peças ativas', '', 'estoque'));
        if ($('#eBusca')) G.filtroTexto($('#eBusca'), '#estC tbody tr');
        $('#eCsv').onclick = () => G.csv('inventario.csv', ['Peça', 'SKU', 'Categoria', 'Custo', 'Preço', 'Saldo', 'Valor custo', 'Valor venda'], ps.map((p) => [p.nome, p.sku, p.categoria, p.custo, LX.precoAtual(p), p.estoque, (p.estoque || 0) * (p.custo || 0), (p.estoque || 0) * LX.precoAtual(p)]));
        $$('[data-ent]', c).forEach((b) => b.onclick = () => entrada(b.dataset.ent));
        $$('[data-aj]', c).forEach((b) => b.onclick = () => ajuste(b.dataset.aj));
      } else if (abaEst === 'mov') {
        const ms = LX.db.movimentos.slice(0, 400); const nome = { entrada: 'Entrada', reserva: 'Venda/reserva', estorno: 'Estorno', malinha: 'Saída malinha', retorno: 'Retorno malinha', ajuste: 'Ajuste' };
        c.innerHTML = ms.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Peça</th><th>Tipo</th><th class="num">Qtd</th><th class="num">Saldo</th><th>Motivo</th><th>Usuário</th></tr></thead><tbody>${ms.map((m) => `<tr><td>${LX.dataHoraBR(m.ts)}</td><td>${esc(m.produto)}</td><td>${esc(nome[m.tipo] || m.tipo)}</td><td class="num" style="color:${m.qtd > 0 ? 'var(--ok)' : 'var(--erro)'}"><b>${m.qtd > 0 ? '+' : ''}${m.qtd}</b></td><td class="num">${m.saldo}</td><td>${esc(m.motivo)}</td><td>${esc(m.usuario)}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhuma movimentação', '', 'estoque');
      } else {
        const per = G.periodoABC || 90; const de = LX.addDias(LX.hojeISO(), -per); const ped = LX.pedidosPagos(de);
        const v = {}; ped.forEach((pd) => { const fat = pd.subtotal || pd.itens.reduce((s, i) => s + i.preco * i.qtd, 0); const k = fat ? pd.total / fat : 1; pd.itens.forEach((i) => { const x = v[i.produtoId] = v[i.produtoId] || { qtd: 0, rec: 0, lucro: 0 }; x.qtd += i.qtd; x.rec += i.preco * i.qtd * k; x.lucro += (i.preco * k - (i.custo || 0)) * i.qtd; }); });
        const ultVenda = {}; LX.db.pedidos.filter((x) => x.pagamento.status === 'aprovado').forEach((x) => x.itens.forEach((i) => { const d = (x.pagamento.pagoEm || x.criadoEm).slice(0, 10); if (!ultVenda[i.produtoId] || d > ultVenda[i.produtoId]) ultVenda[i.produtoId] = d; }));
        const base = ps.map((p) => { const x = v[p.id] || { qtd: 0, rec: 0, lucro: 0 }; const ult = ultVenda[p.id]; const dias = LX.diasEntre((ult || (p.criadoEm || '').slice(0, 10) || LX.hojeISO()), LX.hojeISO()); const est = p.estoque || 0; const medio = (est + x.qtd / 2) || 1; return { p, ...x, est, dias, parado: est * (p.custo || 0), giro: x.qtd ? x.qtd / medio * (365 / per) : 0, cob: x.qtd ? Math.round(est / (x.qtd / per)) : null }; });
        const tot = base.reduce((s, x) => s + Math.max(x.lucro, 0), 0) || 1; let acum = 0;
        base.sort((a, b) => b.lucro - a.lucro).forEach((x) => { acum += Math.max(x.lucro, 0); const pc = acum / tot; x.classe = x.lucro <= 0 ? 'C' : pc <= 0.8 || acum === Math.max(x.lucro, 0) ? 'A' : pc <= 0.95 ? 'B' : 'C'; x.acao = x.classe === 'A' && (x.cob != null && x.cob < 30) ? 'Recomprar' : x.est > 0 && x.dias > 45 ? 'Promover' : x.classe === 'A' && !x.est ? 'Recomprar' : ''; });
        const k = (c) => base.filter((x) => x.classe === c); const soma = (l, f) => l.reduce((s, x) => s + x[f], 0);
        const corC = { A: 'ok', B: 'al', C: 'ne' };
        c.innerHTML = `<div class="ferr"><label style="font-size:13px;color:var(--suave)">Período</label><select id="abcPer" style="width:auto">${G.opts([[30, 'Últimos 30 dias'], [60, 'Últimos 60 dias'], [90, 'Últimos 90 dias'], [180, 'Últimos 6 meses'], [365, 'Últimos 12 meses']], per)}</select><span style="flex:1"></span><button class="btn btn-s" id="abcCsv">${G.ico('baixar', 16)} Exportar</button></div>
          <div class="grid g4" style="margin:12px 0">${['A', 'B', 'C'].map((cl) => G.kpi(`Classe ${cl} · ${k(cl).length} peças`, brl(soma(k(cl), 'lucro')), `${Math.round(soma(k(cl), 'lucro') / tot * 100)}% do lucro · ${brl(soma(k(cl), 'parado'))} em estoque`, cl === 'A' ? 'dre' : 'estoque', cl === 'A')).join('')}${G.kpi('Capital parado (+45 dias)', brl(soma(base.filter((x) => x.est && x.dias > 45), 'parado')), base.filter((x) => x.est && x.dias > 45).length + ' peças sem vender', 'financeiro')}</div>
          <p class="info-t" style="margin-bottom:12px">✨ <b>A</b> = as poucas peças que trazem ~80% do lucro: nunca deixe faltar. <b>B</b> = intermediárias. <b>C</b> = vendem pouco: compre só sob encomenda ou promova. <b>Giro</b> = quantas vezes o estoque "vira" por ano; <b>cobertura</b> = quantos dias o saldo atual dura no ritmo de vendas.</p>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Classe</th><th>Peça</th><th class="num">Vendidas</th><th class="num">Receita</th><th class="num">Lucro</th><th class="num">Giro/ano</th><th class="num">Cobertura</th><th class="num">Sem vender</th><th class="num">Saldo</th><th></th></tr></thead><tbody>${base.map((x) => `<tr><td>${G.st(x.classe, corC[x.classe])}</td><td><b>${esc(x.p.nome)}</b><br><small style="color:var(--suave)">${esc(x.p.sku || '')}</small></td><td class="num">${x.qtd}</td><td class="num">${brl(x.rec)}</td><td class="num">${brl(x.lucro)}</td><td class="num">${x.giro ? x.giro.toFixed(1) + 'x' : '—'}</td><td class="num">${x.cob == null ? '—' : x.cob + ' d'}</td><td class="num">${x.dias > 45 && x.est ? `<b style="color:var(--erro)">${x.dias} d</b>` : x.dias + ' d'}</td><td class="num">${x.est}</td><td class="num">${x.acao === 'Recomprar' && G.pode('compras') ? `<button class="btn btn-sm btn-s" data-rec="${x.p.id}">Recomprar</button>` : x.acao === 'Promover' && G.pode('social') ? `<a class="btn btn-sm btn-a" href="#/social?prod=${x.p.id}">Promover</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
        $('#abcPer').onchange = (e) => { G.periodoABC = Number(e.target.value); G.recarregar(); };
        $('#abcCsv').onclick = () => G.csv('curva-abc.csv', ['Classe', 'Peça', 'SKU', 'Vendidas', 'Receita', 'Lucro', 'Giro/ano', 'Cobertura (dias)', 'Dias sem vender', 'Saldo', 'Capital parado', 'Sugestão'], base.map((x) => [x.classe, x.p.nome, x.p.sku, x.qtd, x.rec.toFixed(2), x.lucro.toFixed(2), x.giro.toFixed(2), x.cob ?? '', x.dias, x.est, x.parado.toFixed(2), x.acao]));
        $$('[data-rec]', c).forEach((b) => b.onclick = () => entrada(b.dataset.rec));
      }
    }
  });
  // entrada de estoque = uma compra (assim o custo médio, o financeiro e o histórico ficam num lugar só)
  function entrada(id) {
    const p = LX.achar('produtos', id); if (!p) return;
    if (!G.pode('compras')) return G.toast('Peça para quem cuida das compras lançar a entrada', 'er');
    G.novaCompra({ fornecedorId: p.fornecedorId || '', itens: [{ produtoId: id, qtd: 1, custoUnit: p.custo || 0, precoVenda: p.preco || 0 }], pagamento: { forma: 'avista' } });
  }
  function ajuste(id) {
    const p = LX.achar('produtos', id);
    G.modal({ titulo: 'Ajuste de estoque — ' + esc(p.nome), tam: 'p', html: `<p style="margin-bottom:10px">Saldo atual: <b>${p.estoque || 0}</b></p><div class="grid"><div class="campo"><label>Novo saldo (contagem física)</label><input type="number" min="0" name="saldo" value="${p.estoque || 0}"></div><div class="campo"><label>Motivo</label><select name="motivo">${G.opts(['Inventário / contagem', 'Perda', 'Quebra / defeito', 'Brinde', 'Uso em fotos', 'Outro'])}</select></div></div>`,
      botoes: [{ txt: 'Cancelar' }, { txt: 'Ajustar', cls: 'btn-p', fn: (j) => { const f = G.lerForm(j); const d = Math.floor(f.saldo) - (p.estoque || 0); if (!d) return; LX.movEstoque(id, d, 'ajuste', f.motivo); LX.auditar('Ajuste de estoque', `${p.nome}: ${d > 0 ? '+' : ''}${d} (${f.motivo})`); LX.salvar(); G.toast('Estoque ajustado'); G.recarregar(); } }] });
  }

  /* ======================= FORNECEDORES ======================= */
  G.registrar('fornecedores', {
    render(el) {
      const fs = LX.db.fornecedores;
      el.innerHTML = `<div class="linha entre" style="margin-bottom:14px"><p style="color:var(--suave)">Cadastre os fornecedores em análise e compare preço, prazo e margem de cada um.</p><button class="btn btn-a" id="foNovo">${G.ico('mais', 16)} Novo fornecedor</button></div>` + (fs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Fornecedor</th><th>Contato</th><th>Cidade</th><th>Prazo</th><th>Pedido mínimo</th><th class="num">Peças</th><th class="num">Comprado</th><th class="num">Margem média</th><th>Avaliação</th></tr></thead><tbody>${fs.map((f) => { const ps = LX.db.produtos.filter((p) => p.fornecedorId === f.id); const comp = LX.db.lancamentos.filter((l) => l.fornecedorId === f.id && l.tipo === 'despesa').reduce((s, l) => s + l.valor, 0); const mg = ps.length ? ps.reduce((s, p) => s + LX.margemReal(LX.precoAtual(p), p.custo, 'pix').pct, 0) / ps.length : null; return `<tr class="clic" data-id="${f.id}"><td><b>${esc(f.nome)}</b>${f.status ? '<br><small style="color:var(--suave)">' + esc(f.status) + '</small>' : ''}</td><td>${esc(f.contato || '')}</td><td>${esc(f.cidade || '')}</td><td>${f.prazoDias ? f.prazoDias + ' dias' : '—'}</td><td>${f.minimo ? brl(f.minimo) : '—'}</td><td class="num">${ps.length}</td><td class="num">${brl(comp)}</td><td class="num">${mg == null ? '—' : LX.num(mg, 0) + '%'}</td><td>${'★'.repeat(f.nota || 0)}${'☆'.repeat(5 - (f.nota || 0))}</td></tr>`; }).join('')}</tbody></table></div>` : G.vazio('Nenhum fornecedor cadastrado', '<br><small>Comece pelos que estão em negociação.</small>', 'fornecedores'));
      const editar = (f) => { const novo = !f; f = f || { status: 'Em negociação', nota: 0 };
        G.modal({ titulo: novo ? 'Novo fornecedor' : esc(f.nome), html: `<div class="fg"><div class="campo"><label>Nome</label><input name="nome" value="${esc(f.nome || '')}"></div><div class="campo"><label>Situação</label><select name="status">${G.opts(['Em negociação', 'Aprovado', 'Ativo', 'Pausado', 'Descartado'], f.status)}</select></div><div class="campo"><label>Contato (nome / telefone)</label><input name="contato" value="${esc(f.contato || '')}"></div><div class="campo"><label>Site / Instagram</label><input name="site" value="${esc(f.site || '')}"></div><div class="campo"><label>Cidade</label><input name="cidade" value="${esc(f.cidade || '')}"></div><div class="campo"><label>Prazo de entrega (dias)</label><input type="number" name="prazoDias" value="${f.prazoDias || ''}"></div><div class="campo"><label>Pedido mínimo (R$)</label><input type="number" step="0.01" name="minimo" value="${f.minimo || ''}"></div><div class="campo"><label>Avaliação (0 a 5)</label><input type="number" min="0" max="5" name="nota" value="${f.nota || 0}"></div><div class="campo full"><label>Condições de pagamento / observações</label><textarea name="obs">${esc(f.obs || '')}</textarea></div></div>`,
          botoes: [!novo ? { txt: 'Excluir', cls: 'btn-e', fn: async () => { if (!(await G.confirmar('Excluir fornecedor?', 'Excluir', true))) return false; LX.remover('fornecedores', f.id); G.recarregar(); } } : null, { txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => { const d = G.lerForm(j); if (d.nome.length < 2) throw new Error('Informe o nome'); d.nota = Math.max(0, Math.min(5, Math.round(d.nota || 0))); if (novo) LX.inserir('fornecedores', d); else LX.atualizar('fornecedores', f.id, d); LX.auditar('Fornecedor salvo', d.nome); LX.salvar(); G.recarregar(); } }].filter(Boolean) }); };
      $('#foNovo').onclick = () => editar();
      $$('[data-id]', el).forEach((x) => x.onclick = () => editar(LX.achar('fornecedores', x.dataset.id)));
    }
  });
})();
