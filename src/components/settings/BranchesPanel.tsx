import React, { useState } from 'react';
import { Store, Plus, Save, Building2, Loader2 } from 'lucide-react';
import { supabase, Branch } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const input = 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs';

const BranchRow: React.FC<{ b: Branch; canEdit: boolean; onSaved: () => void }> = ({ b, canEdit, onSaved }) => {
  const { addToast } = useApp();
  const [name, setName] = useState(b.name);
  const [code, setCode] = useState(b.code);
  const [address, setAddress] = useState(b.address || '');
  const [phone, setPhone] = useState(b.phone || '');
  const [busy, setBusy] = useState(false);
  const dirty = name !== b.name || code !== b.code || address !== (b.address || '') || phone !== (b.phone || '');

  const save = async () => {
    setBusy(true);
    const { error } = await supabase
      .from('branches')
      .update({ name: name.trim(), code: code.trim().toUpperCase().slice(0, 4) || 'SC', address: address.trim() || null, phone: phone.trim() || null })
      .eq('id', b.id);
    setBusy(false);
    if (error) return addToast(`Could not save branch: ${error.message}`, 'error');
    addToast('Branch saved', 'success');
    onSaved();
  };

  return (
    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
      <div className="flex items-center gap-2">
        <Store className="w-4 h-4 text-blue-600" />
        {b.is_main && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">MAIN</span>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input className={`${input} sm:col-span-2`} disabled={!canEdit} value={name} onChange={(e) => setName(e.target.value)} placeholder="Branch name" />
        <input className={input} disabled={!canEdit} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Job code (e.g. MS)" title="Short code used in job numbers, e.g. MS-2026-101" />
        <input className={input} disabled={!canEdit} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Branch phone" />
        <input className={`${input} sm:col-span-3`} disabled={!canEdit} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Branch address (printed on job card / bill)" />
        {canEdit && (
          <button disabled={!dirty || busy} onClick={save} className="rounded-xl bg-blue-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1 py-2">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
          </button>
        )}
      </div>
    </div>
  );
};

/** Company + branch management. Company admin manages their branches; super admin can also add companies. */
export const BranchesPanel: React.FC = () => {
  const { scope, orgs, branches, isSuper, isOrgAdmin, reloadOrgData } = useAuth();
  const { addToast } = useApp();
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [busy, setBusy] = useState(false);
  if (!scope) return null;

  const org = orgs.find((o) => o.id === scope.orgId);
  const orgBranches = branches.filter((b) => b.org_id === scope.orgId);

  const addBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const code = (newCode.trim() || newName.trim().slice(0, 2)).toUpperCase().slice(0, 4);
    if (orgBranches.some((b) => b.code.toUpperCase() === code)) return addToast(`Job code ${code} is already used by another branch`, 'error');
    setBusy(true);
    const { error } = await supabase.from('branches').insert({ org_id: scope.orgId, name: newName.trim(), code, is_main: false });
    setBusy(false);
    if (error) return addToast(`Could not add branch: ${error.message}`, 'error');
    setNewName('');
    setNewCode('');
    addToast('Sub-branch added', 'success');
    reloadOrgData();
  };

  const addCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrg.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.from('orgs').insert({ name: newOrg.trim() }).select('id').single();
    if (!error && data) {
      await supabase.from('branches').insert({ org_id: data.id, name: `${newOrg.trim()} (Main)`, code: newOrg.trim().slice(0, 2).toUpperCase(), is_main: true });
    }
    setBusy(false);
    if (error) return addToast(`Could not add company: ${error.message}`, 'error');
    setNewOrg('');
    addToast('Company added with a main branch', 'success');
    reloadOrgData();
  };

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-4">
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Building2 className="w-4 h-4 text-blue-600" /> {org?.name || 'Company'} — branches
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Each branch has its own jobs, customers, bills and stock. Staff only see their own branch. The company admin sees all branches.
          {isSuper && ' Use the switcher at the top to open another company.'}
        </p>
      </div>

      <div className="space-y-2">
        {orgBranches.map((b) => (
          <BranchRow key={`${b.id}-${b.name}-${b.code}-${b.address}-${b.phone}`} b={b} canEdit={isOrgAdmin} onSaved={reloadOrgData} />
        ))}
      </div>

      {isOrgAdmin && (
        <form onSubmit={addBranch} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <input className={input} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New sub-branch name" />
          <input className={`${input} sm:w-32`} value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="Code (e.g. PR)" />
          <button disabled={busy || !newName.trim()} className="px-4 py-2 rounded-xl bg-emerald-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add branch
          </button>
        </form>
      )}

      {isSuper && (
        <form onSubmit={addCompany} className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <input className={input} value={newOrg} onChange={(e) => setNewOrg(e.target.value)} placeholder="New company name (super admin only)" />
          <button disabled={busy || !newOrg.trim()} className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add company
          </button>
        </form>
      )}
    </div>
  );
};
