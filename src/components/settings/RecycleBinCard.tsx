import React, { useEffect, useState } from 'react';
import { ArchiveRestore, Loader2, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

interface Row { collection: string; items: number; last_deleted: string }

const LABELS: Record<string, string> = {
  jobs: 'Jobs', customers: 'Customers', invoices: 'Invoices', appointments: 'Appointments',
  spare_parts: 'Spare parts', tech_ledger: 'Technician spares', feedbacks: 'Feedback',
  call_logs: 'Call logs', activity_logs: 'Activity log', users: 'Staff directory',
};

/** Shows what was deleted in the last 30 days and lets the admin bring it back. */
export const RecycleBinCard: React.FC = () => {
  const { addToast, isRealAdmin } = useApp();
  const { scope } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);
  const [window, setWindow] = useState('1');

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.rpc('trash_summary', { p_org: scope?.orgId });
    setRows((data as Row[]) || []);
    setLoading(false);
  };
  useEffect(() => { if (isRealAdmin) load(); }, [isRealAdmin]);

  if (!isRealAdmin) return null;

  const restore = async () => {
    const hours = Number(window) * 24;
    const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();
    setRestoring(true);
    const { data, error } = await supabase.rpc('restore_deleted', { p_since: since, p_org: scope?.orgId });
    setRestoring(false);
    if (error) return addToast(`Restore failed: ${error.message}`, 'error');
    addToast(`${data || 0} deleted records restored.`, 'success');
    load();
  };

  const total = rows.reduce((s, r) => s + Number(r.items), 0);

  return (
    <div className="p-5 rounded-2xl border border-emerald-300 dark:border-emerald-900 bg-white dark:bg-slate-900/90 flex flex-col justify-between space-y-4 shadow-xs">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600"><ArchiveRestore className="w-4 h-4" /></div>
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Recycle bin (30 days)</h4>
              <span className="text-[10px] text-emerald-600 font-semibold">Bring back deleted data</span>
            </div>
          </div>
          <button onClick={load} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="Refresh">
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
          </button>
        </div>
        {loading ? (
          <p className="text-[11px] text-slate-500 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Checking…</p>
        ) : total === 0 ? (
          <p className="text-[11px] text-slate-500">Nothing deleted in the last 30 days.</p>
        ) : (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {rows.map((r) => (
              <li key={r.collection}>
                {LABELS[r.collection] || r.collection}: <strong>{r.items}</strong>
                <span className="text-slate-400"> · last {new Date(r.last_deleted).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex gap-2">
        <select value={window} onChange={(e) => setWindow(e.target.value)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs">
          <option value="1">Deleted in last 24 hours</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
        <button
          type="button"
          disabled={restoring || total === 0}
          onClick={restore}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold"
        >
          {restoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArchiveRestore className="w-4 h-4" />} Restore
        </button>
      </div>
    </div>
  );
};
