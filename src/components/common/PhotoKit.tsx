import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, X } from 'lucide-react';
import { usePhotoUrl, uploadPhoto, isStockPhoto } from '../../lib/photos';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

/** Shows a stored photo (private, signed link) or a normal image link. */
export const StoredImage: React.FC<{ src?: string | null; alt?: string; className?: string; onClick?: () => void }> = ({ src, alt = '', className = '', onClick }) => {
  const url = usePhotoUrl(src);
  if (!url) return <div className={`${className} bg-slate-100 dark:bg-slate-800 animate-pulse`} />;
  return <img src={url} alt={alt} className={className} onClick={onClick} loading="lazy" />;
};

const COLORS = ['bg-blue-600', 'bg-purple-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 'bg-teal-600', 'bg-indigo-600'];

/** Staff photo, or coloured initials when no real photo has been added. */
export const Avatar: React.FC<{ name?: string; src?: string | null; className?: string }> = ({ name = '?', src, className = 'w-10 h-10 rounded-xl' }) => {
  const real = src && !isStockPhoto(src) ? src : null;
  const url = usePhotoUrl(real);
  if (real && url) return <img src={url} alt={name} className={`${className} object-cover`} />;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || '?';
  const color = COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];
  return (
    <div className={`${className} ${color} text-white font-black flex items-center justify-center select-none`} title={name}>
      <span className="text-[0.85em]">{initials}</span>
    </div>
  );
};

/**
 * "Take photo" + "Gallery" buttons. On a phone the camera opens directly.
 * Uploads to the company's private storage and returns the stored references.
 */
export const PhotoCapture: React.FC<{
  folder: string;
  onUploaded: (refs: string[]) => void;
  multiple?: boolean;
  compact?: boolean;
  label?: string;
}> = ({ folder, onUploaded, multiple = true, compact, label = 'Take photo' }) => {
  const { scope } = useAuth();
  const { addToast } = useApp();
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);

  const handle = async (files: FileList | null) => {
    if (!files?.length || !scope) return;
    const list = Array.from(files).slice(0, 10);
    setBusy(list.length);
    const refs: string[] = [];
    for (const f of list) {
      try {
        refs.push(await uploadPhoto(scope.orgId, folder, f));
      } catch (e: any) {
        addToast(`Photo upload failed: ${e?.message || e}`, 'error');
      }
      setBusy((n) => n - 1);
    }
    setBusy(0);
    if (refs.length) onUploaded(refs);
    if (cam.current) cam.current.value = '';
    if (gal.current) gal.current.value = '';
  };

  const btn = `flex items-center justify-center gap-1.5 rounded-xl font-bold transition disabled:opacity-50 ${compact ? 'px-2.5 py-2 text-[11px]' : 'px-3.5 py-2.5 text-xs'}`;
  return (
    <div className="flex gap-2">
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handle(e.target.files)} />
      <input ref={gal} type="file" accept="image/*" multiple={multiple} className="hidden" onChange={(e) => handle(e.target.files)} />
      <button type="button" disabled={busy > 0} onClick={() => cam.current?.click()} className={`${btn} bg-blue-600 hover:bg-blue-700 text-white`}>
        {busy > 0 ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        {busy > 0 ? `Uploading ${busy}…` : label}
      </button>
      <button type="button" disabled={busy > 0} onClick={() => gal.current?.click()} className={`${btn} border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800`}>
        <ImagePlus className="w-4 h-4" /> Gallery
      </button>
    </div>
  );
};

/** Full-screen photo viewer. */
export const PhotoViewer: React.FC<{ src: string | null; caption?: string; onClose: () => void }> = ({ src, caption, onClose }) => {
  if (!src) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-black/90 flex flex-col items-center justify-center p-4" onClick={onClose}>
      <button className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white" onClick={onClose}><X className="w-5 h-5" /></button>
      <StoredImage src={src} className="max-w-full max-h-[80vh] rounded-xl object-contain" />
      {caption && <p className="mt-3 text-sm text-white/80 text-center max-w-lg">{caption}</p>}
    </div>
  );
};
