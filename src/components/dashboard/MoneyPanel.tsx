import React, { useMemo, useState } from 'react';
import { Wallet, ShoppingCart, Receipt, TrendingUp, TrendingDown, ArrowUpRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { summarize, periodPresets } from '../../lib/analytics';
import { inr, modeLabel, modeColor, PAYMENT_MODES, localDate } from '../../lib/money';

/** Dashboard block: today / this month sales, money in by method, purchases, recent transactions. */
export const MoneyPanel: React.FC = () => {
  const { invoices, payments, purchases, jobs, setActiveTab, currentRole } = useApp();
  const presets = useMemo(() => periodPresets(), []);
  const [which, setWhich] = useState<'today' | 'month'>('today');
  const s = summarize(presets[which], { invoices, payments, purchases, jobs });
  if (currentRole === 'technician') return null;

  const recent = [
    ...payments.map((p) => ({ id: 'p' + p.id, date: p.date, time: p.time || '', inFlow: true, amount: p.amount, mode: p.mode, title: p.customerName || 'Customer', sub: [p.jobNumber, p.invoiceNumber, p.kind].filter(Boolean).join(' · ') })),
    ...purchases.flatMap((pu) =>
      (pu.payments || []).map((pp, i) => ({ id: `u${pu.id}${i}`, date: pp.date, time: '', inFlow: false, amount: pp.amount, mode: pp.mode, title: pu.supplierName, sub: `${pu.purchaseNumber} · purchase` }))
    ),
  ]
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    .slice(0, 6);

  const total = s.collected || 1;

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2"><Wallet className="w-4 h-4 text-emerald-600" /> Sales & Purchases</h2>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full bg-slate-100 dark:bg-slate-800 p-0.5">
            {(['today', 'month'] as const).map((k) => (
              <button key={k} onClick={() => setWhich(k)} className={`px-3 py-1 rounded-full text-[11px] font-bold ${which === k ? 'bg-white dark:bg-slate-700 shadow text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                {k === 'today' ? 'Today' : 'This month'}
              </button>
            ))}
          </div>
          <button onClick={() => setActiveTab('reports')} className="text-[11px] font-bold text-blue-600 flex items-center gap-0.5">Full report <ArrowUpRight className="w-3 h-3" /></button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Sales billed', value: s.billed, sub: `${s.bills} bills`, icon: Receipt, cls: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' },
          { label: 'Money received', value: s.collected, sub: 'all methods', icon: Wallet, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
          { label: 'Purchases', value: s.purchased, sub: `${s.purchaseBills} bills · paid ${inr(s.paidOut)}`, icon: ShoppingCart, cls: 'text-orange-600 bg-orange-50 dark:bg-orange-950/40' },
          { label: 'Net cash (in − out)', value: s.netCash, sub: s.netCash >= 0 ? 'positive' : 'more paid out', icon: s.netCash >= 0 ? TrendingUp : TrendingDown, cls: s.netCash >= 0 ? 'text-purple-600 bg-purple-50 dark:bg-purple-950/40' : 'text-rose-600 bg-rose-50 dark:bg-rose-950/40' },
        ].map((k) => (
          <div key={k.label} className="p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${k.cls}`}><k.icon className="w-4 h-4" /></div>
            <div className="mt-2 text-lg font-black text-slate-900 dark:text-white">{inr(k.value)}</div>
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{k.label}</div>
            <div className="text-[10px] text-slate-400">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <div className="text-[11px] font-bold text-slate-500 mb-2">Money received by method</div>
          {s.collected === 0 ? (
            <p className="text-xs text-slate-400">No payments yet {which === 'today' ? 'today' : 'this month'}.</p>
          ) : (
            <>
              <div className="flex h-3 rounded-full overflow-hidden mb-3">
                {Object.entries(s.byMode).map(([m, v]) => <div key={m} style={{ width: `${(v / total) * 100}%`, backgroundColor: modeColor(m) }} title={`${modeLabel(m)} ${inr(v)}`} />)}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_MODES.map((m) => (
                  <div key={m.value} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: m.color }} />{m.label}</span>
                    <strong>{inr(s.byMode[m.value] || 0)}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
          {(s.customerDues > 0 || s.supplierDues > 0) && (
            <div className="mt-3 flex gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 font-bold">Customers owe {inr(s.customerDues)}</span>
              <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 font-bold">We owe suppliers {inr(s.supplierDues)}</span>
            </div>
          )}
        </div>

        <div>
          <div className="text-[11px] font-bold text-slate-500 mb-2">Latest transactions</div>
          {recent.length === 0 ? (
            <p className="text-xs text-slate-400">Nothing yet. Payments taken at job intake, billing and delivery, and purchases, will show here.</p>
          ) : (
            <div className="space-y-1.5">
              {recent.map((r) => (
                <div key={r.id} className="flex items-center gap-2.5 text-xs">
                  <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black ${r.inFlow ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40' : 'bg-orange-50 text-orange-600 dark:bg-orange-950/40'}`}>{r.inFlow ? '↓' : '↑'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{r.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">{r.date === localDate() ? 'Today' : r.date} {r.time} · {modeLabel(r.mode)} · {r.sub}</div>
                  </div>
                  <span className={`font-black ${r.inFlow ? 'text-emerald-600' : 'text-orange-600'}`}>{r.inFlow ? '+' : '−'}{inr(r.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
