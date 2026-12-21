import React, { useEffect, useState } from 'react';
import { Users, Clock, Loader2, Mail, Phone, UserX, UserPlus, Trash2, Crown } from 'lucide-react';
import { supabase, StaffProfile, StaffRole } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const ROLE_OPTIONS: { value: StaffRole; label: string }[] = [
  { value: 'admin', label: 'Admin (all branches)' },
  { value: 'manager', label: 'Branch manager' },
  { value: 'receptionist', label: 'Receptionist' },
  { value: 'technician', label: 'Technician' },
  { value: 'pending', label: 'Pending (no access)' },
  { value: 'disabled', label: 'Disabled (blocked)' },
];

const badge: Record<string, string> = {
  admin: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
  manager: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  receptionist: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
  technician: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  pending: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  disabled: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

const sel = 'px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold';

interface Invite { email: string; org_id: string; branch_id: string | null; role: string }

export const StaffAccountsPanel: React.FC = () => {
  const { profile, scope, branches, orgs, isSuper, isOrgAdmin } = useAuth();
  const { addToast, ensureStaffMember, removeStaffByEmail } = useApp();
  const [list, setList] = useState<StaffProfile[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<StaffRole>('technician');
  const [invBranch, setInvBranch] = useState<string>('');

  const orgId = scope?.orgId;
  const orgBranches = branches.filter((b) => b.org_id === orgId);
  const branchName = (id: string | null) => orgBranches.find((b) => b.id === id)?.name || '—';

  const load = async () => {
    if (!orgId) return;
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: true });
    if (error) addToast(`Could not load staff: ${error.message}`, 'error');
    // this company's staff, plus (for super admin) people who signed up without an invite
    setList(((data as StaffProfile[]) || []).filter((p) => p.org_id === orgId || (isSuper && !p.org_id)));
    if (isOrgAdmin) {
      const { data: inv } = await supabase.from('invites').select('*').eq('org_id', orgId).order('created_at');
      setInvites((inv as Invite[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`staff-admin-${orgId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invites' }, () => load())
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  useEffect(() => {
    if (!invBranch && orgBranches[0]) setInvBranch(orgBranches[0].id);
  }, [orgBranches, invBranch]);

  if (!scope) return null;

  const change = async (p: StaffProfile, role: StaffRole, branchId: string | null) => {
    if (p.id === profile?.id) return addToast('You cannot change your own access.', 'warning');
    setSavingId(p.id);
    const target = branchId || orgBranches.find((b) => b.is_main)?.id || null;
    const { error } = await supabase.rpc('set_staff_access', { p_user: p.id, p_role: role, p_org: orgId, p_branch: target });
    setSavingId(null);
    if (error) return addToast(`Could not update: ${error.message}`, 'error');
    if (['technician', 'receptionist', 'manager', 'admin'].includes(role)) {
      ensureStaffMember({ email: p.email, name: p.full_name || p.email.split('@')[0], phone: p.phone || '', role: role as any, branchId: target, reactivate: true });
    } else if (role === 'disabled') {
      removeStaffByEmail(p.email);
    }
    addToast(`${p.full_name || p.email}: ${role} · ${branchName(target)}`, 'success');
  };

  /** Remove a staff member: block their login and take them off the staff list (old job cards keep their name) */
  const removeStaff = async (p: StaffProfile) => {
    if (p.id === profile?.id) return addToast('You cannot remove yourself.', 'warning');
    const who = p.full_name || p.email;
    if (!window.confirm(`Remove ${who}?\n\nTheir login will be blocked and they will be taken off the staff list. Old job cards keep their name. You can give access again later by changing their role here.`)) return;
    setSavingId(p.id);
    const { error } = await supabase.rpc('set_staff_access', { p_user: p.id, p_role: 'disabled', p_org: orgId, p_branch: p.branch_id || null });
    setSavingId(null);
    if (error) return addToast(`Could not remove: ${error.message}`, 'error');
    if (!removeStaffByEmail(p.email)) addToast(`${who} has been removed and their login is blocked.`, 'success');
    load();
  };

  const addInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = invEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return addToast('Enter a valid email', 'error');
    const { error } = await supabase
      .from('invites')
      .upsert({ email, org_id: orgId, branch_id: invRole === 'admin' ? null : invBranch || null, role: invRole, created_by: profile?.id });
    if (error) return addToast(`Could not add: ${error.message}`, 'error');
    setInvEmail('');
    addToast(`${email} can now sign up and will open ${invRole === 'admin' ? 'all branches' : branchName(invBranch)} as ${invRole}.`, 'success');
    load();
  };

  const removeInvite = async (email: string) => {
    const { error } = await supabase.from('invites').delete().eq('email', email);
    if (error) return addToast(error.message, 'error');
    load();
  };

  const unassigned = list.filter((p) => !p.org_id);
  const staff = list.filter((p) => p.org_id === orgId);

  const Row: React.FC<{ p: StaffProfile }> = ({ p }) => {
    const [role, setRole] = useState<StaffRole>(p.role);
    const [branch, setBranch] = useState<string>(p.branch_id || orgBranches.find((b) => b.is_main)?.id || '');
    const dirty = role !== p.role || (branch || null) !== (p.branch_id || null) || !p.org_id;
    const editable = isOrgAdmin && p.id !== profile?.id && !(p.is_super_admin && !isSuper);
    return (
      <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.full_name || p.email}</span>
            {p.id === profile?.id && <span className="text-[10px] text-slate-400">(you)</span>}
            {p.is_super_admin && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1"><Crown className="w-3 h-3" />SUPER ADMIN</span>}
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${badge[p.role] || badge.pending}`}>{p.role}</span>
            {p.org_id && p.role !== 'admin' && <span className="text-[10px] text-slate-500">· {branchName(p.branch_id)}</span>}
          </div>
          <div className="flex flex-wrap gap-x-4 text-[11px] text-slate-500 mt-0.5">
            <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{p.email}</span>
            {p.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{p.phone}</span>}
          </div>
        </div>
        {editable && (
          <div className="flex items-center gap-2 flex-wrap">
            <select className={sel} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {role !== 'admin' && (
              <select className={sel} value={branch} onChange={(e) => setBranch(e.target.value)}>
                {orgBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}
            <button
              disabled={!dirty || savingId === p.id}
              onClick={() => change(p, role, role === 'admin' ? null : branch)}
              className="px-3 py-2 rounded-xl bg-emerald-600 disabled:opacity-40 text-white text-xs font-bold"
            >
              {savingId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : p.org_id ? 'Save' : 'Approve'}
            </button>
            {p.role !== 'disabled' && p.org_id && (
              <button
                disabled={savingId === p.id}
                onClick={() => removeStaff(p)}
                title="Remove this staff member"
                className="flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40 text-xs font-bold"
              >
                <UserX className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const orgName = orgs.find((o) => o.id === orgId)?.name || 'this company';

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-5">
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-purple-600" /> {orgName} — staff logins
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Add a staff email below with their branch and role. When they create an account with that email on the login page, they go straight into the right branch.
        </p>
      </div>

      {isOrgAdmin && (
        <form onSubmit={addInvite} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            value={invEmail}
            onChange={(e) => setInvEmail(e.target.value)}
            placeholder="staff@gmail.com"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
          <select className={sel} value={invRole} onChange={(e) => setInvRole(e.target.value as StaffRole)}>
            {ROLE_OPTIONS.filter((o) => !['pending', 'disabled'].includes(o.value)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {invRole !== 'admin' && (
            <select className={sel} value={invBranch} onChange={(e) => setInvBranch(e.target.value)}>
              {orgBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
          <button className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold flex items-center justify-center gap-1">
            <UserPlus className="w-3.5 h-3.5" /> Add staff
          </button>
        </form>
      )}

      {invites.length > 0 && (
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1"><Clock className="w-3 h-3" /> Waiting to sign up</div>
          {invites.map((i) => (
            <div key={i.email} className="flex items-center justify-between py-1.5 text-xs">
              <span className="truncate">{i.email} · <span className="font-semibold">{i.role}</span>{i.role !== 'admin' && ` · ${branchName(i.branch_id)}`}</span>
              <button onClick={() => removeInvite(i.email)} className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Remove">
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              </button>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading staff…</div>
      ) : (
        <>
          {isSuper && unassigned.length > 0 && (
            <div className="p-3 rounded-2xl border border-orange-200 dark:border-orange-900 bg-orange-50/50 dark:bg-orange-950/20">
              <div className="text-[10px] font-bold uppercase tracking-wider text-orange-600 mb-1">Signed up without an invite — choose role & branch to approve into {orgName}</div>
              <div className="divide-y divide-orange-100 dark:divide-orange-900/40">{unassigned.map((p) => <Row key={p.id} p={p} />)}</div>
            </div>
          )}
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {staff.map((p) => <Row key={`${p.id}-${p.role}-${p.branch_id}`} p={p} />)}
            {staff.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2"><UserX className="w-5 h-5" /> No staff accounts yet.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
