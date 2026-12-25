import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, Scope } from './supabase';

/**
 * Cloud-backed replacement for useState<T[]>.
 * Every change made through the setter is diffed and written to the shared `records` table,
 * and changes made on other devices arrive instantly through Supabase Realtime.
 */

type Order = 'newest-first' | 'oldest-first';
type Listener = (evt: { type: 'upsert' | 'delete'; id: string; data?: any; created_at?: string; org_id?: string; branch_id?: string | null }) => void;

let errorHandler: (msg: string) => void = (m) => console.error(m);
export const setCloudErrorHandler = (fn: (msg: string) => void) => { errorHandler = fn; };

// ---- one shared realtime channel, dispatched per collection ----
const listeners = new Map<string, Set<Listener>>();
let channel: RealtimeChannel | null = null;
const recentLocalWrites = new Map<string, number>(); // `${collection}:${id}` -> time

const ensureChannel = () => {
  if (channel) return;
  channel = supabase
    .channel('records-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, (payload: any) => {
      const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
      if (!row?.collection || !row?.id) return;
      const key = `${row.collection}:${row.id}`;
      const t = recentLocalWrites.get(key);
      if (t && Date.now() - t < 4000) return; // our own echo
      const set = listeners.get(row.collection);
      if (!set) return;
      set.forEach((fn) =>
        payload.eventType === 'DELETE'
          ? fn({ type: 'delete', id: row.id, org_id: row.org_id, branch_id: row.branch_id })
          : fn({ type: 'upsert', id: row.id, data: row.data, created_at: row.created_at, org_id: row.org_id, branch_id: row.branch_id })
      );
    })
    .subscribe();
};

export const resetCloudChannel = async () => {
  if (channel) {
    await supabase.removeChannel(channel);
    channel = null;
  }
};

const fetchAll = async (collection: string, order: Order, scope: Scope) => {
  const out: any[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    let q = supabase
      .from('records')
      .select('id,data,created_at,branch_id')
      .eq('collection', collection)
      .eq('org_id', scope.orgId);
    if (scope.branchId) q = q.eq('branch_id', scope.branchId);
    const { data, error } = await q
      .order('created_at', { ascending: order === 'oldest-first' })
      .range(from, from + page - 1);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < page) break;
  }
  return out;
};

const writeDiff = async <T extends { id: string }>(
  collection: string,
  prev: T[],
  next: T[],
  order: Order,
  scope: Scope,
  branchOf: Map<string, string | null>
) => {
  const prevMap = new Map(prev.map((x) => [x.id, x]));
  const nextIds = new Set(next.map((x) => x.id));
  const base = Date.now();
  const upserts: any[] = [];
  next.forEach((item, idx) => {
    const old = prevMap.get(item.id);
    if (old === item) return;
    if (old && JSON.stringify(old) === JSON.stringify(item)) return;
    const branch = (item as any).branchId || branchOf.get(item.id) || scope.writeBranchId;
    branchOf.set(item.id, branch);
    const row: any = { collection, id: item.id, data: item, org_id: scope.orgId, branch_id: branch };
    if (!old) {
      // keep the on-screen order for newly added items (also for bulk imports)
      const offset = order === 'newest-first' ? -idx : idx;
      row.created_at = new Date(base + offset).toISOString();
    }
    upserts.push(row);
  });
  const deletes = prev.filter((x) => !nextIds.has(x.id)).map((x) => x.id);

  const now = Date.now();
  [...upserts.map((u) => u.id), ...deletes].forEach((id) => recentLocalWrites.set(`${collection}:${id}`, now));

  try {
    // existing rows keep their created_at: upsert new rows and changed rows separately
    const fresh = upserts.filter((u) => u.created_at);
    const changed = upserts.filter((u) => !u.created_at);
    for (let i = 0; i < fresh.length; i += 500) {
      const { error } = await supabase.from('records').upsert(fresh.slice(i, i + 500), { onConflict: 'collection,id' });
      if (error) throw error;
    }
    for (let i = 0; i < changed.length; i += 500) {
      const { error } = await supabase.from('records').upsert(changed.slice(i, i + 500), { onConflict: 'collection,id' });
      if (error) throw error;
    }
    for (let i = 0; i < deletes.length; i += 200) {
      const { error } = await supabase.from('records').delete().eq('collection', collection).in('id', deletes.slice(i, i + 200));
      if (error) throw error;
    }
  } catch (e: any) {
    errorHandler(`Cloud save failed (${collection}): ${e?.message || e}. Check your internet connection.`);
  }
};

export function useCloudCollection<T extends { id: string }>(
  collection: string,
  scope: Scope | null,
  order: Order = 'newest-first'
) {
  const [items, setItemsState] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<T[]>([]);
  const scopeRef = useRef<Scope | null>(scope);
  scopeRef.current = scope;
  const branchOf = useRef(new Map<string, string | null>());
  const enabled = !!scope;
  const scopeKey = scope ? `${scope.orgId}:${scope.branchId || 'all'}` : '';

  useEffect(() => {
    branchOf.current = new Map();
    if (!enabled || !scope) {
      ref.current = [];
      setItemsState([]);
      setLoaded(false);
      return;
    }
    let cancelled = false;
    ensureChannel();

    const listener: Listener = (evt) => {
      const sc = scopeRef.current;
      if (!sc || evt.org_id !== sc.orgId) return;
      const inScope = !sc.branchId || evt.branch_id === sc.branchId;
      const cur = ref.current;
      if (evt.type === 'upsert' && !inScope) {
        // moved to another branch: drop it from this view
        if (!cur.some((x) => x.id === evt.id)) return;
        evt = { type: 'delete', id: evt.id };
      }
      if (evt.type === 'upsert') branchOf.current.set(evt.id, evt.branch_id ?? null);
      let next: T[];
      if (evt.type === 'delete') {
        next = cur.filter((x) => x.id !== evt.id);
      } else if (cur.some((x) => x.id === evt.id)) {
        next = cur.map((x) => (x.id === evt.id ? (evt.data as T) : x));
      } else {
        next = order === 'newest-first' ? [evt.data as T, ...cur] : [...cur, evt.data as T];
      }
      ref.current = next;
      setItemsState(next);
    };
    if (!listeners.has(collection)) listeners.set(collection, new Set());
    listeners.get(collection)!.add(listener);

    setLoaded(false);
    fetchAll(collection, order, scope)
      .then((rows) => {
        if (cancelled) return;
        rows.forEach((r: any) => branchOf.current.set(r.id, r.branch_id));
        const list = rows.map((r: any) => r.data) as T[];
        ref.current = list;
        setItemsState(list);
        setLoaded(true);
      })
      .catch((e) => {
        // stays "not loaded", so an empty list is never mistaken for the shop's real data (e.g. in a backup)
        if (!cancelled) errorHandler(`Could not load ${collection}: ${e?.message || e}`);
      });

    return () => {
      cancelled = true;
      listeners.get(collection)?.delete(listener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, scopeKey, order]);

  const setItems = useCallback(
    (update: T[] | ((prev: T[]) => T[])) => {
      const prev = ref.current;
      const next = typeof update === 'function' ? (update as (p: T[]) => T[])(prev) : update;
      if (next === prev) return;
      ref.current = next;
      setItemsState(next);
      const sc = scopeRef.current;
      if (sc) void writeDiff(collection, prev, next, order, sc, branchOf.current);
    },
    [collection, order]
  );

  return [items, setItems, loaded] as const;
}

/** A single shared settings object (business profile etc.) stored in the `settings` table. */
export function useCloudSetting<T>(key: string, fallback: T, orgId: string | null, canWrite: boolean) {
  const [value, setValueState] = useState<T>(fallback);
  const ref = useRef<T>(fallback);
  const enabled = !!orgId;

  useEffect(() => {
    ref.current = fallback;
    setValueState(fallback);
    if (!enabled) return;
    let cancelled = false;
    supabase
      .from('settings')
      .select('value')
      .eq('key', key)
      .eq('org_id', orgId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        const merged = (typeof fallback === 'object' && fallback !== null && !Array.isArray(fallback))
          ? ({ ...(fallback as any), ...(data.value as any) } as T)
          : (data.value as T);
        ref.current = merged;
        setValueState(merged);
      });
    const ch = supabase
      .channel(`settings-${key}-${orgId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings', filter: `key=eq.${key}` }, (p: any) => {
        if (p.new?.value && p.new?.org_id === orgId) {
          const merged = { ...(fallback as any), ...p.new.value } as T;
          ref.current = merged;
          setValueState(merged);
        }
      })
      .subscribe();
    return () => {
      cancelled = true;
      void supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, orgId]);

  const setValue = useCallback(
    (update: T | ((prev: T) => T)) => {
      const next = typeof update === 'function' ? (update as (p: T) => T)(ref.current) : update;
      ref.current = next;
      setValueState(next);
      if (!canWrite || !orgId) return;
      supabase
        .from('settings')
        .upsert({ org_id: orgId, key, value: next as any, updated_at: new Date().toISOString() }, { onConflict: 'org_id,key' })
        .then(({ error }) => {
          if (error) errorHandler(`Could not save settings: ${error.message}`);
        });
    },
    [key, canWrite, orgId]
  );

  return [value, setValue] as const;
}
