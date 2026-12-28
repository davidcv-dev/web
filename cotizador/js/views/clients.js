(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  let searchQuery = '';

  UQ.Views.clients = {
    render(container, topbarActions) {
      const clients = UQ.store.getClients();
      const quotes = UQ.store.getQuotes();
      const taxes = UQ.store.getTaxes();
      const s = UQ.store.getSettings();

      const q = searchQuery.trim().toLowerCase();
      const filtered = clients.filter(c => {
        if (!q) return true;
        return (
          String(c.name || '').toLowerCase().includes(q) ||
          String(c.nit || '').toLowerCase().includes(q) ||
          String(c.contact || '').toLowerCase().includes(q) ||
          String(c.phone || '').toLowerCase().includes(q) ||
          String(c.city || '').toLowerCase().includes(q)
        );
      });

      topbarActions.innerHTML = `
        <button class="btn btn-primary" id="cli-btn-new">${UQ.icon('plus')} Nuevo cliente</button>
      `;

      const rowsHtml = filtered.map(c => {
        const cQuotes = quotes.filter(qt => qt.clientId === c.id || (qt.clientName && qt.clientName.toLowerCase() === (c.name || '').toLowerCase()));
        const totalAmt = cQuotes.reduce((acc, qt) => acc + UQ.TaxEngine.calculateQuote(qt, taxes).grandTotal, 0);
        return `
          <tr>
            <td>
              <div style="font-weight:700">${UQ.esc(c.name)}</div>
              ${c.contact ? `<div style="font-size:11.5px;color:var(--text-muted)">Contacto: ${UQ.esc(c.contact)}</div>` : ''}
            </td>
            <td class="mono" style="font-size:12.5px">${UQ.esc(c.nit || '—')}</td>
            <td style="font-size:12.5px">
              ${c.phone ? `<div>${UQ.esc(c.phone)}</div>` : ''}
              ${c.email ? `<div style="color:var(--text-muted)">${UQ.esc(c.email)}</div>` : ''}
              ${!c.phone && !c.email ? '—' : ''}
            </td>
            <td style="font-size:12.5px;color:var(--text-secondary)">${UQ.esc([c.address, c.city].filter(Boolean).join(', ') || '—')}</td>
            <td class="text-right tabular">
              <div style="font-weight:700">${UQ.esc(UQ.formatMoney(totalAmt, s))}</div>
              <div style="font-size:11px;color:var(--text-muted)">${cQuotes.length} cotización${cQuotes.length === 1 ? '' : 'es'}</div>
            </td>
            <td class="text-right">
              <div style="display:inline-flex;gap:5px">
                <button class="btn btn-sm" data-quote-cli="${UQ.esc(c.id)}" title="Crear nueva cotización para este cliente">${UQ.icon('plus')} Cotizar</button>
                <button class="icon-btn sm" data-edit-cli="${UQ.esc(c.id)}" title="Editar">${UQ.icon('edit')}</button>
                <button class="icon-btn sm danger" data-del-cli="${UQ.esc(c.id)}" title="Eliminar">${UQ.icon('trash')}</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <div class="toolbar">
          <div class="search-box" style="min-width:280px">
            <span class="search-icon">${UQ.icon('search')}</span>
            <input type="text" class="input" id="cli-search" placeholder="Buscar cliente por nombre, NIT, teléfono o ciudad..." value="${UQ.esc(searchQuery)}" />
          </div>
          <span style="font-size:12.5px;color:var(--text-muted)">${clients.length} cliente${clients.length === 1 ? '' : 's'} registrado${clients.length === 1 ? '' : 's'}</span>
        </div>

        <div class="card">
          <div class="table-wrap">
            ${filtered.length ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Cliente / Razón Social</th>
                    <th>NIT / CI</th>
                    <th>Contacto</th>
                    <th>Dirección</th>
                    <th class="text-right">Cotizado</th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            ` : `
              <div class="empty-state">
                <div class="empty-icon">${UQ.icon('clients')}</div>
                <h3>${clients.length ? 'No se encontraron clientes' : 'Directorio vacío'}</h3>
                <p>Agrega tus clientes frecuentes para seleccionarlos con un clic al cotizar.</p>
                <button class="btn btn-primary" id="cli-empty-new">${UQ.icon('plus')} Nuevo cliente</button>
              </div>
            `}
          </div>
        </div>
      `;

      topbarActions.querySelector('#cli-btn-new').addEventListener('click', () => this._openModal(null, () => this.render(container, topbarActions)));
      const emptyBtn = container.querySelector('#cli-empty-new');
      if (emptyBtn) emptyBtn.addEventListener('click', () => this._openModal(null, () => this.render(container, topbarActions)));

      const searchEl = container.querySelector('#cli-search');
      searchEl.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        this.render(container, topbarActions);
        const ref = container.querySelector('#cli-search');
        if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
      });

      container.querySelectorAll('[data-quote-cli]').forEach(btn => {
        btn.addEventListener('click', () => {
          const cli = UQ.store.getClients().find(c => c.id === btn.dataset.quoteCli);
          if (!cli) return;
          const qObj = UQ.store.createBlankQuote();
          qObj.clientId = cli.id;
          qObj.clientName = cli.name || '';
          qObj.clientNit = cli.nit || '';
          qObj.clientAddress = [cli.address, cli.city].filter(Boolean).join(', ');
          qObj.clientPhone = cli.phone || '';
          qObj.clientEmail = cli.email || '';
          UQ.store.saveQuote(qObj);
          UQ.App.openQuoteEditor(qObj.id);
        });
      });

      container.querySelectorAll('[data-edit-cli]').forEach(btn => {
        btn.addEventListener('click', () => {
          const cli = UQ.store.getClients().find(c => c.id === btn.dataset.editCli);
          if (cli) this._openModal(cli, () => this.render(container, topbarActions));
        });
      });

      container.querySelectorAll('[data-del-cli]').forEach(btn => {
        btn.addEventListener('click', () => {
          const cli = UQ.store.getClients().find(c => c.id === btn.dataset.delCli);
          if (!cli) return;
          UQ.confirmModal({
            title: 'Eliminar cliente',
            message: `¿Eliminar a "${cli.name}" del directorio? Sus cotizaciones históricas no se borrarán.`,
            confirmText: 'Eliminar',
            danger: true,
            onConfirm: () => {
              UQ.store.deleteClient(cli.id);
              UQ.toast('Cliente eliminado.', 'success');
              this.render(container, topbarActions);
            }
          });
        });
      });
    },

    _openModal(client, onSaved) {
      const c = client || { name: '', nit: '', contact: '', phone: '', email: '', address: '', city: '', notes: '' };
      UQ.openModal({
        title: client ? 'Editar cliente' : 'Nuevo cliente',
        bodyHtml: `
          <div class="form-grid-2">
            <div class="field">
              <label>Nombre / Razón social *</label>
              <input type="text" class="input" id="cm-name" value="${UQ.esc(c.name)}" placeholder="Ej. Empresa Cliente S.R.L." />
            </div>
            <div class="field">
              <label>NIT / CI</label>
              <input type="text" class="input mono" id="cm-nit" value="${UQ.esc(c.nit)}" />
            </div>
          </div>
          <div class="form-grid-3">
            <div class="field">
              <label>Persona de contacto</label>
              <input type="text" class="input" id="cm-contact" value="${UQ.esc(c.contact)}" />
            </div>
            <div class="field">
              <label>Teléfono / WhatsApp</label>
              <input type="text" class="input" id="cm-phone" value="${UQ.esc(c.phone)}" />
            </div>
            <div class="field">
              <label>Correo electrónico</label>
              <input type="email" class="input" id="cm-email" value="${UQ.esc(c.email)}" />
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label>Dirección</label>
              <input type="text" class="input" id="cm-address" value="${UQ.esc(c.address)}" />
            </div>
            <div class="field">
              <label>Ciudad / País</label>
              <input type="text" class="input" id="cm-city" value="${UQ.esc(c.city)}" />
            </div>
          </div>
          <div class="field">
            <label>Notas internas</label>
            <textarea class="textarea" id="cm-notes" rows="2">${UQ.esc(c.notes || '')}</textarea>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn" id="cm-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="cm-save">${UQ.icon('save')} Guardar cliente</button>
        `,
        onMount(root, close) {
          root.querySelector('#cm-cancel').addEventListener('click', close);
          root.querySelector('#cm-save').addEventListener('click', () => {
            const name = root.querySelector('#cm-name').value.trim();
            if (!name) {
              UQ.toast('El nombre del cliente es obligatorio.', 'warning');
              return;
            }
            UQ.store.saveClient({
              id: client ? client.id : undefined,
              name,
              nit: root.querySelector('#cm-nit').value.trim(),
              contact: root.querySelector('#cm-contact').value.trim(),
              phone: root.querySelector('#cm-phone').value.trim(),
              email: root.querySelector('#cm-email').value.trim(),
              address: root.querySelector('#cm-address').value.trim(),
              city: root.querySelector('#cm-city').value.trim(),
              notes: root.querySelector('#cm-notes').value.trim()
            });
            close();
            UQ.toast(client ? 'Cliente actualizado.' : 'Cliente guardado.', 'success');
            if (onSaved) onSaved();
          });
        }
      });
    }
  };
})(window);
