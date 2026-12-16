import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export const PHOTO_BUCKET = 'smartcare-photos';
const PREFIX = 'sb://';

/** Shrinks a phone camera photo (often 4–12 MB) to a sharp ~200–500 KB JPEG before upload. */
export const compressImage = async (file: File, maxSide = 1600, quality = 0.82): Promise<Blob> => {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
    return blob || file;
  } catch {
    return file; // format the browser cannot decode: upload as is
  }
};

const rid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Uploads a photo into the company's private folder and returns a stored reference ("sb://path").
 * folder examples: "jobs/<jobId>", "staff/<staffId>"
 */
export const uploadPhoto = async (orgId: string, folder: string, file: File): Promise<string> => {
  const blob = await compressImage(file);
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `${orgId}/${folder}/${rid()}.${ext}`;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, {
    contentType: blob.type || file.type || 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  return `${PREFIX}${path}`;
};

export const isStored = (url?: string | null) => !!url && url.startsWith(PREFIX);

// signed links are cached so the same photo is not re-requested on every screen
const cache = new Map<string, { url: string; exp: number }>();

export const resolvePhoto = async (ref: string): Promise<string> => {
  if (!isStored(ref)) return ref;
  const hit = cache.get(ref);
  if (hit && hit.exp > Date.now()) return hit.url;
  const path = ref.slice(PREFIX.length);
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60 * 6);
  if (error || !data) throw error || new Error('Photo not found');
  cache.set(ref, { url: data.signedUrl, exp: Date.now() + 5 * 60 * 60 * 1000 });
  return data.signedUrl;
};

/** React hook: turns a stored reference (or a normal link) into a viewable URL. */
export const usePhotoUrl = (ref?: string | null) => {
  const [url, setUrl] = useState<string | null>(ref && !isStored(ref) ? ref : null);
  useEffect(() => {
    let alive = true;
    if (!ref) return setUrl(null);
    if (!isStored(ref)) return setUrl(ref);
    resolvePhoto(ref)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(null));
    return () => {
      alive = false;
    };
  }, [ref]);
  return url;
};

/** Old demo data used stock photos; treat those as "no photo". */
export const isStockPhoto = (url?: string | null) => !!url && /images\.unsplash\.com/.test(url);
