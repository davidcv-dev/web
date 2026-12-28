(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  const CLOUD_CFG_KEY = 'cotizador_supabase_cfg_v1';

  const DEFAULT_CLOUD_CFG = {
    url: 'https://lyizmlpxgvsnopceyozs.supabase.co',
    publishableKey: 'sb_publishable_SLmTyoEaUORRFlHJyfuWgg_PwfLDfle'
  };

  let cfg = loadCfg();
  let client = null;
  let currentUser = null;
  let syncStatus = 'offline'; // 'offline' | 'syncing' | 'synced' | 'error'
  let lastSyncAt = null;
  let lastError = '';
  let isApplyingRemote = false;
  let pushTimer = null;
  let storeSubscribed = false;
  let gateCallbacks = { onUnlock: null, onLock: null };
  const statusListeners = new Set();

  function translateAuthError(msg) {
    const m = String(msg || '');
    const low = m.toLowerCase();
    if (low.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
    if (low.includes('email not confirmed')) return 'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada (o desactiva confirmación de email en Supabase Auth).';
    if (low.includes('user already registered')) return 'Este correo ya está registrado. Cambia a "Iniciar sesión".';
    if (low.includes('signups not allowed') || low.includes('signup is disabled')) return 'El registro de cuentas nuevas está deshabilitado por el administrador.';
    if (low.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
    if (low.includes('rate limit')) return 'Demasiados intentos. Espera un momento y vuelve a intentar.';
    return m || 'Error de autenticación.';
  }

  function loadCfg() {
    try {
      const raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.publishableKey) {
          return { url: parsed.url.trim(), publishableKey: parsed.publishableKey.trim() };
        }
      }
    } catch (e) {}
    return Object.assign({}, DEFAULT_CLOUD_CFG);
  }

  function saveCfg(next) {
    cfg = {
      url: String(next.url || DEFAULT_CLOUD_CFG.url).trim(),
      publishableKey: String(next.publishableKey || DEFAULT_CLOUD_CFG.publishableKey).trim()
    };
    try {
      localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function setStatus(status, errMsg) {
    syncStatus = status;
    lastError = errMsg || '';
    if (status === 'synced') lastSyncAt = new Date();
    statusListeners.forEach(fn => {
      try { fn({ status: syncStatus, user: currentUser, lastSyncAt, lastError }); } catch (e) {}
    });
  }

  function initClient() {
    if (!global.supabase || !global.supabase.createClient) {
      client = null;
      return null;
    }
    if (!cfg.url || !cfg.publishableKey) {
      client = null;
      return null;
    }
    client = global.supabase.createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    return client;
  }

  // Row mappers (camelCase <-> snake_case)
  function taxToRow(t, userId) {
    return {
      user_id: userId,
      id: t.id,
      name: t.name || '',
      short_label: t.shortLabel || '',
      rate: Number(t.rate) || 0,
      formula: ['effective', 'direct', 'exempt'].includes(t.formula) ? t.formula : 'effective',
      active: t.active !== false,
      is_default: !!t.isDefault,
      description: t.description || ''
    };
  }

  function rowToTax(r) {
    return {
      id: r.id,
      name: r.name,
      shortLabel: r.short_label,
      rate: Number(r.rate),
      formula: r.formula,
      active: r.active,
      isDefault: r.is_default,
      description: r.description
    };
  }

  function productToRow(p, userId) {
    return {
      user_id: userId,
      id: p.id,
      sku: p.sku || '',
      name: p.name || '',
      description: p.description || '',
      category: p.category || 'General',
      unit: p.unit || 'Unidades',
      price: Number(p.price) || 0,
      tax_id: p.taxId || '',
      image: p.image || '',
      is_seed: !!p.isSeed
    };
  }

  function rowToProduct(r) {
    return {
      id: r.id,
      sku: r.sku,
      name: r.name,
      description: r.description,
      category: r.category,
      unit: r.unit,
      price: Number(r.price),
      taxId: r.tax_id,
      image: r.image,
      isSeed: r.is_seed
    };
  }

  function clientToRow(c, userId) {
    return {
      user_id: userId,
      id: c.id,
      name: c.name || '',
      nit: c.nit || '',
      contact: c.contact || '',
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      city: c.city || '',
      notes: c.notes || ''
    };
  }

  function rowToClient(r) {
    return {
      id: r.id,
      name: r.name,
      nit: r.nit,
      contact: r.contact,
      phone: r.phone,
      email: r.email,
      address: r.address,
      city: r.city,
      notes: r.notes
    };
  }

  function quoteToRow(q, userId) {
    return {
      user_id: userId,
      id: q.id,
      number: q.number || '',
      date: q.date || '',
      valid_until: q.validUntil || '',
      status: ['draft', 'sent', 'approved', 'expired'].includes(q.status) ? q.status : 'draft',
      client_id: q.clientId || '',
      client_name: q.clientName || '',
      client_nit: q.clientNit || '',
      client_address: q.clientAddress || '',
      client_phone: q.clientPhone || '',
      client_email: q.clientEmail || '',
      seller: q.seller || '',
      reference: q.reference || '',
      notes: q.notes || '',
      manual_adjustment_enabled: !!q.manualAdjustmentEnabled,
      manual_adjustment: Number(q.manualAdjustment) || 0,
      manual_adjustment_label: q.manualAdjustmentLabel || 'Ajuste manual',
      items: Array.isArray(q.items) ? q.items : []
    };
  }

  function rowToQuote(r) {
    return {
      id: r.id,
      number: r.number,
      date: r.date,
      validUntil: r.valid_until,
      status: r.status,
      clientId: r.client_id,
      clientName: r.client_name,
      clientNit: r.client_nit,
      clientAddress: r.client_address,
      clientPhone: r.client_phone,
      clientEmail: r.client_email,
      seller: r.seller,
      reference: r.reference,
      notes: r.notes,
      manualAdjustmentEnabled: r.manual_adjustment_enabled,
      manualAdjustment: Number(r.manual_adjustment) || 0,
      manualAdjustmentLabel: r.manual_adjustment_label,
      items: Array.isArray(r.items) ? r.items : [],
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }

  async function syncTable(tableName, localRows, userId) {
    if (localRows.length > 0) {
      const { error: upErr } = await client
        .from(tableName)
        .upsert(localRows, { onConflict: 'user_id,id' });
      if (upErr) throw upErr;
    }

    // Delete any remote rows that were deleted locally
    const { data: existing, error: selErr } = await client
      .from(tableName)
      .select('id')
      .eq('user_id', userId);
    if (selErr) throw selErr;

    const localIds = new Set(localRows.map(r => r.id));
    const toDelete = (existing || []).map(r => r.id).filter(id => !localIds.has(id));
    if (toDelete.length > 0) {
      const { error: delErr } = await client
        .from(tableName)
        .delete()
        .eq('user_id', userId)
        .in('id', toDelete);
      if (delErr) throw delErr;
    }
  }

  UQ.Cloud = {
    DEFAULT_CONFIG: DEFAULT_CLOUD_CFG,

    getConfig() {
      return Object.assign({}, cfg);
    },

    updateConfig(nextCfg) {
      saveCfg(nextCfg);
      currentUser = null;
      initClient();
      setStatus('offline');
    },

    getStatus() {
      return { status: syncStatus, user: currentUser, lastSyncAt, lastError };
    },

    onStatusChange(fn) {
      statusListeners.add(fn);
      return () => statusListeners.delete(fn);
    },

    isAvailable() {
      return !!(global.supabase && global.supabase.createClient);
    },

    async initGate(callbacks) {
      gateCallbacks = callbacks || { onUnlock: null, onLock: null };

      if (!storeSubscribed) {
        storeSubscribed = true;
        UQ.store.subscribe(() => {
          if (isApplyingRemote || !currentUser || !client) return;
          this.schedulePush();
        });
      }

      this._wireGateForm();

      if (!initClient()) {
        this._showGateForm('No se pudo inicializar el cliente de Supabase. Verifica tu conexión a internet.', 'error');
        setStatus('offline');
        return;
      }

      try {
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        if (data && data.session && data.session.user) {
          currentUser = data.session.user;
          await this.initialSync();
          this._hideGate();
          if (gateCallbacks.onUnlock) gateCallbacks.onUnlock(currentUser);
        } else {
          currentUser = null;
          setStatus('offline');
          this._showGateForm();
          if (gateCallbacks.onLock) gateCallbacks.onLock();
        }
      } catch (err) {
        console.warn('Supabase session check:', err);
        currentUser = null;
        setStatus('offline');
        this._showGateForm();
        if (gateCallbacks.onLock) gateCallbacks.onLock();
      }

      client.auth.onAuthStateChange((event, session) => {
        const nextUser = session && session.user ? session.user : null;
        if (event === 'SIGNED_OUT') {
          currentUser = null;
          clearTimeout(pushTimer);
          UQ.store.clearLocalCache();
          setStatus('offline');
          this._showGateForm();
          if (gateCallbacks.onLock) gateCallbacks.onLock();
        } else if (nextUser && (!currentUser || currentUser.id !== nextUser.id)) {
          currentUser = nextUser;
        }
      });
    },

    _hideGate() {
      const gate = document.getElementById('auth-gate');
      if (gate) gate.classList.add('hidden');
    },

    _showGateForm(message, type) {
      const gate = document.getElementById('auth-gate');
      const loading = document.getElementById('auth-gate-loading');
      const form = document.getElementById('auth-gate-form');
      const fb = document.getElementById('gate-feedback');
      const logoSlot = document.getElementById('auth-gate-logo');

      if (logoSlot && !logoSlot.innerHTML && UQ.DEFAULT_LOGO_DATA_URL) {
        logoSlot.innerHTML = `<img src="${UQ.esc(UQ.DEFAULT_LOGO_DATA_URL)}" alt="Logo" />`;
      }
      if (gate) gate.classList.remove('hidden');
      if (loading) loading.style.display = 'none';
      if (form) form.style.display = 'flex';
      if (fb) {
        fb.className = 'auth-feedback' + (type ? ' ' + type : '');
        fb.textContent = message || '';
      }
      const passInput = document.getElementById('gate-password');
      if (passInput) passInput.value = '';
    },

    _wireGateForm() {
      const form = document.getElementById('auth-gate-form');
      if (!form || form._uqWired) return;
      form._uqWired = true;

      let mode = 'login'; // 'login' | 'signup'
      const heading = document.getElementById('auth-form-heading');
      const desc = document.getElementById('auth-form-desc');
      const submitBtn = document.getElementById('gate-submit-btn');
      const switchHint = document.getElementById('gate-switch-hint');
      const switchBtn = document.getElementById('gate-switch-mode');
      const emailEl = document.getElementById('gate-email');
      const passEl = document.getElementById('gate-password');
      const fb = document.getElementById('gate-feedback');

      const updateModeUI = () => {
        const isSignup = mode === 'signup';
        heading.textContent = isSignup ? 'Crear cuenta' : 'Iniciar sesión';
        desc.textContent = isSignup
          ? 'Registra tu correo y contraseña (mínimo 6 caracteres) para activar tu espacio privado.'
          : 'Ingresa tu usuario y contraseña para acceder al sistema.';
        submitBtn.textContent = isSignup ? 'Crear cuenta y entrar' : 'Iniciar sesión';
        switchHint.textContent = isSignup ? '¿Ya tienes cuenta?' : '¿Primera vez configurando tu cuenta?';
        switchBtn.textContent = isSignup ? 'Iniciar sesión' : 'Crear cuenta';
        passEl.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
        fb.className = 'auth-feedback';
        fb.textContent = '';
      };

      switchBtn.addEventListener('click', () => {
        mode = mode === 'login' ? 'signup' : 'login';
        updateModeUI();
        emailEl.focus();
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailEl.value.trim();
        const pass = passEl.value;
        const isSignup = mode === 'signup';

        if (!email || !pass) {
          fb.className = 'auth-feedback error';
          fb.textContent = 'Ingresa tu correo electrónico y contraseña.';
          return;
        }
        if (isSignup && pass.length < 6) {
          fb.className = 'auth-feedback error';
          fb.textContent = 'La contraseña debe tener al menos 6 caracteres.';
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = isSignup ? 'Creando cuenta...' : 'Verificando...';
        fb.className = 'auth-feedback';
        fb.textContent = '';

        try {
          if (isSignup) {
            const res = await UQ.Cloud.signUp(email, pass);
            if (res.needsConfirmation) {
              fb.className = 'auth-feedback success';
              fb.textContent = 'Cuenta creada. Revisa tu correo para confirmar el enlace y luego inicia sesión.';
              submitBtn.disabled = false;
              submitBtn.textContent = 'Crear cuenta y entrar';
              return;
            }
          } else {
            await UQ.Cloud.signIn(email, pass);
          }

          this._hideGate();
          if (gateCallbacks.onUnlock) gateCallbacks.onUnlock(currentUser);
          UQ.toast(`Bienvenido, ${email}`, 'success');
        } catch (err) {
          fb.className = 'auth-feedback error';
          fb.textContent = translateAuthError(err && err.message);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = mode === 'signup' ? 'Crear cuenta y entrar' : 'Iniciar sesión';
        }
      });
    },

    async signIn(email, password) {
      if (!client && !initClient()) {
        throw new Error('Cliente Supabase no disponible.');
      }
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      currentUser = data.user;
      await this.initialSync();
      return data.user;
    },

    async signUp(email, password) {
      if (!client && !initClient()) {
        throw new Error('Cliente Supabase no disponible.');
      }
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session && data.user) {
        currentUser = data.user;
        await this.initialSync();
        return { user: data.user, needsConfirmation: false };
      }
      return { user: data.user, needsConfirmation: true };
    },

    async signOut() {
      clearTimeout(pushTimer);
      if (client) {
        await client.auth.signOut();
      }
      currentUser = null;
      UQ.store.clearLocalCache();
      setStatus('offline');
      this._showGateForm('Sesión cerrada correctamente.', 'success');
      if (gateCallbacks.onLock) gateCallbacks.onLock();
    },

    schedulePush() {
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => {
        this.pushAllToCloud(true);
      }, 750);
    },

    async initialSync() {
      if (!client || !currentUser) return;
      setStatus('syncing');
      try {
        const uid = currentUser.id;
        const [setRes, taxRes, prodRes, cliRes, qtRes] = await Promise.all([
          client.from('user_settings').select('*').eq('user_id', uid).maybeSingle(),
          client.from('taxes').select('*').eq('user_id', uid),
          client.from('products').select('*').eq('user_id', uid),
          client.from('clients').select('*').eq('user_id', uid),
          client.from('quotes').select('*').eq('user_id', uid).order('updated_at', { ascending: false })
        ]);

        if (setRes.error) throw setRes.error;
        if (taxRes.error) throw taxRes.error;
        if (prodRes.error) throw prodRes.error;
        if (cliRes.error) throw cliRes.error;
        if (qtRes.error) throw qtRes.error;

        const hasCloudData = !!(
          setRes.data ||
          (taxRes.data && taxRes.data.length) ||
          (prodRes.data && prodRes.data.length) ||
          (cliRes.data && cliRes.data.length) ||
          (qtRes.data && qtRes.data.length)
        );

        if (!hasCloudData) {
          // First login for this user: upload current local workspace to Supabase
          await this.pushAllToCloud(true);
          UQ.toast('Datos iniciales subidos y sincronizados con Supabase.', 'success');
        } else {
          // Apply cloud data into local state
          isApplyingRemote = true;
          try {
            UQ.store.replaceStateFromCloud({
              settings: setRes.data ? setRes.data.settings : null,
              taxes: (taxRes.data || []).map(rowToTax),
              products: (prodRes.data || []).map(rowToProduct),
              clients: (cliRes.data || []).map(rowToClient),
              quotes: (qtRes.data || []).map(rowToQuote)
            });
          } finally {
            isApplyingRemote = false;
          }
          setStatus('synced');
          if (UQ.App && UQ.App.refreshAll) UQ.App.refreshAll();
        }
      } catch (err) {
        console.error('Supabase initialSync error:', err);
        setStatus('error', err.message || 'Error al sincronizar');
        UQ.toast('Error al sincronizar con Supabase: ' + (err.message || err), 'error');
      }
    },

    async pushAllToCloud(silent) {
      if (!client || !currentUser) return false;
      setStatus('syncing');
      try {
        const uid = currentUser.id;
        const st = UQ.store.getState();

        const { error: setErr } = await client
          .from('user_settings')
          .upsert({
            user_id: uid,
            version: st.version || 2,
            settings: st.settings || {}
          }, { onConflict: 'user_id' });
        if (setErr) throw setErr;

        await syncTable('taxes', (st.taxes || []).map(t => taxToRow(t, uid)), uid);
        await syncTable('products', (st.products || []).map(p => productToRow(p, uid)), uid);
        await syncTable('clients', (st.clients || []).map(c => clientToRow(c, uid)), uid);
        await syncTable('quotes', (st.quotes || []).map(q => quoteToRow(q, uid)), uid);

        setStatus('synced');
        if (!silent) UQ.toast('Todos tus datos se guardaron en Supabase.', 'success');
        return true;
      } catch (err) {
        console.error('Supabase push error:', err);
        setStatus('error', err.message || 'Error de guardado');
        if (!silent) UQ.toast('Error al guardar en Supabase: ' + (err.message || err), 'error');
        return false;
      }
    },

    async pullAllFromCloud() {
      if (!client || !currentUser) return false;
      setStatus('syncing');
      try {
        const uid = currentUser.id;
        const [setRes, taxRes, prodRes, cliRes, qtRes] = await Promise.all([
          client.from('user_settings').select('*').eq('user_id', uid).maybeSingle(),
          client.from('taxes').select('*').eq('user_id', uid),
          client.from('products').select('*').eq('user_id', uid),
          client.from('clients').select('*').eq('user_id', uid),
          client.from('quotes').select('*').eq('user_id', uid).order('updated_at', { ascending: false })
        ]);
        if (setRes.error) throw setRes.error;
        if (taxRes.error) throw taxRes.error;
        if (prodRes.error) throw prodRes.error;
        if (cliRes.error) throw cliRes.error;
        if (qtRes.error) throw qtRes.error;

        isApplyingRemote = true;
        try {
          UQ.store.replaceStateFromCloud({
            settings: setRes.data ? setRes.data.settings : null,
            taxes: (taxRes.data || []).map(rowToTax),
            products: (prodRes.data || []).map(rowToProduct),
            clients: (cliRes.data || []).map(rowToClient),
            quotes: (qtRes.data || []).map(rowToQuote)
          });
        } finally {
          isApplyingRemote = false;
        }
        setStatus('synced');
        if (UQ.App && UQ.App.refreshAll) UQ.App.refreshAll();
        UQ.toast('Datos actualizados desde Supabase.', 'success');
        return true;
      } catch (err) {
        console.error('Supabase pull error:', err);
        setStatus('error', err.message || 'Error al descargar');
        UQ.toast('Error al descargar desde Supabase: ' + (err.message || err), 'error');
        return false;
      }
    },

    openAuthModal() {
      const info = this.getStatus();
      if (info.user) {
        UQ.App.navigate('settings', { tab: 'cloud' });
        return;
      }

      let mode = 'login'; // 'login' | 'signup'

      const renderForm = (root, close) => {
        const isSignup = mode === 'signup';
        const body = root.querySelector('#modal-body-slot');
        const title = root.querySelector('.modal-title');
        if (title) title.textContent = isSignup ? 'Crear cuenta en Supabase' : 'Iniciar sesión en Supabase';

        body.innerHTML = `
          <div style="display:flex;gap:6px;margin-bottom:4px">
            <button type="button" class="btn btn-sm ${!isSignup ? 'btn-primary' : ''}" id="auth-tab-login" style="flex:1">Iniciar sesión</button>
            <button type="button" class="btn btn-sm ${isSignup ? 'btn-primary' : ''}" id="auth-tab-signup" style="flex:1">Crear cuenta nueva</button>
          </div>
          <p style="margin:0;color:var(--text-secondary);font-size:12.5px">
            ${isSignup
              ? 'Crea tu cuenta personal para sincronizar cotizaciones, catálogo y configuración entre cualquier PC o navegador (protegido con RLS).'
              : 'Ingresa con tu correo y contraseña para sincronizar tus datos en la nube con Supabase.'}
          </p>
          <div class="field">
            <label>Correo electrónico</label>
            <input type="email" class="input" id="auth-email" placeholder="tu@correo.com" autocomplete="email" />
          </div>
          <div class="field">
            <label>Contraseña ${isSignup ? '(mínimo 6 caracteres)' : ''}</label>
            <input type="password" class="input" id="auth-pass" placeholder="••••••••" autocomplete="${isSignup ? 'new-password' : 'current-password'}" />
          </div>
          <div id="auth-feedback" style="font-size:12.5px"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px">
            <button type="button" class="btn btn-ghost btn-sm" id="auth-open-cfg">Configurar proyecto</button>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn" id="auth-cancel">Seguir local</button>
              <button type="button" class="btn btn-primary" id="auth-submit">${isSignup ? 'Crear cuenta' : 'Entrar y sincronizar'}</button>
            </div>
          </div>
        `;

        body.querySelector('#auth-tab-login').addEventListener('click', () => { mode = 'login'; renderForm(root, close); });
        body.querySelector('#auth-tab-signup').addEventListener('click', () => { mode = 'signup'; renderForm(root, close); });
        body.querySelector('#auth-cancel').addEventListener('click', close);
        body.querySelector('#auth-open-cfg').addEventListener('click', () => {
          close();
          UQ.App.navigate('settings', { tab: 'cloud' });
        });

        const submit = async () => {
          const email = body.querySelector('#auth-email').value.trim();
          const pass = body.querySelector('#auth-pass').value;
          const fb = body.querySelector('#auth-feedback');
          const btn = body.querySelector('#auth-submit');

          if (!email || !pass) {
            fb.innerHTML = '<span style="color:var(--danger)">Ingresa tu correo y contraseña.</span>';
            return;
          }
          if (isSignup && pass.length < 6) {
            fb.innerHTML = '<span style="color:var(--danger)">La contraseña debe tener al menos 6 caracteres.</span>';
            return;
          }

          btn.disabled = true;
          btn.textContent = isSignup ? 'Creando cuenta...' : 'Conectando...';
          fb.innerHTML = '';

          try {
            if (isSignup) {
              const res = await UQ.Cloud.signUp(email, pass);
              if (res.needsConfirmation) {
                fb.innerHTML = '<span style="color:var(--success);font-weight:600">✓ Cuenta creada. Revisa tu correo para confirmar el enlace y luego inicia sesión.</span>';
                btn.disabled = false;
                btn.textContent = 'Crear cuenta';
              } else {
                close();
                UQ.toast('Cuenta creada y conectada a Supabase.', 'success');
              }
            } else {
              await UQ.Cloud.signIn(email, pass);
              close();
              UQ.toast('Sesión iniciada. Sincronización con Supabase activa.', 'success');
            }
          } catch (err) {
            const msg = (err && err.message) || 'Error de autenticación';
            fb.innerHTML = `<span style="color:var(--danger)">${UQ.esc(msg)}</span>`;
            btn.disabled = false;
            btn.textContent = isSignup ? 'Crear cuenta' : 'Entrar y sincronizar';
          }
        };

        body.querySelector('#auth-submit').addEventListener('click', submit);
        body.querySelector('#auth-pass').addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
        });
        body.querySelector('#auth-email').focus();
      };

      UQ.openModal({
        title: 'Iniciar sesión en Supabase',
        bodyHtml: '',
        onMount(root, close) {
          renderForm(root, close);
        }
      });
    }
  };
})(window);
