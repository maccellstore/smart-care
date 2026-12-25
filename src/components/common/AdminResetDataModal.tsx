import React, { useState } from 'react';
import { X, ShieldAlert, Lock, Loader2, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

interface AdminResetDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'demo' | 'wipe';
}

/**
 * Wiping live shop data is protected three ways:
 *  1. only a real admin account can open it,
 *  2. the admin must re-enter their own login password (checked by the server),
 *  3. the admin must type DELETE.
 * A full backup file is downloaded first, and every deleted row is also kept in the
 * cloud recycle bin (records_trash) so it can be restored.
 */
export const AdminResetDataModal: React.FC<AdminResetDataModalProps> = ({ isOpen, onClose }) => {
  const { adminResetAllData, exportDatabaseJSON, jobs, customers, invoices, appointments, spareParts, isRealAdmin, currentBranch } = useApp();
  const { profile, scope, orgs } = useAuth();
  const where = scope?.branchId ? currentBranch?.name : `ALL branches of ${orgs.find((o) => o.id === scope?.orgId)?.name || 'this company'}`;
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [wipeInventory, setWipeInventory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isRealAdmin || !profile) return setError('Only the shop admin can reset data.');
    if (typed.trim() !== 'DELETE') return setError('Type DELETE (in capital letters) to confirm.');
    if (!password) return setError('Enter your login password.');

    setBusy(true);
    // Re-check the admin's real password with the server
    const { error: authErr } = await supabase.auth.signInWithPassword({ email: profile.email, password });
    if (authErr) {
      setBusy(false);
      return setError('Wrong password. Data was NOT deleted.');
    }
    // safety copy downloaded to this device first; without it nothing is deleted
    if (!exportDatabaseJSON()) {
      setBusy(false);
      return setError('The backup file could not be made. Data was NOT deleted.');
    }
    const ok = adminResetAllData('wipe', undefined, { wipeInventory });
    setBusy(false);
    if (ok) {
      setPassword('');
      setTyped('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-rose-300 dark:border-rose-900 overflow-hidden">
        <div className="p-5 bg-rose-950 text-white relative">
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20">
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-rose-600"><ShieldAlert className="w-6 h-6" /></div>
            <div>
              <h3 className="text-base font-black">Delete all shop data</h3>
              <p className="text-xs text-rose-200/80">Password protected · Admin only</p>
            </div>
          </div>
        </div>

        {!isRealAdmin ? (
          <div className="p-6 text-sm text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <Lock className="w-4 h-4" /> Only the shop admin can use this.
          </div>
        ) : (
          <form onSubmit={run} className="p-6 space-y-4 text-xs">
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 space-y-1">
              <p className="font-bold">This removes data of <u>{where}</u> for all staff:</p>
              <p>{jobs.length} jobs · {customers.length} customers · {invoices.length} invoices · {appointments.length} appointments{wipeInventory ? ` · ${spareParts.length} stock items` : ''}</p>
              <p className="flex items-center gap-1 text-rose-700/80 dark:text-rose-300/80">
                <Download className="w-3 h-3" /> A backup file downloads first, and deleted data stays in the recycle bin for recovery.
              </p>
            </div>

            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={wipeInventory} onChange={(e) => setWipeInventory(e.target.checked)} />
              Also delete spare parts stock
            </label>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Your login password ({profile?.email})</label>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Type <span className="font-mono text-rose-600">DELETE</span> to confirm</label>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 font-mono"
              />
            </div>

            {error && <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 font-semibold">{error}</div>}

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold">Cancel</button>
              <button
                type="submit"
                disabled={busy || typed.trim() !== 'DELETE' || !password}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold flex items-center justify-center gap-1.5"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Delete everything
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
