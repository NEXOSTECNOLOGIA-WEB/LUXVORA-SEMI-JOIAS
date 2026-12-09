/* =========================================================================
   LUXVORA Gestão — Agentes de IA
   • Analista IA (perguntas sobre os números da loja)
   • Estúdio Social IA (posts, legendas, calendário, bio, roteiros)
   • Central de Ações (próximas ações com mensagem pronta no WhatsApp)
   • Conversas da Vora (o que as clientes perguntam na vitrine)
   Motor local por regras + dados reais. Na publicação, os textos podem ser
   refinados por um modelo de IA via Netlify Function, mantendo esta base.
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;
  const r = (a) => a[Math.floor(Math.random() * a.length)];
  const marca = () => LX.config.marca;

  /* ======================= ANALISTA IA ======================= */
  function periodoDe(t) {
    const h = LX.hojeISO(); const n = t.match(/ultim[oa]s?\s+(\d+)\s+dias/);
    if (n) return [LX.addDias(h, -Number(n[1]) + 1), h, `últimos ${n[1]} dias`];
    if (/hoje/.test(t)) return [h, h, 'hoje'];
    if (/ontem/.test(t)) { const o = LX.addDias(h, -1); return [o, o, 'ontem']; }
    if (/semana/.test(t)) return [LX.addDias(h, -6), h, 'últimos 7 dias'];
    if (/mes passado|ultimo mes/.test(t)) { const d = new Date(); d.setDate(0); return [LX.inicioMes(d), LX.hojeISO(d), 'mês passado']; }
    if (/ano/.test(t)) return [h.slice(0, 4) + '-01-01', h, 'este ano'];
    return [LX.inicioMes(), h, 'este mês'];
  }
  const tabela = (linhas) => `<table>${linhas.map((l) => `<tr>${l.map((c, i) => `<td style="${i ? 'text-align:right;font-weight:700' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
  function responder(q) {
    const t = LX.norm(q); const [de, ate, rot] = periodoDe(t); const k = LX.kpis(de, ate); const ps = LX.pedidosPagos(de, ate);
    if (/ajuda|o que voce|o que posso|exemplo/.test(t)) return 'Posso responder sobre: <b>faturamento, lucro, ticket médio, mais vendidos, peças paradas, estoque baixo, valor do estoque, melhores clientes, ranking de consultoras, vendas por categoria e canal, despesas, pedidos pendentes, agenda, entregas pendentes, aniversariantes e projeção do mês</b>. Dá para dizer o período: hoje, semana, mês passado, ano, últimos 15 dias…';
    if (/previs|projec|vou fechar|fechar o mes|estimativa/.test(t)) { const h = new Date(); const dias = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate(); const kk = LX.kpis(LX.inicioMes(), LX.hojeISO()); const proj = kk.faturamento / h.getDate() * dias; const meta = LX.config.regras.metaMensal; return `No ritmo atual (${brl(kk.faturamento)} em ${h.getDate()} dias), a projeção é fechar o mês em <b>${brl(proj)}</b>.${meta ? ` Isso representa ${LX.num(proj / meta * 100, 0)}% da meta de ${brl(meta)}${proj < meta ? ` — faltam ${brl((meta - kk.faturamento) / Math.max(1, dias - h.getDate()))} por dia para bater.` : ' 🎉'}` : ' Defina uma meta mensal em Configurações para eu acompanhar.'}`; }
    if (/lucro|margem|sobrou|ganhei/.test(t)) return `Lucro bruto ${rot}: <b>${brl(k.lucroBruto)}</b>${k.faturamento ? ` (margem de ${LX.num(k.lucroBruto / k.faturamento * 100, 0)}%)` : ''}.` + tabela([['Faturamento', brl(k.faturamento)], ['Custo das peças', '− ' + brl(k.cmv)], ['Taxas de pagamento', '− ' + brl(k.taxas)], ['Impostos', '− ' + brl(k.impostos)]]) + '<br><small>Para o resultado com despesas, veja Financeiro → Resultado (DRE).</small>';
    if (/ticket/.test(t)) return `Ticket médio ${rot}: <b>${brl(k.ticket)}</b> em ${k.pedidos} pedidos (${LX.num(k.pecas / Math.max(1, k.pedidos), 1)} peças por pedido).`;
    if (/mais vendid|top|campea|sucesso|vende mais/.test(t)) { const o = {}; ps.forEach((p) => p.itens.forEach((i) => { o[i.nome] = o[i.nome] || [0, 0]; o[i.nome][0] += i.qtd; o[i.nome][1] += i.qtd * i.preco; })); const l = Object.entries(o).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6); return l.length ? `Peças mais vendidas ${rot}:` + tabela(l.map(([n, v]) => [esc(n), v[0] + ' un. · ' + brl(v[1])])) : `Nenhuma venda ${rot} ainda.`; }
    if (/parad|encalh|sem vend|nao vend/.test(t)) { const l = LX.produtosAtivos().filter((p) => p.estoque > 0).map((p) => { const u = LX.db.pedidos.filter((x) => x.pagamento.status === 'aprovado' && x.itens.some((i) => i.produtoId === p.id)).map((x) => x.criadoEm).sort().pop(); return [p, LX.diasEntre((u || p.criadoEm).slice(0, 10), LX.hojeISO())]; }).filter((x) => x[1] >= 45).sort((a, b) => b[1] - a[1]); return l.length ? `${l.length} peça(s) sem vender há 45+ dias (capital parado: ${brl(l.reduce((s, x) => s + x[0].estoque * (x[0].custo || 0), 0))}):` + tabela(l.slice(0, 8).map(([p, d]) => [esc(p.nome), d + ' dias · ' + p.estoque + ' un.'])) + '<br>💡 Sugestão: ofereça para quem compra a mesma categoria, crie um post no Estúdio Social ou faça uma promoção relâmpago.' : 'Nenhuma peça parada há mais de 45 dias. Ótimo giro! ✨'; }
    if (/estoque baix|acaband|repor|reposic|faltando/.test(t)) { const l = LX.produtosAtivos().filter((p) => (p.estoque || 0) <= (p.estoqueMinimo ?? LX.config.regras.estoqueMinimo)); return l.length ? 'Peças para repor:' + tabela(l.slice(0, 10).map((p) => [esc(p.nome), (p.estoque || 0) + ' un.'])) : 'Nenhuma peça abaixo do estoque mínimo.'; }
    if (/valor do estoque|quanto tenho em estoque|estoque vale|capital/.test(t)) { const a = LX.produtosAtivos(); return tabela([['Unidades', a.reduce((s, p) => s + (p.estoque || 0), 0)], ['Valor a custo', brl(a.reduce((s, p) => s + (p.estoque || 0) * (p.custo || 0), 0))], ['Valor a preço de venda', brl(a.reduce((s, p) => s + (p.estoque || 0) * LX.precoAtual(p), 0))]]); }
    if (/melhor(es)? client|client.*(fie|top|melhor|mais compr)|quem mais compr/.test(t)) { const l = LX.db.clientes.map((c) => [c, LX.statsCliente(c.id)]).filter((x) => x[1].pedidos).sort((a, b) => b[1].total - a[1].total).slice(0, 6); return l.length ? 'Clientes que mais compraram (total):' + tabela(l.map(([c, s]) => [esc(c.nome), brl(s.total) + ' · ' + s.pedidos + ' compras'])) : 'Ainda não há compras registradas.'; }
    if (/vendedor|consultor|ranking|equipe/.test(t)) { const o = {}; ps.forEach((p) => { const n = p.vendedoraId ? G.nomeUsuario(p.vendedoraId) : 'Sem consultora (site)'; o[n] = (o[n] || 0) + p.total; }); const l = Object.entries(o).sort((a, b) => b[1] - a[1]); return l.length ? `Ranking ${rot}:` + tabela(l.map(([n, v]) => [esc(n), brl(v)])) : `Sem vendas ${rot}.`; }
    if (/aniversari/.test(t)) { const m = LX.pad(new Date().getMonth() + 1); const l = LX.db.clientes.filter((c) => c.aniversario && c.aniversario.slice(5, 7) === m); return l.length ? 'Aniversariantes do mês 🎂' + tabela(l.map((c) => [esc(c.nome), 'dia ' + c.aniversario.slice(8, 10)])) + '<br>💡 A Central de Ações já deixa a mensagem de parabéns pronta.' : 'Nenhuma cliente com aniversário cadastrado este mês.'; }
    if (/pendent|aguardando|a receber|nao pag/.test(t)) { const l = LX.db.pedidos.filter((p) => p.pagamento.status === 'pendente' && p.status !== 'cancelado'); return l.length ? `${l.length} pedido(s) aguardando pagamento — ${brl(l.reduce((s, p) => s + p.total, 0))}:` + tabela(l.map((p) => ['#' + p.numero + ' ' + esc(p.cliente.nome), brl(p.total)])) : 'Nenhum pedido aguardando pagamento.'; }
    if (/entrega|separar|rota/.test(t) && G.entregasPendentes) { const l = G.entregasPendentes(); return l.length ? `${l.length} entrega(s)/retirada(s) pendente(s):` + tabela(l.slice(0, 10).map((p) => ['#' + p.numero + ' ' + esc(p.cliente.nome), (p.entrega.data ? LX.dataBR(p.entrega.data) + ' ' + (p.entrega.hora || '') : 'sem data') + ' · ' + LX.STATUS_PEDIDO[p.status]])) : 'Nenhuma entrega pendente. ✨'; }
    if (/agenda|visita|compromisso|retirada/.test(t)) { const dia = /amanha/.test(t) ? LX.addDias(LX.hojeISO(), 1) : LX.hojeISO(); const l = LX.db.agenda.filter((e) => e.data === dia && e.status !== 'cancelado').sort((a, b) => a.hora.localeCompare(b.hora)); return l.length ? `Agenda de ${dia === LX.hojeISO() ? 'hoje' : 'amanhã'}:` + tabela(l.map((e) => [esc(e.hora + ' · ' + e.cliente), esc(e.tipo)])) : `Nenhum compromisso ${dia === LX.hojeISO() ? 'hoje' : 'amanhã'}.`; }
    if (/categori/.test(t)) { const o = {}; ps.forEach((p) => p.itens.forEach((i) => (o[i.categoria] = (o[i.categoria] || 0) + i.preco * i.qtd))); const l = Object.entries(o).sort((a, b) => b[1] - a[1]); return l.length ? `Vendas por categoria ${rot}:` + tabela(l.map(([n, v]) => [esc(n), brl(v)])) : 'Sem vendas no período.'; }
    if (/canal|origem|site|online/.test(t)) { const o = {}; ps.forEach((p) => (o[p.origem] = (o[p.origem] || 0) + p.total)); const l = Object.entries(o).sort((a, b) => b[1] - a[1]); return l.length ? `Vendas por canal ${rot}:` + tabela(l.map(([n, v]) => [esc(n), brl(v)])) : 'Sem vendas no período.'; }
    if (/despes|gast|custo fixo|conta/.test(t)) { const o = {}; LX.db.lancamentos.filter((l) => l.tipo === 'despesa' && l.status === 'pago' && l.data >= de && l.data <= ate).forEach((l) => (o[l.categoria] = (o[l.categoria] || 0) + l.valor)); const l = Object.entries(o).sort((a, b) => b[1] - a[1]); return l.length ? `Despesas pagas ${rot} (${brl(l.reduce((s, x) => s + x[1], 0))}):` + tabela(l.map(([n, v]) => [esc(n), brl(v)])) : `Nenhuma despesa paga ${rot}.`; }
    if (/fatur|vend|receita|quanto (eu )?(fiz|entrou)|resultado/.test(t)) { const [ad, aa] = (() => { const n = LX.diasEntre(de, ate) + 1; return [LX.addDias(de, -n), LX.addDias(de, -1)]; })(); const ka = LX.kpis(ad, aa); const v = ka.faturamento ? (k.faturamento - ka.faturamento) / ka.faturamento * 100 : null; return `Faturamento ${rot}: <b>${brl(k.faturamento)}</b> em ${k.pedidos} pedidos pagos (ticket ${brl(k.ticket)}).${v != null ? ` Isso é ${v >= 0 ? '📈 ' + LX.num(v, 0) + '% acima' : '📉 ' + LX.num(-v, 0) + '% abaixo'} do período anterior.` : ''}`; }
    return 'Ainda não sei responder isso 🙈 Tente perguntar sobre faturamento, lucro, mais vendidos, peças paradas, clientes, agenda ou despesas — ou digite <b>ajuda</b>.';
  }
  const SUG_ANALISTA = ['Quanto faturei este mês?', 'Qual o lucro do mês?', 'Peças mais vendidas', 'Peças paradas', 'Projeção do mês', 'Melhores clientes', 'Ranking das consultoras', 'Despesas do mês', 'Agenda de amanhã', 'Entregas pendentes'];
  let historico = [];
  G.registrar('analista', {
    render(el) {
      el.innerHTML = `<div class="grid g-2-1"><div class="card"><div class="linha entre" style="margin-bottom:10px"><h3 style="margin:0">${G.ico('brilho', 17)} Analista IA <span class="ia-tag">dados em tempo real</span></h3><button class="btn btn-g btn-sm" id="anLimpar">Limpar</button></div>
        <div class="chat" id="anChat"></div><form id="anForm" class="linha" style="margin-top:12px;flex-wrap:nowrap"><input class="f" id="anIn" placeholder="Pergunte algo sobre a loja…" style="flex:1"><button class="btn btn-p">Perguntar</button></form>
        <div class="chips" style="margin-top:10px">${SUG_ANALISTA.map((s) => `<label data-s="${esc(s)}">${esc(s)}</label>`).join('')}</div></div>
        <div class="ia-box"><h3 style="font-size:15.5px">Como funciona</h3><p style="color:#c4c7cc;font-size:13.5px;line-height:1.6;margin-top:8px">A analista lê os pedidos, estoque, clientes, agenda e financeiro <b>no momento da pergunta</b> e responde com os números reais da loja. Não inventa dados: se não houver informação, ela avisa.</p><p style="color:#8d9299;font-size:12.5px;line-height:1.5;margin-top:10px">Na versão publicada, um modelo de IA pode reescrever as respostas de forma ainda mais natural e cruzar perguntas complexas — sempre a partir destes mesmos cálculos.</p></div></div>`;
      const chat = $('#anChat');
      const add = (txt, de) => { const d = document.createElement('div'); d.className = 'm ' + de; d.innerHTML = txt; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; };
      if (!historico.length) historico.push(['a', `Oi, ${esc(G.usuario().nome.split(' ')[0])}! Sou a analista da loja. Pergunte sobre vendas, lucro, estoque, clientes ou agenda. 📊`]);
      historico.forEach(([d, t]) => add(t, d));
      const perguntar = (q) => { if (!q.trim()) return; add(esc(q), 'u'); historico.push(['u', esc(q)]); const resp = responder(q); setTimeout(() => { add(resp, 'a'); historico.push(['a', resp]); }, 250); };
      $('#anForm').onsubmit = (e) => { e.preventDefault(); perguntar($('#anIn').value); $('#anIn').value = ''; };
      $$('[data-s]', el).forEach((c) => c.onclick = () => perguntar(c.dataset.s));
      $('#anLimpar').onclick = () => { historico = []; G.recarregar(); };
    }
  });

  /* ======================= ESTÚDIO SOCIAL IA ======================= */
  const MODELOS = { lancamento: 'Lançamento / novidade', destaque: 'Destaque da semana', presente: 'Presente perfeito', promocao: 'Promoção', ultimas: 'Últimas unidades', cuidado: 'Dica de cuidado (sem produto)', data: 'Data comemorativa', frase: 'Frase / inspiração (sem produto)', bastidores: 'Bastidores / novidade chegando' };
  const TONS = { elegante: 'Elegante', romantico: 'Romântico', divertido: 'Divertido', direto: 'Direto e vendedor' };
  const FRASES = ['Brilhar também é uma forma de se cuidar.', 'Pequenos detalhes, grandes histórias.', 'Prata no corpo, luz na alma.', 'Você merece ser o seu próprio presente.', 'Elegância é escolher o que fala de você.', 'Joia boa é aquela que vira memória.', 'O brilho certo para cada capítulo.'];
  const DICAS = [['Guarde cada peça separada', 'Evita riscos e mantém o brilho da prata por mais tempo.'], ['Perfume antes, joia depois', 'Cremes e perfumes aceleram o escurecimento da prata.'], ['Tire antes da piscina', 'O cloro reage com a prata. Proteja suas peças!'], ['Flanela é sua melhor amiga', 'Uma flanela própria devolve o brilho em segundos.'], ['Escureceu? Tem solução', 'É natural e reversível. Fale com a gente que ensinamos a limpar.']];
  function hashtags(p, modelo) {
    const base = (LX.config.social.hashtags || '').split(/\s+/).filter(Boolean);
    const cat = p ? ['#' + LX.norm(p.categoria).replace(/\s+/g, '') + 'deprata', '#' + LX.norm(p.categoria).replace(/\s+/g, '')] : [];
    const extra = { presente: ['#presente', '#presenteperfeito', '#ideiadepresente'], promocao: ['#promocao', '#oferta'], lancamento: ['#lancamento', '#novidade'], cuidado: ['#dicas', '#cuidadoscomaprata'], data: ['#datacomemorativa'], frase: ['#inspiracao'], destaque: ['#destaque', '#lookdodia'], ultimas: ['#ultimasunidades'], bastidores: ['#bastidores', '#emBreve'] }[modelo] || [];
    const oc = p ? (p.ocasioes || []).slice(0, 2).map((o) => '#' + LX.norm(o).replace(/\s+/g, '')) : [];
    return [...new Set(base.concat(cat, extra, oc))].slice(0, 15).join(' ');
  }
  function sugerirConteudo(o) {
    const p = o.produto; const m = marca(); const e = LX.config.social.emojis; const em = (x) => (e ? x : '');
    const nome = p ? p.nome : ''; const preco = p ? brl(LX.precoAtual(p)) : ''; const de = p && LX.precoAtual(p) < p.preco ? brl(p.preco) : '';
    const parc = p ? (() => { const n = Math.min(LX.config.pagamento.parcelasSemJuros, Math.floor(LX.precoAtual(p) / LX.config.pagamento.parcelaMinima)); return n > 1 ? `ou ${n}x de ${brl(LX.precoAtual(p) / n)} sem juros` : ''; })() : '';
    const cta = r([`${em('💌 ')}Peça pelo link da bio ou chame no WhatsApp.`, `${em('🛍️ ')}Garanta a sua pelo link da bio — retirada em ${m.cidade.split(' -')[0]} ou consultora em casa.`, `${em('📲 ')}Comente "QUERO" que te mandamos no direct!`]);
    const det = p ? `${p.material || 'Prata 925'}${p.banho ? ' com banho de ' + p.banho.toLowerCase() : ''}` : 'Prata 925';
    const tom = o.tom; const dt = o.data;
    let titulo = '', sub = '', leg = '';
    switch (o.modelo) {
      case 'lancamento': titulo = r(['Acabou de chegar', 'Novidade na coleção', 'Conheça a nova queridinha']); sub = nome; leg = `${em('✨ ')}${tom === 'divertido' ? 'Pausa tudo: chegou novidade!' : 'Novidade na ' + m.nome + '.'}\n\n${nome} — ${det}, com acabamento impecável${p && p.estilos && p.estilos[0] ? ' e estilo ' + p.estilos[0].toLowerCase() : ''}.\n\n${preco ? `${em('💎 ')}${preco} ${parc}\n` : ''}${em('📜 ')}Com certificado de autenticidade.\n\n${cta}`; break;
      case 'destaque': titulo = r(['Destaque da semana', 'A peça do momento', 'Amor à primeira vista']); sub = nome; leg = `${tom === 'romantico' ? em('🤍 ') + 'Tem peça que a gente olha e já se apaixona.' : em('⭐ ') + 'A peça mais desejada da semana.'}\n\n${nome}: ${p && p.descricao ? p.descricao.split('.')[0] + '.' : det + ' que combina com tudo.'}\n\n${preco ? preco + ' ' + parc + '\n\n' : ''}${cta}`; break;
      case 'presente': titulo = r(['O presente perfeito', 'Presenteie com brilho', 'Para quem você ama']); sub = nome; leg = `${em('🎁 ')}Procurando um presente que emocione de verdade?\n\n${nome} é ${r(['delicado na medida certa', 'daqueles que viram memória', 'aquele mimo que ninguém esquece'])} — e já vai em embalagem especial, com certificado de autenticidade.\n\n${preco ? preco + ' ' + parc + '\n\n' : ''}${em('💡 ')}Não sabe o aro? A Vora, nossa consultora virtual, ajuda você no site.\n\n${cta}`; break;
      case 'promocao': titulo = de ? 'Preço especial' : r(['Oferta relâmpago', 'Condição especial']); sub = nome; leg = `${em('⚡ ')}${tom === 'direto' ? 'Oferta por tempo limitado!' : 'Uma condição especial para você brilhar.'}\n\n${nome}\n${de ? `De ${de} por ${preco}` : preco} ${parc}\n\n${em('⏳ ')}Válido enquanto durar o estoque.\n\n${cta}`; break;
      case 'ultimas': titulo = 'Últimas unidades'; sub = nome; leg = `${em('🔥 ')}Restam poucas!\n\n${nome} está quase esgotando${p ? ` — só ${p.estoque} ${p.estoque > 1 ? 'unidades' : 'unidade'}` : ''}.\n\n${preco ? preco + ' ' + parc + '\n\n' : ''}${cta}`; break;
      case 'cuidado': { const d = r(DICAS); titulo = d[0]; sub = d[1]; leg = `${em('🤍 ')}Dica de cuidado: ${d[0].toLowerCase()}.\n\n${d[1]}\n\nSalve este post para lembrar ${em('📌')} e mande para a amiga que ama prata!\n\nDúvidas? Chama a gente no WhatsApp ${em('💬')}`; break; }
      case 'data': titulo = dt ? dt.nome : 'Data especial'; sub = dt ? dt.mote : 'Presente que dura para sempre'; leg = `${em('💝 ')}${dt ? dt.nome + ' está chegando' + (dt.data ? ' (' + LX.dataBR(dt.data).slice(0, 5) + ')' : '') : 'Uma data especial vem aí'}!\n\n${dt ? dt.mote + '.' : ''} ${nome ? 'Nossa sugestão: ' + nome + (preco ? ' — ' + preco : '') + '.' : 'Escolha com a ajuda da Vora no nosso site.'}\n\n${em('🚗 ')}Peça já e receba com tranquilidade: retirada ou consultora em casa.\n\n${cta}`; break;
      case 'frase': titulo = r(FRASES); sub = m.nome + ' · ' + m.slogan; leg = `${titulo}\n\n${em('✨ ')}Marque alguém que merece brilhar hoje.`; break;
      case 'bastidores': titulo = r(['Vem coisa linda por aí', 'Spoiler da nova coleção', 'Bastidores']); sub = 'Fique de olho nos próximos dias'; leg = `${em('👀 ')}Spoiler: estamos preparando algo especial!\n\nNovas peças em Prata 925 chegando — ative as notificações para ver primeiro.\n\n${em('📲 ')}Fique de olho no nosso perfil.`; break;
    }
    const dia = new Date().getDay();
    const horario = [0, 6].includes(dia) ? 'Sugestão: entre 10h e 12h' : 'Sugestão: 12h ou entre 19h e 21h';
    return { titulo, sub, legenda: leg.trim(), hashtags: hashtags(p, o.modelo), horario: horario + ' — confira os horários do seu público nas estatísticas do Instagram.' };
  }
  function semente(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  const img = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function quebrar(c, txt, max) { const ps = String(txt || '').split(' '); const ls = []; let l = ''; ps.forEach((w) => { const t = l ? l + ' ' + w : w; if (c.measureText(t).width > max && l) { ls.push(l); l = w; } else l = t; }); if (l) ls.push(l); return ls; }
  G.desenharPost = async function (cv, o) {
    const W = 1080, H = o.formato === 'story' ? 1920 : 1080; cv.width = W; cv.height = H; const c = cv.getContext('2d');
    try { await Promise.all([document.fonts.load('italic 500 80px "Cormorant Garamond"'), document.fonts.load('400 30px Jost')]); } catch (e) { /* offline */ }
    const ac = marca().cores.acento;
    const T = { escuro: ['#26262c', '#0b0b0d', '#ffffff', '#b9bdc3', 'escuro'], claro: ['#fdfbfa', '#ece4df', '#1e1b1a', '#6f6762', 'claro'], rose: ['#f3e2dc', '#d8b5aa', '#2a1f1c', '#5d4740', 'claro'] }[o.tema || 'escuro'];
    const g = c.createRadialGradient(W * .7, H * .25, 50, W * .5, H * .5, H * .9); g.addColorStop(0, T[0]); g.addColorStop(1, T[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const rnd = semente((o.titulo || '') + (o.modelo || ''));
    for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * H, rr = rnd() * 2.2 + .4; c.globalAlpha = .15 + rnd() * .5; c.fillStyle = T[4] === 'escuro' ? '#fff' : '#ffffff'; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); if (rr > 2.2) { c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 12, y); c.lineTo(x + 12, y); c.moveTo(x, y - 12); c.lineTo(x, y + 12); c.stroke(); } }
    c.globalAlpha = 1;
    c.strokeStyle = T[4] === 'escuro' ? 'rgba(201,205,211,.35)' : 'rgba(30,27,26,.18)'; c.lineWidth = 2; c.strokeRect(36, 36, W - 72, H - 72);
    const lg = await img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LX.logoSVG('full', T[4])));
    const story = H > W; let y = story ? 120 : 70;
    if (lg) { const lw = story ? 360 : 280; c.drawImage(lg, (W - lw) / 2, y, lw, lw * 120 / 320); y += lw * 120 / 320 + (story ? 50 : 26); }
    const prata = c.createLinearGradient(0, 0, W, H); prata.addColorStop(0, '#ffffff'); prata.addColorStop(.4, '#9aa1aa'); prata.addColorStop(.7, '#eceff2'); prata.addColorStop(1, '#8f969f');
    const p = o.produto;
    if (p && !['cuidado', 'frase'].includes(o.modelo)) {
      const foto = await img(LX.fotoProduto(p)); const fw = story ? 820 : 480, fh = story ? 900 : 480; const fx = (W - fw) / 2; const fy = y;
      c.save(); c.beginPath(); c.moveTo(fx, fy + fh); c.lineTo(fx, fy + fw / 2); c.arc(fx + fw / 2, fy + fw / 2, fw / 2, Math.PI, 0); c.lineTo(fx + fw, fy + fh); c.closePath(); c.clip();
      if (foto) { const s = Math.max(fw / foto.width, fh / foto.height); c.drawImage(foto, fx + (fw - foto.width * s) / 2, fy + (fh - foto.height * s) / 2, foto.width * s, foto.height * s); }
      c.restore();
      c.strokeStyle = T[4] === 'escuro' ? prata : 'rgba(30,27,26,.35)'; c.lineWidth = 4; c.beginPath(); c.moveTo(fx - 14, fy + fh + 14); c.lineTo(fx - 14, fy + fw / 2); c.arc(fx + fw / 2, fy + fw / 2, fw / 2 + 14, Math.PI, 0); c.lineTo(fx + fw + 14, fy + fh + 14); c.stroke();
      const selo = { promocao: LX.precoAtual(p) < p.preco ? `-${Math.round((1 - LX.precoAtual(p) / p.preco) * 100)}%` : 'OFERTA', ultimas: 'ÚLTIMAS', lancamento: 'NOVIDADE', presente: 'PRESENTE', data: (o.data && o.data.nome || '').toUpperCase().slice(0, 16) }[o.modelo];
      if (selo) { c.font = '600 30px Jost, Arial'; const sw = c.measureText(selo).width + 56; c.fillStyle = ac; c.beginPath(); c.roundRect(fx + fw - sw + 10, fy + fh - 70, sw, 60, 30); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(selo, fx + fw - sw / 2 + 10, fy + fh - 29); }
      y = fy + fh + 14 + (story ? 110 : 82);
    } else {
      c.save(); c.translate(W / 2, y + (story ? 260 : 130)); c.scale(story ? 5 : 3.2, story ? 5 : 3.2); c.strokeStyle = T[4] === 'escuro' ? prata : 'rgba(30,27,26,.5)'; c.lineWidth = .8; c.lineJoin = 'round';
      c.beginPath(); [[-10, -11], [10, -11], [18, -1], [0, 21], [-18, -1], [-10, -11]].forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.moveTo(-18, -1); c.lineTo(18, -1); c.moveTo(-6, -11); c.lineTo(-9, -1); c.lineTo(0, 21); c.lineTo(9, -1); c.lineTo(6, -11); c.stroke(); c.restore();
      y += story ? 520 : 290;
    }
    c.textAlign = 'center'; c.fillStyle = T[2];
    const tamT = story ? 96 : (p ? 70 : 84); c.font = `italic 500 ${tamT}px "Cormorant Garamond", Georgia, serif`;
    const lt = quebrar(c, o.titulo, W - 200).slice(0, 3); lt.forEach((l, i) => c.fillText(l, W / 2, y + i * tamT * 1.05)); y += lt.length * tamT * 1.05 + 4;
    if (o.sub) { c.font = `400 ${story ? 40 : 32}px Jost, Arial`; c.fillStyle = T[3]; quebrar(c, o.sub, W - 220).slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, y + 10 + i * 42)); y += 60; }
    if (p && o.mostrarPreco && !['cuidado', 'frase', 'bastidores'].includes(o.modelo)) {
      const txt = brl(LX.precoAtual(p)); c.font = `600 ${story ? 46 : 38}px Jost, Arial`; const pw = c.measureText(txt).width + 70; const py = Math.min(y + 14, H - (story ? 230 : 150));
      c.fillStyle = T[4] === 'escuro' ? '#ffffff' : '#1e1b1a'; c.beginPath(); c.roundRect((W - pw) / 2, py, pw, story ? 80 : 66, 40); c.fill();
      c.fillStyle = T[4] === 'escuro' ? '#0e0e10' : '#ffffff'; c.fillText(txt, W / 2, py + (story ? 54 : 45));
      if (LX.precoAtual(p) < p.preco) { c.font = `400 ${story ? 30 : 26}px Jost, Arial`; c.fillStyle = T[3]; c.fillText('de ' + brl(p.preco), W / 2 + pw / 2 + 90, py + (story ? 52 : 43)); }
    }
    c.font = `500 ${story ? 28 : 22}px Jost, Arial`; c.fillStyle = T[3]; const ig = marca().instagram ? '@' + marca().instagram.replace('@', '') : marca().nome;
    c.fillText(('LINK NA BIO  ◆  ' + ig).toUpperCase().split('').join(String.fromCharCode(8202)), W / 2, H - (story ? 110 : 66));
    return cv;
  };
  let estado = null; let abaSocial = 'criar';
  G.registrar('social', {
    render(el, params) {
      if (!estado || params.prod) estado = { produtoId: params.prod || '', formato: 'feed', modelo: params.prod ? 'destaque' : 'lancamento', tom: LX.config.social.tom || 'elegante', tema: 'escuro', mostrarPreco: true, titulo: '', sub: '', legenda: '', hashtags: '', horario: '', dataIdx: 0 };
      if (params.prod) history.replaceState(null, '', '#/social');
      el.innerHTML = `<div class="ia-box" style="margin-bottom:16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:260px"><span class="ia-tag">${G.ico('brilho', 12)} agente de redes sociais</span><h3 style="font-size:19px;margin-top:8px">Estúdio Social IA</h3><p style="color:#c4c7cc;font-size:13.5px;margin-top:4px">Cria a arte com a identidade da marca, escreve a legenda, escolhe as hashtags e monta o calendário da semana a partir do seu estoque, das datas comemorativas e das peças paradas.</p></div><div class="linha"><button class="btn btn-a" id="soSemana">${G.ico('brilho', 16)} Planejar a próxima semana</button></div></div>
        <div class="tabs">${[['criar', 'Criar post'], ['plano', 'Planejamento'], ['marca', 'Bio, destaques e roteiros']].map(([k, n]) => `<button data-t="${k}" class="${abaSocial === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="soC"></div>`;
      $$('[data-t]', el).forEach((b) => b.onclick = () => { abaSocial = b.dataset.t; G.recarregar(); });
      $('#soSemana').onclick = planejarSemana;
      if (abaSocial === 'criar') abaCriar($('#soC')); else if (abaSocial === 'plano') abaPlano($('#soC')); else abaMarca($('#soC'));
    }
  });
  function abaCriar(el) {
    const ps = LX.produtosAtivos(); const datas = LX.proximasDatas(90);
    el.innerHTML = `<div class="grid" style="grid-template-columns:minmax(280px,380px) 1fr;align-items:start" id="soGrid">
      <div class="card"><div class="grid">
        <div class="campo"><label>Modelo de post</label><select id="sModelo">${G.opts(Object.entries(MODELOS), estado.modelo)}</select></div>
        <div class="campo" id="cProd"><label>Peça</label><select id="sProd">${G.opts(ps.map((p) => [p.id, p.nome + ' · ' + brl(LX.precoAtual(p))]), estado.produtoId, ps.length ? 'Escolha uma peça' : 'Cadastre peças primeiro')}</select></div>
        <div class="campo" id="cData"><label>Data comemorativa</label><select id="sData">${G.opts(datas.map((d, i) => [i, d.nome + ' · ' + LX.dataBR(d.data)]), estado.dataIdx)}</select></div>
        <div class="fg"><div class="campo"><label>Formato</label><select id="sFormato">${G.opts([['feed', 'Feed (1:1)'], ['story', 'Story / Reels (9:16)']], estado.formato)}</select></div><div class="campo"><label>Visual</label><select id="sTema">${G.opts([['escuro', 'Noite (preto e prata)'], ['claro', 'Pérola (claro)'], ['rose', 'Rosé']], estado.tema)}</select></div></div>
        <div class="campo"><label>Tom da legenda</label><select id="sTom">${G.opts(Object.entries(TONS), estado.tom)}</select></div>
        <label class="check"><input type="checkbox" id="sPreco" ${estado.mostrarPreco ? 'checked' : ''}> Mostrar preço na arte</label>
        <button class="btn btn-a" id="sGerar" style="height:44px">${G.ico('brilho', 16)} Gerar com IA</button>
        <div class="campo"><label>Título da arte</label><input id="sTit" value="${esc(estado.titulo)}"></div><div class="campo"><label>Subtítulo</label><input id="sSub" value="${esc(estado.sub)}"></div>
        <button class="btn btn-s" id="sAtual">Atualizar arte</button></div></div>
      <div class="card"><div class="grid" style="grid-template-columns:minmax(220px,1fr) minmax(240px,1fr);align-items:start">
        <div><canvas id="sCanvas" style="width:100%;border-radius:10px;box-shadow:0 10px 30px -12px rgba(0,0,0,.4);background:#111"></canvas><div class="linha" style="margin-top:10px"><button class="btn btn-p btn-sm" id="sBaixar">${G.ico('baixar', 14)} Baixar imagem</button><button class="btn btn-s btn-sm" id="sVar">Outra variação</button></div></div>
        <div class="grid"><div class="campo"><label>Legenda</label><textarea id="sLeg" rows="11">${esc(estado.legenda)}</textarea></div><div class="campo"><label>Hashtags</label><textarea id="sHash" rows="3">${esc(estado.hashtags)}</textarea></div><p style="font-size:12.5px;color:var(--suave)" id="sHor">${esc(estado.horario)}</p>
          <div class="linha"><button class="btn btn-s btn-sm" id="sCopiar">${G.ico('copiar', 14)} Copiar legenda + hashtags</button><button class="btn btn-a btn-sm" id="sSalvar">Salvar no planejamento</button></div></div></div></div></div>`;
    if (innerWidth < 1100) $('#soGrid').style.gridTemplateColumns = '1fr';
    const ler = () => { estado.modelo = $('#sModelo').value; estado.produtoId = $('#sProd').value; estado.formato = $('#sFormato').value; estado.tema = $('#sTema').value; estado.tom = $('#sTom').value; estado.mostrarPreco = $('#sPreco').checked; estado.dataIdx = Number($('#sData').value) || 0; estado.titulo = $('#sTit').value; estado.sub = $('#sSub').value; estado.legenda = $('#sLeg').value; estado.hashtags = $('#sHash').value; };
    const vis = () => { const semProd = ['cuidado', 'frase', 'bastidores'].includes($('#sModelo').value); $('#cProd').style.display = semProd ? 'none' : ''; $('#cData').style.display = $('#sModelo').value === 'data' ? '' : 'none'; };
    const desenhar = () => G.desenharPost($('#sCanvas'), { ...estado, produto: LX.achar('produtos', estado.produtoId), data: datas[estado.dataIdx] });
    const gerar = () => { ler(); const p = LX.achar('produtos', estado.produtoId); if (!p && !['cuidado', 'frase', 'bastidores', 'data'].includes(estado.modelo)) return G.toast('Escolha uma peça para este modelo', 'er'); const s = sugerirConteudo({ ...estado, produto: p, data: datas[estado.dataIdx] }); Object.assign(estado, s, { sub: s.sub }); $('#sTit').value = s.titulo; $('#sSub').value = s.sub; $('#sLeg').value = s.legenda; $('#sHash').value = s.hashtags; $('#sHor').textContent = s.horario; desenhar(); };
    $('#sModelo').onchange = () => { vis(); }; vis();
    $('#sGerar').onclick = gerar; $('#sVar').onclick = gerar;
    $('#sAtual').onclick = () => { ler(); desenhar(); };
    ['sFormato', 'sTema', 'sPreco', 'sProd', 'sData'].forEach((i) => ($('#' + i).onchange = () => { ler(); desenhar(); }));
    $('#sBaixar').onclick = () => { ler(); G.baixar(`post-${estado.modelo}-${Date.now()}.png`, $('#sCanvas').toDataURL('image/png')); };
    $('#sCopiar').onclick = () => { ler(); G.copiar(estado.legenda + '\n\n' + estado.hashtags); };
    $('#sSalvar').onclick = () => { ler(); if (!estado.titulo) return G.toast('Gere o conteúdo primeiro', 'er'); LX.inserir('posts', { modelo: estado.modelo, formato: estado.formato, tema: estado.tema, tom: estado.tom, produtoId: estado.produtoId, titulo: estado.titulo, sub: estado.sub, legenda: estado.legenda, hashtags: estado.hashtags, mostrarPreco: estado.mostrarPreco, dataCom: datas[estado.dataIdx] || null, data: LX.addDias(LX.hojeISO(), 1), status: 'ideia' }); G.toast('Post salvo no planejamento'); };
    if (estado.titulo) desenhar(); else if (estado.produtoId || ['cuidado', 'frase'].includes(estado.modelo) || !ps.length) { if (!ps.length && !['cuidado', 'frase', 'bastidores', 'data'].includes(estado.modelo)) { $('#sModelo').value = 'bastidores'; vis(); } gerar(); } else desenhar();
  }
  function planejarSemana() {
    const ps = LX.produtosAtivos().filter((p) => p.estoque > 0); const datas = LX.proximasDatas(21);
    const parado = ps.map((p) => [p, LX.db.pedidos.filter((x) => x.itens.some((i) => i.produtoId === p.id)).length]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const pick = (f) => ps.filter(f)[0] || ps[Math.floor(Math.random() * Math.max(1, ps.length))];
    const seg = (() => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return LX.hojeISO(d); })();
    const plano = [
      { modelo: 'cuidado', formato: 'feed', tema: 'claro' },
      { modelo: 'destaque', formato: 'feed', tema: 'escuro', produto: pick((p) => p.destaque) },
      { modelo: ps.length ? 'presente' : 'bastidores', formato: 'story', tema: 'rose', produto: pick((p) => (p.ocasioes || []).includes('Presente')) },
      { modelo: ps.length ? 'lancamento' : 'frase', formato: 'feed', tema: 'escuro', produto: pick((p) => p.novidade) },
      { modelo: ps.length ? (parado[0] && LX.precoAtual(parado[0]) < parado[0].preco ? 'promocao' : 'ultimas') : 'bastidores', formato: 'story', tema: 'escuro', produto: parado[0] },
      { modelo: 'frase', formato: 'story', tema: 'rose' },
      { modelo: ps.length ? 'destaque' : 'frase', formato: 'feed', tema: 'claro', produto: parado[1] || pick(() => true) }
    ];
    if (datas.length) plano[3] = { modelo: 'data', formato: 'feed', tema: 'rose', produto: pick((p) => (p.ocasioes || []).includes('Presente')), data: datas[0] };
    const tom = LX.config.social.tom || 'elegante';
    plano.forEach((x, i) => { const p = ['cuidado', 'frase', 'bastidores'].includes(x.modelo) ? null : x.produto; const s = sugerirConteudo({ modelo: x.modelo, produto: p, tom, data: x.data }); LX.db.posts.push({ id: LX.uid('po_'), criadoEm: LX.agoraISO(), modelo: x.modelo, formato: x.formato, tema: x.tema, tom, produtoId: p ? p.id : '', titulo: s.titulo, sub: s.sub, legenda: s.legenda, hashtags: s.hashtags, mostrarPreco: true, dataCom: x.data || null, data: LX.addDias(seg, i), status: 'ideia', ia: true }); });
    LX.auditar('Estúdio Social: semana planejada', LX.dataBR(seg)); LX.salvar();
    abaSocial = 'plano'; G.toast('7 posts criados para a semana de ' + LX.dataBR(seg)); G.recarregar();
  }
  const COLS = [['ideia', 'Ideias'], ['aprovado', 'Aprovados'], ['agendado', 'Agendados'], ['publicado', 'Publicados']];
  function abaPlano(el) {
    const posts = LX.db.posts.slice().sort((a, b) => (a.data || '').localeCompare(b.data || ''));
    el.innerHTML = posts.length ? `<div class="kanban">${COLS.map(([k, n]) => { const l = posts.filter((p) => p.status === k); return `<div class="colk"><h4>${n}<span>${l.length}</span></h4>${l.map((p) => `<div class="pk" data-id="${p.id}"><canvas data-mini="${p.id}" width="46" height="46" style="width:46px;height:46px;border-radius:6px;flex:none;background:#111"></canvas><div style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.titulo)}</b><small style="color:var(--suave)">${LX.DIAS_SEMANA[new Date(p.data + 'T12:00:00').getDay()].slice(0, 3)} ${LX.dataBR(p.data).slice(0, 5)} · ${p.formato === 'story' ? 'Story' : 'Feed'}</small></div></div>`).join('')}</div>`; }).join('')}</div><p style="font-size:12.5px;color:var(--suave);margin-top:10px">Na versão publicada, os posts “Agendados” podem ser publicados automaticamente no Instagram (conta Business conectada pela API oficial da Meta).</p>`
      : G.vazio('Nenhum post planejado', '<br><small>Clique em “Planejar a próxima semana” e a IA monta 7 posts com arte e legenda.</small>', 'social');
    $$('[data-mini]', el).forEach(async (cv) => { const p = LX.achar('posts', cv.dataset.mini); const big = document.createElement('canvas'); await G.desenharPost(big, { ...p, formato: 'feed', produto: LX.achar('produtos', p.produtoId), data: p.dataCom }); cv.getContext('2d').drawImage(big, 0, 0, 46, 46); });
    $$('.pk', el).forEach((x) => x.onclick = () => abrirPost(x.dataset.id));
  }
  function abrirPost(id) {
    const p = LX.achar('posts', id);
    G.modal({ titulo: 'Post · ' + esc(MODELOS[p.modelo] || ''), tam: 'g', html: `<div class="grid g2" style="align-items:start"><div><canvas id="pCv" style="width:100%;border-radius:10px;background:#111"></canvas></div><div class="grid"><div class="fg"><div class="campo"><label>Data planejada</label><input type="date" name="data" value="${p.data}"></div><div class="campo"><label>Situação</label><select name="status">${G.opts(COLS, p.status)}</select></div></div><div class="campo"><label>Título da arte</label><input name="titulo" value="${esc(p.titulo)}"></div><div class="campo"><label>Legenda</label><textarea name="legenda" rows="9">${esc(p.legenda)}</textarea></div><div class="campo"><label>Hashtags</label><textarea name="hashtags" rows="3">${esc(p.hashtags)}</textarea></div><div class="linha"><button class="btn btn-s btn-sm" id="pBx">${G.ico('baixar', 14)} Baixar imagem</button><button class="btn btn-s btn-sm" id="pCp">${G.ico('copiar', 14)} Copiar legenda</button></div></div></div>`,
      botoes: [{ txt: 'Excluir', cls: 'btn-e', fn: () => { LX.remover('posts', id); G.recarregar(); } }, { txt: 'Fechar' }, { txt: 'Salvar', cls: 'btn-p', fn: (j) => { LX.atualizar('posts', id, G.lerForm(j)); G.toast('Post atualizado'); G.recarregar(); } }],
      aoAbrir: (j) => { const desenha = () => G.desenharPost($('#pCv', j), { ...p, titulo: $('[name=titulo]', j).value, produto: LX.achar('produtos', p.produtoId), data: p.dataCom }); desenha(); $('[name=titulo]', j).onchange = desenha; $('#pBx', j).onclick = () => G.baixar('post.png', $('#pCv', j).toDataURL('image/png')); $('#pCp', j).onclick = () => G.copiar($('[name=legenda]', j).value + '\n\n' + $('[name=hashtags]', j).value); } });
  }
  function abaMarca(el) {
    const m = marca(); const ig = m.instagram ? '@' + m.instagram.replace('@', '') : '@' + LX.norm(m.nome);
    const cidade = m.cidade.split(' -')[0];
    const bios = [`💎 Pratas e semijoias com certificado\n📍 ${cidade} · retirada ou consultora em casa\n🎁 Presentes que viram memória\n👇 Peça pelo site`, `${m.frase} ✨\nPrata 925 legítima · garantia e certificado\n🚗 Consultora em casa em ${cidade}\n💬 Fale com a Vora no link`, `Prata que conta a sua história 🤍\n📜 Certificado de autenticidade\n💳 Pix e cartão em até ${LX.config.pagamento.parcelasSemJuros}x\n📍 ${cidade} | Loja no link`];
    const destaques = [['💎', 'Coleção'], ['🎁', 'Presentes'], ['💍', 'Medir aro'], ['🚗', 'Em casa'], ['📜', 'Certificado'], ['🤍', 'Cuidados'], ['💬', 'Clientes']];
    const roteiros = [['Unboxing do presente', ['0–3s: close na caixinha fechada + texto "o presente que ela vai amar"', '3–8s: mãos abrindo, revelando a peça com brilho', '8–14s: peça no corpo, luz natural', '14–18s: certificado na tela + "com certificado de autenticidade"', 'Final: logo + "Peça pelo link da bio"']], ['3 formas de usar', ['0–2s: "1 colar, 3 looks" na tela', '2–7s: look dia a dia', '7–12s: look trabalho', '12–17s: look festa', 'Final: preço + "consultora leva até você"']], ['Mito ou verdade: prata escurece?', ['0–3s: pergunta na tela', '3–10s: explica que é natural e reversível', '10–16s: mostra limpeza com flanela, antes e depois', 'Final: "salve para lembrar" + logo']]];
    const respostas = [['"Qual o valor?"', 'Oi! Te mandei todos os detalhes no direct 💌'], ['"Tem aro X?"', 'Temos sim! Chama no direct que confirmo o seu aro 💍 Se não souber, tem medidor no nosso site.'], ['"É prata mesmo?"', 'Prata 925 legítima, com certificado digital de autenticidade em cada peça 📜'], ['"Entrega em X?"', `Atendemos ${cidade} com retirada ou consultora em casa 🚗 Chama no direct!`]];
    el.innerHTML = `<div class="grid g2"><div class="card"><h3>Opções de bio <small>até 150 caracteres</small></h3>${bios.map((b) => `<div style="background:var(--fundo);border-radius:10px;padding:12px;margin-bottom:10px;white-space:pre-line;font-size:13.5px;position:relative">${esc(b)}<button class="btn btn-sm btn-s" style="position:absolute;top:8px;right:8px" data-cp="${esc(b)}">Copiar</button><br><small style="color:var(--suave)">${b.length} caracteres</small></div>`).join('')}<p style="font-size:12.5px;color:var(--suave)">Nome de usuário sugerido: <b>${esc(ig)}</b></p></div>
      <div class="card"><h3>Destaques do perfil</h3><div class="linha" style="gap:14px">${destaques.map(([e, n]) => `<div style="text-align:center"><div style="width:62px;height:62px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2e2e34,#0e0e10);display:grid;place-items:center;font-size:24px;border:2px solid ${marca().cores.acento}">${e}</div><small>${n}</small></div>`).join('')}</div>
        <h3 style="margin-top:20px">Linha editorial sugerida</h3>${G.barrasH([{ rotulo: 'Produto / vitrine', valor: 40 }, { rotulo: 'Presentes e datas', valor: 20 }, { rotulo: 'Dicas e cuidados', valor: 15 }, { rotulo: 'Bastidores / marca', valor: 15 }, { rotulo: 'Clientes (com autorização)', valor: 10 }], (v) => v + '%')}</div>
      <div class="card"><h3>Roteiros de Reels</h3>${roteiros.map(([t, ss]) => `<div style="margin-bottom:14px"><b>🎬 ${t}</b><ol style="margin:6px 0 0 18px;font-size:13.5px;line-height:1.6;color:#41454b">${ss.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`).join('')}</div>
      <div class="card"><h3>Respostas prontas para comentários</h3>${respostas.map(([q, a]) => `<div class="lista-it"><div class="tx"><small>${esc(q)}</small><b style="white-space:normal;font-weight:400">${esc(a)}</b></div><button class="btn btn-sm btn-s" data-cp="${esc(a)}">Copiar</button></div>`).join('')}<p style="font-size:12.5px;color:var(--suave);margin-top:10px">Dica: mantenha o tom da marca — gentil, elegante e rápido.</p></div></div>`;
    $$('[data-cp]', el).forEach((b) => b.onclick = () => G.copiar(b.dataset.cp));
  }

  /* ======================= CENTRAL DE AÇÕES ======================= */
  const feito = () => (LX.db.acoesFeitas = LX.db.acoesFeitas || {});
  function lista() {
    const a = []; const h = LX.hojeISO(); const m = marca(); const n1 = (s) => String(s || '').split(' ')[0];
    const add = (o) => { if (!feito()[o.chave]) a.push(o); };
    G.meus(LX.db.pedidos).forEach((p) => {
      if (p.status === 'cancelado') return;
      if (p.pagamento.status === 'pendente' && p.origem === 'site' && Date.now() - new Date(p.criadoEm) > 30 * 60000) add({ chave: 'pix:' + p.id, pri: 1, ic: '⏳', titulo: `Lembrar pagamento do pedido #${p.numero}`, sub: `${p.cliente.nome} · ${brl(p.total)} · reservado há ${Math.round((Date.now() - new Date(p.criadoEm)) / 36e5)}h`, wa: p.cliente.whatsapp && LX.waLink(p.cliente.whatsapp, `Oi, ${n1(p.cliente.nome)}! Aqui é da ${m.nome} ✨ Suas peças do pedido #${p.numero} estão reservadas. Ficou alguma dúvida no pagamento? Posso te ajudar!`), ir: '#/pedidos?id=' + p.id });
      if (p.pagamento.status === 'aprovado' && ['confirmado', 'agendado'].includes(p.status) && p.entrega.data && p.entrega.data <= LX.addDias(h, 1)) add({ chave: 'sep:' + p.id, pri: 1, ic: '🛍️', titulo: `Separar pedido #${p.numero}`, sub: `${p.entrega.tipo === 'visita' ? 'Visita' : 'Retirada'} ${p.entrega.data === h ? 'hoje' : 'amanhã'} às ${p.entrega.hora} · ${p.cliente.nome}`, ir: '#/pedidos?id=' + p.id });
      if (p.status === 'entregue' && p.pagamento.status === 'aprovado') { const d = LX.diasEntre((p.entregueEm || p.criadoEm).slice(0, 10), h); if (d >= 5 && d <= 15) add({ chave: 'pos:' + p.id, pri: 3, ic: '💌', titulo: `Pós-venda: ${p.cliente.nome}`, sub: `Recebeu há ${d} dias · pedir opinião e enviar dica de cuidado`, wa: p.cliente.whatsapp && LX.waLink(p.cliente.whatsapp, `Oi, ${n1(p.cliente.nome)}! Tudo bem? 💎 Passando para saber se você está amando suas peças da ${m.nome}! Uma dica: guarde cada uma separada e longe de perfume para o brilho durar muito mais ✨ Se puder, conta pra gente o que achou?`) }); }
    });
    G.meus(LX.db.agenda).forEach((e) => {
      if (e.status === 'agendado' && e.data === LX.addDias(h, 1)) add({ chave: 'conf:' + e.id, pri: 2, ic: '📅', titulo: `Confirmar ${e.tipo === 'retirada' ? 'retirada' : 'visita'} de amanhã`, sub: `${e.cliente} · ${e.hora}${e.bairro ? ' · ' + e.bairro : ''}`, wa: e.whatsapp && LX.waLink(e.whatsapp, `Oi, ${n1(e.cliente)}! Aqui é da ${m.nome} ✨ Passando para confirmar ${e.tipo === 'retirada' ? 'sua retirada' : 'nossa visita'} amanhã às ${e.hora}. Podemos manter?`) });
      if (e.status === 'solicitado') add({ chave: 'sol:' + e.id, pri: 1, ic: '📥', titulo: 'Definir horário de visita solicitada', sub: `${e.cliente} · pediu pelo site`, ir: '#/agenda', wa: e.whatsapp && LX.waLink(e.whatsapp, `Oi, ${n1(e.cliente)}! Recebemos seu pedido de visita da consultora ${m.nome} 💎 Qual o melhor dia e horário para você?`) });
    });
    // clientes esperando uma peça que voltou ao estoque
    (LX.db.avisos || []).filter((v) => v.status === 'aguardando').forEach((v) => { const p = LX.achar('produtos', v.produtoId); if (!p || !(p.estoque > 0) || p.ativo === false) return; add({ chave: 'avise:' + v.id, pri: 1, ic: '💌', titulo: `${v.nome} pediu para ser avisada: "${p.nome}" chegou!`, sub: `Estoque ${p.estoque} · pediu em ${LX.dataBR(v.criadoEm)}`, ir: '#/produtos', wa: v.whatsapp && LX.waLink(v.whatsapp, `Oi, ${n1(v.nome)}! ✨ Você pediu para avisarmos: "${p.nome}" chegou na ${marca().nome}! Quer que eu separe a sua? ${location.origin}/?p=${p.id}`) }); });
    if (G.verTudo()) {
      const em7 = Array.from({ length: 8 }, (_, i) => LX.addDias(h, i).slice(5));
      LX.db.clientes.filter((c) => c.aniversario && em7.includes(c.aniversario.slice(5)) && c.whatsapp).forEach((c) => { const cup = LX.db.cupons.find((x) => x.ativo !== false && (!x.validade || x.validade >= h)); add({ chave: 'niver:' + c.id + ':' + h.slice(0, 4), pri: 2, ic: '🎂', titulo: `Aniversário de ${c.nome}`, sub: c.aniversario.slice(5) === h.slice(5) ? 'é hoje!' : 'dia ' + LX.dataBR(c.aniversario).slice(0, 5), wa: LX.waLink(c.whatsapp, `Feliz aniversário, ${n1(c.nome)}! 🎂✨ A ${m.nome} deseja um ano cheio de brilho.${cup ? ` Para comemorar, use o cupom ${cup.codigo} no nosso site 💎` : ' Temos um mimo especial para você este mês 💎'}`) }); });
      LX.db.clientes.forEach((c) => { const s = LX.statsCliente(c.id); if (s.pedidos && c.whatsapp && c.consentimento && LX.diasEntre(s.ultima.slice(0, 10), h) >= 60) add({ chave: 'reat:' + c.id + ':' + h.slice(0, 7), pri: 3, ic: '🔁', titulo: `Reativar ${c.nome}`, sub: `Sem comprar há ${LX.diasEntre(s.ultima.slice(0, 10), h)} dias · já gastou ${brl(s.total)}`, wa: LX.waLink(c.whatsapp, `Oi, ${n1(c.nome)}! Saudade de você por aqui 🤍 Chegaram peças novas na ${m.nome} que têm a sua cara. Quer que eu te mostre ou que a consultora leve até você?`) }); });
      const vend = {}; LX.pedidosPagos(LX.addDias(h, -60)).forEach((p) => p.itens.forEach((i) => (vend[i.produtoId] = (vend[i.produtoId] || 0) + i.qtd)));
      LX.produtosAtivos().filter((p) => (p.estoque || 0) <= (p.estoqueMinimo ?? LX.config.regras.estoqueMinimo) && vend[p.id] >= 2).forEach((p) => add({ chave: 'rep:' + p.id + ':' + h, pri: 2, ic: '📦', titulo: `Repor ${p.nome}`, sub: `Saldo ${p.estoque || 0} · vendeu ${vend[p.id]} nos últimos 60 dias`, ir: '#/estoque' }));
      LX.produtosAtivos().filter((p) => p.estoque > 0 && !vend[p.id] && LX.diasEntre(p.criadoEm.slice(0, 10), h) >= 45).slice(0, 3).forEach((p) => add({ chave: 'imp:' + p.id + ':' + h.slice(0, 7), pri: 3, ic: '📸', titulo: `Impulsionar ${p.nome}`, sub: 'Sem vendas há 45+ dias · criar post ou promoção', ir: '#/social?prod=' + p.id }));
      LX.proximasDatas(21).slice(0, 1).forEach((d) => add({ chave: 'data:' + d.data, pri: 2, ic: '💝', titulo: `Preparar campanha: ${d.nome}`, sub: `${LX.dataBR(d.data)} · faltam ${LX.diasEntre(h, d.data)} dias`, ir: '#/social' }));
      LX.db.lancamentos.filter((l) => l.status === 'pendente' && l.tipo === 'despesa' && (l.vencimento || l.data) <= LX.addDias(h, 3)).forEach((l) => add({ chave: 'pag:' + l.id, pri: 1, ic: '💸', titulo: `Pagar: ${l.descricao}`, sub: `${brl(l.valor)} · ${(l.vencimento || l.data) < h ? 'VENCIDA' : 'vence ' + LX.dataBR(l.vencimento || l.data)}`, ir: '#/financeiro' }));
      LX.db.leads.filter((l) => /Vora/.test(l.origem) && l.whatsapp).slice(-10).forEach((l) => add({ chave: 'lead:' + l.id, pri: 1, ic: '💬', titulo: `Retornar contato: ${l.nome}`, sub: l.origem, wa: LX.waLink(l.whatsapp, `Oi, ${n1(l.nome)}! Aqui é da ${m.nome} 💎 Você falou com a Vora no nosso site — como posso te ajudar?`) }));
    }
    return a.sort((x, y) => x.pri - y.pri);
  }
  G.registrar('acoes', {
    lista, contar: () => lista().length,
    render(el) {
      const l = lista(); const pr = { 1: ['Urgente', 'er'], 2: ['Hoje', 'al'], 3: ['Oportunidade', 'in'] };
      el.innerHTML = `<div class="ia-box" style="margin-bottom:16px"><span class="ia-tag">${G.ico('acoes', 12)} agente de relacionamento</span><h3 style="font-size:18px;margin-top:8px">${l.length ? l.length + ' ações sugeridas para hoje' : 'Tudo em dia! ✨'}</h3><p style="color:#c4c7cc;font-size:13.5px;margin-top:4px">A IA cruza pedidos, agenda, clientes, estoque e financeiro e deixa cada mensagem pronta. Um clique abre o WhatsApp com o texto — você só revisa e envia.</p></div>
        <div class="grid g2">${l.map((x) => `<div class="acao"><div class="ic">${x.ic}</div><div class="tx"><div class="linha" style="gap:8px;margin-bottom:2px"><b>${esc(x.titulo)}</b>${G.st(pr[x.pri][0], pr[x.pri][1])}</div><small>${esc(x.sub)}</small><div class="linha" style="margin-top:10px;gap:6px">${x.wa ? `<a class="btn btn-sm btn-ok" target="_blank" rel="noopener" href="${x.wa}" data-ok="${esc(x.chave)}">${G.ico('wa', 14)} Enviar mensagem</a>` : ''}${x.ir ? `<a class="btn btn-sm btn-s" href="${x.ir}">Abrir</a>` : ''}<button class="btn btn-sm btn-g" data-feito="${esc(x.chave)}">✓ Feito</button></div></div></div>`).join('')}</div>${l.length ? '' : G.vazio('Nenhuma ação pendente', '<br><small>Conforme pedidos, visitas e clientes chegarem, as ações aparecem aqui.</small>', 'acoes')}`;
      const marcar = (k) => { feito()[k] = LX.agoraISO(); if (k.startsWith('avise:')) { const v = (LX.db.avisos || []).find((x) => x.id === k.slice(6)); if (v) { v.status = 'avisado'; v.avisadoEm = LX.agoraISO(); } } LX.salvar(); };
      $$('[data-feito]', el).forEach((b) => b.onclick = () => { marcar(b.dataset.feito); G.toast('Ação concluída'); G.recarregar(); });
      $$('[data-ok]', el).forEach((b) => b.addEventListener('click', () => { marcar(b.dataset.ok); setTimeout(() => G.recarregar(), 600); }));
    }
  });

  /* ======================= CONVERSAS DA VORA ======================= */
  G.registrar('conversas', {
    render(el) {
      const cs = LX.db.conversas; const ints = {}; cs.forEach((c) => (c.intencoes || []).forEach((i) => { const k = i.split(':')[0]; ints[k] = (ints[k] || 0) + 1; }));
      const naoEnt = []; cs.forEach((c) => c.mensagens.forEach((m, i) => { const prox = c.mensagens[i + 1]; if (m.de === 'cliente' && prox && /ainda não sei responder/.test(prox.txt)) naoEnt.push(m.txt); }));
      const nomes = { presente: 'Presente', 'pra mim': 'Para si mesma', aro: 'Tamanho do aro', pagamento: 'Pagamento', entrega: 'Entrega / visita', cuidados: 'Cuidados', autenticidade: 'Autenticidade', garantia: 'Garantia', humano: 'Falar com atendente', busca: 'Busca de peça', 'nao entendeu': 'Não entendeu' };
      el.innerHTML = `<div class="grid g4" style="margin-bottom:16px">${G.kpi('Conversas', cs.length, 'na vitrine', 'conversas', true)}${G.kpi('Mensagens', cs.reduce((s, c) => s + c.mensagens.length, 0), '', 'conversas')}${G.kpi('Contatos captados', LX.db.leads.length, 'pela Vora', 'clientes')}${G.kpi('Peças sugeridas', cs.reduce((s, c) => s + (c.produtos || []).length, 0), 'recomendações da Vora', 'produtos')}</div>
        <div class="grid g3" style="margin-bottom:16px"><div class="card"><h3>O que as clientes mais perguntam</h3>${G.barrasH(Object.entries(ints).map(([k, v]) => ({ rotulo: nomes[k] || k, valor: v })).sort((a, b) => b.valor - a.valor), (v) => v + 'x')}</div>
          <div class="card"><h3>Perguntas que a Vora não soube <small>ensine a equipe ou ajuste o site</small></h3>${naoEnt.length ? naoEnt.slice(-8).reverse().map((t) => `<p style="font-size:13.5px;padding:6px 0;border-bottom:1px solid #F0F1F3">“${esc(t)}”</p>`).join('') : '<p style="color:var(--suave);font-size:13px">Nenhuma até agora 🎉</p>'}</div>
          <div class="card"><h3>Contatos captados</h3>${LX.db.leads.length ? LX.db.leads.slice(-8).reverse().map((l) => `<div class="lista-it"><div class="tx"><b>${esc(l.nome)}</b><small>${esc(l.origem)} · ${LX.dataBR(l.criadoEm)}</small></div>${l.whatsapp ? `<a class="btn btn-sm btn-ok" target="_blank" rel="noopener" href="${LX.waLink(l.whatsapp, 'Oi, ' + l.nome.split(' ')[0] + '! Aqui é da ' + marca().nome + ' 💎')}">${G.ico('wa', 14)}</a>` : ''}${G.usuario().papel === 'dona' ? `<button class="btn btn-sm btn-g" data-dlead="${l.id}" title="Excluir contato">✕</button>` : ''}</div>`).join('') : '<p style="color:var(--suave);font-size:13px">Nenhum contato ainda.</p>'}</div></div>
        ${cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Início</th><th>Cliente</th><th>Mensagens</th><th>Interesses</th><th>Peças sugeridas</th></tr></thead><tbody>${cs.slice(0, 100).map((c) => `<tr class="clic" data-id="${c.id}"><td>${LX.dataHoraBR(c.criadoEm)}</td><td>${esc((c.cliente && c.cliente.nome) || 'Visitante')}</td><td>${c.mensagens.length}</td><td>${(c.intencoes || []).map((i) => G.st(nomes[i.split(':')[0]] || i, 'ne')).join(' ')}</td><td><small>${esc((c.produtos || []).slice(0, 3).join(', '))}</small></td></tr>`).join('')}</tbody></table></div>` : G.vazio('Nenhuma conversa ainda', '<br><small>Quando as clientes falarem com a Vora na vitrine, tudo aparece aqui.</small>', 'conversas')}`;
      $$('[data-id]', el).forEach((tr) => tr.onclick = () => { const c = LX.db.conversas.find((x) => x.id === tr.dataset.id); G.modal({ titulo: 'Conversa · ' + LX.dataHoraBR(c.criadoEm), html: `<div class="chat">${c.mensagens.map((m) => `<div class="m ${m.de === 'cliente' ? 'u' : 'a'}">${esc(m.txt)}<br><small style="opacity:.6;font-size:11px">${LX.dataHoraBR(m.ts)}</small></div>`).join('')}</div>`, botoes: [G.usuario().papel === 'dona' ? { txt: 'Excluir conversa', cls: 'btn-e', fn: async () => { if (!(await G.confirmar('Excluir esta conversa?', 'Excluir', true))) return false; try { if (G.nuvem()) await Nuvem.apagar('conversas', c.id); else { LX.db.conversas = LX.db.conversas.filter((x) => x.id !== c.id); LX.salvar(); } LX.auditar('Conversa excluída', LX.dataHoraBR(c.criadoEm)); LX.salvar(); G.recarregar(); } catch (e) { G.toast(e.message, 'er'); } } } : null, { txt: 'Fechar' }].filter(Boolean) }); });
      $$('[data-dlead]', el).forEach((b) => b.onclick = async () => { if (!(await G.confirmar('Excluir este contato?', 'Excluir', true))) return; LX.remover('leads', b.dataset.dlead); LX.auditar('Contato excluído', ''); G.recarregar(); });
    }
  });
})();
