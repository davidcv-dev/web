(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  UQ.PdfExporter = {
    async exportQuote(quote) {
      if (!global.jspdf || !global.jspdf.jsPDF) {
        UQ.toast('No se encontró el motor jsPDF. Usando impresión limpia como alternativa.', 'warning');
        UQ.Preview.printQuote(quote);
        return;
      }

      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const comp = s.company || {};
      const wm = s.watermark || {};
      const pdfCfg = s.pdf || {};
      const cols = pdfCfg.columns || {};
      const taxDisp = s.taxDisplay || { summaryMode: 'grouped', groupedLabel: 'Impuestos' };
      const numFmt = (s.numbering && s.numbering.numberFormat) || 'es-BO';
      const calc = UQ.TaxEngine.calculateQuote(quote, taxes);

      const { jsPDF } = global.jspdf;
      const format = pdfCfg.paperSize === 'a4' ? 'a4' : 'letter';
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format });

      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const marginX = 14;
      const contentW = pageW - marginX * 2;
      const primaryRgb = UQ.hexToRgb(pdfCfg.primaryColor || '#0f4c81');
      const accentRgb = UQ.hexToRgb(pdfCfg.accentColor || '#0ea5e9');

      // Preload logo PNG and item thumbnails if image column enabled
      const logoPng = comp.logo ? await UQ.imageToPngDataUrl(comp.logo, 320) : null;
      const productMap = new Map((UQ.store ? UQ.store.getProducts() : []).map(p => [p.id, p]));
      const itemThumbMap = {};
      if (cols.image && quote.items && quote.items.length) {
        await Promise.all(quote.items.map(async (it, i) => {
          const prodRef = it.productId ? productMap.get(it.productId) : null;
          const imgSrc = it.image || (prodRef && prodRef.image) || '';
          if (imgSrc) {
            itemThumbMap[i] = await UQ.imageToPngDataUrl(imgSrc, 140);
          }
        }));
      }

      // Helper: draw subtle watermark BEHIND page content
      const drawWatermarkOnCurrentPage = () => {
        if (!wm.enabled) return;
        const opacity = Math.max(0.02, Math.min(0.22, Number(wm.opacity) || 0.06));
        doc.saveGraphicsState();
        try {
          if (doc.GState) {
            doc.setGState(new doc.GState({ opacity }));
          }
        } catch (e) {}

        if (wm.type === 'logo' && logoPng && logoPng.dataUrl) {
          const maxWmW = pageW * 0.48;
          const maxWmH = pageH * 0.34;
          let w = maxWmW;
          let h = w / (logoPng.ratio || 1);
          if (h > maxWmH) {
            h = maxWmH;
            w = h * (logoPng.ratio || 1);
          }
          doc.addImage(logoPng.dataUrl, 'PNG', (pageW - w) / 2, (pageH - h) / 2, w, h);
        } else {
          const wmText = (wm.text || comp.name || 'COTIZACION').toUpperCase();
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(46);
          doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          doc.text(wmText, pageW / 2, pageH / 2, { align: 'center', baseline: 'middle' });
        }
        doc.restoreGraphicsState();
      };

      // Draw top color bar + watermark on page 1 before content
      drawWatermarkOnCurrentPage();
      doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.rect(0, 0, pageW * 0.65, 2.2, 'F');
      doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.rect(pageW * 0.65, 0, pageW * 0.35, 2.2, 'F');

      // --- HEADER ---
      let y = 11;
      let textLeftX = marginX;

      if (logoPng && logoPng.dataUrl) {
        const box = 20;
        let lw = box;
        let lh = lw / (logoPng.ratio || 1);
        if (lh > box) {
          lh = box;
          lw = lh * (logoPng.ratio || 1);
        }
        doc.addImage(logoPng.dataUrl, 'PNG', marginX, y, lw, lh);
        textLeftX = marginX + lw + 4.5;
      }

      const maxCompanyTextW = contentW * 0.62 - (textLeftX - marginX);
      let cy = y + 4.5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(String(comp.name || 'MI EMPRESA'), textLeftX, cy);
      cy += 4.2;

      if (comp.subtitle) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        const subLines = doc.splitTextToSize(String(comp.subtitle).toUpperCase(), Math.max(45, maxCompanyTextW));
        doc.text(subLines, textLeftX, cy);
        cy += subLines.length * 3.2 + 0.8;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(71, 85, 105);
      const addrFull = [comp.address, comp.cityCountry].filter(Boolean).join(', ');
      if (addrFull) {
        const lines = doc.splitTextToSize(addrFull, Math.max(45, maxCompanyTextW));
        doc.text(lines, textLeftX, cy);
        cy += lines.length * 3.3;
      }
      const contactLine = [
        comp.nit ? `NIT: ${comp.nit}` : '',
        comp.phones ? `Tel: ${comp.phones}` : ''
      ].filter(Boolean).join('  |  ');
      if (contactLine) {
        doc.text(contactLine, textLeftX, cy);
        cy += 3.3;
      }
      const webLine = [comp.email, comp.website].filter(Boolean).join('  |  ');
      if (webLine) {
        doc.text(webLine, textLeftX, cy);
        cy += 3.3;
      }

      // Right side: Quote Number & Dates
      const rightX = pageW - marginX;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('COTIZACIÓN', rightX, y + 3.5, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(String(quote.number || 'S00001'), rightX, y + 10.5, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(51, 65, 85);
      doc.text(`Fecha: ${UQ.formatDateDisplay(quote.date)}`, rightX, y + 15.5, { align: 'right' });
      doc.text(`Válida hasta: ${UQ.formatDateDisplay(quote.validUntil)}`, rightX, y + 19.5, { align: 'right' });

      y = Math.max(cy, y + 22) + 2;
      doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.setLineWidth(0.6);
      doc.line(marginX, y, pageW - marginX, y);
      y += 4.5;

      // --- CLIENT & DETAILS CARDS ---
      const gap = 5;
      const leftCardW = contentW * 0.56;
      const rightCardW = contentW - leftCardW - gap;

      const clientLines = [];
      if (quote.clientNit) clientLines.push(`NIT / CI: ${quote.clientNit}`);
      if (quote.clientAddress) clientLines.push(quote.clientAddress);
      const clientContact = [quote.clientPhone, quote.clientEmail].filter(Boolean).join(' · ');
      if (clientContact) clientLines.push(clientContact);

      const metaLines = [
        `Vendedor: ${quote.seller || '—'}`,
        quote.reference ? `Referencia: ${quote.reference}` : null,
        `Moneda: ${(s.numbering && s.numbering.currency) || 'Bs.'}`
      ].filter(Boolean);

      const clientWrapped = clientLines.flatMap(l => doc.splitTextToSize(l, leftCardW - 7));
      const metaWrapped = metaLines.flatMap(l => doc.splitTextToSize(l, rightCardW - 7));
      const cardH = Math.max(18, 10 + Math.max(clientWrapped.length + 1, metaWrapped.length) * 3.6);

      // Left client card
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, y, leftCardW, cardH, 1.5, 1.5, 'FD');
      doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.rect(marginX, y, 1.2, cardH, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text('CLIENTE', marginX + 4, y + 4.3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(String(quote.clientName || 'Cliente por definir'), marginX + 4, y + 9);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      clientWrapped.forEach((line, i) => {
        doc.text(line, marginX + 4, y + 13 + i * 3.5);
      });

      // Right details card
      const rx = marginX + leftCardW + gap;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(rx, y, rightCardW, cardH, 1.5, 1.5, 'FD');
      doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.rect(rx, y, 1.2, cardH, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text('DETALLES COMERCIALES', rx + 4, y + 4.3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      metaWrapped.forEach((line, i) => {
        doc.text(line, rx + 4, y + 9 + i * 3.8);
      });

      y += cardH + 5;

      // --- TABLE CONFIGURATION ---
      const colSchema = [];
      if (cols.image) colSchema.push({ key: 'image', header: 'IMAGEN', halign: 'center', cellWidth: 14 });
      if (cols.sku) colSchema.push({ key: 'sku', header: 'SKU', halign: 'left', cellWidth: 20 });
      if (cols.description !== false) colSchema.push({ key: 'description', header: 'DESCRIPCIÓN', halign: 'left' });
      if (cols.qty !== false) colSchema.push({ key: 'qty', header: 'CANT.', halign: 'right', cellWidth: 13 });
      if (cols.unit !== false) colSchema.push({ key: 'unit', header: 'UNIDAD', halign: 'left', cellWidth: 17 });
      if (cols.unitPrice !== false) colSchema.push({ key: 'unitPrice', header: 'P. UNIT.', halign: 'right', cellWidth: 21 });
      if (cols.tax !== false) colSchema.push({ key: 'tax', header: 'IMPUESTO', halign: 'left', cellWidth: 19 });
      if (cols.amount !== false) colSchema.push({ key: 'amount', header: 'IMPORTE', halign: 'right', cellWidth: 24 });

      const head = [colSchema.map(c => c.header)];
      const body = (quote.items || []).map((item, idx) => {
        const lc = calc.lines[idx];
        return colSchema.map(c => {
          switch (c.key) {
            case 'image': return '';
            case 'sku': return item.sku || '—';
            case 'description':
              return item.description ? `${item.name || ''}\n${item.description}` : (item.name || '');
            case 'qty': return UQ.formatQty(lc.qty, numFmt);
            case 'unit': return item.unit || 'Unidades';
            case 'unitPrice': return UQ.formatMoney(lc.unitPrice, s);
            case 'tax': return lc.taxLabel;
            case 'amount': return UQ.formatMoney(lc.lineTotal, s);
            default: return '';
          }
        });
      });

      const columnStyles = {};
      const imgColIndex = colSchema.findIndex(c => c.key === 'image');
      const descColIndex = colSchema.findIndex(c => c.key === 'description');
      const amountColIndex = colSchema.findIndex(c => c.key === 'amount');

      colSchema.forEach((c, i) => {
        columnStyles[i] = {
          halign: c.halign,
          valign: 'middle'
        };
        if (c.cellWidth) columnStyles[i].cellWidth = c.cellWidth;
        if (i === amountColIndex) columnStyles[i].fontStyle = 'bold';
      });

      const tblStyle = pdfCfg.tableStyle || 'striped';
      const themeMap = {
        modern: 'plain',
        striped: 'striped',
        grid: 'grid',
        minimal: 'plain'
      };

      const headStyles = tblStyle === 'minimal'
        ? {
            fillColor: [255, 255, 255],
            textColor: primaryRgb,
            fontStyle: 'bold',
            fontSize: 7.5,
            lineColor: primaryRgb,
            lineWidth: { bottom: 0.6, top: 0, left: 0, right: 0 },
            cellPadding: { top: 2.8, bottom: 2.8, left: 2.2, right: 2.2 }
          }
        : {
            fillColor: primaryRgb,
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7.5,
            cellPadding: { top: 2.8, bottom: 2.8, left: 2.2, right: 2.2 }
          };

      doc.autoTable({
        startY: y,
        margin: { left: marginX, right: marginX, bottom: 22, top: 14 },
        head,
        body,
        theme: themeMap[tblStyle] || 'striped',
        showHead: 'everyPage',
        rowPageBreak: 'avoid',
        styles: {
          font: 'helvetica',
          fontSize: 8,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: tblStyle === 'grid' ? 0.25 : 0.15,
          cellPadding: { top: 2.6, bottom: 2.6, left: 2.2, right: 2.2 },
          minCellHeight: cols.image ? 11 : 7
        },
        headStyles,
        alternateRowStyles: tblStyle === 'striped' ? { fillColor: [246, 249, 252] } : {},
        columnStyles,
        willDrawPage(data) {
          if (data.pageNumber > 1) {
            drawWatermarkOnCurrentPage();
            doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
            doc.rect(0, 0, pageW * 0.65, 2.2, 'F');
            doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
            doc.rect(pageW * 0.65, 0, pageW * 0.35, 2.2, 'F');
          }
        },
        didParseCell(data) {
          if (data.section === 'head') {
            data.cell.styles.halign = colSchema[data.column.index].halign;
          }
          if (data.section === 'body' && data.column.index === descColIndex) {
            data.cell.styles.fontStyle = 'normal';
          }
        },
        didDrawCell(data) {
          if (data.section === 'body' && data.column.index === imgColIndex && imgColIndex >= 0) {
            const thumb = itemThumbMap[data.row.index];
            if (thumb && thumb.dataUrl) {
              const maxBox = Math.min(data.cell.height - 2, data.cell.width - 2, 10.5);
              let iw = maxBox;
              let ih = iw / (thumb.ratio || 1);
              if (ih > maxBox) {
                ih = maxBox;
                iw = ih * (thumb.ratio || 1);
              }
              const ix = data.cell.x + (data.cell.width - iw) / 2;
              const iy = data.cell.y + (data.cell.height - ih) / 2;
              doc.addImage(thumb.dataUrl, 'PNG', ix, iy, iw, ih);
            }
          }
        }
      });

      // --- BOTTOM SECTION: NOTES + TOTALS ---
      let afterY = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY + 6 : y + 10;

      // Build totals rows list
      const totalRows = [
        { label: 'Subtotal', value: UQ.formatMoney(calc.subtotal, s), grand: false }
      ];
      if (taxDisp.summaryMode === 'breakdown' && calc.breakdown.length > 0) {
        calc.breakdown.forEach(b => {
          totalRows.push({ label: b.label, value: UQ.formatMoney(b.amount, s), grand: false });
        });
      } else {
        totalRows.push({
          label: taxDisp.groupedLabel || 'Impuestos',
          value: UQ.formatMoney(calc.taxTotal, s),
          grand: false
        });
      }
      if (calc.manualEnabled && calc.manualAdjustment !== 0) {
        totalRows.push({
          label: calc.manualAdjustmentLabel || 'Ajuste manual',
          value: UQ.formatMoney(calc.manualAdjustment, s),
          grand: false
        });
      }
      totalRows.push({ label: 'TOTAL', value: UQ.formatMoney(calc.grandTotal, s), grand: true });

      const notesW = contentW * 0.56;
      const totalsW = contentW * 0.40;
      const totalsX = pageW - marginX - totalsW;

      const noteLines = quote.notes
        ? doc.splitTextToSize(String(quote.notes), notesW - 6)
        : [];
      const notesBoxH = noteLines.length ? Math.max(18, 9 + noteLines.length * 3.5) : 0;
      const totalsBoxH = (totalRows.length - 1) * 7.2 + 9.2;
      const blockH = Math.max(notesBoxH, totalsBoxH);

      // Avoid page break overflow for summary block
      if (afterY + blockH > pageH - 22) {
        doc.addPage();
        drawWatermarkOnCurrentPage();
        doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        doc.rect(0, 0, pageW * 0.65, 2.2, 'F');
        doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        doc.rect(pageW * 0.65, 0, pageW * 0.35, 2.2, 'F');
        afterY = 14;
      }

      // Draw Notes Box
      if (noteLines.length) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.roundedRect(marginX, afterY, notesW, notesBoxH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        doc.text('NOTAS Y CONDICIONES', marginX + 3.2, afterY + 4.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(71, 85, 105);
        noteLines.forEach((line, i) => {
          doc.text(line, marginX + 3.2, afterY + 8.8 + i * 3.4);
        });
      }

      // Draw Totals Box
      let ty = afterY;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      totalRows.forEach((row, idx) => {
        const rh = row.grand ? 9.2 : 7.2;
        if (row.grand) {
          doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          doc.rect(totalsX, ty, totalsW, rh, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(255, 255, 255);
          doc.text(row.label, totalsX + 3.5, ty + 6);
          doc.text(row.value, totalsX + totalsW - 3.5, ty + 6, { align: 'right' });
        } else {
          doc.setFillColor(255, 255, 255);
          doc.rect(totalsX, ty, totalsW, rh, 'FD');
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          doc.text(row.label, totalsX + 3.5, ty + 4.8);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(row.value, totalsX + totalsW - 3.5, ty + 4.8, { align: 'right' });
        }
        ty += rh;
      });

      // --- FOOTER & PAGINATION ON EVERY PAGE (Página X/Y) ---
      const totalPages = doc.internal.getNumberOfPages();
      const footerText = comp.footerText || [comp.name, comp.website].filter(Boolean).join(' | ');
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        const fy = pageH - 11;
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.line(marginX, fy - 3.5, pageW - marginX, fy - 3.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        const footerClipped = doc.splitTextToSize(String(footerText), contentW - 28)[0] || '';
        doc.text(footerClipped, marginX, fy);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        doc.text(`Página ${p}/${totalPages}`, pageW - marginX, fy, { align: 'right' });
      }

      const safeNum = String(quote.number || 'cotizacion').replace(/[^a-zA-Z0-9_-]/g, '');
      const safeClient = String(quote.clientName || '').trim().replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 28);
      const filename = safeClient ? `Cotizacion_${safeNum}_${safeClient}.pdf` : `Cotizacion_${safeNum}.pdf`;
      doc.save(filename);
      UQ.toast(`PDF descargado: ${filename}`, 'success');
    }
  };
})(window);
