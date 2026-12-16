import React from 'react';
import { Banknote, Smartphone, QrCode, Landmark, CreditCard } from 'lucide-react';
import { PAYMENT_MODES } from '../../lib/money';
import type { PaymentMode } from '../../types';

const ICONS: Record<string, React.ElementType> = {
  cash: Banknote, gpay: Smartphone, upi: QrCode, bank_transfer: Landmark, card: CreditCard,
};

/** Tap-to-choose payment method: Cash, GPay, other UPI, Bank Transfer, Card. */
export const PaymentModePicker: React.FC<{ value: PaymentMode; onChange: (m: PaymentMode) => void; label?: string }> = ({ value, onChange, label = 'Payment method' }) => (
  <div>
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">{label}</label>
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
      {PAYMENT_MODES.map((m) => {
        const Icon = ICONS[m.value] || Banknote;
        const active = value === m.value || (m.value === 'bank_transfer' && value === 'net_banking');
        return (
          <button
            key={m.value}
            type="button"
            onClick={() => onChange(m.value)}
            className={`flex flex-col items-center gap-0.5 px-1.5 py-2 rounded-xl border text-[11px] font-bold transition ${
              active ? 'text-white shadow-sm' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900'
            }`}
            style={active ? { backgroundColor: m.color, borderColor: m.color } : undefined}
          >
            <Icon className="w-4 h-4" />
            <span className="leading-tight text-center">{m.value === 'upi' ? 'Other UPI' : m.label}</span>
          </button>
        );
      })}
    </div>
  </div>
);
