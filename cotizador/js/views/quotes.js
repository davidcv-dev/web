(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  let listState = {
    search: '',
    status: 'all'
  };

  let editorState = {
    quoteId: null,
    quote: null,
    zoom: 0.68,
    dragIndex: null,
    pickerSearch: '',
    pickerCategory: 'all',
    pickerExpanded: true
  };

  UQ.Views.quotes = {
    openEditor(quoteId) {
      editorState.quoteId = quoteId;
      const found = UQ.store.getQuoteById(quoteId);
      editorState.quote = found ? JSON.parse(JSON.stringify(found)) : null;
      editorState.pickerSearch = '';
      editorState.pickerCategory = 'all';
    },

    closeEditor() {
      editorState.quoteId = null;
      editorState.quote = null;
    },

    isEditing() {
      return !!editorState.quoteId;
    },

    render(container, topbarActions) {
      if (editorState.quoteId) {
        const fresh = UQ.store.getQuoteById(editorState.quoteId);
        if (!fresh) {
          this.closeEditor();
          this._renderList(container, topbarActions);
          return;
        }
        editorState.quote = JSON.parse(JSON.stringify(fresh));
        this._renderEditor(container, topbarActions);
      } else {
        this._renderList(container, topbarActions);
      }
    },

    // =========================================================================
    // QUOTES LIST VIEW
    // =========================================================================
    _renderList(container, topbarActions) {
      const mainEl = document.getElementById('main-content');
      if (mainEl) mainEl.classList.remove('editor-mode');

      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const allQuotes = UQ.store.getQuotes();

      const counts = { all: allQuotes.length, draft: 0, sent: 0, approved: 0, expired: 0 };
      allQuotes.forEach(q => {
        if (counts[q.status] !== undefined) counts[q.status]++;
      });

      const qSearch = listState.search.trim().toLowerCase();
      const filtered = allQuotes.filter(q => {
        if (listState.status !== 'all' && q.status !== listState.status) return false;
        if (!qSearch) return true;
        return (
          String(q.number || '').toLowerCase().includes(qSearch) ||
          String(q.clientName || '').toLowerCase().includes(qSearch) ||
          String(q.seller || '').toLowerCase().includes(qSearch) ||
          String(q.reference || '').toLowerCase().includes(qSearch)
        );
      });

      topbarActions.innerHTML = `
        <button class="btn btn-primary" id="quotes-btn-new">${UQ.icon('plus')} Nueva cotización</button>
      `;

      const statusTabs = [
        { id: 'all', label: 'Todas', count: counts.all },
        { id: 'draft', label: 'Borrador', count: counts.draft },
        { id: 'sent', label: 'Enviadas', count: counts.sent },
        { id: 'approved', label: 'Aprobadas', count: counts.approved },
        { id: 'expired', label: 'Vencidas', count: counts.expired }
      ];

      const rowsHtml = filtered.map(q => {
        const calc = UQ.TaxEngine.calculateQuote(q, taxes);
        const statusOptions = Object.keys(UQ.STATUS_META).map(k =>
          `<option value="${k}" ${q.status === k ? 'selected' : ''}>${UQ.STATUS_META[k].label}</option>`
        ).join('');
        return `
          <tr>
            <td>
              <a href="#" class="mono" style="font-weight:700;font-size:13.5px" data-edit="${UQ.esc(q.id)}">${UQ.esc(q.number)}</a>
              ${q.reference ? `<div style="font-size:11.5px;color:var(--text-muted);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${UQ.esc(q.reference)}</div>` : ''}
            </td>
            <td>
              <div style="font-weight:600">${UQ.esc(q.clientName || 'Sin cliente')}</div>
              ${q.clientNit ? `<div style="font-size:11.5px;color:var(--text-muted)">NIT: ${UQ.esc(q.clientNit)}</div>` : ''}
            </td>
            <td style="color:var(--text-secondary)">${UQ.esc(q.seller || '—')}</td>
            <td style="font-size:12.5px">
              <div>${UQ.esc(UQ.formatDateDisplay(q.date))}</div>
              <div style="font-size:11px;color:var(--text-muted)">Vence: ${UQ.esc(UQ.formatDateDisplay(q.validUntil))}</div>
            </td>
            <td>
              <select class="select select-sm" data-status-id="${UQ.esc(q.id)}" style="width:118px;font-weight:600">
                ${statusOptions}
              </select>
            </td>
            <td class="text-right tabular">
              <div style="font-weight:700">${UQ.esc(UQ.formatMoney(calc.grandTotal, s))}</div>
              <div style="font-size:11px;color:var(--text-muted)">${(q.items || []).length} ítem${(q.items || []).length === 1 ? '' : 's'}</div>
            </td>
            <td class="text-right">
              <div style="display:inline-flex;gap:5px">
                <button class="btn btn-sm" data-edit="${UQ.esc(q.id)}" title="Abrir editor">${UQ.icon('edit')} Editar</button>
                <button class="icon-btn sm" data-dup="${UQ.esc(q.id)}" title="Duplicar cotización">${UQ.icon('copy')}</button>
                <button class="icon-btn sm" data-pdf="${UQ.esc(q.id)}" title="Descargar PDF">${UQ.icon('download')}</button>
                <button class="icon-btn sm danger" data-del="${UQ.esc(q.id)}" title="Eliminar">${UQ.icon('trash')}</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <div class="toolbar">
          <div class="toolbar-group">
            <div class="search-box" style="min-width:270px">
              <span class="search-icon">${UQ.icon('search')}</span>
              <input type="text" class="input" id="quotes-search" placeholder="Buscar número, cliente, vendedor..." value="${UQ.esc(listState.search)}" />
            </div>
            <div class="toolbar-group">
              ${statusTabs.map(t => `
                <button class="btn btn-sm ${listState.status === t.id ? 'btn-primary' : ''}" data-filter-status="${t.id}">
                  ${t.label} <span style="opacity:0.78">(${t.count})</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="table-wrap">
            ${filtered.length ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Cliente</th>
                    <th>Vendedor</th>
                    <th>Fecha / Vigencia</th>
                    <th>Estado</th>
                    <th class="text-right">Total</th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            ` : `
              <div class="empty-state">
                <div class="empty-icon">${UQ.icon('quotes')}</div>
                <h3>No se encontraron cotizaciones</h3>
                <p>Prueba ajustando los filtros o crea una nueva cotización comercial.</p>
                <button class="btn btn-primary" id="quotes-empty-new">${UQ.icon('plus')} Nueva cotización</button>
              </div>
            `}
          </div>
        </div>
      `;

      topbarActions.querySelector('#quotes-btn-new').addEventListener('click', () => UQ.App.createAndEditQuote());
      const emptyBtn = container.querySelector('#quotes-empty-new');
      if (emptyBtn) emptyBtn.addEventListener('click', () => UQ.App.createAndEditQuote());

      const searchInput = container.querySelector('#quotes-search');
      searchInput.addEventListener('input', (e) => {
        listState.search = e.target.value;
        this._renderList(container, topbarActions);
        const refocus = container.querySelector('#quotes-search');
        if (refocus) {
          refocus.focus();
          refocus.setSelectionRange(refocus.value.length, refocus.value.length);
        }
      });

      container.querySelectorAll('[data-filter-status]').forEach(btn => {
        btn.addEventListener('click', () => {
          listState.status = btn.dataset.filterStatus;
          this._renderList(container, topbarActions);
        });
      });

      container.querySelectorAll('[data-edit]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          UQ.App.openQuoteEditor(el.dataset.edit);
        });
      });

      container.querySelectorAll('[data-status-id]').forEach(sel => {
        sel.addEventListener('change', (e) => {
          const q = UQ.store.getQuoteById(sel.dataset.statusId);
          if (!q) return;
          q.status = e.target.value;
          UQ.store.saveQuote(q);
          UQ.toast(`Estado de ${q.number} actualizado a ${UQ.STATUS_META[q.status].label}.`, 'success');
          this._renderList(container, topbarActions);
        });
      });

      container.querySelectorAll('[data-dup]').forEach(btn => {
        btn.addEventListener('click', () => {
          const copy = UQ.store.duplicateQuote(btn.dataset.dup);
          if (copy) {
            UQ.toast(`Cotización duplicada como ${copy.number}.`, 'success');
            UQ.App.openQuoteEditor(copy.id);
          }
        });
      });

      container.querySelectorAll('[data-pdf]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = UQ.store.getQuoteById(btn.dataset.pdf);
          if (q) UQ.PdfExporter.exportQuote(q);
        });
      });

      container.querySelectorAll('[data-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = UQ.store.getQuoteById(btn.dataset.del);
          if (!q) return;
          UQ.confirmModal({
            title: `Eliminar cotización ${q.number}`,
            message: `¿Seguro que deseas eliminar permanentemente la cotización ${q.number} (${q.clientName || 'Sin cliente'})?`,
            confirmText: 'Eliminar',
            danger: true,
            onConfirm: () => {
              UQ.store.deleteQuote(q.id);
              UQ.toast(`Cotización ${q.number} eliminada.`, 'success');
              this._renderList(container, topbarActions);
            }
          });
        });
      });
    },

    // =========================================================================
    // SPLIT-SCREEN QUOTE EDITOR WITH DIRECT CATALOG LIST + LIVE PDF PREVIEW
    // =========================================================================
    _renderEditor(container, topbarActions) {
      const mainEl = document.getElementById('main-content');
      if (mainEl) mainEl.classList.add('editor-mode');

      const q = editorState.quote;
      const s = UQ.store.getSettings();
      const clients = UQ.store.getClients();
      const sellers = (s.numbering && s.numbering.sellers && s.numbering.sellers.length)
        ? s.numbering.sellers.slice()
        : ['Ventas'];
      if (q.seller && !sellers.includes(q.seller)) sellers.push(q.seller);

      const units = (s.catalogMeta && s.catalogMeta.units) || ['Unidades', 'Metros', 'Rollos', 'Horas', 'Global'];

      // Topbar Editor Actions
      topbarActions.innerHTML = `
        <button class="btn" id="ed-btn-back">${UQ.icon('arrowLeft')} Volver</button>
        <button class="btn" id="ed-btn-dup" title="Duplicar esta cotización">${UQ.icon('copy')} Duplicar</button>
        <button class="btn" id="ed-btn-print" title="Imprimir limpio sin barras">${UQ.icon('printer')} Imprimir</button>
        <button class="btn btn-primary" id="ed-btn-pdf">${UQ.icon('download')} Descargar PDF</button>
      `;

      const statusOptions = Object.keys(UQ.STATUS_META).map(k =>
        `<option value="${k}" ${q.status === k ? 'selected' : ''}>${UQ.STATUS_META[k].label}</option>`
      ).join('');

      const clientOptions = `<option value="">— Seleccionar del directorio o escribir manualmente —</option>` +
        clients.map(c => `<option value="${UQ.esc(c.id)}" ${q.clientId === c.id ? 'selected' : ''}>${UQ.esc(c.name)}${c.nit ? ` (NIT: ${UQ.esc(c.nit)})` : ''}</option>`).join('');

      const sellerOptions = sellers.map(sel =>
        `<option value="${UQ.esc(sel)}" ${q.seller === sel ? 'selected' : ''}>${UQ.esc(sel)}</option>`
      ).join('');

      const unitDatalist = `<datalist id="uq-units-datalist">${units.map(u => `<option value="${UQ.esc(u)}"></option>`).join('')}</datalist>`;

      container.innerHTML = `
        ${unitDatalist}
        <div class="editor-layout">
          <!-- LEFT COLUMN: INTERACTIVE FORM -->
          <div class="editor-form-col">
            <!-- General Data Card -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('quotes')} Datos de la cotización</h2>
                <span class="badge badge-brand" id="ed-autosave-badge">Guardado automático</span>
              </div>
              <div class="card-body tight">
                <div class="form-grid-4" style="margin-bottom:10px">
                  <div class="field">
                    <label>Número</label>
                    <input type="text" class="input input-sm mono" id="ed-number" value="${UQ.esc(q.number)}" style="font-weight:700" />
                  </div>
                  <div class="field">
                    <label>Estado</label>
                    <select class="select select-sm" id="ed-status">${statusOptions}</select>
                  </div>
                  <div class="field">
                    <label>Fecha emisión</label>
                    <input type="date" class="input input-sm" id="ed-date" value="${UQ.esc(q.date)}" />
                  </div>
                  <div class="field">
                    <label>Válida hasta</label>
                    <input type="date" class="input input-sm" id="ed-valid" value="${UQ.esc(q.validUntil)}" />
                  </div>
                </div>
                <div class="form-grid-2">
                  <div class="field">
                    <label>Vendedor</label>
                    <select class="select select-sm" id="ed-seller">${sellerOptions}</select>
                  </div>
                  <div class="field">
                    <label>Referencia / Proyecto</label>
                    <input type="text" class="input input-sm" id="ed-reference" placeholder="Ej. Enlace fibra óptica, Cámaras CCTV..." value="${UQ.esc(q.reference || '')}" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Client Card -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('clients')} Cliente</h2>
                <button type="button" class="btn btn-xs" id="ed-save-client-btn" title="Guardar datos actuales como nuevo cliente en el directorio">
                  ${UQ.icon('bookmarkPlus')} Guardar en directorio
                </button>
              </div>
              <div class="card-body tight">
                <div class="field" style="margin-bottom:10px">
                  <label>Elegir cliente guardado</label>
                  <select class="select select-sm" id="ed-client-select">${clientOptions}</select>
                </div>
                <div class="form-grid-2" style="margin-bottom:8px">
                  <div class="field">
                    <label>Nombre / Razón social</label>
                    <input type="text" class="input input-sm" id="ed-client-name" placeholder="Nombre o razón social" value="${UQ.esc(q.clientName || '')}" />
                  </div>
                  <div class="field">
                    <label>NIT / CI</label>
                    <input type="text" class="input input-sm" id="ed-client-nit" placeholder="Opcional" value="${UQ.esc(q.clientNit || '')}" />
                  </div>
                </div>
                <div class="form-grid-3">
                  <div class="field">
                    <label>Dirección</label>
                    <input type="text" class="input input-sm" id="ed-client-address" value="${UQ.esc(q.clientAddress || '')}" />
                  </div>
                  <div class="field">
                    <label>Teléfono</label>
                    <input type="text" class="input input-sm" id="ed-client-phone" value="${UQ.esc(q.clientPhone || '')}" />
                  </div>
                  <div class="field">
                    <label>Correo</label>
                    <input type="email" class="input input-sm" id="ed-client-email" value="${UQ.esc(q.clientEmail || '')}" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Direct Catalog Picker + Line Items Card -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('products')} Productos y partidas</h2>
                <div style="display:flex;gap:6px;align-items:center">
                  <button type="button" class="btn btn-xs" id="ed-toggle-picker">${editorState.pickerExpanded ? 'Ocultar catálogo' : 'Mostrar catálogo'}</button>
                  <button type="button" class="btn btn-xs" id="ed-new-prod-btn">${UQ.icon('plus')} Producto nuevo</button>
                  <button type="button" class="btn btn-xs btn-primary" id="ed-add-blank-line">${UQ.icon('plus')} Ítem libre</button>
                </div>
              </div>
              <div class="card-body tight">
                <!-- DIRECTLY LISTED PRODUCT CATALOG -->
                <div id="ed-catalog-picker-slot"></div>

                <!-- ADDED QUOTE LINES -->
                <div style="display:flex;align-items:center;justify-content:space-between;margin:10px 0 8px">
                  <span style="font-size:12px;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em">
                    Partidas en esta cotización (<span id="ed-lines-count">${q.items.length}</span>)
                  </span>
                  <span style="font-size:11.5px;color:var(--text-muted)">Arrastra o usa ↑↓ para reordenar</span>
                </div>
                <div id="ed-lines-container" class="line-items-list"></div>
              </div>
            </div>

            <!-- Notes & Totals Card -->
            <div class="card">
              <div class="card-body tight">
                <div class="grid grid-split-notes">
                  <div class="field">
                    <label>Notas y condiciones comerciales</label>
                    <textarea class="textarea" id="ed-notes" rows="5" placeholder="Condiciones de pago, tiempos de entrega, garantía...">${UQ.esc(q.notes || '')}</textarea>
                  </div>
                  <div id="ed-totals-slot"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN: LIVE PDF PREVIEW -->
          <div class="editor-preview-col">
            <div class="preview-toolbar">
              <div style="display:flex;align-items:center;gap:8px">
                <span style="font-weight:700;font-size:12.5px">Vista previa PDF</span>
                <span class="badge badge-draft">${s.pdf.paperSize === 'a4' ? 'A4' : 'Carta'}</span>
              </div>
              <div style="display:flex;align-items:center;gap:5px">
                <button type="button" class="icon-btn sm" id="pv-zoom-out" title="Alejar">${UQ.icon('zoomOut')}</button>
                <span id="pv-zoom-label" class="tabular" style="font-size:12px;font-weight:600;min-width:42px;text-align:center">${Math.round(editorState.zoom * 100)}%</span>
                <button type="button" class="icon-btn sm" id="pv-zoom-in" title="Acercar">${UQ.icon('zoomIn')}</button>
                <button type="button" class="btn btn-xs" id="pv-zoom-fit" title="Ajustar al panel">Ajustar</button>
                <button type="button" class="icon-btn sm" id="pv-goto-style" title="Personalizar colores, logo y columnas del PDF">${UQ.icon('palette')}</button>
              </div>
            </div>
            <div class="preview-viewport" id="ed-preview-viewport">
              <div class="pdf-scale-box" id="ed-preview-box">
                <div class="pdf-scale-frame" id="ed-preview-frame"></div>
              </div>
            </div>
          </div>
        </div>
      `;

      // Helper: Persist + Update Totals & Preview live
      const persistAndRefresh = () => {
        UQ.store.saveQuote(editorState.quote);
        this._renderTotalsCard(container);
        this._renderPreview(container);
        const cntEl = container.querySelector('#ed-lines-count');
        if (cntEl) cntEl.textContent = String(editorState.quote.items.length);
        const badge = container.querySelector('#ed-autosave-badge');
        if (badge) {
          badge.textContent = 'Guardado ✓';
          clearTimeout(badge._t);
          badge._t = setTimeout(() => { badge.textContent = 'Guardado automático'; }, 1200);
        }
        const pt = document.getElementById('page-title');
        if (pt) pt.textContent = `Cotización ${editorState.quote.number || ''}`;
      };

      // Helper: Add product from direct catalog list
      const addCatalogProduct = (prod) => {
        const existing = editorState.quote.items.find(it => it.productId && it.productId === prod.id);
        if (existing) {
          existing.qty = UQ.round2(UQ.parseNum(existing.qty, 0) + 1);
          UQ.toast(`Cantidad de "${prod.name}" actualizada a ${existing.qty}.`, 'success');
        } else {
          editorState.quote.items.push({
            id: UQ.uid('li'),
            productId: prod.id,
            sku: prod.sku || '',
            name: prod.name || '',
            description: prod.description || '',
            qty: 1,
            unit: prod.unit || 'Unidades',
            unitPrice: prod.price || 0,
            taxId: prod.taxId || UQ.store.getDefaultTaxId(),
            image: prod.image || ''
          });
          UQ.toast(`"${prod.name}" agregado a la cotización.`, 'success');
        }
        persistAndRefresh();
        this._renderLineItems(container, persistAndRefresh, () => this._renderCatalogPicker(container, addCatalogProduct));
        this._renderCatalogPicker(container, addCatalogProduct);
      };

      // Initial render of direct catalog picker, lines, totals, preview
      this._renderCatalogPicker(container, addCatalogProduct);
      this._renderLineItems(container, persistAndRefresh, () => this._renderCatalogPicker(container, addCatalogProduct));
      this._renderTotalsCard(container, persistAndRefresh);
      this._fitPreviewZoom(container);
      this._renderPreview(container);

      // Topbar buttons
      topbarActions.querySelector('#ed-btn-back').addEventListener('click', () => {
        this.closeEditor();
        UQ.App.navigate('quotes');
      });

      topbarActions.querySelector('#ed-btn-dup').addEventListener('click', () => {
        const copy = UQ.store.duplicateQuote(editorState.quote.id);
        if (copy) {
          UQ.toast(`Cotización duplicada como ${copy.number}.`, 'success');
          UQ.App.openQuoteEditor(copy.id);
        }
      });

      topbarActions.querySelector('#ed-btn-print').addEventListener('click', () => {
        UQ.Preview.printQuote(editorState.quote);
      });

      topbarActions.querySelector('#ed-btn-pdf').addEventListener('click', () => {
        UQ.PdfExporter.exportQuote(editorState.quote);
      });

      // Bind header fields
      const bindField = (id, key) => {
        const el = container.querySelector('#' + id);
        if (!el) return;
        const evName = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(evName, () => {
          editorState.quote[key] = el.value;
          persistAndRefresh();
        });
      };

      bindField('ed-number', 'number');
      bindField('ed-status', 'status');
      bindField('ed-date', 'date');
      bindField('ed-valid', 'validUntil');
      bindField('ed-seller', 'seller');
      bindField('ed-reference', 'reference');
      bindField('ed-client-name', 'clientName');
      bindField('ed-client-nit', 'clientNit');
      bindField('ed-client-address', 'clientAddress');
      bindField('ed-client-phone', 'clientPhone');
      bindField('ed-client-email', 'clientEmail');
      bindField('ed-notes', 'notes');

      // Client dropdown select
      container.querySelector('#ed-client-select').addEventListener('change', (e) => {
        const cid = e.target.value;
        editorState.quote.clientId = cid;
        const found = UQ.store.getClients().find(c => c.id === cid);
        if (found) {
          editorState.quote.clientName = found.name || '';
          editorState.quote.clientNit = found.nit || '';
          editorState.quote.clientAddress = [found.address, found.city].filter(Boolean).join(', ');
          editorState.quote.clientPhone = found.phone || '';
          editorState.quote.clientEmail = found.email || '';
          container.querySelector('#ed-client-name').value = editorState.quote.clientName;
          container.querySelector('#ed-client-nit').value = editorState.quote.clientNit;
          container.querySelector('#ed-client-address').value = editorState.quote.clientAddress;
          container.querySelector('#ed-client-phone').value = editorState.quote.clientPhone;
          container.querySelector('#ed-client-email').value = editorState.quote.clientEmail;
        }
        persistAndRefresh();
      });

      // Quick save client to directory
      container.querySelector('#ed-save-client-btn').addEventListener('click', () => {
        const name = (editorState.quote.clientName || '').trim();
        if (!name) {
          UQ.toast('Escribe primero el nombre del cliente.', 'warning');
          return;
        }
        const saved = UQ.store.saveClient({
          name,
          nit: editorState.quote.clientNit || '',
          address: editorState.quote.clientAddress || '',
          phone: editorState.quote.clientPhone || '',
          email: editorState.quote.clientEmail || ''
        });
        editorState.quote.clientId = saved.id;
        UQ.store.saveQuote(editorState.quote);
        const sel = container.querySelector('#ed-client-select');
        const opts = `<option value="">— Seleccionar del directorio o escribir manualmente —</option>` +
          UQ.store.getClients().map(c => `<option value="${UQ.esc(c.id)}" ${saved.id === c.id ? 'selected' : ''}>${UQ.esc(c.name)}${c.nit ? ` (NIT: ${UQ.esc(c.nit)})` : ''}</option>`).join('');
        sel.innerHTML = opts;
        UQ.toast(`Cliente "${saved.name}" guardado en el directorio.`, 'success');
      });

      // Toggle direct catalog picker panel
      container.querySelector('#ed-toggle-picker').addEventListener('click', (e) => {
        editorState.pickerExpanded = !editorState.pickerExpanded;
        e.currentTarget.textContent = editorState.pickerExpanded ? 'Ocultar catálogo' : 'Mostrar catálogo';
        this._renderCatalogPicker(container, addCatalogProduct);
      });

      // Quick new product button
      container.querySelector('#ed-new-prod-btn').addEventListener('click', () => {
        this._openQuickProductModal(editorState.pickerSearch.trim(), (createdProd) => {
          addCatalogProduct(createdProd);
        });
      });

      // Add blank item button
      container.querySelector('#ed-add-blank-line').addEventListener('click', () => {
        editorState.quote.items.push({
          id: UQ.uid('li'),
          productId: '',
          sku: '',
          name: '',
          description: '',
          qty: 1,
          unit: 'Unidades',
          unitPrice: 0,
          taxId: UQ.store.getDefaultTaxId(),
          image: ''
        });
        persistAndRefresh();
        this._renderLineItems(container, persistAndRefresh, () => this._renderCatalogPicker(container, addCatalogProduct));
        const inputs = container.querySelectorAll('[data-line-field="name"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
      });

      // Preview zoom controls
      container.querySelector('#pv-zoom-in').addEventListener('click', () => {
        editorState.zoom = Math.min(1.2, UQ.round2(editorState.zoom + 0.08));
        this._applyPreviewZoom(container);
      });
      container.querySelector('#pv-zoom-out').addEventListener('click', () => {
        editorState.zoom = Math.max(0.35, UQ.round2(editorState.zoom - 0.08));
        this._applyPreviewZoom(container);
      });
      container.querySelector('#pv-zoom-fit').addEventListener('click', () => {
        this._fitPreviewZoom(container);
      });
      container.querySelector('#pv-goto-style').addEventListener('click', () => {
        UQ.App.navigate('settings', { tab: 'pdf' });
      });
    },

    // =========================================================================
    // DIRECTLY LISTED CATALOG PICKER INSIDE QUOTE EDITOR
    // =========================================================================
    _renderCatalogPicker(container, onAddProduct) {
      const slot = container.querySelector('#ed-catalog-picker-slot');
      if (!slot) return;

      if (!editorState.pickerExpanded) {
        slot.innerHTML = '';
        return;
      }

      const s = UQ.store.getSettings();
      const allProducts = UQ.store.getProducts();
      const categories = UQ.store.getCategories();

      if (editorState.pickerCategory !== 'all' && !categories.includes(editorState.pickerCategory)) {
        editorState.pickerCategory = 'all';
      }

      const qText = editorState.pickerSearch.trim().toLowerCase();
      const filtered = allProducts.filter(p => {
        if (editorState.pickerCategory !== 'all' && (p.category || 'General') !== editorState.pickerCategory) return false;
        if (!qText) return true;
        return (
          String(p.name || '').toLowerCase().includes(qText) ||
          String(p.sku || '').toLowerCase().includes(qText) ||
          String(p.category || '').toLowerCase().includes(qText) ||
          String(p.description || '').toLowerCase().includes(qText)
        );
      });

      // Map current quantities in the quote by productId
      const qtyInQuote = {};
      (editorState.quote.items || []).forEach(it => {
        if (it.productId) {
          qtyInQuote[it.productId] = UQ.round2((qtyInQuote[it.productId] || 0) + UQ.parseNum(it.qty, 0));
        }
      });

      const listHtml = filtered.length
        ? filtered.map(p => {
            const curQty = qtyInQuote[p.id] || 0;
            return `
              <div class="catalog-picker-row">
                <div class="catalog-picker-info">
                  <div class="thumb" style="width:34px;height:34px">
                    ${p.image ? `<img src="${UQ.esc(p.image)}" alt="" />` : UQ.icon('image')}
                  </div>
                  <div class="catalog-picker-meta">
                    <div class="catalog-picker-name">${UQ.esc(p.name)}</div>
                    <div class="catalog-picker-sub">
                      ${p.sku ? `<span class="mono">${UQ.esc(p.sku)}</span>` : ''}
                      <span class="badge badge-draft" style="font-size:10px;padding:1px 6px">${UQ.esc(p.category || 'General')}</span>
                      <span>${UQ.esc(p.unit || 'Unidades')}</span>
                      ${curQty > 0 ? `<span class="badge badge-approved" style="font-size:10px;padding:1px 6px">En cotización: ×${UQ.esc(curQty)}</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="catalog-picker-right">
                  <span class="tabular" style="font-weight:700;font-size:12.5px;color:var(--text-primary)">${UQ.esc(UQ.formatMoney(p.price, s))}</span>
                  <button type="button" class="btn btn-xs btn-primary" data-direct-add="${UQ.esc(p.id)}">
                    ${UQ.icon('plus')} ${curQty > 0 ? '+1' : 'Agregar'}
                  </button>
                </div>
              </div>
            `;
          }).join('')
        : `
          <div style="padding:14px;text-align:center;color:var(--text-muted);font-size:12.5px">
            ${allProducts.length
              ? `No hay productos que coincidan con "${UQ.esc(editorState.pickerSearch)}".`
              : 'No hay productos en el catálogo todavía.'}
            <div style="margin-top:8px">
              <button type="button" class="btn btn-xs btn-primary" id="ed-picker-create-inline">
                ${UQ.icon('plus')} Crear ${editorState.pickerSearch.trim() ? `"${UQ.esc(editorState.pickerSearch.trim())}"` : 'producto nuevo'} y agregar
              </button>
            </div>
          </div>
        `;

      slot.innerHTML = `
        <div class="catalog-picker-panel">
          <div class="catalog-picker-header">
            <div class="catalog-picker-search-row">
              <div class="search-box" style="flex:1;min-width:0">
                <span class="search-icon">${UQ.icon('search')}</span>
                <input type="text" class="input input-sm" id="ed-picker-search" placeholder="Filtrar catálogo por nombre, SKU o categoría..." value="${UQ.esc(editorState.pickerSearch)}" />
              </div>
              <span style="font-size:11.5px;color:var(--text-muted);white-space:nowrap">${filtered.length} de ${allProducts.length}</span>
            </div>
            <div class="category-chips">
              <button type="button" class="cat-chip ${editorState.pickerCategory === 'all' ? 'active' : ''}" data-picker-cat="all">Todas</button>
              ${categories.map(c => `
                <button type="button" class="cat-chip ${editorState.pickerCategory === c ? 'active' : ''}" data-picker-cat="${UQ.esc(c)}">${UQ.esc(c)}</button>
              `).join('')}
            </div>
          </div>
          <div class="catalog-picker-list">${listHtml}</div>
        </div>
      `;

      // Bindings
      const searchEl = slot.querySelector('#ed-picker-search');
      searchEl.addEventListener('input', (e) => {
        editorState.pickerSearch = e.target.value;
        this._renderCatalogPicker(container, onAddProduct);
        const ref = container.querySelector('#ed-picker-search');
        if (ref) {
          ref.focus();
          ref.setSelectionRange(ref.value.length, ref.value.length);
        }
      });

      slot.querySelectorAll('[data-picker-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          editorState.pickerCategory = btn.dataset.pickerCat;
          this._renderCatalogPicker(container, onAddProduct);
        });
      });

      slot.querySelectorAll('[data-direct-add]').forEach(btn => {
        btn.addEventListener('click', () => {
          const prod = UQ.store.getProducts().find(p => p.id === btn.dataset.directAdd);
          if (prod && onAddProduct) onAddProduct(prod);
        });
      });

      const createInlineBtn = slot.querySelector('#ed-picker-create-inline');
      if (createInlineBtn) {
        createInlineBtn.addEventListener('click', () => {
          this._openQuickProductModal(editorState.pickerSearch.trim(), (createdProd) => {
            editorState.pickerSearch = '';
            if (onAddProduct) onAddProduct(createdProd);
          });
        });
      }
    },

    _renderLineItems(container, persistAndRefresh, onCatalogSync) {
      const slot = container.querySelector('#ed-lines-container');
      if (!slot) return;
      const q = editorState.quote;
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const activeTaxes = taxes.filter(t => t.active);
      const calc = UQ.TaxEngine.calculateQuote(q, taxes);

      if (!q.items.length) {
        slot.innerHTML = `
          <div style="text-align:center;padding:20px 12px;border:1.5px dashed var(--border-strong);border-radius:var(--radius-md);color:var(--text-muted);font-size:12.5px">
            Haz clic en <strong>+ Agregar</strong> en cualquier producto listado arriba o usa <strong>+ Ítem libre</strong>.
          </div>
        `;
        return;
      }

      const productMap = new Map(UQ.store.getProducts().map(p => [p.id, p]));

      slot.innerHTML = q.items.map((item, idx) => {
        const lc = calc.lines[idx];
        const prodRef = item.productId ? productMap.get(item.productId) : null;
        const effectiveImg = item.image || (prodRef && prodRef.image) || '';
        const taxChoices = activeTaxes.slice();
        if (item.taxId && !taxChoices.some(t => t.id === item.taxId)) {
          const inactive = taxes.find(t => t.id === item.taxId);
          if (inactive) taxChoices.push(inactive);
        }
        const taxOptionsHtml = taxChoices.map(t =>
          `<option value="${UQ.esc(t.id)}" ${item.taxId === t.id ? 'selected' : ''}>${UQ.esc(t.shortLabel || t.name)}</option>`
        ).join('');

        const existsInCatalog = item.productId && productMap.has(item.productId);

        return `
          <div class="line-item-card" draggable="true" data-line-idx="${idx}">
            <div class="line-item-top">
              <span class="drag-handle" title="Arrastrar para reordenar">${UQ.icon('grip')}</span>
              <span class="line-index">${idx + 1}</span>
              <label class="thumb" style="width:34px;height:34px;cursor:pointer" title="Cambiar imagen de esta partida (clic para subir)">
                ${effectiveImg ? `<img src="${UQ.esc(effectiveImg)}" alt="" />` : UQ.icon('image')}
                <input type="file" accept="image/*" data-line-img="${idx}" style="display:none" />
              </label>
              <input type="text" class="input input-sm" style="flex:1;font-weight:600" placeholder="Nombre del producto o servicio..." data-line-idx="${idx}" data-line-field="name" value="${UQ.esc(item.name || '')}" />
              <input type="text" class="input input-sm mono" style="width:104px" placeholder="SKU" data-line-idx="${idx}" data-line-field="sku" value="${UQ.esc(item.sku || '')}" />
              ${!existsInCatalog ? `
                <button type="button" class="btn btn-xs" data-save-to-cat="${idx}" title="Guardar este producto en el catálogo con un clic" style="color:var(--brand)">
                  ${UQ.icon('bookmarkPlus')} Catálogo
                </button>
              ` : ''}
              <button type="button" class="icon-btn sm" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="Subir">${UQ.icon('arrowUp')}</button>
              <button type="button" class="icon-btn sm" data-move-down="${idx}" ${idx === q.items.length - 1 ? 'disabled' : ''} title="Bajar">${UQ.icon('arrowDown')}</button>
              <button type="button" class="icon-btn sm danger" data-remove-line="${idx}" title="Eliminar partida">${UQ.icon('trash')}</button>
            </div>

            <div class="field">
              <input type="text" class="input input-sm" placeholder="Descripción opcional (visible debajo del nombre en el PDF)..." data-line-idx="${idx}" data-line-field="description" value="${UQ.esc(item.description || '')}" style="font-size:12px;color:var(--text-secondary)" />
            </div>

            <div class="line-item-grid">
              <div class="field">
                <label>Cantidad</label>
                <input type="number" step="any" min="0" class="input input-sm tabular" data-line-idx="${idx}" data-line-field="qty" value="${UQ.esc(item.qty)}" />
              </div>
              <div class="field">
                <label>Unidad</label>
                <input type="text" list="uq-units-datalist" class="input input-sm" data-line-idx="${idx}" data-line-field="unit" value="${UQ.esc(item.unit || 'Unidades')}" />
              </div>
              <div class="field">
                <label>Precio unit.</label>
                <input type="number" step="any" min="0" class="input input-sm tabular" data-line-idx="${idx}" data-line-field="unitPrice" value="${UQ.esc(item.unitPrice)}" />
              </div>
              <div class="field">
                <label>Impuesto</label>
                <select class="select select-sm" data-line-idx="${idx}" data-line-field="taxId">${taxOptionsHtml}</select>
              </div>
              <div class="field">
                <label>Importe</label>
                <div class="line-total-box tabular" data-line-total="${idx}">${UQ.esc(UQ.formatMoney(lc.lineTotal, s))}</div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Bind line image upload directly on each line thumbnail
      slot.querySelectorAll('[data-line-img]').forEach(inp => {
        inp.addEventListener('change', async (e) => {
          const idx = parseInt(inp.dataset.lineImg, 10);
          const file = e.target.files && e.target.files[0];
          const item = editorState.quote.items[idx];
          if (!file || !item) return;
          try {
            item.image = await UQ.readImageFile(file, 320, 320);
            persistAndRefresh();
            this._renderLineItems(container, persistAndRefresh, onCatalogSync);
            UQ.toast('Imagen de la partida actualizada.', 'success');
          } catch (err) {
            UQ.toast('No se pudo cargar la imagen.', 'error');
          }
        });
      });

      // Bind line inputs
      slot.querySelectorAll('[data-line-field]').forEach(el => {
        const idx = parseInt(el.dataset.lineIdx, 10);
        const field = el.dataset.lineField;
        const evName = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(evName, () => {
          const item = editorState.quote.items[idx];
          if (!item) return;
          if (field === 'qty' || field === 'unitPrice') {
            item[field] = el.value === '' ? 0 : UQ.parseNum(el.value, 0);
          } else {
            item[field] = el.value;
          }
          const lc = UQ.TaxEngine.calculateLine(item, UQ.store.getTaxes());
          const totalBox = slot.querySelector(`[data-line-total="${idx}"]`);
          if (totalBox) totalBox.textContent = UQ.formatMoney(lc.lineTotal, UQ.store.getSettings());
          persistAndRefresh();
          if (field === 'qty' && onCatalogSync) onCatalogSync();
        });
      });

      // Save line item directly to catalog with 1 click
      slot.querySelectorAll('[data-save-to-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.saveToCat, 10);
          const item = editorState.quote.items[idx];
          if (!item || !String(item.name || '').trim()) {
            UQ.toast('Escribe primero el nombre del producto.', 'warning');
            return;
          }
          const created = UQ.store.saveProduct({
            sku: item.sku || '',
            name: item.name.trim(),
            description: item.description || '',
            category: 'General',
            unit: item.unit || 'Unidades',
            price: UQ.parseNum(item.unitPrice, 0),
            taxId: item.taxId || UQ.store.getDefaultTaxId(),
            image: item.image || ''
          });
          item.productId = created.id;
          persistAndRefresh();
          this._renderLineItems(container, persistAndRefresh, onCatalogSync);
          if (onCatalogSync) onCatalogSync();
          UQ.toast(`"${created.name}" guardado en el catálogo.`, 'success');
        });
      });

      // Move up / down / delete
      const swapItems = (from, to) => {
        const items = editorState.quote.items;
        if (to < 0 || to >= items.length || from === to) return;
        const [moved] = items.splice(from, 1);
        items.splice(to, 0, moved);
        persistAndRefresh();
        this._renderLineItems(container, persistAndRefresh, onCatalogSync);
      };

      slot.querySelectorAll('[data-move-up]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.moveUp, 10);
          swapItems(idx, idx - 1);
        });
      });

      slot.querySelectorAll('[data-move-down]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.moveDown, 10);
          swapItems(idx, idx + 1);
        });
      });

      slot.querySelectorAll('[data-remove-line]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.removeLine, 10);
          editorState.quote.items.splice(idx, 1);
          persistAndRefresh();
          this._renderLineItems(container, persistAndRefresh, onCatalogSync);
          if (onCatalogSync) onCatalogSync();
        });
      });

      // Drag and drop reordering
      slot.querySelectorAll('.line-item-card').forEach(card => {
        const idx = parseInt(card.dataset.lineIdx, 10);
        card.addEventListener('dragstart', (e) => {
          if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
            e.preventDefault();
            return;
          }
          editorState.dragIndex = idx;
          card.classList.add('dragging');
          e.dataTransfer.effectAllowed = 'move';
        });
        card.addEventListener('dragend', () => {
          card.classList.remove('dragging');
          slot.querySelectorAll('.line-item-card').forEach(c => c.classList.remove('drag-over'));
          editorState.dragIndex = null;
        });
        card.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          card.classList.add('drag-over');
        });
        card.addEventListener('dragleave', () => {
          card.classList.remove('drag-over');
        });
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          card.classList.remove('drag-over');
          if (editorState.dragIndex !== null && editorState.dragIndex !== idx) {
            swapItems(editorState.dragIndex, idx);
          }
        });
      });
    },

    _renderTotalsCard(container, persistAndRefresh) {
      const slot = container.querySelector('#ed-totals-slot');
      if (!slot) return;
      const q = editorState.quote;
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const taxDisp = s.taxDisplay || { summaryMode: 'grouped', groupedLabel: 'Impuestos' };
      const calc = UQ.TaxEngine.calculateQuote(q, taxes);

      const taxRowsHtml = (taxDisp.summaryMode === 'breakdown' && calc.breakdown.length > 0)
        ? calc.breakdown.map(b => `
            <div class="totals-row">
              <span>${UQ.esc(b.label)}</span>
              <span class="tabular" style="font-weight:600">${UQ.esc(UQ.formatMoney(b.amount, s))}</span>
            </div>
          `).join('')
        : `
            <div class="totals-row">
              <span>${UQ.esc(taxDisp.groupedLabel || 'Impuestos')}</span>
              <span class="tabular" style="font-weight:600">${UQ.esc(UQ.formatMoney(calc.taxTotal, s))}</span>
            </div>
          `;

      slot.innerHTML = `
        <div class="totals-summary-card">
          <div class="totals-row">
            <span>Subtotal</span>
            <span class="tabular" style="font-weight:600">${UQ.esc(UQ.formatMoney(calc.subtotal, s))}</span>
          </div>
          ${taxRowsHtml}

          <div style="border-top:1px dashed var(--border);padding-top:8px;margin-top:4px">
            <label class="switch" style="font-size:12px;font-weight:600;color:var(--text-secondary)">
              <input type="checkbox" id="ed-manual-toggle" ${q.manualAdjustmentEnabled ? 'checked' : ''} />
              <span class="switch-track"></span>
              <span>Modo ajuste manual</span>
            </label>
            ${q.manualAdjustmentEnabled ? `
              <div style="display:grid;grid-template-columns:1fr 96px;gap:6px;margin-top:8px">
                <input type="text" class="input input-sm" id="ed-manual-label" placeholder="Etiqueta ajuste" value="${UQ.esc(q.manualAdjustmentLabel || 'Ajuste manual')}" />
                <input type="number" step="0.01" class="input input-sm tabular" id="ed-manual-amount" placeholder="0.00" value="${UQ.esc(q.manualAdjustment || 0)}" />
              </div>
              <div style="display:flex;gap:6px;margin-top:6px;align-items:center">
                <input type="number" step="0.01" class="input input-sm tabular" id="ed-target-total" placeholder="Cuadrar a total exacto..." />
                <button type="button" class="btn btn-xs" id="ed-apply-target">Cuadrar</button>
              </div>
            ` : ''}
          </div>

          <div class="totals-row grand">
            <span>TOTAL</span>
            <span class="tabular" style="color:var(--brand)">${UQ.esc(UQ.formatMoney(calc.grandTotal, s))}</span>
          </div>
        </div>
      `;

      const refresh = persistAndRefresh || (() => {
        UQ.store.saveQuote(editorState.quote);
        this._renderPreview(container);
      });

      const toggle = slot.querySelector('#ed-manual-toggle');
      toggle.addEventListener('change', () => {
        editorState.quote.manualAdjustmentEnabled = toggle.checked;
        if (!toggle.checked) editorState.quote.manualAdjustment = 0;
        UQ.store.saveQuote(editorState.quote);
        this._renderTotalsCard(container, refresh);
        this._renderPreview(container);
      });

      const lblInput = slot.querySelector('#ed-manual-label');
      if (lblInput) {
        lblInput.addEventListener('input', () => {
          editorState.quote.manualAdjustmentLabel = lblInput.value;
          UQ.store.saveQuote(editorState.quote);
          this._renderPreview(container);
        });
      }

      const amtInput = slot.querySelector('#ed-manual-amount');
      if (amtInput) {
        amtInput.addEventListener('input', () => {
          editorState.quote.manualAdjustment = UQ.parseNum(amtInput.value, 0);
          UQ.store.saveQuote(editorState.quote);
          const grandSpan = slot.querySelector('.totals-row.grand .tabular');
          const c2 = UQ.TaxEngine.calculateQuote(editorState.quote, UQ.store.getTaxes());
          if (grandSpan) grandSpan.textContent = UQ.formatMoney(c2.grandTotal, UQ.store.getSettings());
          this._renderPreview(container);
        });
      }

      const applyTargetBtn = slot.querySelector('#ed-apply-target');
      if (applyTargetBtn) {
        applyTargetBtn.addEventListener('click', () => {
          const targetVal = UQ.parseNum(slot.querySelector('#ed-target-total').value, NaN);
          if (!Number.isFinite(targetVal)) return;
          const baseCalc = UQ.TaxEngine.calculateQuote(
            Object.assign({}, editorState.quote, { manualAdjustmentEnabled: false }),
            UQ.store.getTaxes()
          );
          const diff = UQ.round2(targetVal - baseCalc.grandTotal);
          editorState.quote.manualAdjustment = diff;
          UQ.store.saveQuote(editorState.quote);
          this._renderTotalsCard(container, refresh);
          this._renderPreview(container);
          UQ.toast(`Ajuste aplicado: ${UQ.formatMoney(diff, UQ.store.getSettings())}`, 'success');
        });
      }
    },

    _renderPreview(container) {
      const frame = container.querySelector('#ed-preview-frame');
      if (!frame) return;
      frame.innerHTML = UQ.Preview.renderQuoteHtml(
        editorState.quote,
        UQ.store.getSettings(),
        UQ.store.getTaxes()
      );
      this._applyPreviewZoom(container);
    },

    _fitPreviewZoom(container) {
      const vp = container.querySelector('#ed-preview-viewport');
      if (!vp) return;
      const availW = Math.max(260, vp.clientWidth - 24);
      editorState.zoom = Math.max(0.32, Math.min(0.95, UQ.round2(availW / 794)));
      this._applyPreviewZoom(container);
    },

    _applyPreviewZoom(container) {
      const frame = container.querySelector('#ed-preview-frame');
      const box = container.querySelector('#ed-preview-box');
      const lbl = container.querySelector('#pv-zoom-label');
      if (frame) {
        frame.style.transform = `scale(${editorState.zoom})`;
        frame.style.marginBottom = '0px';
        const sheet = frame.querySelector('.pdf-sheet');
        const rawH = (sheet && sheet.offsetHeight) || 1028;
        if (box) {
          box.style.width = `${Math.round(794 * editorState.zoom)}px`;
          box.style.height = `${Math.round(rawH * editorState.zoom)}px`;
        }
      }
      if (lbl) lbl.textContent = `${Math.round(editorState.zoom * 100)}%`;
    },

    _openQuickProductModal(initialName, onCreated) {
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getActiveTaxes();
      const units = (s.catalogMeta && s.catalogMeta.units) || ['Unidades', 'Metros', 'Rollos', 'Horas', 'Global'];
      const defTax = UQ.store.getDefaultTaxId();

      const renderCatOpts = (selected) => {
        const cats = UQ.store.getCategories();
        return cats.map(c => `<option value="${UQ.esc(c)}" ${selected === c ? 'selected' : ''}>${UQ.esc(c)}</option>`).join('');
      };

      const initialCat = editorState.pickerCategory !== 'all'
        ? editorState.pickerCategory
        : (UQ.store.getCategories()[0] || 'General');

      UQ.openModal({
        title: 'Alta rápida de producto al catálogo',
        bodyHtml: `
          <div class="form-grid-2">
            <div class="field">
              <label>Nombre *</label>
              <input type="text" class="input" id="qp-name" value="${UQ.esc(initialName || '')}" />
            </div>
            <div class="field">
              <label>SKU / Código</label>
              <input type="text" class="input mono" id="qp-sku" placeholder="Opcional" />
            </div>
          </div>
          <div class="field">
            <label>Descripción</label>
            <input type="text" class="input" id="qp-desc" placeholder="Detalles técnicos opcionales..." />
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label>Categoría</label>
              <div style="display:flex;gap:6px">
                <select class="select" id="qp-cat" style="flex:1">${renderCatOpts(initialCat)}</select>
                <button type="button" class="btn btn-sm" id="qp-add-cat-toggle">${UQ.icon('plus')} Nueva</button>
              </div>
              <div id="qp-new-cat-row" style="display:none;gap:6px;margin-top:6px">
                <input type="text" class="input input-sm" id="qp-new-cat-input" placeholder="Nueva categoría..." style="flex:1" />
                <button type="button" class="btn btn-sm btn-primary" id="qp-new-cat-save">Agregar</button>
              </div>
            </div>
            <div class="field">
              <label>Unidad</label>
              <input type="text" list="qp-unit-list" class="input" id="qp-unit" value="Unidades" />
              <datalist id="qp-unit-list">${units.map(u => `<option value="${UQ.esc(u)}"></option>`).join('')}</datalist>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label>Precio base (${UQ.esc((s.numbering && s.numbering.currency) || 'Bs.')})</label>
              <input type="number" step="any" min="0" class="input tabular" id="qp-price" value="0" />
            </div>
            <div class="field">
              <label>Impuesto por defecto</label>
              <select class="select" id="qp-tax">
                ${taxes.map(t => `<option value="${UQ.esc(t.id)}" ${t.id === defTax ? 'selected' : ''}>${UQ.esc(t.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label>Imagen del producto (opcional)</label>
            <div style="display:flex;align-items:center;gap:10px">
              <div class="thumb" id="qp-img-preview" style="width:42px;height:42px">${UQ.icon('image')}</div>
              <label class="btn btn-sm" style="cursor:pointer">
                ${UQ.icon('upload')} Subir imagen
                <input type="file" id="qp-img-file" accept="image/*" style="display:none" />
              </label>
              <input type="url" class="input input-sm" id="qp-img-url" placeholder="O pegar URL de imagen..." style="flex:1" />
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn" id="qp-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="qp-save">${UQ.icon('save')} Guardar y agregar a cotización</button>
        `,
        onMount(root, close) {
          const catSelect = root.querySelector('#qp-cat');
          const newCatRow = root.querySelector('#qp-new-cat-row');
          const newCatInput = root.querySelector('#qp-new-cat-input');
          let qpImage = '';

          const refreshQpImg = () => {
            const box = root.querySelector('#qp-img-preview');
            if (box) box.innerHTML = qpImage ? `<img src="${UQ.esc(qpImage)}" alt="" />` : UQ.icon('image');
          };

          root.querySelector('#qp-img-file').addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              qpImage = await UQ.readImageFile(file, 320, 320);
              root.querySelector('#qp-img-url').value = '';
              refreshQpImg();
            } catch (err) {
              UQ.toast('No se pudo leer la imagen.', 'error');
            }
          });

          root.querySelector('#qp-img-url').addEventListener('input', (e) => {
            qpImage = e.target.value.trim();
            refreshQpImg();
          });

          root.querySelector('#qp-add-cat-toggle').addEventListener('click', () => {
            const vis = newCatRow.style.display === 'flex';
            newCatRow.style.display = vis ? 'none' : 'flex';
            if (!vis) newCatInput.focus();
          });

          const saveCat = () => {
            const val = newCatInput.value.trim();
            if (!val) return;
            UQ.store.addCategory(val);
            catSelect.innerHTML = renderCatOpts(val);
            catSelect.value = val;
            newCatInput.value = '';
            newCatRow.style.display = 'none';
            UQ.toast(`Categoría "${val}" creada.`, 'success');
          };

          root.querySelector('#qp-new-cat-save').addEventListener('click', saveCat);
          newCatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); saveCat(); }
          });

          root.querySelector('#qp-cancel').addEventListener('click', close);
          if (initialName) root.querySelector('#qp-price').focus();
          else root.querySelector('#qp-name').focus();

          root.querySelector('#qp-save').addEventListener('click', () => {
            const name = root.querySelector('#qp-name').value.trim();
            if (!name) {
              UQ.toast('El nombre es obligatorio.', 'warning');
              return;
            }
            const created = UQ.store.saveProduct({
              sku: root.querySelector('#qp-sku').value.trim(),
              name,
              description: root.querySelector('#qp-desc').value.trim(),
              category: catSelect.value || 'General',
              unit: root.querySelector('#qp-unit').value.trim() || 'Unidades',
              price: UQ.parseNum(root.querySelector('#qp-price').value, 0),
              taxId: root.querySelector('#qp-tax').value,
              image: qpImage
            });
            close();
            UQ.toast(`"${created.name}" guardado en catálogo y agregado.`, 'success');
            if (onCreated) onCreated(created);
          });
        }
      });
    }
  };
})(window);
