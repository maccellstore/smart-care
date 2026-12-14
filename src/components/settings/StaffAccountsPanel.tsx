import React, { useEffect, useState } from 'react';
import { Users, Clock, ShieldCheck, Loader2, Mail, Phone, UserX } from 'lucide-react';
import { supabase, StaffProfile, StaffRole } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const ROLE_OPTIONS: { value: StaffRole; label: string }[] = [
  { value: 'admin', label: 'Admin (full access)' },
  { value: 'manager', label: 'Manager' },
  { value: 'receptionist', label: 'Receptionist / Front desk' },
  { value: 'technician', label: 'Technician' },
  { value: 'pending', label: 'Pending (no access)' },
  { value: 'disabled', label: 'Disabled (blocked)' },
];

const roleBadge = (role: StaffRole) => {
  const map: Record<string, string> = {
    admin: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
    manager: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
    receptionist: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
    technician: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    pending: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
    disabled: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  };
  return map[role] || map.pending;
};

export const StaffAccountsPanel: React.FC = () => {
  const { profile } = useAuth();
  const { addToast, ensureStaffMember } = useApp();
  const [list, setList] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const isAdmin = profile?.role === 'admin';

  const load = async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: true });
    if (error) addToast(`Could not load staff: ${error.message}`, 'error');
    setList((data as StaffProfile[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel('profiles-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => load())
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeRole = async (p: StaffProfile, role: StaffRole) => {
    if (p.id === profile?.id && role !== 'admin') {
      addToast('You cannot remove your own admin access.', 'warning');
      return;
    }
    setSavingId(p.id);
    const { error } = await supabase.from('profiles').update({ role }).eq('id', p.id);
    setSavingId(null);
    if (error) return addToast(`Could not update role: ${error.message}`, 'error');

    // Keep the technician / staff directory in step so jobs can be assigned to this person
    if (['technician', 'receptionist', 'manager', 'admin'].includes(role)) {
      ensureStaffMember({ email: p.email, name: p.full_name || p.email.split('@')[0], phone: p.phone || '', role: role as any });
    }
    addToast(`${p.full_name || p.email} is now ${role}.`, 'success');
  };

  const pending = list.filter((p) => p.role === 'pending');

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-600" /> Staff login accounts
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Staff create their own account with email + password on the login page. Approve them here and choose what they can see.
          </p>
        </div>
        {pending.length > 0 && (
          <span className="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-orange-100 text-orange-700 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {pending.length} waiting
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading staff…</div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {list.map((p) => (
            <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.full_name || p.email}</span>
                  {p.id === profile?.id && <span className="text-[10px] text-slate-400">(you)</span>}
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${roleBadge(p.role)}`}>{p.role}</span>
                </div>
                <div className="flex flex-wrap gap-x-4 text-[11px] text-slate-500 mt-0.5">
                  <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{p.email}</span>
                  {p.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{p.phone}</span>}
                </div>
              </div>
              {isAdmin ? (
                <div className="flex items-center gap-2">
                  {p.role === 'pending' && (
                    <button
                      onClick={() => changeRole(p, 'technician')}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  <select
                    value={p.role}
                    disabled={savingId === p.id}
                    onChange={(e) => changeRole(p, e.target.value as StaffRole)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    {ROLE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          ))}
          {list.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
              <UserX className="w-5 h-5" /> No staff accounts yet.
            </div>
          )}
        </div>
      )}
      {!isAdmin && <p className="text-[11px] text-slate-500">Only the admin can change staff roles.</p>}
    </div>
  );
};
