import React, { useState } from 'react';
import { Building2, ChevronDown, Check, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/** Shows the current company / branch. Admins can switch; super admin can also switch company. */
export const BranchSwitcher: React.FC = () => {
  const { scope, setScope, orgs, branches, isSuper, canPickBranch } = useAuth();
  const [open, setOpen] = useState(false);
  if (!scope) return null;

  const org = orgs.find((o) => o.id === scope.orgId);
  const branch = branches.find((b) => b.id === scope.branchId);
  const label = branch ? branch.name : 'All branches';
  const visibleOrgs = isSuper ? orgs : orgs.filter((o) => o.id === scope.orgId);

  if (!canPickBranch) {
    return (
      <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 max-w-[180px]">
        <Store className="w-3.5 h-3.5 text-blue-600 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-800 dark:text-slate-100 max-w-[190px]"
        title="Switch branch"
      >
        <Store className="w-3.5 h-3.5 text-blue-600 shrink-0" />
        <span className="truncate">
          {isSuper && org ? `${org.name} · ` : ''}
          {label}
        </span>
        <ChevronDown className="w-3 h-3 shrink-0" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-64 max-h-[70vh] overflow-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 p-2 z-50">
            {visibleOrgs.map((o) => {
              const ob = branches.filter((b) => b.org_id === o.id);
              const item = (bid: string | null, name: string) => {
                const active = scope.orgId === o.id && scope.branchId === bid;
                return (
                  <button
                    key={`${o.id}-${bid || 'all'}`}
                    onClick={() => {
                      setOpen(false);
                      setScope(o.id, bid);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs ${
                      active ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold' : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate">{name}</span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              };
              return (
                <div key={o.id} className="mb-1">
                  <div className="px-2 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Building2 className="w-3 h-3" /> {o.name}
                  </div>
                  {item(null, 'All branches')}
                  {ob.map((b) => item(b.id, b.name))}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
