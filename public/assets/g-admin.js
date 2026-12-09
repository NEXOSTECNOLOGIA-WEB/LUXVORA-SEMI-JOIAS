/* =========================================================================
   LUXVORA Gestão — Administração: usuários, configurações, auditoria
   ========================================================================= */
(function () {
  'use strict';
  const { $, $$, esc, brl } = G;

  /* ======================= USUÁRIOS ======================= */
  const senhaTemp = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 8; i++) s += c[Math.floor(Math.random() * c.length)]; return s.slice(0, 6) + Math.floor(10 + Math.random() * 89); };
  G.registrar('usuarios', {
    render(el) {
      const us = LX.db.usuarios; const acesso = (u) => { const a = LX.db.auditoria.find((x) => x.acao === 'Entrou no sistema' && x.detalhe === u.nome); return a ? LX.dataHoraBR(a.ts) : '—'; };
      el.innerHTML = `<div class="linha entre" style="margin-bottom:14px"><p style="color:var(--suave)">Cada pessoa tem login próprio e enxerga só as telas liberadas. Consultoras sem “ver toda a equipe” veem apenas as próprias vendas, entregas e agenda.</p><button class="btn btn-a" id="uNovo">${G.ico('mais', 16)} Novo usuário</button></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nome</th><th>Usuário</th><th>Papel</th><th>Telas</th><th class="num">Comissão</th><th>Último acesso</th><th>Situação</th></tr></thead><tbody>${us.map((u) => `<tr class="clic" data-id="${u.id}"><td><div class="linha" style="gap:10px">${G.av(u.nome, 30)}<b>${esc(u.nome)}</b>${u.id === G.usuario().id ? ' <small style="color:var(--suave)">(você)</small>' : ''}</div></td><td>@${esc(u.usuario)}</td><td>${esc((LX.PAPEIS[u.papel] || {}).nome || u.papel)}</td><td>${u.papel === 'dona' ? 'todas' : (u.mods || []).length}</td><td class="num">${u.comissao || 0}%</td><td>${acesso(u)}</td><td>${u.ativo ? G.st('Ativo', 'ok') : G.st('Inativo', 'ne')}</td></tr>`).join('')}</tbody></table></div>`;
      $('#uNovo').onclick = () => editarUsuario();
      $$('[data-id]', el).forEach((tr) => tr.onclick = () => editarUsuario(LX.achar('usuarios', tr.dataset.id)));
    }
  });
  function editarUsuario(u) {
    const novo = !u; u = u || { papel: 'vendedora', mods: LX.PAPEIS.vendedora.mods.slice(), verTudo: false, comissao: 5, ativo: true };
    const eu = u.id === G.usuario().id; const donas = LX.db.usuarios.filter((x) => x.papel === 'dona' && x.ativo).length;
    const permHTML = (mods) => `<div class="perm-grid">${LX.MODULOS.map((g) => `<div class="gp"><b>${g.grupo}</b>${g.itens.map(([id, n]) => `<label><input type="checkbox" name="mods" data-multi value="${id}" ${mods.includes(id) ? 'checked' : ''}> ${n}</label>`).join('')}</div>`).join('')}</div>`;
    G.modal({ titulo: novo ? 'Novo usuário' : esc(u.nome), tam: 'g', html: `<div class="fg"><div class="campo"><label>Nome</label><input name="nome" value="${esc(u.nome || '')}"></div><div class="campo"><label>Usuário de acesso</label><input name="usuario" value="${esc(u.usuario || '')}" ${novo ? '' : 'disabled'}></div>
      <div class="campo"><label>Papel</label><select name="papel" id="uPapel" ${eu ? 'disabled' : ''}>${G.opts(Object.entries(LX.PAPEIS).map(([k, v]) => [k, v.nome]), u.papel)}</select></div><div class="campo"><label>Comissão sobre vendas (%)</label><input type="number" step="0.1" min="0" max="50" name="comissao" value="${u.comissao || 0}"></div>
      <div class="campo"><label>WhatsApp</label><input name="whatsapp" value="${esc(u.whatsapp || '')}"></div><div class="campo" style="align-self:end"><div class="linha"><label class="check"><input type="checkbox" name="verTudo" ${u.verTudo ? 'checked' : ''}> Ver dados de toda a equipe</label><label class="check"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''} ${eu ? 'disabled' : ''}> Ativo</label></div></div>
      ${novo ? `<div class="campo full"><label>Senha provisória <small>(a pessoa troca no primeiro acesso)</small></label><input name="senha" value="${senhaTemp()}"></div>` : ''}</div>
      <h4 style="margin:18px 0 10px">Telas liberadas ${u.papel === 'dona' ? '<small style="font-weight:400;color:var(--suave)">— a dona sempre tem acesso total</small>' : ''}</h4><div id="uPerm">${permHTML(u.papel === 'dona' ? LX.TODOS_MODULOS : (u.mods || []))}</div>`,
      botoes: [!novo && !eu ? { txt: 'Redefinir senha', fn: async () => { const s = senhaTemp(); if (G.nuvem()) await Nuvem.api('usuarios.senha', { uid: u.id, senha: s }); else { LX.atualizar('usuarios', u.id, { senha: LX.hashSenha(u.usuario, s), trocarSenha: true }); LX.auditar('Senha redefinida', u.nome); LX.salvar(); } G.modal({ titulo: 'Senha provisória', tam: 'p', html: `<p>Envie para <b>${esc(u.nome)}</b> por um canal seguro. Ela será pedida para criar uma nova senha no primeiro acesso.</p><p style="font-size:24px;font-weight:700;text-align:center;margin:16px 0;letter-spacing:.1em">${s}</p>`, botoes: [{ txt: 'Copiar', fn: () => G.copiar(s) }, { txt: 'Fechar', cls: 'btn-p' }] }); return false; } } : null,
        { txt: 'Cancelar' }, { txt: 'Salvar', cls: 'btn-p', fn: async (j) => {
          const f = G.lerForm(j); if (f.nome.length < 3) throw new Error('Informe o nome');
          if (eu) { f.papel = u.papel; f.ativo = true; }
          if (u.papel === 'dona' && (f.papel !== 'dona' || !f.ativo) && donas <= 1) throw new Error('É preciso manter ao menos uma administradora ativa');
          f.mods = f.papel === 'dona' ? LX.TODOS_MODULOS.slice() : (f.mods || []); if (f.papel === 'dona') f.verTudo = true;
          if (novo) {
            if (!/^[a-z0-9._-]{3,30}$/i.test(f.usuario)) throw new Error('Usuário: 3 a 30 caracteres, sem espaços'); f.usuario = LX.norm(f.usuario);
            if (LX.db.usuarios.some((x) => x.usuario === f.usuario)) throw new Error('Este usuário já existe');
            const v = G.validarSenha(f.senha); if (v) throw new Error(v);
            const s = f.senha; delete f.senha;
            if (G.nuvem()) await Nuvem.api('usuarios.criar', Object.assign({}, f, { senha: s }));
            else { f.senha = LX.hashSenha(f.usuario, s); f.trocarSenha = true; LX.inserir('usuarios', f); LX.auditar('Usuário criado', f.nome + ' (' + f.papel + ')'); }
            setTimeout(() => G.modal({ titulo: 'Usuário criado', tam: 'p', html: `<p>Acesso de <b>${esc(f.nome)}</b>:</p><p style="margin:12px 0">Usuário: <b>${esc(f.usuario)}</b><br>Senha provisória: <b>${esc(s)}</b></p><p style="font-size:13px;color:var(--suave)">Ela vai criar uma senha pessoal no primeiro acesso.</p>`, botoes: [{ txt: 'Copiar dados', fn: () => G.copiar(`Acesso ao sistema ${LX.config.marca.nome}\nUsuário: ${f.usuario}\nSenha provisória: ${s}`) }, { txt: 'OK', cls: 'btn-p' }] }), 50);
          } else if (G.nuvem()) { await Nuvem.api('usuarios.atualizar', Object.assign({}, f, { uid: u.id })); }
          else { delete f.usuario; LX.atualizar('usuarios', u.id, f); LX.auditar('Usuário editado', f.nome + ' — telas: ' + f.mods.length); }
          if (!G.nuvem()) LX.salvar(); G.recarregar();
        } }].filter(Boolean),
      aoAbrir: (j) => { const p = $('#uPapel', j); if (p) p.onchange = () => { const k = p.value; $('#uPerm', j).innerHTML = permHTML(LX.PAPEIS[k].mods); $('[name=verTudo]', j).checked = LX.PAPEIS[k].verTudo; }; }
    });
  }

  /* ======================= CONFIGURAÇÕES ======================= */
  let abaCfg = 'marca';
  G.registrar('config', {
    render(el) {
      const c = LX.config; const m = c.marca;
      const abas = [['marca', 'Marca'], ['contato', 'Contato'], ['atendimento', 'Atendimento e agenda'], ['pagamento', 'Pagamentos'], ['regras', 'Regras e metas'], ['vitrine', 'Vitrine'], ['social', 'IA e redes'], ['categorias', 'Categorias'], ['sistema', 'Sistema e backup']];
      el.innerHTML = `<div class="tabs">${abas.map(([k, n]) => `<button data-a="${k}" class="${abaCfg === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="cfgC"></div>`;
      $$('[data-a]', el).forEach((b) => b.onclick = () => { abaCfg = b.dataset.a; G.recarregar(); });
      const box = $('#cfgC'); const salvarBtn = '<div style="margin-top:16px"><button class="btn btn-p" id="cfgSalvar">Salvar alterações</button></div>';
      const aoSalvar = (fn) => { $('#cfgSalvar').onclick = () => { try { fn(G.lerForm(box)); LX.auditar('Configurações alteradas', abaCfg); LX.salvar(); LX.aplicarMarca(); G.toast('Configurações salvas'); G.recarregar(); } catch (e) { G.toast(e.message, 'er'); } }; };
      if (abaCfg === 'marca') {
        box.innerHTML = `<div class="grid g-2-1"><div class="card"><div class="fg"><div class="campo"><label>Nome da marca</label><input name="nome" value="${esc(m.nome)}"></div><div class="campo"><label>Linha de apoio (slogan)</label><input name="slogan" value="${esc(m.slogan)}"></div>
          <div class="campo full"><label>Frase da marca</label><input name="frase" value="${esc(m.frase)}"></div>
          ${['escura', 'prata', 'acento', 'clara'].map((k) => `<div class="campo"><label>${{ escura: 'Cor principal (fundo escuro)', prata: 'Prata', acento: 'Destaque (rosé)', clara: 'Fundo claro da vitrine' }[k]}</label><div class="cor-in"><input type="color" name="cor_${k}" value="${m.cores[k]}"><input value="${m.cores[k]}" disabled style="flex:1"></div></div>`).join('')}
          <div class="campo"><label>Logo próprio — versão para fundo escuro <small>(PNG transparente)</small></label><input type="file" accept="image/*" id="lgE"></div><div class="campo"><label>Logo próprio — versão para fundo claro</label><input type="file" accept="image/*" id="lgC"></div>
          <div class="campo full"><div class="linha">${m.logo || m.logoEscura ? '<button type="button" class="btn btn-s btn-sm" id="lgRem">Voltar ao logo vetorial padrão</button>' : '<span class="ajuda">Sem logo enviado: o sistema usa o logo vetorial LUXVORA (diamante + nome), que se adapta ao nome da marca automaticamente.</span>'}</div></div></div>${salvarBtn}</div>
          <div class="card"><h3>Prévia</h3><div style="background:${m.cores.escura};border-radius:12px;padding:24px;height:150px">${LX.logoHTML('full', 'escuro')}</div><div style="background:${m.cores.clara};border-radius:12px;padding:24px;height:150px;margin-top:10px;border:1px solid var(--linha)">${LX.logoHTML('full', 'claro')}</div><div class="linha" style="margin-top:10px;gap:6px">${['escura', 'prata', 'acento', 'clara'].map((k) => `<span style="width:40px;height:40px;border-radius:8px;background:${m.cores[k]};border:1px solid var(--linha)"></span>`).join('')}</div><p class="ajuda" style="font-size:12px;color:var(--suave);margin-top:10px">Mudou a marca? Tudo é atualizado de uma vez: vitrine, sistema, certificados, comprovantes e posts.</p></div></div>`;
        $$('input[type=color]', box).forEach((i) => (i.oninput = () => (i.nextElementSibling.value = i.value)));
        const up = (id, k) => { $('#' + id).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; m[k] = await LX.comprimirImagem(f, 600, .9); LX.salvar(); LX.aplicarMarca(); G.recarregar(); }; };
        up('lgE', 'logo'); up('lgC', 'logoEscura');
        if ($('#lgRem')) $('#lgRem').onclick = () => { m.logo = null; m.logoEscura = null; LX.salvar(); LX.aplicarMarca(); G.recarregar(); };
        aoSalvar((f) => { if (!f.nome) throw new Error('Informe o nome'); Object.assign(m, { nome: f.nome.trim(), slogan: f.slogan, frase: f.frase }); ['escura', 'prata', 'acento', 'clara'].forEach((k) => (m.cores[k] = f['cor_' + k])); });
      } else if (abaCfg === 'contato') {
        box.innerHTML = `<div class="card"><div class="fg"><div class="campo"><label>WhatsApp da loja <small>(com DDD)</small></label><input name="whatsapp" value="${esc(m.whatsapp)}" placeholder="(66) 9 9999-9999"></div><div class="campo"><label>Instagram</label><input name="instagram" value="${esc(m.instagram)}" placeholder="@luxvora"></div><div class="campo"><label>E-mail</label><input name="email" value="${esc(m.email)}"></div><div class="campo"><label>Cidade</label><input name="cidade" value="${esc(m.cidade)}"></div><div class="campo full"><label>Endereço / instrução de retirada <small>(aparece no checkout)</small></label><input name="enderecoRetirada" value="${esc(m.enderecoRetirada)}"></div></div>${salvarBtn}</div>`;
        aoSalvar((f) => Object.assign(m, f));
      } else if (abaCfg === 'atendimento') {
        const a = c.atendimento;
        box.innerHTML = `<div class="card"><h3>Dias e horários de atendimento <small>usados na agenda da vitrine</small></h3>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="linha" style="margin-bottom:8px"><label class="check" style="width:120px"><input type="checkbox" name="on_${d}" ${a.dias[d] ? 'checked' : ''}> ${LX.DIAS_SEMANA[d]}</label><input type="time" class="f" name="ini_${d}" value="${a.dias[d] ? a.dias[d][0] : '09:00'}"> até <input type="time" class="f" name="fim_${d}" value="${a.dias[d] ? a.dias[d][1] : '18:00'}"></div>`).join('')}
          <div class="fg" style="margin-top:14px"><div class="campo"><label>Duração de cada atendimento (min)</label><input type="number" name="duracaoMin" value="${a.duracaoMin}" min="15" step="15"></div><div class="campo"><label>Atendimentos simultâneos por horário</label><input type="number" name="capacidade" value="${a.capacidade}" min="1"><span class="ajuda">Ex.: 2 consultoras = 2</span></div><div class="campo"><label>Antecedência mínima (horas)</label><input type="number" name="antecedenciaHoras" value="${a.antecedenciaHoras}" min="0"></div><div class="campo"><label>Mostrar agenda até (dias à frente)</label><input type="number" name="diasAFrente" value="${a.diasAFrente}" min="1"></div>
          <div class="campo full"><div class="linha"><label class="check"><input type="checkbox" name="visitas" ${a.visitas ? 'checked' : ''}> Oferecer consultora em casa</label><label class="check"><input type="checkbox" name="retirada" ${a.retirada ? 'checked' : ''}> Oferecer retirada</label></div></div></div>${salvarBtn}</div>`;
        aoSalvar((f) => { if (!f.visitas && !f.retirada) throw new Error('Mantenha ao menos uma forma de entrega'); for (const d of [0, 1, 2, 3, 4, 5, 6]) { a.dias[d] = f['on_' + d] ? [f['ini_' + d], f['fim_' + d]] : null; if (a.dias[d] && a.dias[d][0] >= a.dias[d][1]) throw new Error('Horário inválido em ' + LX.DIAS_SEMANA[d]); } Object.assign(a, { duracaoMin: Math.max(15, f.duracaoMin), capacidade: Math.max(1, f.capacidade), antecedenciaHoras: Math.max(0, f.antecedenciaHoras), diasAFrente: Math.max(1, f.diasAFrente), visitas: f.visitas, retirada: f.retirada }); });
      } else if (abaCfg === 'pagamento') {
        const p = c.pagamento;
        box.innerHTML = `<div class="grid g2"><div class="card"><h3>Formas e parcelamento</h3><div class="fg"><div class="campo full"><div class="linha"><label class="check"><input type="checkbox" name="pix" ${p.pix ? 'checked' : ''}> Pix</label><label class="check"><input type="checkbox" name="cartao" ${p.cartao ? 'checked' : ''}> Cartão de crédito</label></div></div>
          <div class="campo"><label>Parcelas sem juros</label><input type="number" name="parcelasSemJuros" min="1" max="12" value="${p.parcelasSemJuros}"></div><div class="campo"><label>Máximo de parcelas</label><input type="number" name="parcelasMax" min="1" max="12" value="${p.parcelasMax}"></div><div class="campo"><label>Parcela mínima (R$)</label><input type="number" name="parcelaMinima" min="1" value="${p.parcelaMinima}"></div></div></div>
          <div class="card"><h3>Taxas (%) <small>confira na sua conta Mercado Pago</small></h3><div class="fg">${Object.entries(LX.METODOS).map(([k, n]) => `<div class="campo"><label>${n}</label><input type="number" step="0.01" min="0" name="tx_${k}" value="${p.taxas[k] ?? 0}"></div>`).join('')}</div><p class="ajuda" style="font-size:12px;color:var(--suave);margin-top:8px">Os valores iniciais são apenas exemplos. As taxas reais dependem do plano e do prazo de recebimento escolhidos na conta. O sistema desconta a taxa de cada venda no financeiro.</p></div>
          <div class="card" style="grid-column:1/-1"><h3>Integração Mercado Pago</h3><div class="fg"><div class="campo"><label>Chave pública (Public Key)</label><input name="mpPublicKey" value="${esc(p.mpPublicKey)}" placeholder="APP_USR-..."><span class="ajuda">A chave pública pode ficar no site (é ela que liga o formulário seguro de cartão). O <b>Access Token</b> é secreto e fica só nas variáveis do Netlify (MP_ACCESS_TOKEN) — nunca aqui.</span></div><div class="campo" style="align-self:center"><label class="check"><input type="checkbox" name="modoTeste" ${p.modoTeste ? 'checked' : ''}> Mostrar avisos de modo teste${G.nuvem() ? ' <small>(na nuvem, a simulação só funciona sem MP_ACCESS_TOKEN ou com MODO_TESTE=true no Netlify)</small>' : ''}</label></div></div></div></div>${salvarBtn}`;
        aoSalvar((f) => { if (!f.pix && !f.cartao) throw new Error('Mantenha ao menos uma forma de pagamento'); if (f.parcelasSemJuros > f.parcelasMax) throw new Error('Parcelas sem juros maior que o máximo'); Object.assign(p, { pix: f.pix, cartao: f.cartao, parcelasSemJuros: f.parcelasSemJuros, parcelasMax: f.parcelasMax, parcelaMinima: f.parcelaMinima, mpPublicKey: f.mpPublicKey, modoTeste: f.modoTeste }); Object.keys(LX.METODOS).forEach((k) => (p.taxas[k] = Number(f['tx_' + k]) || 0)); });
      } else if (abaCfg === 'regras') {
        const g = c.regras;
        box.innerHTML = `<div class="card"><div class="fg"><div class="campo"><label>Imposto sobre vendas (%)</label><input type="number" step="0.01" min="0" name="impostoPct" value="${g.impostoPct}"><span class="ajuda">No CPF deixe 0. Ao abrir CNPJ (ex.: Simples/MEI), informe aqui e o sistema desconta em todos os lucros.</span></div><div class="campo"><label>Garantia das peças (dias)</label><input type="number" min="0" name="garantiaDias" value="${g.garantiaDias}"></div>
          <div class="campo"><label>Estoque mínimo padrão</label><input type="number" min="0" name="estoqueMinimo" value="${g.estoqueMinimo}"></div><div class="campo"><label>Cancelar Pix não pago após (horas)</label><input type="number" min="0" name="expirarPendenteHoras" value="${g.expirarPendenteHoras}"><span class="ajuda">Libera as peças reservadas. 0 = nunca.</span></div>
          <div class="campo"><label>Meta de faturamento mensal (R$)</label><input type="number" min="0" step="100" name="metaMensal" value="${g.metaMensal}"></div><div class="campo"><label>Margem desejada (%) <small>para o preço sugerido</small></label><input type="number" min="0" max="90" name="margemAlvo" value="${g.margemAlvo}"></div></div>${salvarBtn}</div>`;
        aoSalvar((f) => Object.assign(g, f));
      } else if (abaCfg === 'vitrine') {
        const v = c.vitrine;
        box.innerHTML = `<div class="card"><div class="fg"><div class="campo full"><label>Faixa de aviso no topo</label><input name="aviso" value="${esc(v.aviso)}"></div><div class="campo"><label>Nome da coleção em destaque</label><input name="colecaoDestaque" value="${esc(v.colecaoDestaque)}"></div><div class="campo" style="align-self:end"><label class="check"><input type="checkbox" name="mostrarEsgotados" ${v.mostrarEsgotados ? 'checked' : ''}> Mostrar peças esgotadas (com “avise-me”)</label></div></div>${salvarBtn}</div>`;
        aoSalvar((f) => Object.assign(v, f));
      } else if (abaCfg === 'social') {
        const s = c.social;
        box.innerHTML = `<div class="card"><div class="fg"><div class="campo"><label>Tom de voz padrão</label><select name="tom">${G.opts([['elegante', 'Elegante'], ['romantico', 'Romântico'], ['divertido', 'Divertido'], ['direto', 'Direto e vendedor']], s.tom)}</select></div><div class="campo"><label>Público-alvo</label><input name="publico" value="${esc(s.publico)}"></div><div class="campo full"><label>Hashtags fixas</label><input name="hashtags" value="${esc(s.hashtags)}"></div><div class="campo full"><label class="check"><input type="checkbox" name="emojis" ${s.emojis ? 'checked' : ''}> Usar emojis nas legendas e mensagens</label></div></div>${salvarBtn}</div>`;
        aoSalvar((f) => Object.assign(s, f));
      } else if (abaCfg === 'categorias') {
        box.innerHTML = `<div class="card" style="max-width:560px"><p style="color:var(--suave);margin-bottom:10px">Categorias aparecem na vitrine (com ícone) e no cadastro de peças.</p><div id="catL"></div><div class="linha" style="margin-top:12px"><input class="f" id="catN" placeholder="Nova categoria" style="flex:1"><button class="btn btn-p" id="catAdd">Adicionar</button></div></div>`;
        const des = () => { $('#catL').innerHTML = c.categorias.map((k, i) => `<div class="lista-it"><span style="color:var(--suave)">${LX.icone(k, 24)}</span><div class="tx"><b>${esc(k)}</b><small>${LX.db.produtos.filter((p) => p.categoria === k).length} peça(s)</small></div><button class="btn btn-sm btn-g" data-up="${i}">↑</button><button class="btn btn-sm btn-e" data-rm="${i}">Remover</button></div>`).join('');
          $$('[data-up]', box).forEach((b) => b.onclick = () => { const i = Number(b.dataset.up); if (!i) return; [c.categorias[i - 1], c.categorias[i]] = [c.categorias[i], c.categorias[i - 1]]; LX.salvar(); des(); });
          $$('[data-rm]', box).forEach((b) => b.onclick = () => { const k = c.categorias[b.dataset.rm]; if (LX.db.produtos.some((p) => p.categoria === k)) return G.toast('Há peças nesta categoria — mude-as antes', 'er'); c.categorias.splice(b.dataset.rm, 1); LX.salvar(); des(); }); };
        des(); $('#catAdd').onclick = () => { const n = $('#catN').value.trim(); if (!n || c.categorias.includes(n)) return; c.categorias.push(n); LX.salvar(); $('#catN').value = ''; des(); };
      } else {
        const tam = new Blob([localStorage.getItem(LX.KEY) || '']).size;
        box.innerHTML = `<div class="grid g2"><div class="card"><h3>Backup</h3><p style="color:var(--suave);font-size:13.5px;margin-bottom:12px">Exporte tudo (produtos, clientes, pedidos, financeiro, configurações) em um arquivo. Faça isso com frequência enquanto o sistema roda localmente.</p><div class="linha"><button class="btn btn-p" id="bkExp">${G.ico('baixar', 16)} Exportar backup</button><label class="btn btn-s">Importar backup<input type="file" accept=".json" id="bkImp" style="display:none"></label></div><p style="font-size:12.5px;color:var(--suave);margin-top:10px">${G.nuvem() ? 'Os dados estão na nuvem; o backup é uma cópia extra de segurança.' : `Uso do armazenamento local: ${LX.num(tam / 1024, 0)} KB de ~5.000 KB.`}</p></div>
          <div class="card"><h3>Dados de demonstração</h3><p style="color:var(--suave);font-size:13.5px;margin-bottom:12px">Carrega 16 peças fictícias, clientes, pedidos e lançamentos para validar o sistema. Tudo marcado como demonstração e removível com um clique.</p><div class="linha"><button class="btn btn-a" id="dmCar">Carregar demonstração</button><button class="btn btn-s" id="dmApa">Apagar demonstração</button></div></div>
          <div class="card"><h3>Modo atual: ${G.nuvem() ? 'nuvem (Firebase)' : 'local'}</h3><p style="color:var(--suave);font-size:13.5px;line-height:1.6">${G.nuvem() ? 'Os dados ficam no Firebase (Google Cloud), sincronizados ao vivo entre todos os aparelhos da equipe. Compras da vitrine e pagamentos passam pelo servidor seguro; ninguém altera preço ou estoque pelo navegador da cliente.' : 'Os dados ficam salvos neste navegador. Para ligar a nuvem, preencha assets/nuvem-config.js com os dados do Firebase.'}</p></div>
          <div class="card" style="border-color:#f3c9c4"><h3 style="color:var(--erro)">Zona de perigo</h3><p style="color:var(--suave);font-size:13.5px;margin-bottom:12px">Apaga todos os dados deste navegador, inclusive usuários. Exporte um backup antes.</p><button class="btn btn-e" id="zerar">Apagar tudo</button></div></div>`;
        $('#bkExp').onclick = () => { G.baixar(`backup-${LX.norm(LX.config.marca.nome)}-${LX.hojeISO()}.json`, LX.exportar(), 'application/json'); LX.auditar('Backup exportado', ''); LX.salvar(); };
        $('#bkImp').onchange = (e) => { const f = e.target.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = async () => { if (!(await G.confirmar('Importar substitui TODOS os dados atuais pelos do arquivo. Continuar?', 'Importar', true))) return; try { LX.importar(fr.result); G.toast('Backup importado'); setTimeout(() => location.reload(), 600); } catch (er) { G.toast(er.message, 'er'); } }; fr.readAsText(f); };
        $('#dmCar').onclick = async () => { if (LX.db.produtos.some((p) => p.demo)) return G.toast('A demonstração já está carregada', 'er'); LX.carregarDemonstracao(); G.toast('Demonstração carregada'); G.ir('#/dashboard'); };
        $('#dmApa').onclick = async () => { if (!(await G.confirmar('Remover todos os dados de demonstração?', 'Remover', true))) return; LX.apagarDemonstracao(); G.toast('Demonstração removida'); G.recarregar(); };
        $('#zerar').onclick = async () => { if (G.nuvem()) return G.toast('No modo nuvem, apagar tudo só pelo console do Firebase (proteção contra acidentes).', 'er'); const t = await G.pedirTexto('Apagar tudo', 'Digite APAGAR para confirmar'); if (t !== 'APAGAR') return; LX.zerarTudo(); sessionStorage.clear(); location.reload(); };
      }
    }
  });

  /* ======================= AUDITORIA ======================= */
  G.registrar('auditoria', {
    render(el) {
      const l = LX.db.auditoria.slice(0, 1000);
      el.innerHTML = `<div class="ferr"><div class="busca">${G.ico('busca', 16)}<input id="auB" placeholder="Filtrar por usuário, ação ou detalhe"></div><span style="flex:1"></span><button class="btn btn-s" id="auCsv">${G.ico('baixar', 16)} Exportar</button></div><p class="info-t" style="margin-bottom:12px">Tudo que é feito no sistema e na vitrine fica registrado aqui: logins, vendas, alterações de preço, estoque, financeiro e configurações.</p>` + (l.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data e hora</th><th>Quem</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody>${l.map((a) => `<tr><td style="white-space:nowrap">${LX.dataHoraBR(a.ts)}</td><td>${esc(a.usuario)}</td><td><b>${esc(a.acao)}</b></td><td>${esc(a.detalhe)}</td></tr>`).join('')}</tbody></table></div>` : G.vazio('Sem registros', '', 'auditoria'));
      G.filtroTexto($('#auB'), 'tbody tr');
      $('#auCsv').onclick = () => G.csv('auditoria.csv', ['Data', 'Usuário', 'Ação', 'Detalhe'], l.map((a) => [LX.dataHoraBR(a.ts), a.usuario, a.acao, a.detalhe]));
    }
  });
})();
