import type { Invoice, Job, Payment, Purchase, User } from '../types';
import { monthKey, localDate } from './money';

export interface Period { from: string; to: string; label: string } // inclusive YYYY-MM-DD

const inRange = (d: string | undefined, p: Period) => !!d && d.slice(0, 10) >= p.from && d.slice(0, 10) <= p.to;

export const periodPresets = (today = localDate()): Record<string, Period> => {
  const [y, m] = today.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDay = (yy: number, mm: number) => new Date(yy, mm, 0).getDate();
  const pm = m === 1 ? 12 : m - 1;
  const py = m === 1 ? y - 1 : y;
  const d7 = new Date(new Date(today).getTime() - 6 * 86400000).toISOString().slice(0, 10);
  return {
    today: { from: today, to: today, label: 'Today' },
    week: { from: d7, to: today, label: 'Last 7 days' },
    month: { from: `${y}-${pad(m)}-01`, to: today, label: 'This month' },
    last_month: { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${lastDay(py, pm)}`, label: 'Last month' },
    year: { from: `${y}-01-01`, to: today, label: `Year ${y}` },
    all: { from: '2000-01-01', to: '2999-12-31', label: 'All time' },
  };
};

export const summarize = (
  p: Period,
  d: { invoices: Invoice[]; payments: Payment[]; purchases: Purchase[]; jobs: Job[] }
) => {
  const inv = d.invoices.filter((i) => inRange(i.date, p));
  const pays = d.payments.filter((x) => inRange(x.date, p));
  const purch = d.purchases.filter((x) => inRange(x.date, p));
  const supplierPaid = d.purchases.flatMap((x) => (x.payments || []).filter((pp) => inRange(pp.date, p)));

  const byMode: Record<string, number> = {};
  pays.forEach((x) => (byMode[x.mode] = (byMode[x.mode] || 0) + x.amount));
  const outByMode: Record<string, number> = {};
  supplierPaid.forEach((x) => (outByMode[x.mode] = (outByMode[x.mode] || 0) + x.amount));

  const billed = inv.reduce((s, i) => s + (i.totalAmount || 0), 0);
  const collected = pays.reduce((s, x) => s + x.amount, 0);
  const purchased = purch.reduce((s, x) => s + x.total, 0);
  const paidOut = supplierPaid.reduce((s, x) => s + x.amount, 0);

  const jobsIn = d.jobs.filter((j) => inRange(j.receivedDate, p)).length;
  const delivered = d.jobs.filter((j) =>
    (j.statusHistory || []).some((h) => h.status === 'delivered' && inRange(h.changedAt, p))
  ).length;

  return {
    billed,
    collected,
    purchased,
    paidOut,
    netCash: collected - paidOut,
    grossProfit: billed - purchased,
    bills: inv.length,
    purchaseBills: purch.length,
    jobsIn,
    delivered,
    byMode,
    outByMode,
    customerDues: d.invoices.reduce((s, i) => s + (i.balanceDue || 0), 0),
    supplierDues: d.purchases.reduce((s, x) => s + (x.balanceDue || 0), 0),
  };
};

/** Last N months, oldest first: billed, collected, purchases, net cash. */
export const monthlySeries = (
  d: { invoices: Invoice[]; payments: Payment[]; purchases: Purchase[]; jobs: Job[] },
  months = 12,
  today = localDate()
) => {
  const [y, m] = today.split('-').map(Number);
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(y, m - 1 - i, 1);
    keys.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys.map((k) => {
    const billed = d.invoices.filter((i) => monthKey(i.date || '') === k).reduce((s, i) => s + i.totalAmount, 0);
    const collected = d.payments.filter((x) => monthKey(x.date) === k).reduce((s, x) => s + x.amount, 0);
    const purchased = d.purchases.filter((x) => monthKey(x.date) === k).reduce((s, x) => s + x.total, 0);
    const paidOut = d.purchases.flatMap((x) => x.payments || []).filter((x) => monthKey(x.date) === k).reduce((s, x) => s + x.amount, 0);
    const jobsIn = d.jobs.filter((j) => monthKey(j.receivedDate || '') === k).length;
    return { key: k, billed, collected, purchased, paidOut, net: collected - paidOut, profit: billed - purchased, jobsIn };
  });
};

export const categoryRevenue = (p: Period, invoices: Invoice[], jobs: Job[]) => {
  const map = new Map<string, number>();
  invoices.filter((i) => inRange(i.date, p)).forEach((i) => {
    const cat = jobs.find((j) => j.id === i.jobId)?.category || 'other';
    map.set(cat, (map.get(cat) || 0) + i.totalAmount);
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
};

export const technicianStats = (p: Period, jobs: Job[], users: User[]) =>
  users
    .filter((u) => u.role === 'technician')
    .map((t) => {
      const mine = jobs.filter((j) => j.assignedTechnicianId === t.id);
      const done = mine.filter((j) =>
        (j.statusHistory || []).some((h) => (h.status === 'ready' || h.status === 'delivered') && inRange(h.changedAt, p))
      );
      return {
        id: t.id,
        name: t.name,
        avatar: t.avatar,
        assigned: mine.filter((j) => inRange(j.receivedDate, p)).length,
        completed: done.length,
        open: mine.filter((j) => !['ready', 'delivered', 'cancelled'].includes(j.status)).length,
        value: done.reduce((s, j) => s + (j.finalCost || j.estimatedCost || 0), 0),
      };
    })
    .sort((a, b) => b.completed - a.completed);
