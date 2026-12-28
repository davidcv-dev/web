(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  let activeTab = 'company';

  const COLOR_PRESETS = [
    { name: 'Azul Corporativo', primary: '#0f4c81', accent: '#0ea5e9' },
    { name: 'Ejecutivo Grafito', primary: '#1e293b', accent: '#3b82f6' },
    { name: 'Esmeralda Tech', primary: '#065f46', accent: '#10b981' },
    { name: 'Índigo SaaS', primary: '#312e81', accent: '#6366f1' },
    { name: 'Carmesí Corporativo', primary: '#881337', accent: '#e11d48' },
    { name: 'Ámbar Industrial', primary: '#78350f', accent: '#d97706' }
  ];

  UQ.Views.settings = {
    setTab(tab) {
      if (tab) activeTab = tab;
    },

    render(container, topbarActions, opts) {
      if (opts && opts.tab) activeTab = opts.tab;

      topbarActions.innerHTML = `
        <span class="badge badge-approved">${UQ.icon('check')} Cambios guardados al instante</span>
      `;

      const tabs = [
        { id: 'company', label: 'Empresa y Marca', icon: 'building' },
        { id: 'pdf', label: 'Estilo del PDF', icon: 'palette' },
        { id: 'numbering', label: 'Numeración y Moneda', icon: 'hash' },
        { id: 'menus', label: 'Menús y Módulos', icon: 'sliders' },
        { id: 'cloud', label: 'Nube (Supabase)', icon: 'cloud' },
        { id: 'backup', label: 'Respaldo JSON', icon: 'database' }
      ];

      container.innerHTML = `
        <div class="settings-tabs">
          ${tabs.map(t => `
            <button type="button" class="tab-btn ${activeTab === t.id ? 'active' : ''}" data-set-tab="${t.id}">
              ${UQ.icon(t.icon)} ${t.label}
            </button>
          `).join('')}
        </div>
        <div id="settings-tab-content"></div>
      `;

      container.querySelectorAll('[data-set-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.setTab;
          this.render(container, topbarActions);
        });
      });

      const slot = container.querySelector('#settings-tab-content');
      if (activeTab === 'company') this._renderCompanyTab(slot);
      else if (activeTab === 'pdf') this._renderPdfTab(slot);
      else if (activeTab === 'numbering') this._renderNumberingTab(slot);
      else if (activeTab === 'menus') this._renderMenusTab(slot);
      else if (activeTab === 'cloud') this._renderCloudTab(slot);
      else if (activeTab === 'backup') this._renderBackupTab(slot);
    },

    // =========================================================================
    // TAB 1: COMPANY, LOGO & WATERMARK
    // =========================================================================
    _renderCompanyTab(slot) {
      const s = UQ.store.getSettings();
      const c = s.company;
      const wm = s.watermark;

      slot.innerHTML = `
        <div class="grid grid-split-company">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('building')} Datos de la empresa</h2>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
              <div class="form-grid-2">
                <div class="field">
                  <label>Nombre comercial</label>
                  <input type="text" class="input" id="sc-name" value="${UQ.esc(c.name)}" />
                </div>
                <div class="field">
                  <label>Subtítulo / Eslogan</label>
                  <input type="text" class="input" id="sc-sub" value="${UQ.esc(c.subtitle)}" />
                </div>
              </div>

              <div class="form-grid-2">
                <div class="field">
                  <label>Dirección</label>
                  <input type="text" class="input" id="sc-addr" value="${UQ.esc(c.address)}" />
                </div>
                <div class="field">
                  <label>Ciudad / País</label>
                  <input type="text" class="input" id="sc-city" value="${UQ.esc(c.cityCountry)}" />
                </div>
              </div>

              <div class="form-grid-3">
                <div class="field">
                  <label>NIT</label>
                  <input type="text" class="input mono" id="sc-nit" value="${UQ.esc(c.nit)}" />
                </div>
                <div class="field">
                  <label>Teléfonos</label>
                  <input type="text" class="input" id="sc-phones" value="${UQ.esc(c.phones)}" />
                </div>
                <div class="field">
                  <label>Correo electrónico</label>
                  <input type="email" class="input" id="sc-email" value="${UQ.esc(c.email)}" />
                </div>
              </div>

              <div class="form-grid-2">
                <div class="field">
                  <label>Sitio web</label>
                  <input type="url" class="input" id="sc-web" value="${UQ.esc(c.website)}" />
                </div>
                <div class="field">
                  <label>Pie de página del PDF</label>
                  <input type="text" class="input" id="sc-footer" value="${UQ.esc(c.footerText)}" />
                </div>
              </div>
            </div>
          </div>

          <div class="grid" style="gap:16px">
            <!-- Logo card -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('image')} Logotipo (PNG / JPG / SVG)</h2>
              </div>
              <div class="card-body">
                <div class="upload-drop">
                  <div class="logo-preview-box" id="sc-logo-box">
                    ${c.logo ? `<img src="${UQ.esc(c.logo)}" alt="Logo" />` : `<span style="color:var(--text-muted)">Sin logo</span>`}
                  </div>
                  <div style="flex:1;min-width:180px;display:flex;flex-direction:column;gap:8px">
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <label class="btn btn-sm btn-primary" style="cursor:pointer">
                        ${UQ.icon('upload')} Subir logo
                        <input type="file" id="sc-logo-file" accept="image/png,image/jpeg,image/svg+xml,image/webp" style="display:none" />
                      </label>
                      <button type="button" class="btn btn-sm" id="sc-logo-default">Logo por defecto</button>
                      <button type="button" class="btn btn-sm btn-ghost" id="sc-logo-clear">Quitar</button>
                    </div>
                    <input type="url" class="input input-sm" id="sc-logo-url" placeholder="O pegar URL directa del logo..." value="${c.logo && !c.logo.startsWith('data:') ? UQ.esc(c.logo) : ''}" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Watermark card -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('eye')} Marca de agua en PDF</h2>
                <label class="switch">
                  <input type="checkbox" id="sw-enabled" ${wm.enabled ? 'checked' : ''} />
                  <span class="switch-track"></span>
                </label>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
                <div class="form-grid-2">
                  <div class="field">
                    <label>Tipo de marca de agua</label>
                    <select class="select" id="sw-type">
                      <option value="logo" ${wm.type === 'logo' ? 'selected' : ''}>Usar logotipo</option>
                      <option value="text" ${wm.type === 'text' ? 'selected' : ''}>Texto centrado</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Texto (si es tipo texto)</label>
                    <input type="text" class="input" id="sw-text" value="${UQ.esc(wm.text || c.name)}" />
                  </div>
                </div>
                <div class="field">
                  <label>Opacidad sutil (para no tapar la tabla): <strong id="sw-op-val">${Math.round((wm.opacity || 0.06) * 100)}%</strong></label>
                  <input type="range" id="sw-opacity" min="0.02" max="0.18" step="0.01" value="${wm.opacity || 0.06}" />
                  <span class="field-hint">Recomendado entre 4% y 8% para máxima legibilidad de precios e importes.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const bindComp = (id, key) => {
        slot.querySelector('#' + id).addEventListener('input', (e) => {
          UQ.store.updateSettings(st => { st.company[key] = e.target.value; });
          UQ.App.refreshShellBrand();
        });
      };
      bindComp('sc-name', 'name');
      bindComp('sc-sub', 'subtitle');
      bindComp('sc-addr', 'address');
      bindComp('sc-city', 'cityCountry');
      bindComp('sc-nit', 'nit');
      bindComp('sc-phones', 'phones');
      bindComp('sc-email', 'email');
      bindComp('sc-web', 'website');
      bindComp('sc-footer', 'footerText');

      const updateLogoBox = (logoSrc) => {
        slot.querySelector('#sc-logo-box').innerHTML = logoSrc
          ? `<img src="${UQ.esc(logoSrc)}" alt="Logo" />`
          : `<span style="color:var(--text-muted)">Sin logo</span>`;
        UQ.App.refreshShellBrand();
      };

      slot.querySelector('#sc-logo-file').addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const dataUrl = await UQ.readImageFile(file, 420, 420);
          UQ.store.updateSettings(st => { st.company.logo = dataUrl; });
          slot.querySelector('#sc-logo-url').value = '';
          updateLogoBox(dataUrl);
          UQ.toast('Logotipo actualizado.', 'success');
        } catch (err) {
          UQ.toast('Error al procesar el logotipo.', 'error');
        }
      });

      slot.querySelector('#sc-logo-url').addEventListener('input', (e) => {
        const val = e.target.value.trim();
        UQ.store.updateSettings(st => { st.company.logo = val; });
        updateLogoBox(val);
      });

      slot.querySelector('#sc-logo-default').addEventListener('click', () => {
        UQ.store.updateSettings(st => { st.company.logo = UQ.DEFAULT_LOGO_DATA_URL; });
        slot.querySelector('#sc-logo-url').value = '';
        updateLogoBox(UQ.DEFAULT_LOGO_DATA_URL);
        UQ.toast('Logotipo por defecto restaurado.', 'success');
      });

      slot.querySelector('#sc-logo-clear').addEventListener('click', () => {
        UQ.store.updateSettings(st => { st.company.logo = ''; });
        slot.querySelector('#sc-logo-url').value = '';
        updateLogoBox('');
      });

      slot.querySelector('#sw-enabled').addEventListener('change', (e) => {
        UQ.store.updateSettings(st => { st.watermark.enabled = e.target.checked; });
      });
      slot.querySelector('#sw-type').addEventListener('change', (e) => {
        UQ.store.updateSettings(st => { st.watermark.type = e.target.value; });
      });
      slot.querySelector('#sw-text').addEventListener('input', (e) => {
        UQ.store.updateSettings(st => { st.watermark.text = e.target.value; });
      });
      slot.querySelector('#sw-opacity').addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        slot.querySelector('#sw-op-val').textContent = `${Math.round(val * 100)}%`;
        UQ.store.updateSettings(st => { st.watermark.opacity = val; });
      });
    },

    // =========================================================================
    // TAB 2: PDF STYLE & COLUMNS + LIVE MINI PREVIEW
    // =========================================================================
    _renderPdfTab(slot) {
      const s = UQ.store.getSettings();
      const pdf = s.pdf;
      const cols = pdf.columns;

      const colItems = [
        { key: 'image', label: 'Imagen del producto' },
        { key: 'sku', label: 'SKU / Código' },
        { key: 'description', label: 'Descripción' },
        { key: 'qty', label: 'Cantidad' },
        { key: 'unit', label: 'Unidad de medida' },
        { key: 'unitPrice', label: 'Precio Unitario' },
        { key: 'tax', label: 'Impuestos' },
        { key: 'amount', label: 'Importe' }
      ];

      slot.innerHTML = `
        <div class="grid grid-2" style="align-items:start">
          <div class="grid" style="gap:16px">
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('palette')} Colores, tabla y papel</h2>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
                <div class="form-grid-2">
                  <div class="field">
                    <label>Color principal</label>
                    <div style="display:flex;gap:8px;align-items:center">
                      <input type="color" id="sp-primary" value="${UQ.esc(pdf.primaryColor)}" style="width:42px;height:36px;border:1px solid var(--border);border-radius:6px;cursor:pointer" />
                      <input type="text" class="input mono" id="sp-primary-hex" value="${UQ.esc(pdf.primaryColor)}" />
                    </div>
                  </div>
                  <div class="field">
                    <label>Color de acento</label>
                    <div style="display:flex;gap:8px;align-items:center">
                      <input type="color" id="sp-accent" value="${UQ.esc(pdf.accentColor)}" style="width:42px;height:36px;border:1px solid var(--border);border-radius:6px;cursor:pointer" />
                      <input type="text" class="input mono" id="sp-accent-hex" value="${UQ.esc(pdf.accentColor)}" />
                    </div>
                  </div>
                </div>

                <div>
                  <span style="font-size:12px;font-weight:600;color:var(--text-secondary)">Paletas rápidas</span>
                  <div class="color-presets">
                    ${COLOR_PRESETS.map((pr, idx) => `
                      <button type="button" class="color-swatch" data-preset="${idx}" title="${pr.name}" style="background:linear-gradient(135deg, ${pr.primary} 50%, ${pr.accent} 50%)"></button>
                    `).join('')}
                  </div>
                </div>

                <div class="form-grid-2">
                  <div class="field">
                    <label>Estilo de tabla</label>
                    <select class="select" id="sp-table-style">
                      <option value="striped" ${pdf.tableStyle === 'striped' ? 'selected' : ''}>Rayada (filas alternas)</option>
                      <option value="modern" ${pdf.tableStyle === 'modern' ? 'selected' : ''}>Moderna (líneas horizontales)</option>
                      <option value="grid" ${pdf.tableStyle === 'grid' ? 'selected' : ''}>Cuadrícula completa</option>
                      <option value="minimal" ${pdf.tableStyle === 'minimal' ? 'selected' : ''}>Minimalista (encabezado limpio)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Tamaño de papel</label>
                    <select class="select" id="sp-paper">
                      <option value="letter" ${pdf.paperSize === 'letter' ? 'selected' : ''}>Carta (Letter — 216 × 279 mm)</option>
                      <option value="a4" ${pdf.paperSize === 'a4' ? 'selected' : ''}>A4 (210 × 297 mm)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('sliders')} Columnas visibles en el PDF</h2>
              </div>
              <div class="card-body">
                <div class="form-grid-2">
                  ${colItems.map(ci => `
                    <label class="switch" style="padding:6px 8px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-subtle)">
                      <input type="checkbox" data-pdf-col="${ci.key}" ${cols[ci.key] ? 'checked' : ''} />
                      <span class="switch-track"></span>
                      <span style="font-size:13px;font-weight:500">${ci.label}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <!-- Live mini preview of sample quote -->
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('eye')} Vista previa instantánea</h2>
            </div>
            <div class="preview-viewport" id="sp-mini-viewport" style="max-height:660px;border-radius:0 0 var(--radius-lg) var(--radius-lg)">
              <div class="pdf-scale-box" id="sp-mini-box">
                <div class="pdf-scale-frame" id="sp-live-preview"></div>
              </div>
            </div>
          </div>
        </div>
      `;

      const refreshMiniPreview = () => {
        const quotes = UQ.store.getQuotes();
        const sampleQuote = quotes[0] || {
          number: UQ.store.formatNextQuoteNumber(true),
          date: UQ.todayISO(),
          validUntil: UQ.addDaysISO(UQ.todayISO(), 15),
          clientName: 'Cliente de ejemplo',
          seller: (UQ.store.getSettings().numbering && UQ.store.getSettings().numbering.defaultSeller) || 'Ventas',
          items: [
            { sku: 'SKU-001', name: 'Producto de muestra', description: 'Descripción de ejemplo', qty: 2, unit: 'Unidades', unitPrice: 100, taxId: UQ.store.getDefaultTaxId() }
          ],
          notes: (UQ.store.getSettings().numbering && UQ.store.getSettings().numbering.defaultNotes) || ''
        };
        const frame = slot.querySelector('#sp-live-preview');
        const box = slot.querySelector('#sp-mini-box');
        const vp = slot.querySelector('#sp-mini-viewport');
        if (frame) {
          frame.innerHTML = UQ.Preview.renderQuoteHtml(sampleQuote, UQ.store.getSettings(), UQ.store.getTaxes());
          const availW = Math.max(260, (vp ? vp.clientWidth : 480) - 24);
          const scale = Math.max(0.32, Math.min(0.62, UQ.round2(availW / 794)));
          frame.style.transform = `scale(${scale})`;
          const sheet = frame.querySelector('.pdf-sheet');
          const rawH = (sheet && sheet.offsetHeight) || 1028;
          if (box) {
            box.style.width = `${Math.round(794 * scale)}px`;
            box.style.height = `${Math.round(rawH * scale)}px`;
          }
        }
      };
      refreshMiniPreview();

      const setPrimary = (val) => {
        if (!/^#[0-9a-fA-F]{6}$/.test(val)) return;
        slot.querySelector('#sp-primary').value = val;
        slot.querySelector('#sp-primary-hex').value = val;
        UQ.store.updateSettings(st => { st.pdf.primaryColor = val; });
        refreshMiniPreview();
      };
      const setAccent = (val) => {
        if (!/^#[0-9a-fA-F]{6}$/.test(val)) return;
        slot.querySelector('#sp-accent').value = val;
        slot.querySelector('#sp-accent-hex').value = val;
        UQ.store.updateSettings(st => { st.pdf.accentColor = val; });
        refreshMiniPreview();
      };

      slot.querySelector('#sp-primary').addEventListener('input', e => setPrimary(e.target.value));
      slot.querySelector('#sp-primary-hex').addEventListener('input', e => setPrimary(e.target.value.trim()));
      slot.querySelector('#sp-accent').addEventListener('input', e => setAccent(e.target.value));
      slot.querySelector('#sp-accent-hex').addEventListener('input', e => setAccent(e.target.value.trim()));

      slot.querySelectorAll('[data-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pr = COLOR_PRESETS[parseInt(btn.dataset.preset, 10)];
          if (!pr) return;
          setPrimary(pr.primary);
          setAccent(pr.accent);
        });
      });

      slot.querySelector('#sp-table-style').addEventListener('change', (e) => {
        UQ.store.updateSettings(st => { st.pdf.tableStyle = e.target.value; });
        refreshMiniPreview();
      });

      slot.querySelector('#sp-paper').addEventListener('change', (e) => {
        UQ.store.updateSettings(st => { st.pdf.paperSize = e.target.value; });
        refreshMiniPreview();
      });

      slot.querySelectorAll('[data-pdf-col]').forEach(chk => {
        chk.addEventListener('change', () => {
          const key = chk.dataset.pdfCol;
          UQ.store.updateSettings(st => { st.pdf.columns[key] = chk.checked; });
          refreshMiniPreview();
        });
      });
    },

    // =========================================================================
    // TAB 3: NUMBERING, CURRENCY, SELLERS & TEXTS
    // =========================================================================
    _renderNumberingTab(slot) {
      const s = UQ.store.getSettings();
      const n = s.numbering;
      const td = s.taxDisplay;
      const meta = s.catalogMeta;

      slot.innerHTML = `
        <div class="grid grid-2" style="align-items:start">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('hash')} Numeración y formato</h2>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
              <div class="form-grid-3">
                <div class="field">
                  <label>Prefijo</label>
                  <input type="text" class="input mono" id="sn-prefix" value="${UQ.esc(n.prefix)}" />
                </div>
                <div class="field">
                  <label>Longitud dígitos</label>
                  <input type="number" min="1" max="10" class="input tabular" id="sn-digits" value="${UQ.esc(n.digits)}" />
                </div>
                <div class="field">
                  <label>Siguiente correlativo</label>
                  <input type="number" min="1" class="input tabular" id="sn-next" value="${UQ.esc(n.nextNumber)}" />
                </div>
              </div>

              <div style="padding:9px 12px;border-radius:var(--radius-sm);background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px">
                Próximo número generado: <strong class="mono" id="sn-preview-num" style="color:var(--brand);font-size:14px">${UQ.esc(UQ.store.formatNextQuoteNumber(true))}</strong>
              </div>

              <div class="form-grid-3">
                <div class="field">
                  <label>Moneda</label>
                  <input type="text" class="input" id="sn-currency" value="${UQ.esc(n.currency)}" placeholder="Bs., USD, $..." />
                </div>
                <div class="field">
                  <label>Posición</label>
                  <select class="select" id="sn-curpos">
                    <option value="suffix" ${n.currencyPosition === 'suffix' ? 'selected' : ''}>Después (1.530,85 Bs.)</option>
                    <option value="prefix" ${n.currencyPosition === 'prefix' ? 'selected' : ''}>Antes (Bs. 1.530,85)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Formato numérico</label>
                  <select class="select" id="sn-numfmt">
                    <option value="es-BO" ${n.numberFormat === 'es-BO' ? 'selected' : ''}>1.530,85 (Coma decimal)</option>
                    <option value="en-US" ${n.numberFormat === 'en-US' ? 'selected' : ''}>1,530.85 (Punto decimal)</option>
                  </select>
                </div>
              </div>

              <div style="padding:9px 12px;border-radius:var(--radius-sm);background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px">
                Ejemplo de formato: <strong class="tabular" id="sn-preview-money">${UQ.esc(UQ.formatMoney(1530.85, s))}</strong>
              </div>

              <div class="form-grid-2">
                <div class="field">
                  <label>Resumen de impuestos en PDF</label>
                  <select class="select" id="sn-taxmode">
                    <option value="grouped" ${td.summaryMode === 'grouped' ? 'selected' : ''}>Agrupado en una sola línea</option>
                    <option value="breakdown" ${td.summaryMode === 'breakdown' ? 'selected' : ''}>Desglosado por tasa</option>
                  </select>
                </div>
                <div class="field">
                  <label>Etiqueta impuestos agrupados</label>
                  <input type="text" class="input" id="sn-taxlabel" value="${UQ.esc(td.groupedLabel || 'Impuestos')}" />
                </div>
              </div>

              <div class="field">
                <label>Días de vigencia por defecto</label>
                <input type="number" min="1" max="365" class="input tabular" id="sn-validity" value="${UQ.esc(n.defaultValidityDays || 15)}" style="max-width:140px" />
              </div>

              <div class="field">
                <label>Notas y condiciones legales por defecto</label>
                <textarea class="textarea" id="sn-notes" rows="4">${UQ.esc(n.defaultNotes || '')}</textarea>
              </div>
            </div>
          </div>

          <div class="grid" style="gap:16px">
            <!-- Sellers List -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('clients')} Lista editable de vendedores</h2>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
                <div style="display:flex;gap:8px">
                  <input type="text" class="input" id="sn-new-seller" placeholder="Nombre del vendedor..." />
                  <button type="button" class="btn btn-primary" id="sn-add-seller">${UQ.icon('plus')} Agregar</button>
                </div>
                <div class="pill-list" id="sn-sellers-list"></div>
                <div class="field">
                  <label>Vendedor por defecto</label>
                  <select class="select" id="sn-def-seller"></select>
                </div>
              </div>
            </div>

            <!-- Editable Units & Categories -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('products')} Unidades de medida y categorías</h2>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:14px">
                <div>
                  <label style="font-size:12px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:6px">Unidades de medida</label>
                  <div style="display:flex;gap:8px;margin-bottom:8px">
                    <input type="text" class="input input-sm" id="sn-new-unit" placeholder="Ej. Rollos, Metros, Global..." />
                    <button type="button" class="btn btn-sm" id="sn-add-unit">${UQ.icon('plus')} Añadir</button>
                  </div>
                  <div class="pill-list" id="sn-units-list"></div>
                </div>

                <div>
                  <label style="font-size:12px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:6px">Categorías del catálogo</label>
                  <div style="display:flex;gap:8px;margin-bottom:8px">
                    <input type="text" class="input input-sm" id="sn-new-cat" placeholder="Ej. Fibra Óptica, Seguridad..." />
                    <button type="button" class="btn btn-sm" id="sn-add-cat">${UQ.icon('plus')} Añadir</button>
                  </div>
                  <div class="pill-list" id="sn-cats-list"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const updatePreviews = () => {
        slot.querySelector('#sn-preview-num').textContent = UQ.store.formatNextQuoteNumber(true);
        slot.querySelector('#sn-preview-money').textContent = UQ.formatMoney(1530.85, UQ.store.getSettings());
      };

      slot.querySelector('#sn-prefix').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.numbering.prefix = e.target.value; });
        updatePreviews();
      });
      slot.querySelector('#sn-digits').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.numbering.digits = Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 1)); });
        updatePreviews();
      });
      slot.querySelector('#sn-next').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.numbering.nextNumber = Math.max(1, parseInt(e.target.value, 10) || 1); });
        updatePreviews();
      });
      slot.querySelector('#sn-currency').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.numbering.currency = e.target.value; });
        updatePreviews();
      });
      slot.querySelector('#sn-curpos').addEventListener('change', e => {
        UQ.store.updateSettings(st => { st.numbering.currencyPosition = e.target.value; });
        updatePreviews();
      });
      slot.querySelector('#sn-numfmt').addEventListener('change', e => {
        UQ.store.updateSettings(st => { st.numbering.numberFormat = e.target.value; });
        updatePreviews();
      });
      slot.querySelector('#sn-taxmode').addEventListener('change', e => {
        UQ.store.updateSettings(st => { st.taxDisplay.summaryMode = e.target.value; });
      });
      slot.querySelector('#sn-taxlabel').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.taxDisplay.groupedLabel = e.target.value; });
      });
      slot.querySelector('#sn-validity').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.numbering.defaultValidityDays = Math.max(1, parseInt(e.target.value, 10) || 15); });
      });
      slot.querySelector('#sn-notes').addEventListener('input', e => {
        UQ.store.updateSettings(st => { st.numbering.defaultNotes = e.target.value; });
      });

      // Sellers list rendering
      const renderSellers = () => {
        const cur = UQ.store.getSettings().numbering;
        const listEl = slot.querySelector('#sn-sellers-list');
        const defSel = slot.querySelector('#sn-def-seller');
        listEl.innerHTML = cur.sellers.map((sel, i) => `
          <span class="pill-chip">
            ${UQ.esc(sel)}
            ${cur.sellers.length > 1 ? `<button type="button" data-del-seller="${i}" title="Quitar">×</button>` : ''}
          </span>
        `).join('');
        defSel.innerHTML = cur.sellers.map(sel =>
          `<option value="${UQ.esc(sel)}" ${cur.defaultSeller === sel ? 'selected' : ''}>${UQ.esc(sel)}</option>`
        ).join('');
        listEl.querySelectorAll('[data-del-seller]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.delSeller, 10);
            UQ.store.updateSettings(st => {
              st.numbering.sellers.splice(idx, 1);
              if (!st.numbering.sellers.includes(st.numbering.defaultSeller)) {
                st.numbering.defaultSeller = st.numbering.sellers[0] || '';
              }
            });
            renderSellers();
          });
        });
      };
      renderSellers();

      slot.querySelector('#sn-add-seller').addEventListener('click', () => {
        const inp = slot.querySelector('#sn-new-seller');
        const val = inp.value.trim();
        if (!val) return;
        UQ.store.updateSettings(st => {
          if (!st.numbering.sellers.includes(val)) st.numbering.sellers.push(val);
        });
        inp.value = '';
        renderSellers();
      });

      slot.querySelector('#sn-def-seller').addEventListener('change', e => {
        UQ.store.updateSettings(st => { st.numbering.defaultSeller = e.target.value; });
      });

      // Units & Categories chip lists
      const renderChips = (listKey, targetId) => {
        const arr = UQ.store.getSettings().catalogMeta[listKey] || [];
        const el = slot.querySelector('#' + targetId);
        el.innerHTML = arr.map((item, i) => `
          <span class="pill-chip">
            ${UQ.esc(item)}
            ${arr.length > 1 ? `<button type="button" data-del-chip="${i}">×</button>` : ''}
          </span>
        `).join('');
        el.querySelectorAll('[data-del-chip]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.delChip, 10);
            UQ.store.updateSettings(st => { st.catalogMeta[listKey].splice(idx, 1); });
            renderChips(listKey, targetId);
          });
        });
      };
      renderChips('units', 'sn-units-list');
      renderChips('categories', 'sn-cats-list');

      slot.querySelector('#sn-add-unit').addEventListener('click', () => {
        const inp = slot.querySelector('#sn-new-unit');
        const val = inp.value.trim();
        if (!val) return;
        UQ.store.updateSettings(st => {
          if (!st.catalogMeta.units.includes(val)) st.catalogMeta.units.push(val);
        });
        inp.value = '';
        renderChips('units', 'sn-units-list');
      });

      slot.querySelector('#sn-add-cat').addEventListener('click', () => {
        const inp = slot.querySelector('#sn-new-cat');
        const val = inp.value.trim();
        if (!val) return;
        UQ.store.updateSettings(st => {
          if (!st.catalogMeta.categories.includes(val)) st.catalogMeta.categories.push(val);
        });
        inp.value = '';
        renderChips('categories', 'sn-cats-list');
      });
    },

    // =========================================================================
    // TAB 4: EDITABLE SIDEBAR MENUS & MODULES
    // =========================================================================
    _renderMenusTab(slot) {
      const s = UQ.store.getSettings();
      const sorted = s.menu.slice().sort((a, b) => a.order - b.order);

      slot.innerHTML = `
        <div class="card" style="max-width:740px">
          <div class="card-header">
            <h2 class="card-title">${UQ.icon('sliders')} Menús laterales y módulos opcionales</h2>
            <button type="button" class="btn btn-sm" id="sm-reset-menus">Restaurar orden</button>
          </div>
          <div class="card-body">
            <p style="margin:0 0 14px;color:var(--text-secondary);font-size:13px">
              Renombra cualquier sección, reordena el menú lateral o desactiva módulos opcionales. Los cambios se aplican al instante en la barra lateral.
            </p>
            <div id="sm-list">
              ${sorted.map((item, idx) => `
                <div class="menu-order-item" draggable="true" data-menu-idx="${idx}" data-menu-id="${UQ.esc(item.id)}">
                  <span class="drag-handle">${UQ.icon('grip')}</span>
                  <span style="display:inline-flex;color:var(--brand)">${UQ.icon(item.icon)}</span>
                  <input type="text" class="input input-sm" style="flex:1;font-weight:600" data-menu-label="${UQ.esc(item.id)}" value="${UQ.esc(item.label)}" />
                  <span class="badge badge-draft mono" style="font-size:10.5px">${UQ.esc(item.id)}</span>
                  <label class="switch" title="Activar o desactivar módulo">
                    <input type="checkbox" data-menu-toggle="${UQ.esc(item.id)}" ${item.enabled ? 'checked' : ''} />
                    <span class="switch-track"></span>
                  </label>
                  <button type="button" class="icon-btn sm" data-menu-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="Subir">${UQ.icon('arrowUp')}</button>
                  <button type="button" class="icon-btn sm" data-menu-down="${idx}" ${idx === sorted.length - 1 ? 'disabled' : ''} title="Bajar">${UQ.icon('arrowDown')}</button>
                </div>
              `).join('')}
            </div>

            <div class="menu-order-item" style="margin-top:12px;border-style:dashed">
              <span style="display:inline-flex;color:var(--text-muted)">${UQ.icon('settings')}</span>
              <input type="text" class="input input-sm" id="sm-settings-label" style="flex:1;font-weight:600" value="${UQ.esc(s.settingsMenuLabel || 'Configuración')}" />
              <span class="badge badge-approved" style="font-size:10.5px">Siempre activo</span>
            </div>
          </div>
        </div>
      `;

      const applyOrder = (newOrder) => {
        UQ.store.updateSettings(st => {
          newOrder.forEach((m, i) => { m.order = i; });
          st.menu = newOrder;
        });
        UQ.App.renderSidebar();
        this._renderMenusTab(slot);
      };

      slot.querySelectorAll('[data-menu-label]').forEach(inp => {
        inp.addEventListener('input', () => {
          const id = inp.dataset.menuLabel;
          UQ.store.updateSettings(st => {
            const target = st.menu.find(m => m.id === id);
            if (target) target.label = inp.value;
          });
          UQ.App.renderSidebar();
        });
      });

      slot.querySelectorAll('[data-menu-toggle]').forEach(chk => {
        chk.addEventListener('change', () => {
          const id = chk.dataset.menuToggle;
          UQ.store.updateSettings(st => {
            const target = st.menu.find(m => m.id === id);
            if (target) target.enabled = chk.checked;
          });
          UQ.App.renderSidebar();
        });
      });

      slot.querySelectorAll('[data-menu-up]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.menuUp, 10);
          if (idx <= 0) return;
          const arr = sorted.slice();
          const [moved] = arr.splice(idx, 1);
          arr.splice(idx - 1, 0, moved);
          applyOrder(arr);
        });
      });

      slot.querySelectorAll('[data-menu-down]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.menuDown, 10);
          if (idx >= sorted.length - 1) return;
          const arr = sorted.slice();
          const [moved] = arr.splice(idx, 1);
          arr.splice(idx + 1, 0, moved);
          applyOrder(arr);
        });
      });

      // Drag and drop menu items
      let dragIdx = null;
      slot.querySelectorAll('.menu-order-item[draggable="true"]').forEach(row => {
        const idx = parseInt(row.dataset.menuIdx, 10);
        row.addEventListener('dragstart', (e) => {
          if (document.activeElement && document.activeElement.tagName === 'INPUT') { e.preventDefault(); return; }
          dragIdx = idx;
          row.style.opacity = '0.5';
        });
        row.addEventListener('dragend', () => { row.style.opacity = '1'; dragIdx = null; });
        row.addEventListener('dragover', e => e.preventDefault());
        row.addEventListener('drop', (e) => {
          e.preventDefault();
          if (dragIdx !== null && dragIdx !== idx) {
            const arr = sorted.slice();
            const [moved] = arr.splice(dragIdx, 1);
            arr.splice(idx, 0, moved);
            applyOrder(arr);
          }
        });
      });

      slot.querySelector('#sm-settings-label').addEventListener('input', (e) => {
        UQ.store.updateSettings(st => { st.settingsMenuLabel = e.target.value || 'Configuración'; });
        UQ.App.renderSidebar();
      });

      slot.querySelector('#sm-reset-menus').addEventListener('click', () => {
        const def = UQ.getDefaultSettings();
        UQ.store.updateSettings(st => {
          st.menu = def.menu;
          st.settingsMenuLabel = def.settingsMenuLabel;
        });
        UQ.App.renderSidebar();
        this._renderMenusTab(slot);
        UQ.toast('Menús restaurados por defecto.', 'success');
      });
    },

    // =========================================================================
    // TAB 5: SUPABASE CLOUD SYNC & AUTH
    // =========================================================================
    _renderCloudTab(slot) {
      const cloud = UQ.Cloud;
      const cfg = cloud.getConfig();
      const st = cloud.getStatus();
      const isSignedIn = !!st.user;

      const statusBadge = st.status === 'synced'
        ? '<span class="badge badge-approved">Sincronizado en la nube</span>'
        : st.status === 'syncing'
          ? '<span class="badge badge-sent">Sincronizando...</span>'
          : st.status === 'error'
            ? '<span class="badge badge-expired">Error de sincronización</span>'
            : '<span class="badge badge-draft">Modo local (sin sesión)</span>';

      slot.innerHTML = `
        <div class="grid grid-2" style="align-items:start;max-width:960px">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('cloud')} Cuenta y sincronización</h2>
              ${statusBadge}
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
              ${isSignedIn ? `
                <div style="padding:12px;border-radius:var(--radius-sm);background:var(--bg-subtle);border:1px solid var(--border);font-size:13px">
                  <div style="font-size:11.5px;color:var(--text-muted);text-transform:uppercase;font-weight:700">Sesión activa</div>
                  <div style="font-weight:700;font-size:14px;margin-top:2px">${UQ.esc(st.user.email)}</div>
                  ${st.lastSyncAt ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:4px">Última sincronización: ${st.lastSyncAt.toLocaleTimeString()}</div>` : ''}
                  ${st.lastError ? `<div style="font-size:12px;color:var(--danger);margin-top:4px">${UQ.esc(st.lastError)}</div>` : ''}
                </div>
                <p style="margin:0;color:var(--text-secondary);font-size:12.5px">
                  Todos tus cambios en cotizaciones, productos, clientes, impuestos y configuración se guardan automáticamente en PostgreSQL (Supabase) protegidos con <strong>Row Level Security (RLS)</strong>.
                </p>
                <div style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--warning-bg);font-size:12px;color:var(--text-primary)">
                  <strong>Consejo de seguridad (GitHub Pages):</strong> una vez creada tu cuenta, entra al panel de Supabase → <em>Authentication → Sign In / Providers → User Signups</em> y desactiva <strong>"Allow new users to sign up"</strong> para que nadie más pueda crear cuentas.
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" class="btn btn-primary btn-sm" id="cl-push">${UQ.icon('upload')} Subir local → Nube</button>
                  <button type="button" class="btn btn-sm" id="cl-pull">${UQ.icon('refresh')} Descargar de Nube</button>
                  <button type="button" class="btn btn-sm btn-danger-soft" id="cl-logout">${UQ.icon('logOut')} Cerrar sesión</button>
                </div>
              ` : `
                <p style="margin:0;color:var(--text-secondary);font-size:13px">
                  Tu cotizador está conectado con tu proyecto de Supabase. Inicia sesión o crea tu cuenta con correo y contraseña para sincronizar tus datos entre cualquier dispositivo o GitHub Pages.
                </p>
                <div style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-subtle);border:1px solid var(--border);font-size:12px;color:var(--text-secondary)">
                  <strong>Modo híbrido:</strong> mientras no inicies sesión, todo sigue guardándose localmente en tu navegador sin perder nada. Al iniciar sesión por primera vez, tus datos locales se suben automáticamente a tu cuenta.
                </div>
                <button type="button" class="btn btn-primary" id="cl-open-auth">${UQ.icon('cloud')} Iniciar sesión / Crear cuenta</button>
              `}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('database')} Conexión del proyecto Supabase</h2>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
              <div class="field">
                <label>Project URL</label>
                <input type="url" class="input mono" id="cl-url" value="${UQ.esc(cfg.url)}" />
              </div>
              <div class="field">
                <label>Publishable Key (pública para frontend)</label>
                <input type="text" class="input mono" id="cl-key" value="${UQ.esc(cfg.publishableKey)}" />
                <span class="field-hint">Esta clave pública es segura para GitHub Pages porque todas las tablas están protegidas con políticas RLS por usuario.</span>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn btn-primary btn-sm" id="cl-save-cfg">${UQ.icon('save')} Guardar conexión</button>
                <button type="button" class="btn btn-sm" id="cl-reset-cfg">Restaurar conexión por defecto</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const openAuthBtn = slot.querySelector('#cl-open-auth');
      if (openAuthBtn) openAuthBtn.addEventListener('click', () => UQ.Cloud.openAuthModal());

      const pushBtn = slot.querySelector('#cl-push');
      if (pushBtn) pushBtn.addEventListener('click', async () => {
        pushBtn.disabled = true;
        await UQ.Cloud.pushAllToCloud(false);
        this._renderCloudTab(slot);
      });

      const pullBtn = slot.querySelector('#cl-pull');
      if (pullBtn) pullBtn.addEventListener('click', async () => {
        pullBtn.disabled = true;
        await UQ.Cloud.pullAllFromCloud();
        this._renderCloudTab(slot);
      });

      const logoutBtn = slot.querySelector('#cl-logout');
      if (logoutBtn) logoutBtn.addEventListener('click', async () => {
        await UQ.Cloud.signOut();
        UQ.toast('Sesión cerrada. Continuando en modo local.', 'success');
        this._renderCloudTab(slot);
      });

      slot.querySelector('#cl-save-cfg').addEventListener('click', () => {
        const url = slot.querySelector('#cl-url').value.trim();
        const publishableKey = slot.querySelector('#cl-key').value.trim();
        if (!url || !publishableKey) {
          UQ.toast('Completa la URL y la Publishable Key.', 'warning');
          return;
        }
        UQ.Cloud.updateConfig({ url, publishableKey });
        UQ.toast('Configuración de Supabase guardada.', 'success');
        this._renderCloudTab(slot);
      });

      slot.querySelector('#cl-reset-cfg').addEventListener('click', () => {
        UQ.Cloud.updateConfig(UQ.Cloud.DEFAULT_CONFIG);
        UQ.toast('Conexión por defecto restaurada.', 'success');
        this._renderCloudTab(slot);
      });
    },

    // =========================================================================
    // TAB 6: FULL JSON BACKUP & RESTORE
    // =========================================================================
    _renderBackupTab(slot) {
      const state = UQ.store.getState();
      const approxKB = Math.round((JSON.stringify(state).length * 2) / 1024);

      slot.innerHTML = `
        <div class="grid grid-2" style="align-items:start;max-width:920px">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('download')} Exportar respaldo completo</h2>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
              <p style="margin:0;color:var(--text-secondary);font-size:13px">
                Descarga un archivo <strong>.json</strong> con toda tu configuración, logotipo, impuestos, productos, clientes y cotizaciones. Ideal para respaldos o migrar a otra PC.
              </p>
              <div style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px">
                <div><strong>Cotizaciones:</strong> ${state.quotes.length}</div>
                <div><strong>Productos:</strong> ${state.products.length} · <strong>Clientes:</strong> ${state.clients.length} · <strong>Impuestos:</strong> ${state.taxes.length}</div>
                <div><strong>Tamaño aproximado en LocalStorage:</strong> ~${approxKB} KB</div>
              </div>
              <button type="button" class="btn btn-primary" id="bk-export">${UQ.icon('download')} Descargar respaldo JSON</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('upload')} Importar respaldo JSON</h2>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
              <p style="margin:0;color:var(--text-secondary);font-size:13px">
                Restaura un respaldo exportado previamente. Esta acción reemplazará los datos actuales en este navegador.
              </p>
              <label class="btn" style="cursor:pointer;justify-content:center">
                ${UQ.icon('upload')} Seleccionar archivo respaldo .json
                <input type="file" id="bk-import-file" accept=".json,application/json" style="display:none" />
              </label>

              <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:4px">
                <button type="button" class="btn btn-danger-soft btn-block" id="bk-reset-factory">
                  ${UQ.icon('alert')} Restablecer valores iniciales
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      slot.querySelector('#bk-export').addEventListener('click', () => {
        UQ.store.exportBackupJson();
        UQ.toast('Respaldo JSON descargado correctamente.', 'success');
      });

      slot.querySelector('#bk-import-file').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          UQ.confirmModal({
            title: 'Restaurar respaldo JSON',
            message: `¿Confirmas restaurar "${file.name}"? Se reemplazarán los datos actuales.`,
            confirmText: 'Restaurar ahora',
            onConfirm: () => {
              try {
                UQ.store.importBackupJson(ev.target.result);
                UQ.toast('Respaldo restaurado correctamente.', 'success');
                UQ.App.applyTheme();
                UQ.App.refreshShellBrand();
                UQ.App.renderSidebar();
                UQ.App.navigate('dashboard');
              } catch (err) {
                UQ.toast(err.message || 'Archivo JSON inválido.', 'error');
              }
            }
          });
        };
        reader.readAsText(file, 'UTF-8');
        e.target.value = '';
      });

      slot.querySelector('#bk-reset-factory').addEventListener('click', () => {
        UQ.confirmModal({
          title: 'Restablecer valores de fábrica',
          message: 'Se restablecerán la configuración y tasas por defecto. ¿Continuar?',
          confirmText: 'Restablecer todo',
          danger: true,
          onConfirm: () => {
            UQ.store.resetToFactoryDefaults();
            UQ.toast('Aplicación restablecida a valores iniciales.', 'success');
            UQ.App.applyTheme();
            UQ.App.refreshShellBrand();
            UQ.App.renderSidebar();
            UQ.App.navigate('dashboard');
          }
        });
      });
    }
  };
})(window);
