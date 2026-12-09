import { fb, LX, mp, lista, aprovarPagamento } from './servidor.mjs';

/* confere os pagamentos do Mercado Pago com as vendas do sistema e corrige as aprovadas que ficaram pendentes */
export async function conciliarPeriodo(de, ate) {
  const { fs } = fb();
    const ini = new Date(de + 'T00:00:00-04:00').toISOString(); const fim = new Date(ate + 'T23:59:59-04:00').toISOString();
    const pays = [];
    for (let off = 0; off < 1000; off += 100) { const r = await mp('GET', `/v1/payments/search?sort=date_created&criteria=desc&range=date_created&begin_date=${encodeURIComponent(ini)}&end_date=${encodeURIComponent(fim)}&limit=100&offset=${off}`); const res = r.results || []; pays.push(...res); if (res.length < 100) break; }
    const peds = lista(await fs.collection('pedidos').where('criadoEm', '>=', LX.addDias(de, -3)).get()).filter((p) => p.criadoEm.slice(0, 10) <= LX.addDias(ate, 1));
    const porRef = {}; pays.forEach((x) => { if (!x.external_reference) return; (porRef[x.external_reference] = porRef[x.external_reference] || []).push(x); });
    const linhas = []; let corrigidos = 0;
    for (const p of peds) {
      const ps = porRef[p.id] || []; const ap = ps.find((x) => x.status === 'approved'); const est = ps.find((x) => ['refunded', 'charged_back', 'cancelled'].includes(x.status) && x.status_detail !== 'expired');
      const taxaReal = ap ? Math.round((ap.fee_details || []).reduce((s, f) => s + (Number(f.amount) || 0), 0) * 100) / 100 : 0;
      let problema = '';
      if (ap && p.pagamento.status !== 'aprovado' && p.status !== 'cancelado') { await aprovarPagamento(p.id, ap); corrigidos++; problema = 'Pago no Mercado Pago e pendente no sistema — corrigido agora'; }
      else if (ap && p.status === 'cancelado') problema = 'Venda cancelada mas o pagamento foi aprovado — verificar estorno';
      else if (p.pagamento.status === 'aprovado' && p.pagamento.mpId && !ap && est) problema = 'Pagamento estornado/contestado no Mercado Pago (' + est.status + ')';
      else if (ap && Math.abs(Number(ap.transaction_amount) - p.total) > 0.01) problema = 'Valor diferente do pedido';
      else if (ap && Math.abs(taxaReal - (p.pagamento.taxa || 0)) > 0.05) problema = 'Taxa real diferente da lançada';
      if (ps.length || (p.pagamento.status === 'aprovado' && p.pagamento.mpId)) linhas.push({ pedidoId: p.id, numero: p.numero, cliente: p.cliente.nome, total: p.total, statusSistema: p.pagamento.status, mpId: ap ? String(ap.id) : (ps[0] ? String(ps[0].id) : ''), statusMP: ap ? 'approved' : (ps[0] ? ps[0].status : '—'), valorMP: ap ? Number(ap.transaction_amount) : 0, taxaReal, taxaSistema: p.pagamento.taxa || 0, liquido: ap ? Number(ap.transaction_details && ap.transaction_details.net_received_amount) || Math.round((ap.transaction_amount - taxaReal) * 100) / 100 : 0, problema });
    }
    const semPedido = pays.filter((x) => x.status === 'approved' && x.external_reference && !peds.some((p) => p.id === x.external_reference) && String(x.external_reference).startsWith('pd_')).map((x) => ({ mpId: String(x.id), ref: x.external_reference, valor: x.transaction_amount }));
    const ok = pays.filter((x) => x.status === 'approved');
    return { de, ate, linhas: linhas.sort((a, b) => b.numero - a.numero), semPedido, corrigidos, totais: { aprovados: ok.length, bruto: Math.round(ok.reduce((s, x) => s + Number(x.transaction_amount || 0), 0) * 100) / 100, taxas: Math.round(ok.reduce((s, x) => s + (x.fee_details || []).reduce((a, f) => a + (Number(f.amount) || 0), 0), 0) * 100) / 100, liquido: Math.round(ok.reduce((s, x) => s + Number((x.transaction_details && x.transaction_details.net_received_amount) || 0), 0) * 100) / 100 } };
}
