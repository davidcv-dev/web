(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  UQ.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  };

  UQ.round2 = function (n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return 0;
    return Math.round((num + Number.EPSILON) * 100) / 100;
  };

  UQ.parseNum = function (val, fallback) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : (fallback || 0);
    if (val == null || val === '') return fallback || 0;
    let s = String(val).trim().replace(/\s+/g, '');
    // Handle European 1.234,56 or US 1,234.56 cleanly
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma > lastDot) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (lastDot > lastComma && lastComma !== -1) {
      s = s.replace(/,/g, '');
    }
    s = s.replace(/[^0-9.-]/g, '');
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : (fallback || 0);
  };

  UQ.formatNumber = function (value, formatCode) {
    const n = UQ.round2(value);
    const neg = n < 0 ? '-' : '';
    const abs = Math.abs(n).toFixed(2);
    const parts = abs.split('.');
    let intPart = parts[0];
    const decPart = parts[1];
    const useDotThousands = (formatCode || 'es-BO') === 'es-BO';
    const thousandsSep = useDotThousands ? '.' : ',';
    const decSep = useDotThousands ? ',' : '.';
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
    return neg + intPart + decSep + decPart;
  };

  UQ.formatMoney = function (value, settings) {
    const s = settings || (UQ.store && UQ.store.getSettings()) || {};
    const numCfg = s.numbering || {};
    const formatted = UQ.formatNumber(value, numCfg.numberFormat || 'es-BO');
    const currency = numCfg.currency != null ? numCfg.currency : 'Bs.';
    if (!currency) return formatted;
    if (numCfg.currencyPosition === 'prefix') {
      return `${currency} ${formatted}`;
    }
    return `${formatted} ${currency}`;
  };

  UQ.formatQty = function (value, formatCode) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    if (Number.isInteger(n)) return String(n);
    return UQ.formatNumber(n, formatCode);
  };

  UQ.todayISO = function () {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  UQ.addDaysISO = function (isoDate, days) {
    const base = isoDate ? new Date(isoDate + 'T12:00:00') : new Date();
    base.setDate(base.getDate() + (Number(days) || 0));
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const day = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  UQ.formatDateDisplay = function (isoDate) {
    if (!isoDate) return '—';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  UQ.esc = function (str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  UQ.debounce = function (fn, delay) {
    let t;
    return function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(ctx, args), delay);
    };
  };

  UQ.hexToRgb = function (hex) {
    const clean = String(hex || '#0f4c81').replace('#', '').trim();
    const full = clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return [15, 76, 129];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };

  // Compress uploaded image to dataURL so LocalStorage stays fast and spacious
  UQ.readImageFile = function (file, maxWidth, maxHeight) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('Sin archivo'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
      reader.onload = function (ev) {
        const result = ev.target.result;
        // Keep SVG crisp as data URL directly
        if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
          return resolve(result);
        }
        const img = new Image();
        img.onerror = () => resolve(result);
        img.onload = function () {
          const mw = maxWidth || 480;
          const mh = maxHeight || 480;
          let w = img.width;
          let h = img.height;
          if (w > mw || h > mh) {
            const ratio = Math.min(mw / w, mh / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const isPng = file.type === 'image/png';
          resolve(canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.86));
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    });
  };

  // Convert any image (including SVG data URL or remote URL) to PNG dataURL for jsPDF
  UQ.imageToPngDataUrl = function (src, targetW) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          const natW = img.naturalWidth || img.width || 240;
          const natH = img.naturalHeight || img.height || 240;
          const scale = targetW ? Math.min(2, targetW / natW) : 1;
          const w = Math.max(1, Math.round(natW * Math.max(scale, 1)));
          const h = Math.max(1, Math.round(natH * Math.max(scale, 1)));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            width: w,
            height: h,
            ratio: w / h
          });
        } catch (e) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  };

  UQ.downloadBlob = function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
  };

  UQ.toast = function (message, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'success');
    const iconName = type === 'error' ? 'alert' : type === 'warning' ? 'alert' : 'check';
    el.innerHTML = `<span style="display:inline-flex">${UQ.icon(iconName)}</span><span>${UQ.esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(14px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 3200);
  };

  UQ.openModal = function (opts) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="modal-card ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="modal-title">${UQ.esc(opts.title || '')}</h3>
          <button type="button" class="icon-btn sm" id="modal-close-x" aria-label="Cerrar">${UQ.icon('x')}</button>
        </div>
        <div class="modal-body" id="modal-body-slot">${opts.bodyHtml || ''}</div>
        ${opts.footerHtml ? `<div class="modal-footer">${opts.footerHtml}</div>` : ''}
      </div>
    `;
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');

    const close = () => UQ.closeModal();
    root.querySelector('#modal-close-x').addEventListener('click', close);
    root.onclick = (e) => {
      if (e.target === root) close();
    };
    if (typeof opts.onMount === 'function') {
      opts.onMount(root, close);
    }
  };

  UQ.closeModal = function () {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  };

  UQ.confirmModal = function (opts) {
    UQ.openModal({
      title: opts.title || 'Confirmar acción',
      bodyHtml: `<p style="margin:0;color:var(--text-secondary)">${UQ.esc(opts.message || '')}</p>`,
      footerHtml: `
        <button type="button" class="btn" id="confirm-cancel">Cancelar</button>
        <button type="button" class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok">${UQ.esc(opts.confirmText || 'Confirmar')}</button>
      `,
      onMount(root, close) {
        root.querySelector('#confirm-cancel').addEventListener('click', close);
        root.querySelector('#confirm-ok').addEventListener('click', () => {
          close();
          if (opts.onConfirm) opts.onConfirm();
        });
      }
    });
  };
})(window);
