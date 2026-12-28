(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  let simBase = 910;
  let simTaxId = '';

  UQ.Views.taxes = {
    render(container, topbarActions) {
      const taxes = UQ.store.getTaxes();
      const s = UQ.store.getSettings();
      const taxDisp = s.taxDisplay || { summaryMode: 'grouped', groupedLabel: 'Impuestos' };
      if (!simTaxId || !taxes.some(t => t.id === simTaxId)) {
        simTaxId = taxes[0] ? taxes[0].id : '';
      }

      topbarActions.innerHTML = `
        <button class="btn btn-primary" id="tax-btn-new">${UQ.icon('plus')} Nuevo impuesto</button>
      `;

      const formulaBadges = {
        effective: '<span class="badge badge-brand">Efectiva / Por dentro</span>',
        direct: '<span class="badge badge-sent">Recargo directo</span>',
        exempt: '<span class="badge badge-draft">Exento 0%</span>'
      };

      const rowsHtml = taxes.map(t => {
        const sampleBase = t.formula === 'direct' ? 200 : 910;
        const sampleCalc = UQ.TaxEngine.calculateLine({ qty: 1, unitPrice: sampleBase, taxId: t.id }, taxes);
        const formulaText = t.formula === 'effective'
          ? `Base ÷ ${(1 - (Number(t.rate) || 0) / 100).toFixed(2)}`
          : t.formula === 'direct'
            ? `Base × ${(1 + (Number(t.rate) || 0) / 100).toFixed(2)}`
            : 'Base × 1,00';

        return `
          <tr>
            <td>
              <div style="font-weight:700">
                ${UQ.esc(t.name)}
                ${t.isDefault ? `<span class="badge badge-approved" style="margin-left:5px;font-size:10px">Por defecto</span>` : ''}
              </div>
              <div style="font-size:11.5px;color:var(--text-muted)">Etiqueta en tabla: <strong>${UQ.esc(t.shortLabel || t.name)}</strong></div>
            </td>
            <td class="tabular" style="font-weight:700;font-size:14px">${UQ.esc(t.rate)}%</td>
            <td>
              ${formulaBadges[t.formula] || formulaBadges.direct}
              <div class="mono" style="font-size:11px;color:var(--text-muted);margin-top:3px">${formulaText}</div>
            </td>
            <td style="font-size:12px" class="tabular">
              ${UQ.esc(UQ.formatMoney(sampleBase, s))} → <strong>${UQ.esc(UQ.formatMoney(sampleCalc.lineTotal, s))}</strong>
              <div style="font-size:11px;color:var(--text-muted)">Impuesto: +${UQ.esc(UQ.formatMoney(sampleCalc.taxAmount, s))}</div>
            </td>
            <td>
              <label class="switch">
                <input type="checkbox" data-toggle-tax="${UQ.esc(t.id)}" ${t.active ? 'checked' : ''} />
                <span class="switch-track"></span>
              </label>
            </td>
            <td class="text-right">
              <div style="display:inline-flex;gap:5px">
                <button class="icon-btn sm" data-edit-tax="${UQ.esc(t.id)}" title="Editar">${UQ.icon('edit')}</button>
                <button class="icon-btn sm danger" data-del-tax="${UQ.esc(t.id)}" title="Eliminar">${UQ.icon('trash')}</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      const simCalc = UQ.TaxEngine.calculateLine({ qty: 1, unitPrice: simBase, taxId: simTaxId }, taxes);

      container.innerHTML = `
        <div class="grid" style="grid-template-columns: 1.55fr 0.85fr; align-items:start">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UQ.icon('taxes')} Tasas y reglas de cálculo</h2>
              <span style="font-size:12px;color:var(--text-muted)">100% editable · Compatible con IVA Bolivia</span>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Impuesto</th>
                    <th>Tasa</th>
                    <th>Fórmula</th>
                    <th>Ejemplo</th>
                    <th>Activo</th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>

          <div class="grid" style="gap:16px">
            <!-- Summary display rule -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('sliders')} Presentación en resumen PDF</h2>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:12px">
                <div class="field">
                  <label>Modo de resumen de impuestos</label>
                  <select class="select" id="tax-summary-mode">
                    <option value="grouped" ${taxDisp.summaryMode === 'grouped' ? 'selected' : ''}>Agrupado en una sola línea</option>
                    <option value="breakdown" ${taxDisp.summaryMode === 'breakdown' ? 'selected' : ''}>Desglosado por cada tasa</option>
                  </select>
                </div>
                <div class="field" id="tax-grouped-wrap" style="${taxDisp.summaryMode === 'grouped' ? '' : 'opacity:0.5'}">
                  <label>Etiqueta cuando está agrupado</label>
                  <input type="text" class="input" id="tax-grouped-label" value="${UQ.esc(taxDisp.groupedLabel || 'Impuestos')}" placeholder="Ej. Impuestos o IVA 13%" />
                </div>
                <div class="field-hint">
                  También puedes activar el <strong>Modo ajuste manual</strong> directamente dentro del editor de cada cotización para cuadrar un total exacto.
                </div>
              </div>
            </div>

            <!-- Interactive Tax Simulator -->
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">${UQ.icon('sparkles')} Simulador en vivo</h2>
              </div>
              <div class="card-body" style="display:flex;flex-direction:column;gap:10px">
                <div class="form-grid-2">
                  <div class="field">
                    <label>Monto Base</label>
                    <input type="number" step="any" class="input tabular" id="sim-base" value="${UQ.esc(simBase)}" />
                  </div>
                  <div class="field">
                    <label>Aplicar impuesto</label>
                    <select class="select" id="sim-tax">
                      ${taxes.map(t => `<option value="${UQ.esc(t.id)}" ${t.id === simTaxId ? 'selected' : ''}>${UQ.esc(t.shortLabel || t.name)}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="totals-summary-card" id="sim-result-box">
                  <div class="totals-row"><span>Base imponible</span><span class="tabular"><strong>${UQ.esc(UQ.formatMoney(simCalc.base, s))}</strong></span></div>
                  <div class="totals-row"><span>Impuesto calculado</span><span class="tabular"><strong>${UQ.esc(UQ.formatMoney(simCalc.taxAmount, s))}</strong></span></div>
                  <div class="totals-row grand"><span>Importe final</span><span class="tabular" style="color:var(--brand)">${UQ.esc(UQ.formatMoney(simCalc.lineTotal, s))}</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      topbarActions.querySelector('#tax-btn-new').addEventListener('click', () => this._openModal(null, () => this.render(container, topbarActions)));

      // Toggle active
      container.querySelectorAll('[data-toggle-tax]').forEach(chk => {
        chk.addEventListener('change', () => {
          const found = UQ.store.getTaxes().find(t => t.id === chk.dataset.toggleTax);
          if (!found) return;
          UQ.store.saveTax({ id: found.id, active: chk.checked });
          UQ.toast(`Impuesto "${found.name}" ${chk.checked ? 'activado' : 'desactivado'}.`, 'success');
        });
      });

      container.querySelectorAll('[data-edit-tax]').forEach(btn => {
        btn.addEventListener('click', () => {
          const found = UQ.store.getTaxes().find(t => t.id === btn.dataset.editTax);
          if (found) this._openModal(found, () => this.render(container, topbarActions));
        });
      });

      container.querySelectorAll('[data-del-tax]').forEach(btn => {
        btn.addEventListener('click', () => {
          const found = UQ.store.getTaxes().find(t => t.id === btn.dataset.delTax);
          if (!found) return;
          if (UQ.store.getTaxes().length <= 1) {
            UQ.toast('Debe existir al menos un impuesto configurado.', 'warning');
            return;
          }
          UQ.confirmModal({
            title: 'Eliminar impuesto',
            message: `¿Eliminar la tasa "${found.name}"?`,
            confirmText: 'Eliminar',
            danger: true,
            onConfirm: () => {
              UQ.store.deleteTax(found.id);
              UQ.toast('Impuesto eliminado.', 'success');
              this.render(container, topbarActions);
            }
          });
        });
      });

      // Summary mode settings
      const modeSel = container.querySelector('#tax-summary-mode');
      const grpInput = container.querySelector('#tax-grouped-label');
      modeSel.addEventListener('change', () => {
        UQ.store.updateSettings(st => { st.taxDisplay.summaryMode = modeSel.value; });
        container.querySelector('#tax-grouped-wrap').style.opacity = modeSel.value === 'grouped' ? '1' : '0.5';
        UQ.toast('Presentación de impuestos guardada.', 'success');
      });
      grpInput.addEventListener('input', UQ.debounce(() => {
        UQ.store.updateSettings(st => { st.taxDisplay.groupedLabel = grpInput.value; });
      }, 250));

      // Simulator live update
      const updateSim = () => {
        simBase = UQ.parseNum(container.querySelector('#sim-base').value, 0);
        simTaxId = container.querySelector('#sim-tax').value;
        const c = UQ.TaxEngine.calculateLine({ qty: 1, unitPrice: simBase, taxId: simTaxId }, UQ.store.getTaxes());
        const st = UQ.store.getSettings();
        container.querySelector('#sim-result-box').innerHTML = `
          <div class="totals-row"><span>Base imponible</span><span class="tabular"><strong>${UQ.esc(UQ.formatMoney(c.base, st))}</strong></span></div>
          <div class="totals-row"><span>Impuesto calculado</span><span class="tabular"><strong>${UQ.esc(UQ.formatMoney(c.taxAmount, st))}</strong></span></div>
          <div class="totals-row grand"><span>Importe final</span><span class="tabular" style="color:var(--brand)">${UQ.esc(UQ.formatMoney(c.lineTotal, st))}</span></div>
        `;
      };
      container.querySelector('#sim-base').addEventListener('input', updateSim);
      container.querySelector('#sim-tax').addEventListener('change', updateSim);
    },

    _openModal(tax, onSaved) {
      const t = tax || {
        name: '',
        shortLabel: '',
        rate: 13,
        formula: 'effective',
        active: true,
        isDefault: false,
        description: ''
      };

      UQ.openModal({
        title: tax ? 'Editar impuesto' : 'Nuevo impuesto',
        bodyHtml: `
          <div class="form-grid-2">
            <div class="field">
              <label>Nombre descriptivo *</label>
              <input type="text" class="input" id="tm-name" value="${UQ.esc(t.name)}" placeholder="Ej. IVA 13% (Bolivia)" />
            </div>
            <div class="field">
              <label>Etiqueta corta (tabla y PDF) *</label>
              <input type="text" class="input" id="tm-short" value="${UQ.esc(t.shortLabel)}" placeholder="Ej. IVA 13%" />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field">
              <label>Fórmula de cálculo</label>
              <select class="select" id="tm-formula">
                <option value="effective" ${t.formula === 'effective' ? 'selected' : ''}>Tasa efectiva / por dentro: Base ÷ (1 − tasa)</option>
                <option value="direct" ${t.formula === 'direct' ? 'selected' : ''}>Recargo directo / estándar: Base × (1 + tasa)</option>
                <option value="exempt" ${t.formula === 'exempt' ? 'selected' : ''}>Exento / 0% (Sin recargo)</option>
              </select>
            </div>
            <div class="field">
              <label>Tasa (%)</label>
              <input type="number" step="0.01" min="0" max="99" class="input tabular" id="tm-rate" value="${UQ.esc(t.rate)}" ${t.formula === 'exempt' ? 'disabled' : ''} />
            </div>
          </div>

          <div class="field">
            <label>Descripción / Nota</label>
            <input type="text" class="input" id="tm-desc" value="${UQ.esc(t.description || '')}" placeholder="Opcional" />
          </div>

          <div style="display:flex;gap:20px;flex-wrap:wrap">
            <label class="switch">
              <input type="checkbox" id="tm-active" ${t.active !== false ? 'checked' : ''} />
              <span class="switch-track"></span>
              <span>Impuesto activo</span>
            </label>
            <label class="switch">
              <input type="checkbox" id="tm-default" ${t.isDefault ? 'checked' : ''} />
              <span class="switch-track"></span>
              <span>Usar como impuesto por defecto</span>
            </label>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn" id="tm-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="tm-save">${UQ.icon('save')} Guardar impuesto</button>
        `,
        onMount(root, close) {
          const formulaSel = root.querySelector('#tm-formula');
          const rateEl = root.querySelector('#tm-rate');
          formulaSel.addEventListener('change', () => {
            if (formulaSel.value === 'exempt') {
              rateEl.value = 0;
              rateEl.disabled = true;
            } else {
              rateEl.disabled = false;
            }
          });

          root.querySelector('#tm-cancel').addEventListener('click', close);
          root.querySelector('#tm-save').addEventListener('click', () => {
            const name = root.querySelector('#tm-name').value.trim();
            const shortLabel = root.querySelector('#tm-short').value.trim() || name;
            const formula = formulaSel.value;
            const rate = formula === 'exempt' ? 0 : Math.min(99, Math.max(0, UQ.parseNum(rateEl.value, 0)));
            if (!name) {
              UQ.toast('El nombre es obligatorio.', 'warning');
              return;
            }
            UQ.store.saveTax({
              id: tax ? tax.id : undefined,
              name,
              shortLabel,
              rate,
              formula,
              description: root.querySelector('#tm-desc').value.trim(),
              active: root.querySelector('#tm-active').checked,
              isDefault: root.querySelector('#tm-default').checked
            });
            close();
            UQ.toast(tax ? 'Impuesto actualizado.' : 'Impuesto creado.', 'success');
            if (onSaved) onSaved();
          });
        }
      });
    }
  };
})(window);
