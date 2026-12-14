import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, StaffProfile, Org, Branch, Scope } from '../lib/supabase';
import { resetCloudChannel } from '../lib/cloudSync';

interface AuthContextType {
  session: Session | null;
  profile: StaffProfile | null;
  loading: boolean;
  isRecovery: boolean;
  isSuper: boolean;
  isOrgAdmin: boolean;
  orgs: Org[];
  branches: Branch[]; // every branch this user may see
  scope: Scope | null;
  setScope: (orgId: string, branchId: string | null) => void;
  canPickBranch: boolean;
  reloadOrgData: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, fullName: string, phone: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<string | null>;
  updatePassword: (password: string) => Promise<string | null>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const scopeKey = (uid: string) => `sc_scope_${uid}`;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRecovery, setIsRecovery] = useState(false);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [rawScope, setRawScope] = useState<{ orgId: string; branchId: string | null } | null>(null);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null);
      return;
    }
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    setProfile((data as StaffProfile) || null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, s) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true);
      setSession(s);
      await loadProfile(s?.user.id);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  // React instantly when the admin changes this user's role / branch
  useEffect(() => {
    const uid = session?.user.id;
    if (!uid) return;
    const ch = supabase
      .channel(`my-profile-${uid}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` }, (p: any) => {
        setProfile(p.new as StaffProfile);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [session?.user.id]);

  const isSuper = !!profile?.is_super_admin;
  const isOrgAdmin = isSuper || profile?.role === 'admin';
  const approved = !!profile && ['admin', 'manager', 'technician', 'receptionist'].includes(profile.role) && (!!profile.org_id || isSuper);

  const reloadOrgData = useCallback(async () => {
    if (!approved) return;
    const [{ data: o }, { data: b }] = await Promise.all([
      supabase.from('orgs').select('id,name').order('created_at'),
      supabase.from('branches').select('*').order('is_main', { ascending: false }).order('created_at'),
    ]);
    setOrgs((o as Org[]) || []);
    setBranches((b as Branch[]) || []);
  }, [approved]);

  useEffect(() => {
    void reloadOrgData();
  }, [reloadOrgData, profile?.org_id, profile?.branch_id, profile?.role]);

  // keep branch list fresh when an admin adds / renames branches
  useEffect(() => {
    if (!approved) return;
    const ch = supabase
      .channel('branches-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, () => void reloadOrgData())
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [approved, reloadOrgData]);

  // choose a starting scope: last used (if still allowed) or the user's own branch
  useEffect(() => {
    if (!profile || !approved || branches.length === 0) return;
    let saved: { orgId: string; branchId: string | null } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(scopeKey(profile.id)) || 'null');
    } catch {
      saved = null;
    }
    const allowed = (s: { orgId: string; branchId: string | null } | null) => {
      if (!s) return false;
      if (!isSuper && s.orgId !== profile.org_id) return false;
      if (s.branchId === null) return isOrgAdmin;
      if (!isOrgAdmin && s.branchId !== profile.branch_id) return false;
      return branches.some((b) => b.id === s.branchId && b.org_id === s.orgId);
    };
    if (allowed(rawScope)) return;
    if (allowed(saved)) return setRawScope(saved);
    const orgId = profile.org_id || branches[0].org_id;
    setRawScope({ orgId, branchId: isOrgAdmin ? null : profile.branch_id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.org_id, profile?.branch_id, profile?.role, approved, branches, isSuper, isOrgAdmin]);

  const setScope = (orgId: string, branchId: string | null) => {
    if (!profile) return;
    if (!isSuper && orgId !== profile.org_id) return;
    if (!isOrgAdmin && branchId !== profile.branch_id) return;
    const next = { orgId, branchId };
    setRawScope(next);
    try {
      localStorage.setItem(scopeKey(profile.id), JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const scope: Scope | null = useMemo(() => {
    if (!rawScope) return null;
    const orgBranches = branches.filter((b) => b.org_id === rawScope.orgId);
    const main = orgBranches.find((b) => b.is_main) || orgBranches[0];
    if (!main) return null;
    return { orgId: rawScope.orgId, branchId: rawScope.branchId, writeBranchId: rawScope.branchId || main.id };
  }, [rawScope, branches]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? error.message : null;
  };

  const signUp = async (email: string, password: string, fullName: string, phone: string) => {
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
    });
    return error ? error.message : null;
  };

  const signOut = async () => {
    await resetCloudChannel();
    await supabase.auth.signOut();
    setProfile(null);
    setRawScope(null);
    setOrgs([]);
    setBranches([]);
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    return error ? error.message : null;
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) setIsRecovery(false);
    return error ? error.message : null;
  };

  const refreshProfile = async () => loadProfile(session?.user.id);

  return (
    <AuthContext.Provider
      value={{
        session, profile, loading, isRecovery, isSuper, isOrgAdmin, orgs, branches, scope, setScope,
        canPickBranch: isOrgAdmin, reloadOrgData,
        signIn, signUp, signOut, sendPasswordReset, updatePassword, refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
