/* Serve as fotos das peças guardadas no Netlify Blobs — GET /api/foto/<chave> */
import { getStore } from '@netlify/blobs';

export default async (req, context) => {
  const chave = String(context.params.chave || '');
  if (!/^ft_[a-z0-9]+\.(jpg|png|webp)$/i.test(chave)) return new Response('Não encontrado', { status: 404 });
  const r = await getStore({ name: 'fotos', consistency: 'strong' }).getWithMetadata(chave, { type: 'arrayBuffer' });
  if (!r) return new Response('Não encontrado', { status: 404 });
  return new Response(r.data, { headers: { 'content-type': (r.metadata && r.metadata.tipo) || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
};

export const config = { path: '/api/foto/:chave', method: 'GET' };
