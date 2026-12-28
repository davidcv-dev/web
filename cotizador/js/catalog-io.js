(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  UQ.CatalogIO = {
    exportProducts(format) {
      const products = UQ.store.getProducts();
      const taxes = UQ.store.getTaxes();
      const taxMap = new Map(taxes.map(t => [t.id, t.shortLabel || t.name]));

      const rows = products.map(p => ({
        SKU: p.sku || '',
        Nombre: p.name || '',
        Descripcion: p.description || '',
        Categoria: p.category || '',
        Unidad: p.unit || 'Unidades',
        Precio: UQ.round2(p.price),
        Impuesto: taxMap.get(p.taxId) || '',
        ImagenURL: (p.image && !p.image.startsWith('data:')) ? p.image : ''
      }));

      if (format === 'csv' || !global.XLSX) {
        this._downloadCsv(rows, `catalogo-productos-${UQ.todayISO()}.csv`);
        UQ.toast(`Catálogo exportado a CSV (${rows.length} productos).`, 'success');
        return;
      }

      const ws = global.XLSX.utils.json_to_sheet(rows);
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, ws, 'Productos');
      global.XLSX.writeFile(wb, `catalogo-productos-${UQ.todayISO()}.xlsx`);
      UQ.toast(`Catálogo exportado a Excel (${rows.length} productos).`, 'success');
    },

    downloadTemplate(format) {
      const sample = [
        {
          SKU: 'PROD-001',
          Nombre: 'Cable UTP Cat6 Exterior (Caja 305m)',
          Descripcion: 'Bobina de cable UTP categoría 6 blindado para exterior',
          Categoria: 'Networking',
          Unidad: 'Rollos',
          Precio: 650,
          Impuesto: 'IVA 13%',
          ImagenURL: ''
        },
        {
          SKU: 'SRV-002',
          Nombre: 'Configuración de Router MikroTik',
          Descripcion: 'Configuración de balanceo, firewall y QoS',
          Categoria: 'Servicios',
          Unidad: 'Horas',
          Precio: 120,
          Impuesto: 'Recargo 16%',
          ImagenURL: ''
        }
      ];

      if (format === 'csv' || !global.XLSX) {
        this._downloadCsv(sample, 'plantilla-catalogo.csv');
      } else {
        const ws = global.XLSX.utils.json_to_sheet(sample);
        const wb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
        global.XLSX.writeFile(wb, 'plantilla-catalogo.xlsx');
      }
      UQ.toast('Plantilla descargada.', 'success');
    },

    parseFile(file) {
      return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('No se seleccionó archivo.'));
        const taxes = UQ.store.getTaxes();
        const defaultTaxId = UQ.store.getDefaultTaxId();

        const mapTaxName = (raw) => {
          if (!raw) return defaultTaxId;
          const q = String(raw).toLowerCase().trim();
          const exact = taxes.find(t =>
            (t.id && t.id.toLowerCase() === q) ||
            (t.shortLabel && t.shortLabel.toLowerCase() === q) ||
            (t.name && t.name.toLowerCase() === q)
          );
          if (exact) return exact.id;
          const byNum = q.match(/(\d+(?:[.,]\d+)?)/);
          if (byNum) {
            const rate = parseFloat(byNum[1].replace(',', '.'));
            const matchRate = taxes.find(t => Number(t.rate) === rate);
            if (matchRate) return matchRate.id;
          }
          if (q.includes('exent') || q === '0') {
            const ex = taxes.find(t => t.formula === 'exempt' || Number(t.rate) === 0);
            if (ex) return ex.id;
          }
          return defaultTaxId;
        };

        const normalizeRows = (rawRows) => {
          return rawRows.map(r => {
            const get = (...keys) => {
              for (const k of keys) {
                for (const rk of Object.keys(r)) {
                  const norm = rk.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
                  if (norm === k) return r[rk];
                }
              }
              return '';
            };
            return {
              sku: String(get('sku', 'codigo', 'code', 'referencia') || '').trim(),
              name: String(get('nombre', 'producto', 'name', 'titulo', 'servicio', 'item') || '').trim(),
              description: String(get('descripcion', 'description', 'detalle', 'notas') || '').trim(),
              category: String(get('categoria', 'category', 'grupo', 'linea') || 'General').trim() || 'General',
              unit: String(get('unidad', 'unit', 'udm', 'medida') || 'Unidades').trim() || 'Unidades',
              price: UQ.parseNum(get('precio', 'preciounitario', 'price', 'unitario', 'costo', 'valor'), 0),
              taxId: mapTaxName(get('impuesto', 'tax', 'iva', 'tasa')),
              image: String(get('imagenurl', 'imagen', 'image', 'urlimagen') || '').trim()
            };
          }).filter(item => item.name);
        };

        if (global.XLSX) {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Error leyendo archivo.'));
          reader.onload = (e) => {
            try {
              const data = new Uint8Array(e.target.result);
              const wb = global.XLSX.read(data, { type: 'array' });
              const firstSheet = wb.SheetNames[0];
              const rawRows = global.XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });
              resolve(normalizeRows(rawRows));
            } catch (err) {
              reject(err);
            }
          };
          reader.readAsArrayBuffer(file);
        } else {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Error leyendo CSV.'));
          reader.onload = (e) => {
            try {
              const rawRows = this._parseSimpleCsv(e.target.result);
              resolve(normalizeRows(rawRows));
            } catch (err) {
              reject(err);
            }
          };
          reader.readAsText(file, 'UTF-8');
        }
      });
    },

    exportQuotesReport(quotes, format) {
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const rows = quotes.map(q => {
        const calc = UQ.TaxEngine.calculateQuote(q, taxes);
        const st = (UQ.STATUS_META[q.status] && UQ.STATUS_META[q.status].label) || q.status;
        return {
          Numero: q.number,
          Fecha: q.date,
          ValidaHasta: q.validUntil,
          Estado: st,
          Cliente: q.clientName,
          NIT: q.clientNit || '',
          Vendedor: q.seller || '',
          Items: (q.items || []).length,
          Subtotal: calc.subtotal,
          Impuestos: calc.taxTotal,
          Ajuste: calc.manualAdjustment,
          Total: calc.grandTotal,
          Moneda: (s.numbering && s.numbering.currency) || 'Bs.'
        };
      });

      if (format === 'csv' || !global.XLSX) {
        this._downloadCsv(rows, `reporte-cotizaciones-${UQ.todayISO()}.csv`);
      } else {
        const ws = global.XLSX.utils.json_to_sheet(rows);
        const wb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(wb, ws, 'Cotizaciones');
        global.XLSX.writeFile(wb, `reporte-cotizaciones-${UQ.todayISO()}.xlsx`);
      }
      UQ.toast('Reporte exportado correctamente.', 'success');
    },

    _downloadCsv(rows, filename) {
      if (!rows.length) {
        UQ.downloadBlob(new Blob([''], { type: 'text/csv;charset=utf-8' }), filename);
        return;
      }
      const headers = Object.keys(rows[0]);
      const escapeCell = (v) => {
        const str = v == null ? '' : String(v);
        if (/[",\n\r;]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
        return str;
      };
      const lines = [headers.join(',')].concat(
        rows.map(r => headers.map(h => escapeCell(r[h])).join(','))
      );
      const bom = '\uFEFF';
      UQ.downloadBlob(new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), filename);
    },

    _parseSimpleCsv(text) {
      const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) return [];
      const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
      const splitLine = (line) => {
        const out = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
            else inQuotes = !inQuotes;
          } else if (ch === sep && !inQuotes) {
            out.push(cur); cur = '';
          } else {
            cur += ch;
          }
        }
        out.push(cur);
        return out;
      };
      const headers = splitLine(lines[0]).map(h => h.trim());
      return lines.slice(1).map(l => {
        const cols = splitLine(l);
        const obj = {};
        headers.forEach((h, i) => { obj[h] = cols[i] != null ? cols[i].trim() : ''; });
        return obj;
      });
    }
  };
})(window);
