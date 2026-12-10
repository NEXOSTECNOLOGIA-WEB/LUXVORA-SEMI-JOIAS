/* ===================================================================
   Webhook do Mercado Pago — POST /api/webhook-mp
   Confere a assinatura secreta, busca o pagamento direto na API do
   Mercado Pago (nunca confia no corpo da notificação) e atualiza o pedido.
   =================================================================== */
import crypto from 'node:crypto';
import { env, json, mp, mpAtivo, aprovarPagamento, cancelarNoServidor, sincronizarOrder, fb, dadosDe, registrarErro } from '../lib/servidor.mjs';

function assinaturaValida(req, dataId) {
  const segredo = env('MP_WEBHOOK_SECRET'); if (!segredo) return false;
  const sig = req.headers.get('x-signature') || ''; const reqId = req.headers.get('x-request-id') || '';
  const partes = Object.fromEntries(sig.split(',').map((p) => p.trim().split('=').map((x) => x.trim())));
  if (!partes.ts || !partes.v1) return false;
  const manifesto = `id:${String(dataId).toLowerCase()};request-id:${reqId};ts:${partes.ts};`;
  const esperado = crypto.createHmac('sha256', segredo).update(manifesto).digest('hex');
  const a = Buffer.from(esperado); const b = Buffer.from(partes.v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: true });
  if (!mpAtivo()) return json({ ok: true, ignorado: 'sem token' });
  const url = new URL(req.url); let corpo = {};
  try { corpo = JSON.parse((await req.text()) || '{}'); } catch (e) { /* */ }
  const tipo = url.searchParams.get('type') || url.searchParams.get('topic') || corpo.type || corpo.topic || '';
  const dataId = url.searchParams.get('data.id') || (corpo.data && corpo.data.id) || url.searchParams.get('id') || '';
  if (tipo && tipo !== 'payment' && tipo !== 'order') return json({ ok: true, ignorado: tipo });
  if (!dataId) return json({ ok: true });
  if (!assinaturaValida(req, dataId)) { console.warn('[webhook] assinatura inválida', dataId); return json({ erro: 'assinatura inválida' }, 401); }
  if (tipo === 'order') {
    try { const o = await mp('GET', '/v1/orders/' + encodeURIComponent(dataId)); if (o.type === 'point') await sincronizarOrder(o); return json({ ok: true }); }
    catch (e) { console.error('[webhook order]', e); await registrarErro({ origem: 'servidor', local: 'webhook Mercado Pago (order)', mensagem: e.message, stack: e.stack }); return json({ erro: 'falha temporária' }, 500); }
  }
  try {
    const pay = await mp('GET', '/v1/payments/' + encodeURIComponent(dataId));
    const pedidoId = String(pay.external_reference || ''); if (!/^pd_[a-z0-9]+$/i.test(pedidoId)) return json({ ok: true, ignorado: 'sem pedido' });
    const { fs } = fb(); const p = dadosDe(await fs.doc('pedidos/' + pedidoId).get()); if (!p) return json({ ok: true, ignorado: 'pedido inexistente' });
    if (Math.abs(Number(pay.transaction_amount) - Number(p.total)) > 0.01) { console.error('[webhook] valor divergente', pedidoId, pay.transaction_amount, p.total); return json({ ok: true, alerta: 'valor divergente' }); }
    if (pay.status === 'approved') await aprovarPagamento(pedidoId, pay);
    else if (['cancelled', 'rejected', 'expired'].includes(pay.status) && p.pagamento.status === 'pendente') await cancelarNoServidor(pedidoId, 'pagamento ' + pay.status + ' no Mercado Pago');
    else if (['refunded', 'charged_back'].includes(pay.status)) await cancelarNoServidor(pedidoId, pay.status === 'refunded' ? 'pagamento devolvido (estorno)' : 'contestação no cartão (chargeback)');
    return json({ ok: true });
  } catch (e) { console.error('[webhook]', e); await registrarErro({ origem: 'servidor', local: 'webhook Mercado Pago', mensagem: e.message, stack: e.stack }); return json({ erro: 'falha temporária' }, 500); }
};

export const config = { path: '/api/webhook-mp' };
