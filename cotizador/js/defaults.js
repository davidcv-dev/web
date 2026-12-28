(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  // Generic default vector emblem (replaceable in Settings)
  const DEFAULT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f4c81"/>
        <stop offset="100%" stop-color="#0ea5e9"/>
      </linearGradient>
    </defs>
    <rect x="6" y="6" width="108" height="108" rx="24" fill="url(#g)"/>
    <path d="M36 32h34l16 16v40a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V38a6 6 0 0 1 6-6z" fill="none" stroke="#ffffff" stroke-width="8" stroke-linejoin="round"/>
    <path d="M44 58h32M44 74h20" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
  </svg>`;

  UQ.DEFAULT_LOGO_DATA_URL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(DEFAULT_SVG);

  UQ.STATUS_META = {
    draft: { label: 'Borrador', badgeClass: 'badge-draft' },
    sent: { label: 'Enviada', badgeClass: 'badge-sent' },
    approved: { label: 'Aprobada', badgeClass: 'badge-approved' },
    expired: { label: 'Vencida', badgeClass: 'badge-expired' }
  };

  UQ.getDefaultSettings = function () {
    return {
      theme: 'light',
      sidebarCollapsed: false,
      menu: [
        { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', enabled: true, order: 0 },
        { id: 'quotes', label: 'Cotizaciones', icon: 'quotes', enabled: true, order: 1 },
        { id: 'products', label: 'Productos', icon: 'products', enabled: true, order: 2 },
        { id: 'clients', label: 'Clientes', icon: 'clients', enabled: true, order: 3 },
        { id: 'taxes', label: 'Impuestos', icon: 'taxes', enabled: true, order: 4 },
        { id: 'reports', label: 'Reportes', icon: 'reports', enabled: true, order: 5 }
      ],
      settingsMenuLabel: 'Configuración',
      company: {
        name: 'MI EMPRESA',
        subtitle: 'COTIZACIONES COMERCIALES',
        logo: UQ.DEFAULT_LOGO_DATA_URL,
        address: '',
        cityCountry: '',
        nit: '',
        phones: '',
        email: '',
        website: '',
        footerText: ''
      },
      watermark: {
        enabled: true,
        type: 'logo',
        text: '',
        opacity: 0.06
      },
      pdf: {
        primaryColor: '#0f4c81',
        accentColor: '#0ea5e9',
        tableStyle: 'striped',
        paperSize: 'letter',
        columns: {
          image: true,
          sku: true,
          description: true,
          qty: true,
          unit: true,
          unitPrice: true,
          tax: true,
          amount: true
        }
      },
      numbering: {
        prefix: 'S',
        digits: 5,
        nextNumber: 1,
        currency: 'Bs.',
        currencyPosition: 'suffix',
        numberFormat: 'es-BO',
        sellers: ['Ventas'],
        defaultSeller: 'Ventas',
        defaultValidityDays: 15,
        defaultNotes: '• Precios sujetos a disponibilidad.\n• Cotización válida durante el plazo indicado.'
      },
      taxDisplay: {
        summaryMode: 'grouped',
        groupedLabel: 'Impuestos'
      },
      catalogMeta: {
        categories: ['General', 'Productos', 'Servicios'],
        units: ['Unidades', 'Metros', 'Rollos', 'Horas', 'Global', 'Cajas', 'Pares', 'Juegos']
      }
    };
  };

  UQ.getDefaultTaxes = function () {
    return [
      {
        id: 'tax_iva_bo',
        name: 'IVA 13% (Por dentro)',
        shortLabel: 'IVA 13%',
        rate: 13,
        formula: 'effective',
        active: true,
        isDefault: true,
        description: 'Tasa efectiva: Importe = Base / 0,87'
      },
      {
        id: 'tax_recargo_16',
        name: 'Recargo 16% (Directo)',
        shortLabel: 'Recargo 16%',
        rate: 16,
        formula: 'direct',
        active: true,
        isDefault: false,
        description: 'Recargo directo: Importe = Base × 1,16'
      },
      {
        id: 'tax_exento',
        name: 'Exento (0%)',
        shortLabel: 'Exento 0%',
        rate: 0,
        formula: 'exempt',
        active: true,
        isDefault: false,
        description: 'Sin recargo impositivo (0%)'
      }
    ];
  };

  // Clean public repository: no private products, clients, or quotes in source code
  UQ.getSeedProducts = function () {
    return [];
  };

  UQ.getSeedClients = function () {
    return [];
  };

  UQ.getSeedQuotes = function () {
    return [];
  };
})(window);
