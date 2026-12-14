import { createClient } from '@supabase/supabase-js';

// Publishable (public) values — safe to ship in the browser. Access is enforced by Row Level Security.
const SUPABASE_URL =
  (import.meta as any).env?.VITE_SUPABASE_URL || 'https://ftzkfuheuzcpdtrffjku.supabase.co';
const SUPABASE_KEY =
  (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_-USjxwj67hkb43tPBZ-Yjg_Lv6VmQGB';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export type StaffRole = 'admin' | 'manager' | 'technician' | 'receptionist' | 'pending' | 'disabled';

export interface StaffProfile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: StaffRole;
  created_at: string;
  org_id: string | null;
  branch_id: string | null;
  is_super_admin: boolean;
}

export interface Org { id: string; name: string }
export interface Branch {
  id: string;
  org_id: string;
  name: string;
  code: string;
  is_main: boolean;
  address: string | null;
  phone: string | null;
}

/** What the screen is currently showing: one company, and one branch or all branches (null). */
export interface Scope {
  orgId: string;
  branchId: string | null;
  /** branch used for new records when "All branches" is selected */
  writeBranchId: string;
}
