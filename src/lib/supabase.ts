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
}
