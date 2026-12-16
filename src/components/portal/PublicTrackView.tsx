import React, { useState } from 'react';
import { Search, Wrench, Loader2, CheckCircle2, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const STEPS: { key: string; label: string; ml: string }[] = [
  { key: 'received', label: 'Received', ml: 'സ്വീകരിച്ചു' },
  { key: 'diagnosing', label: 'Diagnosing', ml: 'പരിശോധിക്കുന്നു' },
  { key: 'waiting_parts', label: 'Waiting for parts', ml: 'പാർട്സ് കാത്തിരിക്കുന്നു' },
  { key: 'in_repair', label: 'In repair', ml: 'റിപ്പയർ നടക്കുന്നു' },
  { key: 'testing', label: 'Testing', ml: 'ടെസ്റ്റിംഗ്' },
  { key: 'ready', label: 'Ready for pickup', ml: 'കൊണ്ടുപോകാൻ റെഡി' },
  { key: 'delivered', label: 'Delivered', ml: 'ഡെലിവർ ചെയ്തു' },
];

interface Tracked {
  jobNumber: string;
  deviceBrand: string;
  deviceModel: string;
  status: string;
  receivedDate: string;
  dueDate?: string;
  customerName?: string;
  estimatedCost?: number;
  shopName?: string;
  shopPhone?: string;
  shopAddress?: string;
  branchName?: string;
}

export const PublicTrackView: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const [jobNumber, setJobNumber] = useState(params.get('job') || '');
  const [last4, setLast4] = useState((params.get('p') || '').replace(/\D/g, '').slice(-4));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Tracked | null>(null);
  const [notFound, setNotFound] = useState(false);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setNotFound(false);
    setResult(null);
    const { data, error } = await supabase.rpc('track_job', { p_job_number: jobNumber, p_phone_last4: last4.trim() });
    setBusy(false);
    if (error || !data) setNotFound(true);
    else setResult(data as Tracked);
  };

  React.useEffect(() => {
    if (jobNumber && last4.length === 4) void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const idx = result ? STEPS.findIndex((s) => s.key === result.status) : -1;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center">
            <Wrench className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">Repair Status</h1>
            <p className="text-xs text-slate-500">റിപ്പയർ സ്റ്റാറ്റസ് അറിയാം</p>
          </div>
        </div>

        <form onSubmit={search} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
          <input
            required
            value={jobNumber}
            onChange={(e) => setJobNumber(e.target.value)}
            placeholder="Job number (e.g. SC-2026-101)"
            className="w-full px-3 py-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            required
            inputMode="numeric"
            maxLength={4}
            pattern="[0-9]{4}"
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
            placeholder="Last 4 digits of your phone number"
            className="w-full px-3 py-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button disabled={busy} className="w-full py-3 rounded-xl bg-blue-600 text-white text-sm font-bold flex items-center justify-center gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Check status
          </button>
          {notFound && <p className="text-xs text-red-600">No repair found. Please check the job number and phone digits.</p>}
        </form>

        {result && (
          <div className="mt-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            {result.shopName && <p className="text-xs font-bold text-blue-700">{result.shopName}{result.branchName && !result.branchName.includes(result.shopName) ? ` · ${result.branchName}` : ''}</p>}
            <p className="text-xs text-slate-500">{result.jobNumber}</p>
            <h2 className="text-base font-bold text-slate-900">{result.deviceBrand} {result.deviceModel}</h2>
            {result.customerName && <p className="text-xs text-slate-500 mt-0.5">Hi {result.customerName}</p>}
            {result.status === 'cancelled' ? (
              <p className="mt-4 text-sm font-semibold text-red-600">This job was cancelled. Please contact the shop.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {STEPS.map((s, i) => (
                  <li key={s.key} className="flex items-center gap-3">
                    {i <= idx ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5 text-slate-300" />}
                    <span className={`text-sm ${i === idx ? 'font-bold text-slate-900' : i < idx ? 'text-slate-600' : 'text-slate-400'}`}>
                      {s.label} <span className="text-xs text-slate-400">· {s.ml}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {(result.shopPhone || result.shopAddress) && (
              <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                {result.shopPhone && <a href={`tel:${result.shopPhone}`} className="block font-semibold text-blue-700">📞 {result.shopPhone}</a>}
                {result.shopAddress && <p>📍 {result.shopAddress}</p>}
              </div>
            )}
            {result.dueDate && result.status !== 'delivered' && (
              <p className="mt-4 text-xs text-slate-500">Expected: {result.dueDate}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
