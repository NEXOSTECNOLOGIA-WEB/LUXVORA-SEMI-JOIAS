/* ===================================================================
   Emissor de notas fiscais por API (Focus NFe v2).
   O certificado A1 e o CSC ficam no painel do provedor; aqui só o token
   (variável FOCUS_TOKEN na Netlify). FOCUS_AMBIENTE = homologacao | producao.
   Para trocar de provedor, basta outro objeto com { emitir, consultar, cancelar }.
   =================================================================== */
import { env, falha } from './servidor.mjs';

const base = () => ((env('FOCUS_AMBIENTE') || 'homologacao') === 'producao' ? 'https://api.focusnfe.com.br' : 'https://homologacao.focusnfe.com.br');
export const emissorConfigurado = () => !!env('FOCUS_TOKEN');
export const ambiente = () => ((env('FOCUS_AMBIENTE') || 'homologacao') === 'producao' ? 'producao' : 'homologacao');

async function chamar(metodo, caminho, corpo) {
  if (!emissorConfigurado()) throw falha('Emissor de notas não configurado: falta a variável FOCUS_TOKEN na Netlify.', 400);
  const r = await fetch(base() + caminho, { method: metodo, headers: { Authorization: 'Basic ' + Buffer.from(env('FOCUS_TOKEN') + ':').toString('base64'), 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 422) {
    const det = (j.erros || []).map((e) => e.mensagem + (e.campo ? ' (' + e.campo + ')' : '')).join('; ');
    console.error('Focus NFe', r.status, JSON.stringify(j).slice(0, 600));
    const e = falha('O emissor recusou: ' + (j.mensagem || ('erro ' + r.status)) + (det ? ' — ' + det : ''), 502); e.httpStatus = r.status; throw e;
  }
  return Object.assign({ httpStatus: r.status }, j);
}
const caminhoDoc = (modelo) => (modelo === 'nfe' ? '/v2/nfe' : '/v2/nfce');
// normaliza a resposta para o formato da loja
export function traduzir(j, modelo) {
  const st = String(j.status || '');
  const status = st === 'autorizado' ? 'autorizada' : st === 'cancelado' ? 'cancelada' : st === 'processando_autorizacao' ? 'processando' : st === 'denegado' ? 'denegada' : st ? 'rejeitada' : 'erro';
  const url = (c) => (c ? (String(c).startsWith('http') ? c : base() + c) : '');
  return { status, numero: j.numero ? String(j.numero) : '', serie: j.serie ? String(j.serie) : '', chave: j.chave_nfe ? String(j.chave_nfe).replace(/^NF[Ce]e?/i, '') : '', danfeUrl: url(j.caminho_danfe), xmlUrl: url(j.caminho_xml_nota_fiscal), mensagem: [j.mensagem_sefaz, j.mensagem].filter(Boolean).join(' — ').slice(0, 400), statusSefaz: j.status_sefaz || '', modelo };
}
export const focus = {
  async emitir(modelo, ref, payload) { const j = await chamar('POST', caminhoDoc(modelo) + '?ref=' + encodeURIComponent(ref), payload); return traduzir(j, modelo); },
  async consultar(modelo, ref) { const j = await chamar('GET', caminhoDoc(modelo) + '/' + encodeURIComponent(ref)); return traduzir(j, modelo); },
  async cancelar(modelo, ref, justificativa) { const j = await chamar('DELETE', caminhoDoc(modelo) + '/' + encodeURIComponent(ref), { justificativa }); return traduzir(j, modelo); }
};
