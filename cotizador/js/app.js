(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  let currentView = 'dashboard';

  const VIEW_SUBTITLES = {
    dashboard: 'Resumen comercial del mes y accesos rápidos',
    quotes: 'Crea, edita, duplica y exporta cotizaciones a PDF en tiempo real',
    products: 'Catálogo ilimitado de productos y servicios con importación CSV/Excel',
    clients: 'Directorio editable de clientes y empresas',
    taxes: 'Motor de impuestos editable: tasa efectiva (IVA Bolivia), recargo directo y exento',
    reports: 'Métricas comerciales por estado, cliente, vendedor y producto',
    settings: 'Personaliza menús, empresa, marca de agua, estilo PDF, numeración y respaldos'
  };

  UQ.App = {
    init() {
      this._hydrateStaticIcons();
      this._bindGlobalEvents();
      this.applyTheme();

      // Mandatory Auth Gate: keep entire app locked & unrendered until authenticated
      if (UQ.Cloud) {
        UQ.Cloud.onStatusChange((info) => this.updateCloudIndicator(info));
        UQ.Cloud.initGate({
          onUnlock: (user) => this._unlockApp(user),
          onLock: () => this._lockApp()
        });
      }
    },

    _unlockApp(user) {
      const shell = document.getElementById('app');
      if (shell) shell.classList.remove('app-locked');
      this.applyTheme();
      this.applySidebarState();
      this.refreshShellBrand();
      this.renderSidebar();
      if (UQ.Cloud) this.updateCloudIndicator(UQ.Cloud.getStatus());

      const s = UQ.store.getSettings();
      const firstEnabled = s.menu.slice().sort((a, b) => a.order - b.order).find(m => m.enabled);
      this.navigate(firstEnabled ? firstEnabled.id : 'settings');
    },

    _lockApp() {
      const shell = document.getElementById('app');
      if (shell) shell.classList.add('app-locked');
      const contentEl = document.getElementById('main-content');
      if (contentEl) contentEl.innerHTML = '';
      const actionsEl = document.getElementById('topbar-actions');
      if (actionsEl) actionsEl.innerHTML = '';
      if (UQ.Views.quotes) UQ.Views.quotes.closeEditor();
    },

    refreshAll() {
      const shell = document.getElementById('app');
      if (shell && shell.classList.contains('app-locked')) return;
      this.applyTheme();
      this.applySidebarState();
      this.refreshShellBrand();
      this.renderSidebar();
      this.navigate(currentView);
    },

    updateCloudIndicator(info) {
      const btnLabel = document.getElementById('cloud-btn-label');
      const statusDot = document.getElementById('storage-status-dot');
      const statusText = document.getElementById('storage-status-text');
      if (!info) return;

      if (info.user) {
        if (btnLabel) btnLabel.textContent = info.user.email || 'Cuenta Supabase';
        if (statusDot) {
          statusDot.style.background = info.status === 'error'
            ? 'var(--danger)'
            : info.status === 'syncing'
              ? 'var(--info)'
              : 'var(--success)';
        }
        if (statusText) {
          statusText.textContent = info.status === 'syncing'
            ? 'Sincronizando nube...'
            : info.status === 'error'
              ? 'Error sincronizando'
              : 'Sincronizado (Supabase)';
        }
      } else {
        if (btnLabel) btnLabel.textContent = 'Conectar Supabase';
        if (statusDot) statusDot.style.background = 'var(--success)';
        if (statusText) statusText.textContent = 'Guardado local activo';
      }
    },

    _hydrateStaticIcons() {
      document.querySelectorAll('[data-icon]').forEach(el => {
        el.innerHTML = UQ.icon(el.dataset.icon);
      });
      const mobileBtn = document.getElementById('btn-mobile-menu');
      if (mobileBtn) mobileBtn.innerHTML = UQ.icon('menu');
    },

    applyTheme() {
      const s = UQ.store.getSettings();
      const theme = s.theme === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', theme);
      const iconSlot = document.getElementById('theme-toggle-icon');
      const labelSlot = document.getElementById('theme-toggle-label');
      if (iconSlot) iconSlot.innerHTML = UQ.icon(theme === 'dark' ? 'sun' : 'moon');
      if (labelSlot) labelSlot.textContent = theme === 'dark' ? 'Modo claro' : 'Modo oscuro';
    },

    applySidebarState() {
      const s = UQ.store.getSettings();
      const shell = document.getElementById('app');
      const btn = document.getElementById('btn-collapse-sidebar');
      if (!shell) return;
      shell.classList.toggle('sidebar-collapsed', !!s.sidebarCollapsed);
      if (btn) {
        btn.innerHTML = UQ.icon(s.sidebarCollapsed ? 'chevronRight' : 'chevronLeft');
        btn.title = s.sidebarCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral';
      }
    },

    refreshShellBrand() {
      const comp = UQ.store.getSettings().company || {};
      const mark = document.getElementById('sidebar-brand-mark');
      const name = document.getElementById('sidebar-brand-name');
      const sub = document.getElementById('sidebar-brand-sub');
      if (mark) {
        mark.innerHTML = comp.logo
          ? `<img src="${UQ.esc(comp.logo)}" alt="Logo" />`
          : UQ.icon('quotes');
      }
      if (name) name.textContent = comp.name || 'Mi Empresa';
      if (sub) sub.textContent = comp.subtitle || 'Cotizador Comercial';
      document.title = `${comp.name || 'Cotizador Comercial'} — Cotizador`;
    },

    renderSidebar() {
      const nav = document.getElementById('sidebar-nav');
      if (!nav) return;
      const s = UQ.store.getSettings();
      const quotesCount = UQ.store.getQuotes().length;
      const productsCount = UQ.store.getProducts().length;

      const items = s.menu
        .slice()
        .sort((a, b) => a.order - b.order)
        .filter(m => m.enabled);

      const navHtml = items.map(m => {
        const badge = m.id === 'quotes'
          ? `<span class="nav-badge sidebar-label">${quotesCount}</span>`
          : m.id === 'products'
            ? `<span class="nav-badge sidebar-label">${productsCount}</span>`
            : '';
        return `
          <button type="button" class="nav-item ${currentView === m.id ? 'active' : ''}" data-route="${UQ.esc(m.id)}" title="${UQ.esc(m.label)}">
            <span class="nav-icon">${UQ.icon(m.icon)}</span>
            <span class="sidebar-label">${UQ.esc(m.label)}</span>
            ${badge}
          </button>
        `;
      }).join('');

      const settingsLabel = s.settingsMenuLabel || 'Configuración';

      nav.innerHTML = `
        ${navHtml}
        <div class="nav-divider"></div>
        <button type="button" class="nav-item ${currentView === 'settings' ? 'active' : ''}" data-route="settings" title="${UQ.esc(settingsLabel)}">
          <span class="nav-icon">${UQ.icon('settings')}</span>
          <span class="sidebar-label">${UQ.esc(settingsLabel)}</span>
        </button>
      `;

      nav.querySelectorAll('[data-route]').forEach(btn => {
        btn.addEventListener('click', () => {
          const route = btn.dataset.route;
          if (route === 'quotes' && UQ.Views.quotes) {
            UQ.Views.quotes.closeEditor();
          }
          this.navigate(route);
          this._closeMobileSidebar();
        });
      });
    },

    navigate(viewId, opts) {
      currentView = viewId;
      const s = UQ.store.getSettings();
      const menuItem = s.menu.find(m => m.id === viewId);
      const titleEl = document.getElementById('page-title');
      const subEl = document.getElementById('page-subtitle');
      const contentEl = document.getElementById('main-content');
      const actionsEl = document.getElementById('topbar-actions');

      if (viewId === 'quotes' && UQ.Views.quotes && UQ.Views.quotes.isEditing()) {
        const q = UQ.store.getQuoteById(opts && opts.quoteId) || null;
        if (titleEl) titleEl.textContent = q ? `Cotización ${q.number}` : 'Editor de Cotización';
        if (subEl) subEl.textContent = 'Vista dividida: edita a la izquierda y visualiza el PDF exacto a la derecha';
      } else {
        if (titleEl) {
          titleEl.textContent = viewId === 'settings'
            ? (s.settingsMenuLabel || 'Configuración')
            : (menuItem ? menuItem.label : viewId);
        }
        if (subEl) subEl.textContent = VIEW_SUBTITLES[viewId] || '';
      }

      if (contentEl) contentEl.classList.remove('editor-mode');
      if (actionsEl) actionsEl.innerHTML = '';

      this.renderSidebar();

      const view = UQ.Views[viewId];
      if (view && typeof view.render === 'function') {
        view.render(contentEl, actionsEl, opts);
      }
    },

    createAndEditQuote() {
      const q = UQ.store.createBlankQuote();
      UQ.toast(`Cotización ${q.number} creada.`, 'success');
      this.openQuoteEditor(q.id);
    },

    openQuoteEditor(quoteId) {
      UQ.Views.quotes.openEditor(quoteId);
      this.navigate('quotes', { quoteId });
    },

    _closeMobileSidebar() {
      const shell = document.getElementById('app');
      if (shell) shell.classList.remove('mobile-sidebar-open');
    },

    _bindGlobalEvents() {
      document.getElementById('btn-collapse-sidebar').addEventListener('click', () => {
        UQ.store.updateSettings(st => { st.sidebarCollapsed = !st.sidebarCollapsed; });
        this.applySidebarState();
      });

      const cloudBtn = document.getElementById('btn-cloud-account');
      if (cloudBtn) {
        cloudBtn.addEventListener('click', () => {
          this._closeMobileSidebar();
          this.navigate('settings', { tab: 'cloud' });
        });
      }

      const logoutBtn = document.getElementById('btn-logout-sidebar');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          this._closeMobileSidebar();
          UQ.confirmModal({
            title: 'Cerrar sesión',
            message: 'Se cerrará tu sesión y se bloqueará el acceso al sistema hasta que vuelvas a ingresar tu usuario y contraseña.',
            confirmText: 'Cerrar sesión',
            danger: true,
            onConfirm: async () => {
              if (UQ.Cloud) await UQ.Cloud.signOut();
            }
          });
        });
      }

      document.getElementById('btn-theme-toggle').addEventListener('click', () => {
        UQ.store.updateSettings(st => { st.theme = st.theme === 'dark' ? 'light' : 'dark'; });
        this.applyTheme();
      });

      document.getElementById('btn-new-quote-sidebar').addEventListener('click', () => {
        this._closeMobileSidebar();
        this.createAndEditQuote();
      });

      document.getElementById('btn-mobile-menu').addEventListener('click', () => {
        const shell = document.getElementById('app');
        if (shell) shell.classList.toggle('mobile-sidebar-open');
      });

      document.getElementById('sidebar-backdrop').addEventListener('click', () => {
        this._closeMobileSidebar();
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          UQ.closeModal();
          this._closeMobileSidebar();
        }
      });
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    UQ.App.init();
  });
})(window);
