import React, { useMemo, useState } from 'react';
import { ShoppingCart, Plus, Trash2, X, Search, Truck, Wallet, AlertCircle, PackagePlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentModePicker } from '../common/PaymentModePicker';
import { inr, localDate, modeLabel, monthKey, monthLabel } from '../../lib/money';
import type { PaymentMode, Purchase, PurchaseItem } from '../../types';

const CATS: { value: Purchase['category']; label: string }[] = [
  { value: 'spares', label: 'Spare parts' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'tools', label: 'Tools / equipment' },
  { value: 'other', label: 'Other expense' },
];

const input = 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500';

const NewPurchaseModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { spareParts, purchases, addPurchase, addToast } = useApp();
  const [date, setDate] = useState(localDate());
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [category, setCategory] = useState<Purchase['category']>('spares');
  const [items, setItems] = useState<(PurchaseItem & { key: string })[]>([{ key: 'r0', name: '', qty: 1, unitCost: 0, addToStock: true }]);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [paid, setPaid] = useState<string>('');
  const [notes, setNotes] = useState('');

  const suppliers = useMemo(() => Array.from(new Set([...purchases.map((p) => p.supplierName), ...spareParts.map((p) => p.supplierName)].filter(Boolean))).sort(), [purchases, spareParts]);
  const total = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
  const stockable = category === 'spares' || category === 'accessories';

  const setItem = (key: string, patch: Partial<PurchaseItem>) => setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const onName = (key: string, name: string) => {
    const match = spareParts.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
    setItem(key, { name, partId: match?.id, unitCost: match && !items.find((i) => i.key === key)?.unitCost ? match.purchasePrice : items.find((i) => i.key === key)?.unitCost || 0 });
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = items.filter((it) => it.name.trim() && Number(it.qty) > 0);
    if (!supplierName.trim()) return addToast('Enter the supplier name', 'error');
    if (clean.length === 0) return addToast('Add at least one item', 'error');
    const paidAmount = paid === '' ? total : Number(paid) || 0;
    addPurchase({
      date,
      supplierName: supplierName.trim(),
      supplierPhone: supplierPhone.trim() || undefined,
      billNumber: billNumber.trim() || undefined,
      category,
      items: clean.map(({ key, ...it }) => ({
        ...it,
        name: it.name.trim(),
        qty: Number(it.qty),
        unitCost: Number(it.unitCost) || 0,
        addToStock: stockable && !it.partId ? it.addToStock : false,
      })),
      paidAmount,
      paymentMode,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 overflow-y-auto">
      <form onSubmit={save} className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl my-6 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2"><ShoppingCart className="w-5 h-5 text-orange-500" /> New purchase</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"><X className="w-4 h-4" /></button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Supplier *</label>
            <input list="supplier-list" className={input} value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder="e.g. Kerala Mobile Spares, Kochi" />
            <datalist id="supplier-list">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Supplier phone</label>
            <input className={input} value={supplierPhone} onChange={(e) => setSupplierPhone(e.target.value)} placeholder="optional" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Date</label>
            <input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Supplier bill no.</label>
            <input className={input} value={billNumber} onChange={(e) => setBillNumber(e.target.value)} placeholder="optional" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Type</label>
            <div className="flex flex-wrap gap-1.5">
              {CATS.map((c) => (
                <button key={c.value} type="button" onClick={() => setCategory(c.value)} className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${category === c.value ? 'bg-orange-500 border-orange-500 text-white' : 'border-slate-200 dark:border-slate-700'}`}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">Items</div>
          <datalist id="part-list">{spareParts.map((p) => <option key={p.id} value={p.name}>{`Stock: ${p.quantity}`}</option>)}</datalist>
          {items.map((it) => (
            <div key={it.key} className="p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex gap-2">
                <input list={stockable ? 'part-list' : undefined} className={`${input} flex-1`} value={it.name} onChange={(e) => onName(it.key, e.target.value)} placeholder={stockable ? 'Part name (pick from stock or type new)' : 'What was bought / paid for'} />
                <button type="button" onClick={() => setItems((p) => (p.length > 1 ? p.filter((x) => x.key !== it.key) : p))} className="px-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"><Trash2 className="w-4 h-4" /></button>
              </div>
              <div className="grid grid-cols-3 gap-2 items-center">
                <input type="number" min="1" className={input} value={it.qty} onChange={(e) => setItem(it.key, { qty: Number(e.target.value) })} placeholder="Qty" />
                <input type="number" min="0" className={input} value={it.unitCost || ''} onChange={(e) => setItem(it.key, { unitCost: Number(e.target.value) })} placeholder="Unit cost ₹" />
                <div className="text-right text-xs font-bold">{inr((Number(it.qty) || 0) * (Number(it.unitCost) || 0))}</div>
              </div>
              {stockable && it.name.trim() && (
                it.partId ? (
                  <p className="text-[11px] text-emerald-600 font-semibold">✓ In stock list — quantity will go up by {it.qty || 0}</p>
                ) : (
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <input type="checkbox" checked={!!it.addToStock} onChange={(e) => setItem(it.key, { addToStock: e.target.checked })} />
                    New item — add to spare parts stock
                  </label>
                )
              )}
            </div>
          ))}
          <button type="button" onClick={() => setItems((p) => [...p, { key: 'r' + Date.now(), name: '', qty: 1, unitCost: 0, addToStock: true }])} className="flex items-center gap-1 text-xs font-bold text-blue-600">
            <Plus className="w-3.5 h-3.5" /> Add another item
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900 space-y-3">
          <div className="flex justify-between text-sm font-black"><span>Total</span><span>{inr(total)}</span></div>
          <PaymentModePicker value={paymentMode} onChange={setPaymentMode} label="Paid to supplier by" />
          <div className="grid grid-cols-2 gap-2 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">Amount paid now</label>
              <input type="number" min="0" className={input} value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={`${Math.round(total)} (full)`} />
            </div>
            <div className="text-xs text-right">
              Balance to supplier: <strong className="text-rose-600">{inr(Math.max(0, total - (paid === '' ? total : Number(paid) || 0)))}</strong>
            </div>
          </div>
        </div>

        <textarea rows={2} className={input} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" />

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Cancel</button>
          <button className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold">Save purchase</button>
        </div>
      </form>
    </div>
  );
};

const PayDueModal: React.FC<{ purchase: Purchase; onClose: () => void }> = ({ purchase, onClose }) => {
  const { payPurchaseDue } = useApp();
  const [amount, setAmount] = useState(String(purchase.balanceDue));
  const [mode, setMode] = useState<PaymentMode>('cash');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
        <h3 className="text-sm font-black">Pay supplier — {purchase.supplierName}</h3>
        <p className="text-xs text-slate-500">{purchase.purchaseNumber} · Due {inr(purchase.balanceDue)}</p>
        <input type="number" className={input} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <PaymentModePicker value={mode} onChange={setMode} />
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">Cancel</button>
          <button onClick={() => { payPurchaseDue(purchase.id, Number(amount) || 0, mode); onClose(); }} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save payment</button>
        </div>
      </div>
    </div>
  );
};

/** Purchases: spare parts and shop expenses, with supplier dues. */
export const PurchasesView: React.FC = () => {
  const { purchases, currentRole } = useApp();
  const [showNew, setShowNew] = useState(false);
  const [payFor, setPayFor] = useState<Purchase | null>(null);
  const [month, setMonth] = useState(monthKey(localDate()));
  const [q, setQ] = useState('');

  const months = useMemo(() => Array.from(new Set([monthKey(localDate()), ...purchases.map((p) => monthKey(p.date))])).sort().reverse(), [purchases]);
  const list = purchases.filter((p) => (month === 'all' || monthKey(p.date) === month) && (!q || `${p.supplierName} ${p.purchaseNumber} ${p.billNumber || ''} ${p.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q.toLowerCase())));
  const total = list.reduce((s, p) => s + p.total, 0);
  const paid = list.reduce((s, p) => s + p.paidAmount, 0);
  const allDue = purchases.reduce((s, p) => s + p.balanceDue, 0);
  const canAdd = currentRole !== 'technician';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2"><ShoppingCart className="w-6 h-6 text-orange-500" /> Purchases</h1>
          <p className="text-xs text-slate-500">Spare parts bought, supplier payments and shop expenses</p>
        </div>
        {canAdd && (
          <button onClick={() => setShowNew(true)} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow">
            <PackagePlus className="w-4 h-4" /> New purchase
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: month === 'all' ? 'Total purchases' : `Purchases · ${monthLabel(month)}`, value: inr(total), icon: ShoppingCart, cls: 'text-orange-600' },
          { label: 'Paid to suppliers', value: inr(paid), icon: Wallet, cls: 'text-emerald-600' },
          { label: 'Supplier balance (all time)', value: inr(allDue), icon: AlertCircle, cls: 'text-rose-600' },
          { label: 'Bills', value: String(list.length), icon: Truck, cls: 'text-blue-600' },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <k.icon className={`w-4 h-4 ${k.cls}`} />
            <div className="mt-2 text-lg font-black text-slate-900 dark:text-white">{k.value}</div>
            <div className="text-[11px] text-slate-500">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold">
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          <option value="all">All time</option>
        </select>
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplier, item, bill no…" className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {list.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-500">
            <ShoppingCart className="w-8 h-8 mx-auto mb-2 opacity-40" />
            No purchases {month === 'all' ? 'yet' : `in ${monthLabel(month)}`}. Tap "New purchase" when you buy spares.
          </div>
        ) : (
          list.map((p) => (
            <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{p.supplierName}</span>
                  <span className="text-[10px] font-mono text-slate-400">{p.purchaseNumber}{p.billNumber ? ` · Bill ${p.billNumber}` : ''}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300">{CATS.find((c) => c.value === p.category)?.label}</span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">{p.date} · {p.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</p>
                <p className="text-[10px] text-slate-400">Paid by {modeLabel(p.paymentMode)} · Entered by {p.createdBy}</p>
              </div>
              <div className="text-right">
                <div className="text-sm font-black">{inr(p.total)}</div>
                {p.balanceDue > 0 ? (
                  <button onClick={() => setPayFor(p)} className="mt-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-[11px] font-bold">Due {inr(p.balanceDue)} · Pay</button>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-600">Paid</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {showNew && <NewPurchaseModal onClose={() => setShowNew(false)} />}
      {payFor && <PayDueModal purchase={payFor} onClose={() => setPayFor(null)} />}
    </div>
  );
};
