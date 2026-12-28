(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  UQ.Views.dashboard = {
    render(container, topbarActions) {
      const s = UQ.store.getSettings();
      const quotes = UQ.store.getQuotes();
      const taxes = UQ.store.getTaxes();
      const products = UQ.store.getProducts();
      const clients = UQ.store.getClients();

      const now = new Date();
      const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      let monthCount = 0;
      let monthAmount = 0;
      let approvedAmount = 0;
      let approvedCount = 0;
      const statusCounts = { draft: 0, sent: 0, approved: 0, expired: 0 };
      const statusAmounts = { draft: 0, sent: 0, approved: 0, expired: 0 };

      const enriched = quotes.map(q => {
        const calc = UQ.TaxEngine.calculateQuote(q, taxes);
        const st = statusCounts[q.status] !== undefined ? q.status : 'draft';
        statusCounts[st]++;
        statusAmounts[st] += calc.grandTotal;
        if (String(q.date || '').startsWith(curYM)) {
          monthCount++;
          monthAmount += calc.grandTotal;
        }
        if (st === 'approved') {
          approvedCount++;
          approvedAmount += calc.grandTotal;
        }
        return { quote: q, calc };
      });

      const approvalRate = quotes.length ? Math.round((approvedCount / quotes.length) * 100) : 0;
      const totalPipeline = Object.values(statusAmounts).reduce((a, b) => a + b, 0);

      topbarActions.innerHTML = `
        <button class="btn" id="dash-btn-backup">${UQ.icon('download')} Respaldo JSON</button>
        <button class="btn btn-primary" id="dash-btn-new">${UQ.icon('plus')} Nueva cotización</button>
      `;

      const monthNames = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
      const monthLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

      const statusBarsHtml = Object.keys(UQ.STATUS_META).map(key => {
        const meta = UQ.STATUS_META[key];
        const amt = statusAmounts[key];
        const cnt = statusCounts[key];
        const pct = totalPipeline > 0 ? Math.round((amt / totalPipeline) * 100) : 0;
        const colorMap = {
          draft: '#64748b',
          sent: '#3b82f6',
          approved: '#10b981',
          expired: '#ef4444'
        };
        return `
          <div class="bar-row">
            <div class="bar-label-line">
              <span><strong>${meta.label}</strong> (${cnt})</span>
              <span class="tabular"><strong>${UQ.esc(UQ.formatMoney(amt, s))}</strong> · ${pct}%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%;background:${colorMap[key]}"></div>
            </div>
          </div>
        `;
      }).join('');

      const recentRowsHtml = enriched.slice(0, 6).map(({ quote: q, calc }) => {
        const meta = UQ.STATUS_META[q.status] || UQ.STATUS_META.draft;
        return `
          <tr>
            <td><a href="#" class="mono" style="font-weight:700" data-open-quote="${UQ.esc(q.id)}">${UQ.esc(q.number)}</a></td>
            <td><strong>${UQ.esc(q.clientName || 'Sin cliente')}</strong></td>
            <td style="color:var(--text-secondary)">${UQ.esc(UQ.formatDateDisplay(q.date))}</td>
            <td><span class="badge ${meta.badgeClass}">${meta.label}</span></td>
            <td class="text-right tabular"><strong>${UQ.esc(UQ.formatMoney(calc.grandTotal, s))}</strong></td>
            <td class="text-right">
              <div style="display:inline-flex;gap:4px">
                <button class="icon-btn sm" title="Editar" data-open-quote="${UQ.esc(q.id)}">${UQ.icon('edit')}</button>
                <button class="icon-btn sm" title="Descargar PDF" data-pdf-quote="${UQ.esc(q.id)}">${UQ.icon('download')}</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <div class="grid grid-4" style="margin-bottom:18px">
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Cotizado en ${monthLabel}</span>
              <div class="kpi-icon">${UQ.icon('quotes')}</div>
            </div>
            <div class="kpi-value tabular">${UQ.esc(UQ.formatMoney(monthAmount, s))}</div>
            <div class="kpi-sub">${monthCount} cotización${monthCount === 1 ? '' : 'es'} emitida${monthCount === 1 ? '' : 's'} este mes</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Monto Aprobado</span>
              <div class="kpi-icon success">${UQ.icon('check')}</div>
            </div>
            <div class="kpi-value tabular">${UQ.esc(UQ.formatMoney(approvedAmount, s))}</div>
            <div class="kpi-sub">${approvedCount} aprobada${approvedCount === 1 ? '' : 's'} (${approvalRate}% de cierre)</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Total Histórico</span>
              <div class="kpi-icon info">${UQ.icon('reports')}</div>
            </div>
            <div class="kpi-value tabular">${UQ.esc(UQ.formatMoney(totalPipeline, s))}</div>
            <div class="kpi-sub">${quotes.length} cotización${quotes.length === 1 ? '' : 'es'} registrada${quotes.length === 1 ? '' : 's'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Catálogo y Clientes</span>
              <div class="kpi-icon warning">${UQ.icon('products')}</div>
            </div>
            <div class="kpi-value tabular">${products.length} <span style="font-size:14px;font-weight:600;color:var(--text-muted)">ítems</span></div>
            <div class="kpi-sub">${clients.length} cliente${clients.length === 1 ? '' : 's'} · ${taxes.filter(t => t.active).length} impuestos activos</div>
          </div>
        </div>

        <div class="grid" style="grid-template-columns: 1.5fr 1fr; align-items:start">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('quotes')} Cotizaciones recientes</h2>
              <button class="btn btn-sm btn-ghost" id="dash-view-all">Ver todas ${UQ.icon('chevronRight')}</button>
            </div>
            <div class="table-wrap">
              ${enriched.length ? `
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Cliente</th>
                      <th>Fecha</th>
                      <th>Estado</th>
                      <th class="text-right">Total</th>
                      <th class="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>${recentRowsHtml}</tbody>
                </table>
              ` : `
                <div class="empty-state">
                  <div class="empty-icon">${UQ.icon('quotes')}</div>
                  <h3>Aún no hay cotizaciones</h3>
                  <p>Crea tu primera cotización comercial en segundos con vista previa PDF en tiempo real.</p>
                  <button class="btn btn-primary" id="dash-empty-new">${UQ.icon('plus')} Crear cotización</button>
                </div>
              `}
            </div>
          </div>

          <div class="grid" style="gap:16px">
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('reports')} Distribución por estado</h2>
              </div>
              <div class="card-body">${statusBarsHtml}</div>
            </div>

            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('sparkles')} Accesos rápidos</h2>
              </div>
              <div class="card-body" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <button class="btn" data-nav="products">${UQ.icon('products')} Catálogo</button>
                <button class="btn" data-nav="clients">${UQ.icon('clients')} Clientes</button>
                <button class="btn" data-nav="taxes">${UQ.icon('taxes')} Impuestos</button>
                <button class="btn" data-nav="settings">${UQ.icon('settings')} Configurar PDF</button>
              </div>
            </div>
          </div>
        </div>
      `;

      // Events
      topbarActions.querySelector('#dash-btn-new').addEventListener('click', () => UQ.App.createAndEditQuote());
      topbarActions.querySelector('#dash-btn-backup').addEventListener('click', () => {
        UQ.store.exportBackupJson();
        UQ.toast('Respaldo JSON descargado.', 'success');
      });

      const viewAll = container.querySelector('#dash-view-all');
      if (viewAll) viewAll.addEventListener('click', () => UQ.App.navigate('quotes'));

      const emptyNew = container.querySelector('#dash-empty-new');
      if (emptyNew) emptyNew.addEventListener('click', () => UQ.App.createAndEditQuote());

      container.querySelectorAll('[data-open-quote]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          UQ.App.openQuoteEditor(el.dataset.openQuote);
        });
      });

      container.querySelectorAll('[data-pdf-quote]').forEach(el => {
        el.addEventListener('click', () => {
          const q = UQ.store.getQuoteById(el.dataset.pdfQuote);
          if (q) UQ.PdfExporter.exportQuote(q);
        });
      });

      container.querySelectorAll('[data-nav]').forEach(el => {
        el.addEventListener('click', () => UQ.App.navigate(el.dataset.nav));
      });
    }
  };
})(window);
