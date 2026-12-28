(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  const STORAGE_KEY = 'cotizador_comercial_state_v1';

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDeep(target, source) {
    if (!source || typeof source !== 'object') return target;
    const out = Array.isArray(target) ? target.slice() : Object.assign({}, target);
    Object.keys(source).forEach(key => {
      const sv = source[key];
      const tv = out[key];
      if (sv && typeof sv === 'object' && !Array.isArray(sv) && tv && typeof tv === 'object' && !Array.isArray(tv)) {
        out[key] = mergeDeep(tv, sv);
      } else if (sv !== undefined) {
        out[key] = sv;
      }
    });
    return out;
  }

  function createInitialState() {
    return {
      version: 2,
      settings: UQ.getDefaultSettings(),
      taxes: UQ.getDefaultTaxes(),
      products: UQ.getSeedProducts(),
      clients: UQ.getSeedClients(),
      quotes: UQ.getSeedQuotes()
    };
  }

  let state = null;
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state = createInitialState();
        return;
      }
      const parsed = JSON.parse(raw);
      const defaults = createInitialState();
      const prevVer = parsed.version || 1;
      state = {
        version: 2,
        settings: mergeDeep(defaults.settings, parsed.settings || {}),
        taxes: Array.isArray(parsed.taxes) && parsed.taxes.length ? parsed.taxes : defaults.taxes,
        products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
        clients: Array.isArray(parsed.clients) ? parsed.clients : defaults.clients,
        quotes: Array.isArray(parsed.quotes) ? parsed.quotes : defaults.quotes
      };
      // Migration v1 -> v2: enable image column by default & hydrate seed thumbnails if empty
      if (prevVer < 2) {
        if (state.settings && state.settings.pdf && state.settings.pdf.columns) {
          state.settings.pdf.columns.image = true;
        }
        const seedThumbById = {
          prod_seed_1: UQ.SEED_THUMBS && UQ.SEED_THUMBS.mc,
          prod_seed_2: UQ.SEED_THUMBS && UQ.SEED_THUMBS.sw,
          prod_seed_3: UQ.SEED_THUMBS && UQ.SEED_THUMBS.fc,
          prod_seed_4: UQ.SEED_THUMBS && UQ.SEED_THUMBS.srv
        };
        state.products.forEach(p => {
          if (!p.image && seedThumbById[p.id]) p.image = seedThumbById[p.id];
        });
        state.quotes.forEach(q => {
          (q.items || []).forEach(it => {
            if (!it.image && it.productId && seedThumbById[it.productId]) {
              it.image = seedThumbById[it.productId];
            }
          });
        });
        saveState(true);
      }
      // Ensure all default menu modules exist in settings.menu
      const existingIds = new Set((state.settings.menu || []).map(m => m.id));
      defaults.settings.menu.forEach(defItem => {
        if (!existingIds.has(defItem.id)) {
          state.settings.menu.push(deepClone(defItem));
        }
      });
    } catch (err) {
      console.error('Error leyendo LocalStorage, inicializando estado limpio:', err);
      state = createInitialState();
      saveState(true);
    }
  }

  function saveState(silent) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Error guardando en LocalStorage:', err);
      if (!silent) {
        UQ.toast('Almacenamiento local lleno. Exporta un respaldo JSON o reduce imágenes grandes.', 'error');
      }
    }
    if (!silent) {
      listeners.forEach(fn => {
        try { fn(state); } catch (e) { console.error(e); }
      });
    }
  }

  loadState();

  UQ.store = {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    getState() {
      return state;
    },

    getSettings() {
      return state.settings;
    },

    updateSettings(mutator) {
      if (typeof mutator === 'function') {
        mutator(state.settings);
      } else if (mutator && typeof mutator === 'object') {
        state.settings = mergeDeep(state.settings, mutator);
      }
      saveState();
    },

    formatNextQuoteNumber(peekOnly) {
      const n = state.settings.numbering;
      const prefix = n.prefix || '';
      const digits = Math.max(1, Math.min(10, parseInt(n.digits, 10) || 5));
      const num = Math.max(1, parseInt(n.nextNumber, 10) || 1);
      const formatted = prefix + String(num).padStart(digits, '0');
      if (!peekOnly) {
        n.nextNumber = num + 1;
        saveState();
      }
      return formatted;
    },

    // --- Taxes CRUD ---
    getTaxes() {
      return state.taxes;
    },

    getActiveTaxes() {
      return state.taxes.filter(t => t.active);
    },

    getDefaultTaxId() {
      const def = state.taxes.find(t => t.active && t.isDefault) || state.taxes.find(t => t.active) || state.taxes[0];
      return def ? def.id : '';
    },

    saveTax(taxData) {
      const idx = state.taxes.findIndex(t => t.id === taxData.id);
      if (taxData.isDefault) {
        state.taxes.forEach(t => { t.isDefault = false; });
      }
      if (idx >= 0) {
        state.taxes[idx] = Object.assign({}, state.taxes[idx], taxData);
      } else {
        state.taxes.push(Object.assign({ id: UQ.uid('tax'), active: true }, taxData));
      }
      saveState();
    },

    deleteTax(id) {
      state.taxes = state.taxes.filter(t => t.id !== id);
      saveState();
    },

    // --- Products CRUD ---
    getProducts() {
      return state.products;
    },

    saveProduct(prod) {
      const clean = Object.assign({
        sku: '',
        name: '',
        description: '',
        category: 'General',
        unit: 'Unidades',
        price: 0,
        taxId: this.getDefaultTaxId(),
        image: '',
        isSeed: false
      }, prod);
      clean.price = UQ.round2(UQ.parseNum(clean.price, 0));

      // Auto-register new category / unit in catalogMeta
      const meta = state.settings.catalogMeta;
      if (clean.category && !meta.categories.includes(clean.category)) {
        meta.categories.push(clean.category);
      }
      if (clean.unit && !meta.units.includes(clean.unit)) {
        meta.units.push(clean.unit);
      }

      const idx = state.products.findIndex(p => p.id === clean.id);
      if (idx >= 0) {
        state.products[idx] = Object.assign({}, state.products[idx], clean);
      } else {
        clean.id = clean.id || UQ.uid('prod');
        state.products.unshift(clean);
      }
      saveState();
      return clean;
    },

    deleteProduct(id) {
      state.products = state.products.filter(p => p.id !== id);
      saveState();
    },

    clearAllProducts() {
      state.products = [];
      saveState();
    },

    clearSeedProducts() {
      state.products = state.products.filter(p => !p.isSeed);
      saveState();
    },

    restoreSeedProducts() {
      const seeds = UQ.getSeedProducts();
      const existingNames = new Set(state.products.map(p => p.name.toLowerCase()));
      seeds.forEach(sp => {
        if (!existingNames.has(sp.name.toLowerCase())) {
          state.products.push(sp);
        }
      });
      saveState();
    },

    // --- Product Categories CRUD ---
    getCategories() {
      const list = (state.settings.catalogMeta && state.settings.catalogMeta.categories) || [];
      const fromProducts = state.products.map(p => p.category).filter(Boolean);
      return Array.from(new Set(list.concat(fromProducts)));
    },

    addCategory(name) {
      const clean = String(name || '').trim();
      if (!clean) return false;
      const cats = state.settings.catalogMeta.categories;
      const exists = cats.some(c => c.toLowerCase() === clean.toLowerCase());
      if (exists) return false;
      cats.push(clean);
      saveState();
      return true;
    },

    renameCategory(oldName, newName) {
      const clean = String(newName || '').trim();
      if (!clean || clean === oldName) return false;
      const cats = state.settings.catalogMeta.categories;
      const idx = cats.indexOf(oldName);
      if (idx >= 0) {
        if (cats.some((c, i) => i !== idx && c.toLowerCase() === clean.toLowerCase())) {
          cats.splice(idx, 1);
        } else {
          cats[idx] = clean;
        }
      } else if (!cats.includes(clean)) {
        cats.push(clean);
      }
      state.products.forEach(p => {
        if (p.category === oldName) p.category = clean;
      });
      saveState();
      return true;
    },

    deleteCategory(name) {
      const cats = state.settings.catalogMeta.categories;
      state.settings.catalogMeta.categories = cats.filter(c => c !== name);
      if (!state.settings.catalogMeta.categories.length) {
        state.settings.catalogMeta.categories.push('General');
      }
      const fallback = state.settings.catalogMeta.categories[0];
      state.products.forEach(p => {
        if (p.category === name) p.category = fallback;
      });
      saveState();
    },

    bulkImportProducts(list, replaceExisting) {
      if (replaceExisting) {
        state.products = [];
      }
      let added = 0;
      let updated = 0;
      const meta = state.settings.catalogMeta;
      list.forEach(item => {
        if (!item.name || !String(item.name).trim()) return;
        const sku = String(item.sku || '').trim();
        const name = String(item.name).trim();
        const category = String(item.category || 'General').trim() || 'General';
        const unit = String(item.unit || 'Unidades').trim() || 'Unidades';
        if (!meta.categories.includes(category)) meta.categories.push(category);
        if (!meta.units.includes(unit)) meta.units.push(unit);

        const existingIdx = sku
          ? state.products.findIndex(p => p.sku && p.sku.toLowerCase() === sku.toLowerCase())
          : state.products.findIndex(p => p.name.toLowerCase() === name.toLowerCase());

        const record = {
          sku,
          name,
          description: String(item.description || '').trim(),
          category,
          unit,
          price: UQ.round2(UQ.parseNum(item.price, 0)),
          taxId: item.taxId || this.getDefaultTaxId(),
          image: String(item.image || '').trim(),
          isSeed: false
        };

        if (existingIdx >= 0) {
          state.products[existingIdx] = Object.assign({}, state.products[existingIdx], record);
          updated++;
        } else {
          state.products.push(Object.assign({ id: UQ.uid('prod') }, record));
          added++;
        }
      });
      saveState();
      return { added, updated };
    },

    // --- Clients CRUD ---
    getClients() {
      return state.clients;
    },

    saveClient(cli) {
      const clean = Object.assign({
        name: '',
        nit: '',
        contact: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        notes: ''
      }, cli);
      const idx = state.clients.findIndex(c => c.id === clean.id);
      if (idx >= 0) {
        state.clients[idx] = Object.assign({}, state.clients[idx], clean);
      } else {
        clean.id = clean.id || UQ.uid('cli');
        state.clients.unshift(clean);
      }
      saveState();
      return clean;
    },

    deleteClient(id) {
      state.clients = state.clients.filter(c => c.id !== id);
      saveState();
    },

    // --- Quotes CRUD ---
    getQuotes() {
      return state.quotes;
    },

    getQuoteById(id) {
      return state.quotes.find(q => q.id === id) || null;
    },

    createBlankQuote() {
      const s = state.settings.numbering;
      const today = UQ.todayISO();
      const q = {
        id: UQ.uid('quote'),
        number: this.formatNextQuoteNumber(false),
        date: today,
        validUntil: UQ.addDaysISO(today, s.defaultValidityDays || 15),
        status: 'draft',
        clientId: '',
        clientName: '',
        clientNit: '',
        clientAddress: '',
        clientPhone: '',
        clientEmail: '',
        seller: s.defaultSeller || (s.sellers && s.sellers[0]) || '',
        reference: '',
        notes: s.defaultNotes || '',
        manualAdjustmentEnabled: false,
        manualAdjustment: 0,
        manualAdjustmentLabel: 'Ajuste manual',
        items: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      state.quotes.unshift(q);
      saveState();
      return q;
    },

    saveQuote(quote) {
      quote.updatedAt = new Date().toISOString();
      const idx = state.quotes.findIndex(q => q.id === quote.id);
      if (idx >= 0) {
        state.quotes[idx] = deepClone(quote);
      } else {
        state.quotes.unshift(deepClone(quote));
      }
      saveState();
    },

    duplicateQuote(id) {
      const orig = this.getQuoteById(id);
      if (!orig) return null;
      const copy = deepClone(orig);
      const today = UQ.todayISO();
      copy.id = UQ.uid('quote');
      copy.number = this.formatNextQuoteNumber(false);
      copy.date = today;
      copy.validUntil = UQ.addDaysISO(today, state.settings.numbering.defaultValidityDays || 15);
      copy.status = 'draft';
      copy.items = (copy.items || []).map(it => Object.assign({}, it, { id: UQ.uid('li') }));
      copy.createdAt = new Date().toISOString();
      copy.updatedAt = new Date().toISOString();
      state.quotes.unshift(copy);
      saveState();
      return copy;
    },

    deleteQuote(id) {
      state.quotes = state.quotes.filter(q => q.id !== id);
      saveState();
    },

    // --- Full JSON Backup & Restore ---
    exportBackupJson() {
      const payload = {
        app: 'COTIZADOR_COMERCIAL',
        exportedAt: new Date().toISOString(),
        data: state
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const dateStamp = UQ.todayISO();
      UQ.downloadBlob(blob, `respaldo-cotizador-${dateStamp}.json`);
    },

    importBackupJson(jsonText) {
      const parsed = JSON.parse(jsonText);
      const incoming = parsed && parsed.data ? parsed.data : parsed;
      if (!incoming || typeof incoming !== 'object' || !incoming.settings) {
        throw new Error('El archivo JSON no tiene un formato de respaldo válido.');
      }
      const defaults = createInitialState();
      state = {
        version: 1,
        settings: mergeDeep(defaults.settings, incoming.settings),
        taxes: Array.isArray(incoming.taxes) && incoming.taxes.length ? incoming.taxes : defaults.taxes,
        products: Array.isArray(incoming.products) ? incoming.products : [],
        clients: Array.isArray(incoming.clients) ? incoming.clients : [],
        quotes: Array.isArray(incoming.quotes) ? incoming.quotes : []
      };
      saveState();
    },

    resetToFactoryDefaults() {
      state = createInitialState();
      saveState();
    },

    clearLocalCache() {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
      state = createInitialState();
    },

    replaceStateFromCloud(cloudData) {
      const defaults = createInitialState();
      state = {
        version: 2,
        settings: cloudData.settings ? mergeDeep(defaults.settings, cloudData.settings) : defaults.settings,
        taxes: Array.isArray(cloudData.taxes) && cloudData.taxes.length ? cloudData.taxes : defaults.taxes,
        products: Array.isArray(cloudData.products) ? cloudData.products : [],
        clients: Array.isArray(cloudData.clients) ? cloudData.clients : [],
        quotes: Array.isArray(cloudData.quotes) ? cloudData.quotes : []
      };
      // Ensure all default menu items exist
      const existingIds = new Set((state.settings.menu || []).map(m => m.id));
      defaults.settings.menu.forEach(defItem => {
        if (!existingIds.has(defItem.id)) {
          state.settings.menu.push(deepClone(defItem));
        }
      });
      saveState(true);
    }
  };
})(window);
