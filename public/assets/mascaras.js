/* =========================================================================
   LUXVORA — máscaras de digitação (vitrine e gestão)
   Telefone sempre com DDD · valores em reais · CPF/CNPJ · CEP
   - Telefone: <input name="whatsapp">, inputmode="tel" ou data-mascara="fone"
   - Dinheiro: <input type="number" step="0.01"> (automático) ou data-mascara="moeda"
     · quem não deve virar dinheiro (porcentagem, cupom em %): data-sem-mascara
     · o campo mostra "R$ 1.234,56", mas .value devolve "1234.56" (as contas seguem iguais)
   - CPF/CNPJ: name="doc"|"cpf"|"cnpj" ou data-mascara="doc"
   - CEP: name="cep" ou data-mascara="cep"
   ========================================================================= */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const NATIVO = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const ler = (el) => NATIVO.get.call(el);
  const gravar = (el, v) => NATIVO.set.call(el, v);
  const dig = (s) => String(s == null ? '' : s).replace(/\D/g, '');
  const brl = (n) => 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /* ---------- formatos ---------- */
  function fmtFone(s) {
    let d = dig(s); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); d = d.slice(0, 11);
    if (!d) return '';
    if (d.length <= 2) return '(' + d;
    const ddd = d.slice(0, 2), r = d.slice(2);
    if (d.length <= 6) return `(${ddd}) ${r}`;
    if (d.length <= 10) return `(${ddd}) ${r.slice(0, 4)}-${r.slice(4)}`;
    return `(${ddd}) ${r.slice(0, 5)}-${r.slice(5)}`;
  }
  function foneValido(s) {
    const d = dig(s); if (d.length !== 10 && d.length !== 11) return false;
    if (d[0] === '0' || d[1] === '0') return false;           // DDD de 11 a 99
    if (d.length === 11 && d[2] !== '9') return false;         // celular começa com 9
    return true;
  }
  function fmtDoc(s) {
    const d = dig(s).slice(0, 14);
    if (d.length <= 11) return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
    return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  }
  const fmtCep = (s) => { const d = dig(s).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };
  // valor vindo do código (sempre com ponto decimal, ex.: 149.9) ou texto já em reais
  function numDe(v) {
    if (v === '' || v == null) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const t = String(v).trim(); if (!t) return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    const n = Number(t.replace(/[^\d,-]/g, '').replace(',', '.')); return isFinite(n) ? n : null;
  }

  /* ---------- tipos de campo ---------- */
  function tipoDe(el) {
    if (el.tagName !== 'INPUT' || el.dataset.semMascara !== undefined) return '';
    const m = el.dataset.mascara; if (m) return m;
    const t = (el.getAttribute('type') || 'text').toLowerCase();
    const nome = (el.name || el.id || '').toLowerCase();
    if (t === 'number' && el.getAttribute('step') === '0.01') return /^tx_|pct|percent|reajuste|aliq/.test(nome) ? '' : 'moeda';
    if (t !== 'text' && t !== 'tel' && t !== 'search' && t !== '') return '';
    if (t === 'tel' || el.getAttribute('inputmode') === 'tel' || /^(whatsapp|fone|telefone|celular)$/.test(nome) || /fone$/.test(nome)) return 'fone';
    if (/^(doc|cpf|cnpj)$/.test(nome) || /cpf$/.test(nome)) return 'doc';
    if (nome === 'cep' || /cep$/.test(nome)) return 'cep';
    return '';
  }

  function aplicar(el) {
    if (el._mascara) return;
    const tipo = tipoDe(el); if (!tipo) return;
    el._mascara = tipo; el.dataset.mascara = tipo;
    if (tipo === 'moeda') {
      const ini = numDe(ler(el));
      el.type = 'text'; el.inputMode = 'numeric'; el.autocomplete = 'off';
      if (!el.placeholder) el.placeholder = 'R$ 0,00';
      Object.defineProperty(el, 'value', {
        configurable: true,
        get() { const t = ler(this); if (!dig(t)) return ''; return String(Number(dig(t)) / 100); },
        set(v) { const n = numDe(v); gravar(this, n == null ? '' : brl(Math.round(n * 100) / 100)); }
      });
      el.value = ini == null ? '' : ini;
    } else if (tipo === 'fone') {
      el.inputMode = 'tel'; if (!el.placeholder) el.placeholder = '(66) 99999-9999'; el.maxLength = 15;
      gravar(el, fmtFone(ler(el)));
    } else if (tipo === 'doc') {
      el.inputMode = 'numeric'; el.maxLength = el.name === 'cpf' || /cpf$/i.test(el.id) ? 14 : 18;
      gravar(el, fmtDoc(ler(el)));
    } else if (tipo === 'cep') {
      el.inputMode = 'numeric'; el.maxLength = 9; if (!el.placeholder) el.placeholder = '00000-000';
      gravar(el, fmtCep(ler(el)));
    }
  }

  /* ---------- enquanto digita ---------- */
  function aoDigitar(e) {
    const el = e.target; if (!el || !el._mascara) return;
    const t = ler(el);
    if (el._mascara === 'moeda') {
      const d = dig(t).replace(/^0+/, '').slice(0, 11);
      gravar(el, d ? brl(Number(d) / 100) : '');
      const fim = ler(el).length; try { el.setSelectionRange(fim, fim); } catch (x) { /* sem cursor */ }
      return;
    }
    const pos = el.selectionStart; const antes = dig(t.slice(0, pos == null ? t.length : pos)).length;
    const novo = el._mascara === 'fone' ? fmtFone(t) : el._mascara === 'doc' ? fmtDoc(t) : fmtCep(t);
    if (novo === t) return;
    gravar(el, novo);
    // cursor fica depois do mesmo dígito
    let i = 0, n = 0; while (i < novo.length && n < antes) { if (/\d/.test(novo[i])) n++; i++; }
    try { el.setSelectionRange(i, i); } catch (x) { /* sem cursor */ }
    if (el._mascara === 'fone') el.classList.remove('campo-invalido');
  }
  function aoSair(e) {
    const el = e.target; if (!el || el._mascara !== 'fone') return;
    const v = ler(el); const ruim = !!dig(v) && !foneValido(v);
    el.classList.toggle('campo-invalido', ruim);
    el.title = ruim ? 'Informe o DDD + número, ex.: (66) 99999-9999' : '';
  }
  // captura: a máscara roda antes das telas lerem o valor
  document.addEventListener('input', aoDigitar, true);
  document.addEventListener('blur', aoSair, true);

  /* ---------- campos novos (telas, modais, gavetas) ---------- */
  const varrer = (raiz) => { if (raiz.nodeType !== 1) return; if (raiz.tagName === 'INPUT') aplicar(raiz); else raiz.querySelectorAll('input').forEach(aplicar); };
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(varrer))).observe(document.documentElement, { childList: true, subtree: true });
  const st = document.createElement('style');
  st.textContent = 'input.campo-invalido{border-color:#c0392b!important;box-shadow:0 0 0 3px rgba(192,57,43,.14)!important}input[data-mascara=moeda]{font-variant-numeric:tabular-nums}';
  document.head.appendChild(st);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => varrer(document.body)); else varrer(document.body);

  // conferência usada pelas telas antes de salvar
  window.Mascaras = {
    fmtFone, foneValido, fmtDoc, fmtCep, aplicar,
    conferir(raiz) {
      const ruim = Array.from((raiz || document).querySelectorAll('input[data-mascara=fone]')).find((el) => dig(ler(el)) && !foneValido(ler(el)));
      if (ruim) { ruim.classList.add('campo-invalido'); ruim.focus(); throw new Error('Telefone/WhatsApp incompleto: informe com DDD, ex.: (66) 99999-9999.'); }
    }
  };
})();
