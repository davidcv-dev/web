(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  UQ.Preview = {
    renderQuoteHtml(quote, settings, taxes) {
      const s = settings || UQ.store.getSettings();
      const txList = taxes || UQ.store.getTaxes();
      const comp = s.company || {};
      const wm = s.watermark || {};
      const pdf = s.pdf || {};
      const cols = pdf.columns || {};
      const numFmt = (s.numbering && s.numbering.numberFormat) || 'es-BO';
      const taxDisp = s.taxDisplay || { summaryMode: 'grouped', groupedLabel: 'Impuestos' };

      const calc = UQ.TaxEngine.calculateQuote(quote, txList);
      const primary = pdf.primaryColor || '#0f4c81';
      const accent = pdf.accentColor || '#0ea5e9';
      const paperClass = pdf.paperSize === 'a4' ? 'paper-a4' : 'paper-letter';
      const tableStyleClass = 'style-' + (pdf.tableStyle || 'striped');

      // Watermark markup
      let watermarkHtml = '';
      if (wm.enabled) {
        const op = Math.max(0.02, Math.min(0.25, Number(wm.opacity) || 0.06));
        if (wm.type === 'logo' && comp.logo) {
          watermarkHtml = `<div class="pdf-watermark" style="opacity:${op}"><img src="${UQ.esc(comp.logo)}" alt="" style="transform:none" /></div>`;
        } else {
          const wmText = wm.text || comp.name || 'COTIZACION';
          watermarkHtml = `<div class="pdf-watermark" style="opacity:${op}"><div class="pdf-watermark-text" style="transform:none">${UQ.esc(wmText)}</div></div>`;
        }
      }

      // Company metadata lines
      const addrLine = [comp.address, comp.cityCountry].filter(Boolean).join(', ');
      const contactParts = [];
      if (comp.nit) contactParts.push(`NIT: ${comp.nit}`);
      if (comp.phones) contactParts.push(`Tel: ${comp.phones}`);
      const webParts = [];
      if (comp.email) webParts.push(comp.email);
      if (comp.website) webParts.push(comp.website);

      // Visible columns definition
      const colDefs = [];
      if (cols.image) colDefs.push({ key: 'image', label: 'Imagen', align: 'center', width: '44px' });
      if (cols.sku) colDefs.push({ key: 'sku', label: 'SKU', align: 'left', width: '78px' });
      if (cols.description !== false) colDefs.push({ key: 'description', label: 'Descripción', align: 'left' });
      if (cols.qty !== false) colDefs.push({ key: 'qty', label: 'Cant.', align: 'right', width: '50px' });
      if (cols.unit !== false) colDefs.push({ key: 'unit', label: 'Unidad', align: 'left', width: '64px' });
      if (cols.unitPrice !== false) colDefs.push({ key: 'unitPrice', label: 'P. Unit.', align: 'right', width: '82px' });
      if (cols.tax !== false) colDefs.push({ key: 'tax', label: 'Impuesto', align: 'left', width: '74px' });
      if (cols.amount !== false) colDefs.push({ key: 'amount', label: 'Importe', align: 'right', width: '92px' });

      const productMap = new Map((UQ.store ? UQ.store.getProducts() : []).map(p => [p.id, p]));

      const theadHtml = colDefs.map(c =>
        `<th style="text-align:${c.align};${c.width ? `width:${c.width};` : ''}">${UQ.esc(c.label)}</th>`
      ).join('');

      let tbodyHtml = '';
      if (!quote.items || !quote.items.length) {
        tbodyHtml = `<tr><td colspan="${colDefs.length}" style="text-align:center;padding:22px;color:#94a3b8;">Agrega productos o servicios en el panel izquierdo para verlos aquí.</td></tr>`;
      } else {
        tbodyHtml = quote.items.map((item, idx) => {
          const lc = calc.lines[idx];
          const prodRef = item.productId ? productMap.get(item.productId) : null;
          const imgSrc = item.image || (prodRef && prodRef.image) || '';
          const cells = colDefs.map(c => {
            switch (c.key) {
              case 'image':
                return `<td style="text-align:center">${imgSrc
                  ? `<img class="pdf-item-thumb" src="${UQ.esc(imgSrc)}" alt="" />`
                  : `<span style="color:#cbd5e1;font-size:9px">—</span>`}</td>`;
              case 'sku':
                return `<td class="mono" style="font-size:9px;color:#475569">${UQ.esc(item.sku || '—')}</td>`;
              case 'description':
                return `<td>
                  <div class="pdf-item-name">${UQ.esc(item.name || 'Ítem sin nombre')}</div>
                  ${item.description ? `<div class="pdf-item-desc">${UQ.esc(item.description)}</div>` : ''}
                </td>`;
              case 'qty':
                return `<td class="tabular" style="text-align:right;font-weight:600">${UQ.esc(UQ.formatQty(lc.qty, numFmt))}</td>`;
              case 'unit':
                return `<td>${UQ.esc(item.unit || 'Unidades')}</td>`;
              case 'unitPrice':
                return `<td class="tabular" style="text-align:right">${UQ.esc(UQ.formatMoney(lc.unitPrice, s))}</td>`;
              case 'tax':
                return `<td><span class="pdf-tax-tag">${UQ.esc(lc.taxLabel)}</span></td>`;
              case 'amount':
                return `<td class="tabular" style="text-align:right;font-weight:700">${UQ.esc(UQ.formatMoney(lc.lineTotal, s))}</td>`;
              default:
                return '<td></td>';
            }
          }).join('');
          return `<tr>${cells}</tr>`;
        }).join('');
      }

      // Tax rows in summary
      let taxRowsHtml = '';
      if (taxDisp.summaryMode === 'breakdown' && calc.breakdown.length > 0) {
        taxRowsHtml = calc.breakdown.map(b => `
          <div class="pdf-total-row">
            <span>${UQ.esc(b.label)}</span>
            <span>${UQ.esc(UQ.formatMoney(b.amount, s))}</span>
          </div>
        `).join('');
      } else {
        taxRowsHtml = `
          <div class="pdf-total-row">
            <span>${UQ.esc(taxDisp.groupedLabel || 'Impuestos')}</span>
            <span>${UQ.esc(UQ.formatMoney(calc.taxTotal, s))}</span>
          </div>
        `;
      }

      const adjustmentRowHtml = calc.manualEnabled && calc.manualAdjustment !== 0
        ? `<div class="pdf-total-row">
            <span>${UQ.esc(calc.manualAdjustmentLabel || 'Ajuste manual')}</span>
            <span>${UQ.esc(UQ.formatMoney(calc.manualAdjustment, s))}</span>
          </div>`
        : '';

      const footerText = comp.footerText || [comp.name, comp.website].filter(Boolean).join(' | ');

      return `
        <div class="pdf-sheet ${paperClass}" style="--pdf-primary:${UQ.esc(primary)};--pdf-accent:${UQ.esc(accent)}">
          <div class="pdf-top-bar"></div>
          ${watermarkHtml}
          <div class="pdf-content">
            <div class="pdf-header">
              <div class="pdf-company-block">
                ${comp.logo ? `<div class="pdf-logo-wrap"><img src="${UQ.esc(comp.logo)}" alt="Logo" /></div>` : ''}
                <div>
                  <h2 class="pdf-company-name">${UQ.esc(comp.name || 'MI EMPRESA')}</h2>
                  ${comp.subtitle ? `<div class="pdf-company-tagline">${UQ.esc(comp.subtitle)}</div>` : ''}
                  <div class="pdf-company-meta">
                    ${addrLine ? `<div>${UQ.esc(addrLine)}</div>` : ''}
                    ${contactParts.length ? `<div>${UQ.esc(contactParts.join('  |  '))}</div>` : ''}
                    ${webParts.length ? `<div>${UQ.esc(webParts.join('  |  '))}</div>` : ''}
                  </div>
                </div>
              </div>
              <div class="pdf-doc-box">
                <div class="pdf-doc-label">Cotización</div>
                <div class="pdf-doc-number">${UQ.esc(quote.number || 'S00001')}</div>
                <div class="pdf-doc-dates">
                  <div><strong>Fecha:</strong> ${UQ.esc(UQ.formatDateDisplay(quote.date))}</div>
                  <div><strong>Válida hasta:</strong> ${UQ.esc(UQ.formatDateDisplay(quote.validUntil))}</div>
                </div>
              </div>
            </div>

            <div class="pdf-info-grid">
              <div class="pdf-info-card">
                <div class="pdf-info-title">Cliente</div>
                <div class="pdf-client-name">${UQ.esc(quote.clientName || 'Cliente por definir')}</div>
                ${quote.clientNit ? `<div class="pdf-info-line"><strong>NIT / CI:</strong> ${UQ.esc(quote.clientNit)}</div>` : ''}
                ${quote.clientAddress ? `<div class="pdf-info-line">${UQ.esc(quote.clientAddress)}</div>` : ''}
                ${quote.clientPhone || quote.clientEmail ? `<div class="pdf-info-line">${UQ.esc([quote.clientPhone, quote.clientEmail].filter(Boolean).join(' · '))}</div>` : ''}
              </div>
              <div class="pdf-info-card secondary">
                <div class="pdf-info-title">Detalles Comerciales</div>
                <div class="pdf-info-line"><strong>Vendedor:</strong> ${UQ.esc(quote.seller || '—')}</div>
                ${quote.reference ? `<div class="pdf-info-line"><strong>Referencia:</strong> ${UQ.esc(quote.reference)}</div>` : ''}
                <div class="pdf-info-line"><strong>Moneda:</strong> ${UQ.esc((s.numbering && s.numbering.currency) || 'Bs.')}</div>
              </div>
            </div>

            <table class="pdf-table ${tableStyleClass}">
              <thead><tr>${theadHtml}</tr></thead>
              <tbody>${tbodyHtml}</tbody>
            </table>

            <div class="pdf-bottom-grid">
              <div>
                ${quote.notes ? `
                  <div class="pdf-notes-box">
                    <div class="pdf-notes-title">Notas y Condiciones</div>
                    <div class="pdf-notes-text">${UQ.esc(quote.notes)}</div>
                  </div>
                ` : ''}
              </div>
              <div class="pdf-totals-box">
                <div class="pdf-total-row">
                  <span>Subtotal</span>
                  <span>${UQ.esc(UQ.formatMoney(calc.subtotal, s))}</span>
                </div>
                ${taxRowsHtml}
                ${adjustmentRowHtml}
                <div class="pdf-total-row grand">
                  <span>TOTAL</span>
                  <span>${UQ.esc(UQ.formatMoney(calc.grandTotal, s))}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="pdf-footer">
            <span>${UQ.esc(footerText)}</span>
            <span class="pdf-page-num">Página 1/1</span>
          </div>
        </div>
      `;
    },

    printQuote(quote) {
      const printRoot = document.getElementById('print-root');
      if (!printRoot) return;
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      printRoot.innerHTML = this.renderQuoteHtml(quote, s, taxes);
      const oldTitle = document.title;
      document.title = `Cotizacion_${quote.number || 'documento'}`;
      setTimeout(() => {
        window.print();
        setTimeout(() => {
          document.title = oldTitle;
          printRoot.innerHTML = '';
        }, 300);
      }, 80);
    }
  };
})(window);
