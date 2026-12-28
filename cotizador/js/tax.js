(function (global) {
  'use strict';
  const UQ = (global.UltraQuote = global.UltraQuote || {});

  /**
   * Pure tax calculation engine supporting:
   *  1. 'effective' (IVA Bolivia / por dentro): Total = Base / (1 - rate/100)
   *     Example: 910.00 @ 13% => 910 / 0.87 = 1045.98 (tax = 135.98)
   *  2. 'direct' (Recargo directo / estándar): Total = Base * (1 + rate/100)
   *     Example: 200.00 @ 16% => 200 * 1.16 = 232.00 (tax = 32.00)
   *  3. 'exempt' (Exento / 0%): Total = Base (tax = 0.00)
   */
  UQ.TaxEngine = {
    formulaLabels: {
      effective: 'Tasa efectiva / por dentro — Base ÷ (1 − tasa)',
      direct: 'Recargo directo / estándar — Base × (1 + tasa)',
      exempt: 'Exento (0%) — Sin impuesto'
    },

    calculateLine(item, taxes) {
      const qty = Math.max(0, UQ.parseNum(item.qty, 0));
      const unitPrice = Math.max(0, UQ.parseNum(item.unitPrice, 0));
      const baseRaw = qty * unitPrice;
      const base = UQ.round2(baseRaw);

      const tax = (taxes || []).find(t => t.id === item.taxId) || null;
      let totalRaw = baseRaw;
      let taxRate = 0;
      let formula = 'exempt';
      let taxLabel = 'Exento 0%';

      if (tax && tax.formula !== 'exempt' && UQ.parseNum(tax.rate, 0) > 0) {
        taxRate = UQ.parseNum(tax.rate, 0);
        formula = tax.formula || 'direct';
        taxLabel = tax.shortLabel || tax.name || `${taxRate}%`;
        const r = taxRate / 100;

        if (formula === 'effective') {
          const denom = 1 - r;
          totalRaw = denom > 0.0001 ? baseRaw / denom : baseRaw;
        } else if (formula === 'direct') {
          totalRaw = baseRaw * (1 + r);
        }
      } else if (tax) {
        taxLabel = tax.shortLabel || tax.name || 'Exento 0%';
      }

      const lineTotal = UQ.round2(totalRaw);
      const taxAmount = UQ.round2(lineTotal - base);

      return {
        qty,
        unitPrice,
        base,
        taxAmount,
        lineTotal,
        tax,
        taxId: tax ? tax.id : '',
        taxLabel,
        taxRate,
        formula
      };
    },

    calculateQuote(quote, taxes) {
      const items = (quote && quote.items) || [];
      let subtotal = 0;
      let taxTotal = 0;
      const breakdownMap = new Map();

      const lines = items.map(item => {
        const calc = this.calculateLine(item, taxes);
        subtotal += calc.base;
        taxTotal += calc.taxAmount;

        if (calc.taxAmount > 0 || (calc.tax && calc.tax.formula !== 'exempt')) {
          const key = calc.taxId || 'none';
          if (!breakdownMap.has(key)) {
            breakdownMap.set(key, {
              taxId: key,
              label: calc.tax ? (calc.tax.shortLabel || calc.tax.name) : 'Impuesto',
              formula: calc.formula,
              rate: calc.taxRate,
              base: 0,
              amount: 0
            });
          }
          const entry = breakdownMap.get(key);
          entry.base = UQ.round2(entry.base + calc.base);
          entry.amount = UQ.round2(entry.amount + calc.taxAmount);
        }
        return calc;
      });

      subtotal = UQ.round2(subtotal);
      taxTotal = UQ.round2(taxTotal);

      const manualEnabled = !!(quote && quote.manualAdjustmentEnabled);
      const manualAdjustment = manualEnabled ? UQ.round2(UQ.parseNum(quote.manualAdjustment, 0)) : 0;
      const grandTotal = UQ.round2(subtotal + taxTotal + manualAdjustment);

      return {
        lines,
        subtotal,
        taxTotal,
        breakdown: Array.from(breakdownMap.values()),
        manualEnabled,
        manualAdjustment,
        manualAdjustmentLabel: (quote && quote.manualAdjustmentLabel) || 'Ajuste manual',
        grandTotal
      };
    }
  };
})(window);
