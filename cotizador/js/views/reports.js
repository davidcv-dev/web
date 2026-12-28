(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  UQ.Views.reports = {
    render(container, topbarActions) {
      const s = UQ.store.getSettings();
      const quotes = UQ.store.getQuotes();
      const taxes = UQ.store.getTaxes();

      topbarActions.innerHTML = `
        <button class="btn" id="rep-export-csv">${UQ.icon('download')} Exportar CSV</button>
        <button class="btn btn-primary" id="rep-export-xlsx">${UQ.icon('fileSpreadsheet')} Exportar Excel</button>
      `;

      let totalSubtotal = 0;
      let totalTaxes = 0;
      let totalGrand = 0;
      const bySeller = new Map();
      const byClient = new Map();
      const byProduct = new Map();

      quotes.forEach(q => {
        const calc = UQ.TaxEngine.calculateQuote(q, taxes);
        totalSubtotal += calc.subtotal;
        totalTaxes += calc.taxTotal;
        totalGrand += calc.grandTotal;

        const seller = q.seller || 'Sin vendedor';
        if (!bySeller.has(seller)) bySeller.set(seller, { count: 0, approved: 0, total: 0 });
        const se = bySeller.get(seller);
        se.count++;
        if (q.status === 'approved') se.approved++;
        se.total += calc.grandTotal;

        const client = q.clientName || 'Sin cliente';
        if (!byClient.has(client)) byClient.set(client, { count: 0, total: 0 });
        const ce = byClient.get(client);
        ce.count++;
        ce.total += calc.grandTotal;

        (q.items || []).forEach((it, idx) => {
          const key = (it.name || 'Ítem').trim();
          const lc = calc.lines[idx];
          if (!byProduct.has(key)) byProduct.set(key, { qty: 0, total: 0, times: 0 });
          const pe = byProduct.get(key);
          pe.qty += lc.qty;
          pe.total += lc.lineTotal;
          pe.times++;
        });
      });

      const sellerList = Array.from(bySeller.entries()).sort((a, b) => b[1].total - a[1].total);
      const clientList = Array.from(byClient.entries()).sort((a, b) => b[1].total - a[1].total);
      const productList = Array.from(byProduct.entries()).sort((a, b) => b[1].total - a[1].total).slice(0, 10);

      const maxClient = clientList.length ? clientList[0][1].total : 1;

      container.innerHTML = `
        <div class="grid grid-3" style="margin-bottom:18px">
          <div class="kpi-card">
            <span class="kpi-label">Subtotal acumulado</span>
            <div class="kpi-value tabular">${UQ.esc(UQ.formatMoney(totalSubtotal, s))}</div>
            <div class="kpi-sub">Base imponible total (${quotes.length} cotizaciones)</div>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Impuestos acumulados</span>
            <div class="kpi-value tabular">${UQ.esc(UQ.formatMoney(totalTaxes, s))}</div>
            <div class="kpi-sub">Según reglas configuradas por partida</div>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Monto total cotizado</span>
            <div class="kpi-value tabular" style="color:var(--brand)">${UQ.esc(UQ.formatMoney(totalGrand, s))}</div>
            <div class="kpi-sub">Promedio: ${UQ.esc(UQ.formatMoney(quotes.length ? totalGrand / quotes.length : 0, s))} / cotización</div>
          </div>
        </div>

        <div class="grid grid-2" style="margin-bottom:18px">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('clients')} Top clientes por monto</h2>
            </div>
            <div class="card-body">
              ${clientList.length ? clientList.slice(0, 8).map(([name, info]) => {
                const pct = maxClient > 0 ? Math.round((info.total / maxClient) * 100) : 0;
                return `
                  <div class="bar-row">
                    <div class="bar-label-line">
                      <span><strong>${UQ.esc(name)}</strong> (${info.count})</span>
                      <span class="tabular"><strong>${UQ.esc(UQ.formatMoney(info.total, s))}</strong></span>
                    </div>
                    <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              }).join('') : '<p style="color:var(--text-muted);margin:0">Sin datos registrados.</p>'}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('reports')} Rendimiento por vendedor</h2>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th class="text-right">Cotizaciones</th>
                    <th class="text-right">Aprobadas</th>
                    <th class="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${sellerList.length ? sellerList.map(([name, info]) => `
                    <tr>
                      <td><strong>${UQ.esc(name)}</strong></td>
                      <td class="text-right tabular">${info.count}</td>
                      <td class="text-right tabular">${info.approved}</td>
                      <td class="text-right tabular"><strong>${UQ.esc(UQ.formatMoney(info.total, s))}</strong></td>
                    </tr>
                  `).join('') : '<tr><td colspan="4" class="text-center" style="color:var(--text-muted)">Sin datos</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${UQ.icon('products')} Productos y servicios más cotizados</h2>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Producto / Servicio</th>
                  <th class="text-right">Apariciones</th>
                  <th class="text-right">Cantidad total</th>
                  <th class="text-right">Importe cotizado</th>
                </tr>
              </thead>
              <tbody>
                ${productList.length ? productList.map(([name, info]) => `
                  <tr>
                    <td><strong>${UQ.esc(name)}</strong></td>
                    <td class="text-right tabular">${info.times}</td>
                    <td class="text-right tabular">${UQ.esc(UQ.formatQty(info.qty, s.numbering.numberFormat))}</td>
                    <td class="text-right tabular"><strong>${UQ.esc(UQ.formatMoney(info.total, s))}</strong></td>
                  </tr>
                `).join('') : '<tr><td colspan="4" class="text-center" style="color:var(--text-muted)">Sin datos</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      topbarActions.querySelector('#rep-export-csv').addEventListener('click', () => {
        UQ.CatalogIO.exportQuotesReport(quotes, 'csv');
      });
      topbarActions.querySelector('#rep-export-xlsx').addEventListener('click', () => {
        UQ.CatalogIO.exportQuotesReport(quotes, 'xlsx');
      });
    }
  };
})(window);
