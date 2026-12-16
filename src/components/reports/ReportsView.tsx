import React, { useMemo, useState } from 'react';
import {
  BarChart3, TrendingUp, TrendingDown, Wallet, ShoppingCart, Receipt, FileSpreadsheet, Wrench, PackageCheck, AlertCircle, CalendarRange,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { summarize, monthlySeries, periodPresets, categoryRevenue, technicianStats, Period } from '../../lib/analytics';
import { inr, modeLabel, modeColor, monthLabel, PAYMENT_MODES, localDate } from '../../lib/money';
import { labelFor } from '../../lib/catalog';
import { Avatar } from '../common/PhotoKit';

const Card: React.FC<{ title: string; children: React.ReactNode; right?: React.ReactNode; className?: string }> = ({ title, children, right, className = '' }) => (
  <div className={`p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 ${className}`}>
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      {right}
    </div>
    {children}
  </div>
);

const Bar: React.FC<{ value: number; max: number; color: string }> = ({ value, max, color }) => (
  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
    <div className="h-full rounded-full" style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%`, backgroundColor: color }} />
  </div>
);

export const ReportsView: React.FC = () => {
  const { jobs, invoices, payments, purchases, users, categoryOptions, businessProfile, currentBranch } = useApp();
  const { scope } = useAuth();
  const presets = useMemo(() => periodPresets(), []);
  const [key, setKey] = useState<string>('month');
  const [custom, setCustom] = useState<Period>({ from: presets.month.from, to: localDate(), label: 'Custom' });
  const period = key === 'custom' ? custom : presets[key];

  const data = { invoices, payments, purchases, jobs };
  const s = summarize(period, data);
  const series = monthlySeries(data, 12);
  const cats = categoryRevenue(period, invoices, jobs);
  const techs = technicianStats(period, jobs, users);
  const maxMonth = Math.max(1, ...series.map((x) => Math.max(x.billed, x.collected, x.purchased)));
  const modeMax = Math.max(1, ...Object.values(s.byMode));
  const catMax = Math.max(1, ...cats.map((c) => c[1]));
  const where = scope?.branchId ? currentBranch?.name : `${businessProfile.name} · all branches`;

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      [`${businessProfile.name} — Sales & Purchase Report`],
      ['Branch', where || ''],
      ['Period', `${period.from} to ${period.to}`],
      ['Generated', new Date().toLocaleString('en-IN')],
      [],
      ['SUMMARY'],
      ['Sales billed', s.billed], ['Money received', s.collected], ['Purchases', s.purchased], ['Paid to suppliers', s.paidOut],
      ['Net cash (received - paid out)', s.netCash], ['Gross profit (billed - purchases)', s.grossProfit],
      ['Customer dues (all time)', s.customerDues], ['Supplier dues (all time)', s.supplierDues],
      [],
      ['MONEY RECEIVED BY METHOD'],
      ...Object.entries(s.byMode).map(([m, v]) => [modeLabel(m), v]),
      [],
      ['MONTHLY (last 12 months)'],
      ['Month', 'Sales billed', 'Received', 'Purchases', 'Paid to suppliers', 'Net cash', 'Gross profit', 'Jobs in'],
      ...series.map((x) => [monthLabel(x.key), x.billed, x.collected, x.purchased, x.paidOut, x.net, x.profit, x.jobsIn]),
      [],
      ['PAYMENTS RECEIVED IN PERIOD'],
      ['Date', 'Time', 'Customer', 'Job', 'Invoice', 'Type', 'Method', 'Amount', 'Received by'],
      ...payments.filter((p) => p.date >= period.from && p.date <= period.to).map((p) => [p.date, p.time, p.customerName, p.jobNumber || '', p.invoiceNumber || '', p.kind, modeLabel(p.mode), p.amount, p.receivedBy]),
      [],
      ['PURCHASES IN PERIOD'],
      ['Date', 'No.', 'Supplier', 'Items', 'Total', 'Paid', 'Due', 'Method'],
      ...purchases.filter((p) => p.date >= period.from && p.date <= period.to).map((p) => [p.date, p.purchaseNumber, p.supplierName, p.items.map((i) => `${i.name} x${i.qty}`).join('; '), p.total, p.paidAmount, p.balanceDue, modeLabel(p.paymentMode)]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `report-${period.from}-to-${period.to}.csv`;
    a.click();
  };

  const kpis = [
    { label: 'Sales billed', value: s.billed, icon: Receipt, cls: 'from-blue-600 to-indigo-600', sub: `${s.bills} bills` },
    { label: 'Money received', value: s.collected, icon: Wallet, cls: 'from-emerald-600 to-teal-600', sub: 'Cash + GPay + UPI + Transfer' },
    { label: 'Purchases', value: s.purchased, icon: ShoppingCart, cls: 'from-orange-500 to-amber-500', sub: `${s.purchaseBills} purchase bills` },
    { label: s.grossProfit >= 0 ? 'Gross profit' : 'Gross loss', value: s.grossProfit, icon: s.grossProfit >= 0 ? TrendingUp : TrendingDown, cls: s.grossProfit >= 0 ? 'from-purple-600 to-fuchsia-600' : 'from-rose-600 to-red-600', sub: 'Sales billed − purchases' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2"><BarChart3 className="w-6 h-6 text-rose-500" /> Reports & Analysis</h1>
          <p className="text-xs text-slate-500">{where} · {period.label === 'Custom' ? `${period.from} → ${period.to}` : period.label}</p>
        </div>
        <button onClick={exportCsv} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
          <FileSpreadsheet className="w-4 h-4" /> Download Excel (CSV)
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 items-center">
        {Object.entries(presets).map(([k, v]) => (
          <button key={k} onClick={() => setKey(k)} className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${key === k ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
            {v.label}
          </button>
        ))}
        <button onClick={() => setKey('custom')} className={`px-3 py-1.5 rounded-full text-[11px] font-bold border flex items-center gap-1 ${key === 'custom' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent' : 'border-slate-200 dark:border-slate-700'}`}>
          <CalendarRange className="w-3 h-3" /> Custom
        </button>
        {key === 'custom' && (
          <span className="flex items-center gap-1 text-xs">
            <input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1" />
            →
            <input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1" />
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className={`p-4 rounded-3xl text-white bg-gradient-to-br ${k.cls} shadow-sm`}>
            <k.icon className="w-5 h-5 opacity-90" />
            <div className="mt-3 text-xl sm:text-2xl font-black">{inr(k.value)}</div>
            <div className="text-[11px] font-semibold opacity-90">{k.label}</div>
            <div className="text-[10px] opacity-75">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Net cash (in − out)', value: inr(s.netCash), cls: s.netCash >= 0 ? 'text-emerald-600' : 'text-rose-600' },
          { label: 'Paid to suppliers', value: inr(s.paidOut), cls: 'text-orange-600' },
          { label: 'Customers still owe', value: inr(s.customerDues), cls: 'text-rose-600' },
          { label: 'We owe suppliers', value: inr(s.supplierDues), cls: 'text-amber-600' },
          { label: 'Jobs received', value: String(s.jobsIn), cls: 'text-blue-600' },
          { label: 'Delivered', value: String(s.delivered), cls: 'text-emerald-600' },
        ].map((k) => (
          <div key={k.label} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className={`text-base font-black ${k.cls}`}>{k.value}</div>
            <div className="text-[11px] text-slate-500">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Money received by method" className="lg:col-span-1">
          {Object.keys(s.byMode).length === 0 ? (
            <p className="text-xs text-slate-500">No payments in this period.</p>
          ) : (
            <div className="space-y-3">
              {PAYMENT_MODES.filter((m) => s.byMode[m.value]).concat(
                Object.keys(s.byMode).filter((k) => !PAYMENT_MODES.some((m) => m.value === k)).map((k) => ({ value: k as any, label: modeLabel(k), ml: '', color: modeColor(k) }))
              ).map((m) => (
                <div key={m.value}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold">{m.label}</span>
                    <span className="font-bold">{inr(s.byMode[m.value])} <span className="text-slate-400 font-normal">({Math.round((s.byMode[m.value] / (s.collected || 1)) * 100)}%)</span></span>
                  </div>
                  <Bar value={s.byMode[m.value]} max={modeMax} color={m.color} />
                </div>
              ))}
              {Object.keys(s.outByMode).length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                  Paid to suppliers: {Object.entries(s.outByMode).map(([m, v]) => `${modeLabel(m)} ${inr(v)}`).join(' · ')}
                </div>
              )}
            </div>
          )}
        </Card>

        <Card title="Monthly sales vs purchases (12 months)" className="lg:col-span-2" right={
          <div className="flex gap-3 text-[10px] font-semibold">
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />Billed</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />Received</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-orange-500 inline-block" />Purchases</span>
          </div>
        }>
          <div className="flex items-end gap-1.5 h-44 overflow-x-auto">
            {series.map((x) => (
              <div key={x.key} className="flex-1 min-w-[34px] flex flex-col items-center gap-1" title={`${monthLabel(x.key)}\nBilled ${inr(x.billed)}\nReceived ${inr(x.collected)}\nPurchases ${inr(x.purchased)}`}>
                <div className="flex items-end gap-[2px] h-36 w-full justify-center">
                  {[['bg-blue-600', x.billed], ['bg-emerald-500', x.collected], ['bg-orange-500', x.purchased]].map(([c, v], i) => (
                    <div key={i} className={`w-2.5 rounded-t ${c}`} style={{ height: `${((v as number) / maxMonth) * 100}%`, minHeight: (v as number) > 0 ? 3 : 0 }} />
                  ))}
                </div>
                <span className="text-[9px] text-slate-500 whitespace-nowrap">{monthLabel(x.key).replace(' 20', " '")}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Month-by-month analysis">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="py-2 pr-3">Month</th><th className="py-2 pr-3 text-right">Jobs in</th><th className="py-2 pr-3 text-right">Billed</th>
                <th className="py-2 pr-3 text-right">Received</th><th className="py-2 pr-3 text-right">Purchases</th><th className="py-2 pr-3 text-right">Net cash</th><th className="py-2 text-right">Gross profit</th>
              </tr>
            </thead>
            <tbody>
              {[...series].reverse().map((x, i, arr) => {
                const prev = arr[i + 1];
                const growth = prev && prev.billed > 0 ? Math.round(((x.billed - prev.billed) / prev.billed) * 100) : null;
                return (
                  <tr key={x.key} className="border-b border-slate-50 dark:border-slate-800/60">
                    <td className="py-2 pr-3 font-semibold">{monthLabel(x.key)}</td>
                    <td className="py-2 pr-3 text-right">{x.jobsIn}</td>
                    <td className="py-2 pr-3 text-right font-semibold">
                      {inr(x.billed)} {growth !== null && <span className={`text-[10px] ${growth >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{growth >= 0 ? '▲' : '▼'}{Math.abs(growth)}%</span>}
                    </td>
                    <td className="py-2 pr-3 text-right">{inr(x.collected)}</td>
                    <td className="py-2 pr-3 text-right text-orange-600">{inr(x.purchased)}</td>
                    <td className={`py-2 pr-3 text-right font-semibold ${x.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{inr(x.net)}</td>
                    <td className={`py-2 text-right font-bold ${x.profit >= 0 ? 'text-purple-600' : 'text-rose-600'}`}>{inr(x.profit)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Sales by service category">
          {cats.length === 0 ? <p className="text-xs text-slate-500">No bills in this period.</p> : (
            <div className="space-y-3">
              {cats.map(([c, v], i) => (
                <div key={c}>
                  <div className="flex justify-between text-xs mb-1"><span className="font-semibold">{labelFor(c, categoryOptions)}</span><span className="font-bold">{inr(v)}</span></div>
                  <Bar value={v} max={catMax} color={['#2563EB', '#7C3AED', '#14B8A6', '#F97316', '#EC4899', '#64748B'][i % 6]} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Technician performance">
          {techs.length === 0 ? <p className="text-xs text-slate-500">No technicians added yet.</p> : (
            <div className="space-y-2">
              {techs.map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <Avatar name={t.name} src={t.avatar} className="w-9 h-9 rounded-xl text-xs" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold truncate">{t.name}</div>
                    <div className="text-[10px] text-slate-500 flex gap-3">
                      <span className="flex items-center gap-0.5"><PackageCheck className="w-3 h-3" />{t.completed} done</span>
                      <span className="flex items-center gap-0.5"><Wrench className="w-3 h-3" />{t.open} open</span>
                    </div>
                  </div>
                  <div className="text-xs font-black">{inr(t.value)}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {(s.customerDues > 0 || s.supplierDues > 0) && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Customers still owe <strong>{inr(s.customerDues)}</strong> on bills, and the shop owes suppliers <strong>{inr(s.supplierDues)}</strong>.
            See Billing and Purchases to collect or pay.
          </span>
        </div>
      )}

      <p className="text-[10px] text-slate-400">
        Sales billed = invoices made in the period. Money received = every payment actually taken (advance, bill, delivery) by method. Gross profit = sales billed − purchases.
        Switch branch at the top to see one branch or all branches together.
      </p>
    </div>
  );
};
