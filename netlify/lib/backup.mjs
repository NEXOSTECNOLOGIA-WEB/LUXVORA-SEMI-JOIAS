import { getStore } from '@netlify/blobs';
import { fb, COLS, LX } from './servidor.mjs';
/* copia todas as coleções para o Netlify Blobs (mantém os 12 mais recentes) */
export async function fazerBackup(tipo = 'auto') {
  const { fs } = fb(); const out = { geradoEm: LX.agoraISO(), tipo, colecoes: {} };
  for (const c of COLS.concat(['sistema'])) { const qs = await fs.collection(c).get(); out.colecoes[c] = qs.docs.map((d) => Object.assign({ _id: d.id }, d.data())); }
  const chave = 'backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + tipo + '.json';
  const st = getStore({ name: 'backups', consistency: 'strong' }); await st.set(chave, JSON.stringify(out));
  const { blobs } = await st.list(); const velhos = blobs.map((x) => x.key).sort().reverse().slice(12); await Promise.all(velhos.map((k) => st.delete(k)));
  return { ok: true, chave, docs: Object.values(out.colecoes).reduce((s, a) => s + a.length, 0) };
}

