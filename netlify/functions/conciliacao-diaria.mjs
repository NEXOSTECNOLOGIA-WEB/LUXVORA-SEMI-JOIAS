/* Conciliação automática com o Mercado Pago: todo dia às 06:00 de Cuiabá (10:00 UTC), últimos 3 dias */
import '../lib/pre.mjs';
import { fb, LX, mpAtivo, registrarErro } from '../lib/servidor.mjs';
import { conciliarPeriodo } from '../lib/conciliacao.mjs';

export default async () => {
  if (!mpAtivo()) return;
  try {
    const ate = LX.hojeISO(); const de = LX.addDias(ate, -3);
    const r = await conciliarPeriodo(de, ate); const { fs } = fb();
    const probs = r.linhas.filter((l) => l.problema && !/corrigido|Taxa real/.test(l.problema));
    if (r.corrigidos || probs.length) {
      const al = { id: LX.uid('al_'), ts: LX.agoraISO(), tipo: 'conciliacao', usuario: 'Conciliação automática', desc: `${r.corrigidos} venda(s) corrigida(s) · ${probs.length} ponto(s) para conferir`, lido: false };
      await fs.doc('alertas/' + al.id).set(al);
    }
    console.log('[conciliação]', de, ate, r.linhas.length, 'pagamentos', r.corrigidos, 'corrigidos', probs.length, 'alertas');
  } catch (e) { console.error('[conciliação] falhou', e); await registrarErro({ origem: 'servidor', local: 'conciliação diária (06:00)', mensagem: e.message, stack: e.stack }); }
};

export const config = { schedule: '0 10 * * *' };
