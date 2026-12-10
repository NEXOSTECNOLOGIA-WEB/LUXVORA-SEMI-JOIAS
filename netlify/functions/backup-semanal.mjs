/* Backup automático: todo domingo às 03:00 de Cuiabá (07:00 UTC — Cuiabá é UTC-4 o ano todo) */
import '../lib/pre.mjs';
import { fazerBackup } from '../lib/backup.mjs';
import { registrarErro } from '../lib/servidor.mjs';

export default async () => {
  try { const r = await fazerBackup('auto'); console.log('[backup]', r.chave, r.docs, 'documentos'); }
  catch (e) { console.error('[backup] falhou', e); await registrarErro({ origem: 'servidor', local: 'backup semanal', mensagem: e.message, stack: e.stack }); }
};

export const config = { schedule: '0 7 * * 0' };
