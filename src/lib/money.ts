import type { PaymentMode } from '../types';

export const PAYMENT_MODES: { value: PaymentMode; label: string; ml: string; color: string }[] = [
  { value: 'cash', label: 'Cash', ml: 'ക്യാഷ്', color: '#16A34A' },
  { value: 'gpay', label: 'GPay', ml: 'ജിപേ', color: '#2563EB' },
  { value: 'upi', label: 'PhonePe / Other UPI', ml: 'മറ്റ് UPI', color: '#7C3AED' },
  { value: 'bank_transfer', label: 'Bank Transfer', ml: 'ബാങ്ക് ട്രാൻസ്ഫർ', color: '#0D9488' },
  { value: 'card', label: 'Card', ml: 'കാർഡ്', color: '#EA580C' },
];

export const modeLabel = (m?: string) =>
  PAYMENT_MODES.find((p) => p.value === m)?.label ||
  (m === 'net_banking' ? 'Bank Transfer' : m === 'credit' ? 'Credit (unpaid)' : m || '—');

export const modeColor = (m?: string) => PAYMENT_MODES.find((p) => p.value === m)?.color || '#64748B';

export const inr = (n: number) => '₹' + Math.round(n || 0).toLocaleString('en-IN');

/** Local date / time strings (India), not UTC. */
export const localDate = (d = new Date()) => {
  const l = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return l.toISOString().slice(0, 10);
};
export const localTime = (d = new Date()) => {
  const l = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return l.toISOString().slice(11, 16);
};

export const monthKey = (date: string) => date.slice(0, 7); // YYYY-MM
export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' });
};
