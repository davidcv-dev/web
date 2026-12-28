(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});
  UQ.Views = UQ.Views || {};

  let viewState = {
    search: '',
    category: 'all'
  };

  UQ.Views.products = {
    render(container, topbarActions) {
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const taxMap = new Map(taxes.map(t => [t.id, t]));
      const allProducts = UQ.store.getProducts();
      const hasSeeds = allProducts.some(p => p.isSeed);
      const categories = UQ.store.getCategories();

      if (viewState.category !== 'all' && !categories.includes(viewState.category)) {
        viewState.category = 'all';
      }

      const q = viewState.search.trim().toLowerCase();
      const filtered = allProducts.filter(p => {
        if (viewState.category !== 'all' && (p.category || 'General') !== viewState.category) return false;
        if (!q) return true;
        return (
          String(p.name || '').toLowerCase().includes(q) ||
          String(p.sku || '').toLowerCase().includes(q) ||
          String(p.category || '').toLowerCase().includes(q) ||
          String(p.description || '').toLowerCase().includes(q)
        );
      });

      topbarActions.innerHTML = `
        <button class="btn" id="prod-btn-cats">${UQ.icon('sliders')} Categorías (${categories.length})</button>
        <button class="btn" id="prod-btn-import">${UQ.icon('upload')} Importar CSV / Excel</button>
        <button class="btn" id="prod-btn-export-xlsx">${UQ.icon('fileSpreadsheet')} Exportar Excel</button>
        <button class="btn" id="prod-btn-export-csv">${UQ.icon('download')} CSV</button>
        <button class="btn btn-primary" id="prod-btn-new">${UQ.icon('plus')} Nuevo producto</button>
      `;

      const catCounts = {};
      allProducts.forEach(p => {
        const c = p.category || 'General';
        catCounts[c] = (catCounts[c] || 0) + 1;
      });

      const catChipsHtml = `
        <button type="button" class="cat-chip ${viewState.category === 'all' ? 'active' : ''}" data-cat-chip="all">
          Todas (${allProducts.length})
        </button>
        ${categories.map(c => `
          <button type="button" class="cat-chip ${viewState.category === c ? 'active' : ''}" data-cat-chip="${UQ.esc(c)}">
            ${UQ.esc(c)} (${catCounts[c] || 0})
          </button>
        `).join('')}
        <button type="button" class="btn btn-xs" id="prod-quick-add-cat" title="Agregar una nueva categoría">
          ${UQ.icon('plus')} Nueva categoría
        </button>
      `;

      const rowsHtml = filtered.map(p => {
        const tx = taxMap.get(p.taxId);
        const calc = UQ.TaxEngine.calculateLine({ qty: 1, unitPrice: p.price, taxId: p.taxId }, taxes);
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px">
                <div class="thumb">
                  ${p.image ? `<img src="${UQ.esc(p.image)}" alt="" />` : UQ.icon('image')}
                </div>
                <div>
                  <div style="font-weight:600">
                    ${UQ.esc(p.name)}
                    ${p.isSeed ? `<span class="badge badge-warning" style="margin-left:5px;font-size:10px">Ejemplo</span>` : ''}
                  </div>
                  ${p.description ? `<div style="font-size:11.5px;color:var(--text-muted);max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${UQ.esc(p.description)}</div>` : ''}
                </div>
              </div>
            </td>
            <td class="mono" style="font-size:12px;color:var(--text-secondary)">${UQ.esc(p.sku || '—')}</td>
            <td><span class="badge badge-draft">${UQ.esc(p.category || 'General')}</span></td>
            <td>${UQ.esc(p.unit || 'Unidades')}</td>
            <td class="text-right tabular"><strong>${UQ.esc(UQ.formatMoney(p.price, s))}</strong></td>
            <td><span class="badge badge-brand">${UQ.esc(tx ? (tx.shortLabel || tx.name) : 'Exento')}</span></td>
            <td class="text-right tabular" style="color:var(--text-secondary)">${UQ.esc(UQ.formatMoney(calc.lineTotal, s))}</td>
            <td class="text-right">
              <div style="display:inline-flex;gap:5px">
                <button class="icon-btn sm" data-edit-prod="${UQ.esc(p.id)}" title="Editar">${UQ.icon('edit')}</button>
                <button class="icon-btn sm danger" data-del-prod="${UQ.esc(p.id)}" title="Eliminar">${UQ.icon('trash')}</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <div class="toolbar" style="margin-bottom:10px">
          <div class="toolbar-group">
            <div class="search-box" style="min-width:280px">
              <span class="search-icon">${UQ.icon('search')}</span>
              <input type="text" class="input" id="prod-search" placeholder="Buscar por nombre, SKU o categoría..." value="${UQ.esc(viewState.search)}" />
            </div>
          </div>
          <div class="toolbar-group">
            ${hasSeeds ? `<button class="btn btn-sm btn-danger-soft" id="prod-clear-seeds">${UQ.icon('trash')} Vaciar ejemplos</button>` : ''}
            ${allProducts.length ? `<button class="btn btn-sm" id="prod-clear-all" style="color:var(--danger)">${UQ.icon('trash')} Vaciar catálogo</button>` : `<button class="btn btn-sm" id="prod-restore-seeds">${UQ.icon('sparkles')} Cargar ejemplos</button>`}
          </div>
        </div>

        <!-- Category Filter Bar + Direct Add Category -->
        <div class="category-chips" style="margin-bottom:14px">
          ${catChipsHtml}
        </div>

        <div class="card">
          <div class="table-wrap">
            ${filtered.length ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Producto / Servicio</th>
                    <th>SKU</th>
                    <th>Categoría</th>
                    <th>Unidad</th>
                    <th class="text-right">Precio base</th>
                    <th>Impuesto</th>
                    <th class="text-right">Precio c/ imp.</th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            ` : `
              <div class="empty-state">
                <div class="empty-icon">${UQ.icon('products')}</div>
                <h3>${allProducts.length ? 'Sin resultados para tu búsqueda' : 'Tu catálogo está vacío'}</h3>
                <p>${allProducts.length ? 'Prueba otro término o categoría.' : 'Agrega productos manualmente, importa un archivo CSV/Excel o carga los ejemplos iniciales.'}</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
                  <button class="btn btn-primary" id="prod-empty-new">${UQ.icon('plus')} Nuevo producto</button>
                  ${!allProducts.length ? `<button class="btn" id="prod-empty-import">${UQ.icon('upload')} Importar CSV / Excel</button>` : ''}
                </div>
              </div>
            `}
          </div>
        </div>
      `;

      // Bindings
      topbarActions.querySelector('#prod-btn-cats').addEventListener('click', () => this._openCategoriesModal(() => this.render(container, topbarActions)));
      topbarActions.querySelector('#prod-btn-new').addEventListener('click', () => this._openProductModal(null, () => this.render(container, topbarActions)));
      topbarActions.querySelector('#prod-btn-import').addEventListener('click', () => this._openImportModal(() => this.render(container, topbarActions)));
      topbarActions.querySelector('#prod-btn-export-xlsx').addEventListener('click', () => UQ.CatalogIO.exportProducts('xlsx'));
      topbarActions.querySelector('#prod-btn-export-csv').addEventListener('click', () => UQ.CatalogIO.exportProducts('csv'));

      const searchEl = container.querySelector('#prod-search');
      searchEl.addEventListener('input', (e) => {
        viewState.search = e.target.value;
        this.render(container, topbarActions);
        const ref = container.querySelector('#prod-search');
        if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
      });

      container.querySelectorAll('[data-cat-chip]').forEach(btn => {
        btn.addEventListener('click', () => {
          viewState.category = btn.dataset.catChip;
          this.render(container, topbarActions);
        });
      });

      container.querySelector('#prod-quick-add-cat').addEventListener('click', () => {
        this._openCategoriesModal(() => this.render(container, topbarActions));
      });

      const emptyNew = container.querySelector('#prod-empty-new');
      if (emptyNew) emptyNew.addEventListener('click', () => this._openProductModal(null, () => this.render(container, topbarActions)));
      const emptyImp = container.querySelector('#prod-empty-import');
      if (emptyImp) emptyImp.addEventListener('click', () => this._openImportModal(() => this.render(container, topbarActions)));

      const clearSeedsBtn = container.querySelector('#prod-clear-seeds');
      if (clearSeedsBtn) {
        clearSeedsBtn.addEventListener('click', () => {
          UQ.confirmModal({
            title: 'Vaciar productos de ejemplo',
            message: 'Se eliminarán únicamente los ítems semilla precargados. Tus productos propios y cotizaciones existentes permanecerán intactos.',
            confirmText: 'Vaciar ejemplos',
            danger: true,
            onConfirm: () => {
              UQ.store.clearSeedProducts();
              UQ.toast('Datos de ejemplo eliminados del catálogo.', 'success');
              this.render(container, topbarActions);
            }
          });
        });
      }

      const clearAllBtn = container.querySelector('#prod-clear-all');
      if (clearAllBtn) {
        clearAllBtn.addEventListener('click', () => {
          UQ.confirmModal({
            title: 'Vaciar todo el catálogo',
            message: `¿Seguro que deseas eliminar los ${allProducts.length} productos del catálogo para empezar desde cero?`,
            confirmText: 'Vaciar catálogo',
            danger: true,
            onConfirm: () => {
              UQ.store.clearAllProducts();
              UQ.toast('Catálogo vaciado. Puedes empezar desde cero.', 'success');
              this.render(container, topbarActions);
            }
          });
        });
      }

      const restoreBtn = container.querySelector('#prod-restore-seeds');
      if (restoreBtn) {
        restoreBtn.addEventListener('click', () => {
          UQ.store.restoreSeedProducts();
          UQ.toast('Productos de ejemplo restaurados.', 'success');
          this.render(container, topbarActions);
        });
      }

      container.querySelectorAll('[data-edit-prod]').forEach(btn => {
        btn.addEventListener('click', () => {
          const found = UQ.store.getProducts().find(p => p.id === btn.dataset.editProd);
          if (found) this._openProductModal(found, () => this.render(container, topbarActions));
        });
      });

      container.querySelectorAll('[data-del-prod]').forEach(btn => {
        btn.addEventListener('click', () => {
          const found = UQ.store.getProducts().find(p => p.id === btn.dataset.delProd);
          if (!found) return;
          UQ.confirmModal({
            title: 'Eliminar producto',
            message: `¿Eliminar "${found.name}" del catálogo?`,
            confirmText: 'Eliminar',
            danger: true,
            onConfirm: () => {
              UQ.store.deleteProduct(found.id);
              UQ.toast('Producto eliminado.', 'success');
              this.render(container, topbarActions);
            }
          });
        });
      });
    },

    // =========================================================================
    // MANAGE PRODUCT CATEGORIES MODAL
    // =========================================================================
    _openCategoriesModal(onChanged) {
      const renderListHtml = () => {
        const cats = UQ.store.getCategories();
        const products = UQ.store.getProducts();
        return cats.map((c, idx) => {
          const cnt = products.filter(p => (p.category || 'General') === c).length;
          return `
            <div class="menu-order-item" style="margin-bottom:6px">
              <input type="text" class="input input-sm" style="flex:1;font-weight:600" data-cat-rename-idx="${idx}" data-old-name="${UQ.esc(c)}" value="${UQ.esc(c)}" />
              <span class="badge badge-draft">${cnt} prod.</span>
              <button type="button" class="btn btn-xs" data-cat-save-idx="${idx}" title="Guardar nuevo nombre">${UQ.icon('check')}</button>
              <button type="button" class="icon-btn sm danger" data-cat-del="${UQ.esc(c)}" ${cats.length <= 1 ? 'disabled' : ''} title="Eliminar categoría">${UQ.icon('trash')}</button>
            </div>
          `;
        }).join('');
      };

      UQ.openModal({
        title: 'Gestionar categorías de productos',
        bodyHtml: `
          <div style="display:flex;gap:8px">
            <input type="text" class="input" id="catm-new-name" placeholder="Nombre de la nueva categoría (ej. Antenas, Cámaras, Cableado)..." />
            <button type="button" class="btn btn-primary" id="catm-add-btn">${UQ.icon('plus')} Agregar</button>
          </div>
          <div style="font-size:12px;color:var(--text-muted)">
            Puedes renombrar una categoría existente (actualizará automáticamente sus productos) o eliminarla.
          </div>
          <div id="catm-list" style="max-height:320px;overflow-y:auto">
            ${renderListHtml()}
          </div>
        `,
        footerHtml: `<button type="button" class="btn btn-primary" id="catm-close">Listo</button>`,
        onMount(root, close) {
          const listSlot = root.querySelector('#catm-list');
          const inputEl = root.querySelector('#catm-new-name');
          inputEl.focus();

          const bindListEvents = () => {
            listSlot.querySelectorAll('[data-cat-save-idx]').forEach(btn => {
              btn.addEventListener('click', () => {
                const idx = btn.dataset.catSaveIdx;
                const inp = listSlot.querySelector(`[data-cat-rename-idx="${idx}"]`);
                if (!inp) return;
                const oldName = inp.dataset.oldName;
                const newName = inp.value.trim();
                if (!newName) {
                  UQ.toast('El nombre no puede estar vacío.', 'warning');
                  return;
                }
                if (newName !== oldName) {
                  UQ.store.renameCategory(oldName, newName);
                  UQ.toast(`Categoría renombrada a "${newName}".`, 'success');
                  refresh();
                }
              });
            });

            listSlot.querySelectorAll('[data-cat-del]').forEach(btn => {
              btn.addEventListener('click', () => {
                const catName = btn.dataset.catDel;
                UQ.store.deleteCategory(catName);
                UQ.toast(`Categoría "${catName}" eliminada.`, 'success');
                refresh();
              });
            });
          };

          const refresh = () => {
            listSlot.innerHTML = renderListHtml();
            bindListEvents();
            if (onChanged) onChanged();
          };

          const addNew = () => {
            const name = inputEl.value.trim();
            if (!name) {
              UQ.toast('Escribe el nombre de la categoría.', 'warning');
              return;
            }
            const ok = UQ.store.addCategory(name);
            if (!ok) {
              UQ.toast('Esa categoría ya existe.', 'warning');
              return;
            }
            inputEl.value = '';
            UQ.toast(`Categoría "${name}" agregada.`, 'success');
            refresh();
            inputEl.focus();
          };

          root.querySelector('#catm-add-btn').addEventListener('click', addNew);
          inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); addNew(); }
          });
          root.querySelector('#catm-close').addEventListener('click', close);
          bindListEvents();
        }
      });
    },

    // =========================================================================
    // CREATE / EDIT PRODUCT MODAL (WITH INLINE "+ NUEVA CATEGORÍA")
    // =========================================================================
    _openProductModal(prod, onSaved) {
      const s = UQ.store.getSettings();
      const taxes = UQ.store.getTaxes();
      const cats = UQ.store.getCategories();
      const units = (s.catalogMeta && s.catalogMeta.units) || ['Unidades', 'Metros', 'Rollos', 'Horas', 'Global'];
      const p = prod || {
        sku: '',
        name: '',
        description: '',
        category: (viewState.category !== 'all' ? viewState.category : (cats[0] || 'General')),
        unit: 'Unidades',
        price: 0,
        taxId: UQ.store.getDefaultTaxId(),
        image: ''
      };

      let currentImage = p.image || '';

      const renderCatOptions = (selectedCat) => {
        const list = UQ.store.getCategories();
        if (selectedCat && !list.includes(selectedCat)) list.push(selectedCat);
        return list.map(c => `<option value="${UQ.esc(c)}" ${selectedCat === c ? 'selected' : ''}>${UQ.esc(c)}</option>`).join('');
      };

      UQ.openModal({
        title: prod ? 'Editar producto / servicio' : 'Nuevo producto / servicio',
        wide: true,
        bodyHtml: `
          <div class="form-grid-2">
            <div class="field">
              <label>Nombre *</label>
              <input type="text" class="input" id="pm-name" value="${UQ.esc(p.name)}" placeholder="Ej. Producto o servicio" />
            </div>
            <div class="field">
              <label>SKU / Código</label>
              <input type="text" class="input mono" id="pm-sku" value="${UQ.esc(p.sku)}" placeholder="Ej. SKU-001" />
            </div>
          </div>

          <div class="field">
            <label>Descripción detallada</label>
            <textarea class="textarea" id="pm-desc" rows="2" placeholder="Especificaciones técnicas o alcance del servicio...">${UQ.esc(p.description || '')}</textarea>
          </div>

          <div class="form-grid-2">
            <div class="field">
              <label>Categoría</label>
              <div style="display:flex;gap:6px">
                <select class="select" id="pm-cat" style="flex:1">${renderCatOptions(p.category || 'General')}</select>
                <button type="button" class="btn btn-sm" id="pm-add-cat-toggle" title="Crear nueva categoría">${UQ.icon('plus')} Nueva</button>
              </div>
              <div id="pm-new-cat-row" style="display:none;gap:6px;margin-top:6px">
                <input type="text" class="input input-sm" id="pm-new-cat-input" placeholder="Nombre de la nueva categoría..." style="flex:1" />
                <button type="button" class="btn btn-sm btn-primary" id="pm-new-cat-save">Agregar</button>
              </div>
            </div>
            <div class="field">
              <label>Unidad de medida</label>
              <input type="text" list="pm-unit-list" class="input" id="pm-unit" value="${UQ.esc(p.unit || 'Unidades')}" />
              <datalist id="pm-unit-list">${units.map(u => `<option value="${UQ.esc(u)}"></option>`).join('')}</datalist>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field">
              <label>Precio base (${UQ.esc((s.numbering && s.numbering.currency) || 'Bs.')})</label>
              <input type="number" step="any" min="0" class="input tabular" id="pm-price" value="${UQ.esc(p.price)}" />
            </div>
            <div class="field">
              <label>Impuesto por defecto</label>
              <select class="select" id="pm-tax">
                ${taxes.map(t => `<option value="${UQ.esc(t.id)}" ${p.taxId === t.id ? 'selected' : ''}>${UQ.esc(t.shortLabel || t.name)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="field">
            <label>Imagen del producto (subida local o URL)</label>
            <div class="upload-drop">
              <div class="logo-preview-box" id="pm-img-preview">
                ${currentImage ? `<img src="${UQ.esc(currentImage)}" alt="" />` : `<span style="color:var(--text-muted)">${UQ.icon('image')}</span>`}
              </div>
              <div style="flex:1;min-width:200px;display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <label class="btn btn-sm" style="cursor:pointer">
                    ${UQ.icon('upload')} Subir imagen
                    <input type="file" id="pm-img-file" accept="image/*" style="display:none" />
                  </label>
                  <button type="button" class="btn btn-sm btn-ghost" id="pm-img-clear">Quitar imagen</button>
                </div>
                <input type="url" class="input input-sm" id="pm-img-url" placeholder="O pegar URL de imagen (https://...)" value="${currentImage && !currentImage.startsWith('data:') ? UQ.esc(currentImage) : ''}" />
              </div>
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn" id="pm-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="pm-save">${UQ.icon('save')} Guardar producto</button>
        `,
        onMount(root, close) {
          const previewBox = root.querySelector('#pm-img-preview');
          const urlInput = root.querySelector('#pm-img-url');
          const catSelect = root.querySelector('#pm-cat');
          const newCatRow = root.querySelector('#pm-new-cat-row');
          const newCatInput = root.querySelector('#pm-new-cat-input');

          // Inline "+ Nueva categoría" inside product modal
          root.querySelector('#pm-add-cat-toggle').addEventListener('click', () => {
            const visible = newCatRow.style.display === 'flex';
            newCatRow.style.display = visible ? 'none' : 'flex';
            if (!visible) newCatInput.focus();
          });

          const saveInlineCat = () => {
            const val = newCatInput.value.trim();
            if (!val) return;
            UQ.store.addCategory(val);
            catSelect.innerHTML = renderCatOptions(val);
            catSelect.value = val;
            newCatInput.value = '';
            newCatRow.style.display = 'none';
            UQ.toast(`Categoría "${val}" creada y seleccionada.`, 'success');
          };

          root.querySelector('#pm-new-cat-save').addEventListener('click', saveInlineCat);
          newCatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); saveInlineCat(); }
          });

          const refreshImg = () => {
            previewBox.innerHTML = currentImage
              ? `<img src="${UQ.esc(currentImage)}" alt="" />`
              : `<span style="color:var(--text-muted)">${UQ.icon('image')}</span>`;
          };

          root.querySelector('#pm-img-file').addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              currentImage = await UQ.readImageFile(file, 360, 360);
              urlInput.value = '';
              refreshImg();
            } catch (err) {
              UQ.toast('No se pudo cargar la imagen.', 'error');
            }
          });

          urlInput.addEventListener('input', () => {
            currentImage = urlInput.value.trim();
            refreshImg();
          });

          root.querySelector('#pm-img-clear').addEventListener('click', () => {
            currentImage = '';
            urlInput.value = '';
            refreshImg();
          });

          root.querySelector('#pm-cancel').addEventListener('click', close);
          root.querySelector('#pm-save').addEventListener('click', () => {
            const name = root.querySelector('#pm-name').value.trim();
            if (!name) {
              UQ.toast('El nombre del producto es obligatorio.', 'warning');
              return;
            }
            UQ.store.saveProduct({
              id: prod ? prod.id : undefined,
              sku: root.querySelector('#pm-sku').value.trim(),
              name,
              description: root.querySelector('#pm-desc').value.trim(),
              category: catSelect.value || 'General',
              unit: root.querySelector('#pm-unit').value.trim() || 'Unidades',
              price: UQ.parseNum(root.querySelector('#pm-price').value, 0),
              taxId: root.querySelector('#pm-tax').value,
              image: currentImage,
              isSeed: false
            });
            close();
            UQ.toast(prod ? 'Producto actualizado.' : 'Producto agregado al catálogo.', 'success');
            if (onSaved) onSaved();
          });
        }
      });
    },

    _openImportModal(onDone) {
      UQ.openModal({
        title: 'Importación masiva de productos (CSV / Excel)',
        bodyHtml: `
          <p style="margin:0;color:var(--text-secondary);font-size:13px">
            Sube un archivo <strong>.xlsx</strong> o <strong>.csv</strong> con columnas:
            <code>SKU</code>, <code>Nombre</code>, <code>Descripcion</code>, <code>Categoria</code>, <code>Unidad</code>, <code>Precio</code>, <code>Impuesto</code>, <code>ImagenURL</code>.
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm" id="imp-dl-xlsx">${UQ.icon('fileSpreadsheet')} Descargar plantilla Excel</button>
            <button type="button" class="btn btn-sm" id="imp-dl-csv">${UQ.icon('download')} Descargar plantilla CSV</button>
          </div>
          <div class="field">
            <label>Seleccionar archivo (.xlsx, .xls, .csv)</label>
            <input type="file" class="input" id="imp-file" accept=".xlsx,.xls,.csv" />
          </div>
          <label class="switch" style="font-size:13px">
            <input type="checkbox" id="imp-replace" />
            <span class="switch-track"></span>
            <span>Reemplazar catálogo actual (si se desactiva, agrega y actualiza por SKU/Nombre)</span>
          </label>
          <div id="imp-preview" style="font-size:12.5px;color:var(--text-muted)"></div>
        `,
        footerHtml: `
          <button type="button" class="btn" id="imp-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="imp-confirm" disabled>${UQ.icon('upload')} Importar productos</button>
        `,
        onMount(root, close) {
          let parsedList = [];
          const previewEl = root.querySelector('#imp-preview');
          const confirmBtn = root.querySelector('#imp-confirm');

          root.querySelector('#imp-dl-xlsx').addEventListener('click', () => UQ.CatalogIO.downloadTemplate('xlsx'));
          root.querySelector('#imp-dl-csv').addEventListener('click', () => UQ.CatalogIO.downloadTemplate('csv'));
          root.querySelector('#imp-cancel').addEventListener('click', close);

          root.querySelector('#imp-file').addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              parsedList = await UQ.CatalogIO.parseFile(file);
              if (!parsedList.length) {
                previewEl.innerHTML = `<span style="color:var(--danger)">No se encontraron filas válidas con columna "Nombre".</span>`;
                confirmBtn.disabled = true;
              } else {
                previewEl.innerHTML = `<span style="color:var(--success);font-weight:600">✓ ${parsedList.length} productos detectados y listos para importar.</span>`;
                confirmBtn.disabled = false;
              }
            } catch (err) {
              previewEl.innerHTML = `<span style="color:var(--danger)">Error al leer el archivo: ${UQ.esc(err.message)}</span>`;
              confirmBtn.disabled = true;
            }
          });

          confirmBtn.addEventListener('click', () => {
            const replace = root.querySelector('#imp-replace').checked;
            const res = UQ.store.bulkImportProducts(parsedList, replace);
            close();
            UQ.toast(`Importación completada: ${res.added} agregados, ${res.updated} actualizados.`, 'success');
            if (onDone) onDone();
          });
        }
      });
    }
  };
})(window);
