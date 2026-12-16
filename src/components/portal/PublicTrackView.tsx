import React, { useState } from 'react';
import { Search, Wrench, Loader2, CheckCircle2, Circle, Star, ExternalLink, MessageCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const STEPS: { key: string; label: string; ml: string }[] = [
  { key: 'received', label: 'Received', ml: 'സ്വീകരിച്ചു' },
  { key: 'diagnosing', label: 'Diagnosing', ml: 'പരിശോധിക്കുന്നു' },
  { key: 'waiting_parts', label: 'Waiting for parts', ml: 'പാർട്സ് കാത്തിരിക്കുന്നു' },
  { key: 'in_repair', label: 'In repair', ml: 'റിപ്പയർ നടക്കുന്നു' },
  { key: 'testing', label: 'Testing', ml: 'ടെസ്റ്റിംഗ്' },
  { key: 'ready', label: 'Ready for pickup', ml: 'കൊണ്ടുപോകാൻ റെഡി' },
  { key: 'delivered', label: 'Delivered', ml: 'ഡെലിവർ ചെയ്തു' },
];

interface Tracked {
  jobNumber: string;
  deviceBrand: string;
  deviceModel: string;
  status: string;
  receivedDate: string;
  dueDate?: string;
  customerName?: string;
  estimatedCost?: number;
  shopName?: string;
  shopPhone?: string;
  shopAddress?: string;
  branchName?: string;
  googleReviewUrl?: string | null;
  feedback?: { rating: number; comment?: string; date?: string; reply?: string | null; repliedAt?: string | null } | null;
}

const LABELS = ['', 'Very bad · വളരെ മോശം', 'Bad · മോശം', 'Okay · കുഴപ്പമില്ല', 'Good · നല്ലത്', 'Excellent · അടിപൊളി'];

const ReviewBox: React.FC<{ result: Tracked; jobNumber: string; last4: string; onDone: () => void }> = ({ result, jobNumber, last4, onDone }) => {
  const fb = result.feedback;
  const [editing, setEditing] = useState(!fb);
  const [rating, setRating] = useState(fb?.rating || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(fb?.comment || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [googleUrl, setGoogleUrl] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return setErr('Please tap the stars · സ്റ്റാർ തിരഞ്ഞെടുക്കുക');
    setBusy(true);
    setErr('');
    const { data, error } = await supabase.rpc('submit_feedback', { p_job_number: jobNumber, p_phone_last4: last4, p_rating: rating, p_comment: comment });
    setBusy(false);
    const d = data as any;
    if (error || !d?.ok) {
      setErr(d?.error === 'not_finished' ? 'You can review once your repair is ready.' : d?.error === 'already_replied' ? 'The shop has already replied to your review.' : 'Could not send. Please try again.');
      return;
    }
    setGoogleUrl(d.googleReviewUrl || null);
    setEditing(false);
    onDone();
  };

  const googleBtn = (url: string) => (
    <a href={url} target="_blank" rel="noreferrer" onClick={() => void supabase.rpc('mark_google_review_click', { p_job_number: jobNumber, p_phone_last4: last4 })}
      className="mt-3 w-full py-3 rounded-xl bg-white border-2 border-blue-600 text-blue-700 text-sm font-bold flex items-center justify-center gap-2">
      <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> Also review us on Google <ExternalLink className="w-3.5 h-3.5" />
    </a>
  );

  if (!editing && fb) {
    return (
      <div className="mt-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <p className="text-xs font-bold text-slate-500 mb-1">Your review · നിങ്ങളുടെ അഭിപ്രായം</p>
        <div className="flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-5 h-5 ${n <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />)}</div>
        {fb.comment && <p className="mt-2 text-sm text-slate-700">"{fb.comment}"</p>}
        {fb.reply ? (
          <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-100">
            <p className="text-[11px] font-bold text-blue-700 flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> Reply from {result.shopName || 'the shop'}</p>
            <p className="mt-1 text-sm text-slate-800 whitespace-pre-line">{fb.reply}</p>
          </div>
        ) : (
          <>
            <p className="mt-3 text-xs text-emerald-600 font-semibold">Thank you! നന്ദി 🙏</p>
            <button onClick={() => setEditing(true)} className="mt-1 text-xs text-blue-600 font-semibold">Edit review</button>
          </>
        )}
        {(googleUrl || (fb.rating >= 4 && result.googleReviewUrl)) && googleBtn((googleUrl || result.googleReviewUrl)!)}
      </div>
    );
  }

  return (
    <form id="review" onSubmit={submit} className="mt-5 bg-white rounded-2xl border-2 border-amber-300 p-5 shadow-sm">
      <p className="text-sm font-black text-slate-900">How was our service?</p>
      <p className="text-xs text-slate-500">ഞങ്ങളുടെ സർവീസ് എങ്ങനെ ഉണ്ടായിരുന്നു?</p>
      <div className="flex justify-center gap-1.5 my-3" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} aria-label={`${n} stars`}>
            <Star className={`w-9 h-9 transition ${n <= (hover || rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
          </button>
        ))}
      </div>
      {(hover || rating) > 0 && <p className="text-center text-xs font-semibold text-amber-700 -mt-1 mb-2">{LABELS[hover || rating]}</p>}
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3}
        placeholder="Tell us more (optional) · കൂടുതൽ എഴുതാം"
        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-amber-400" />
      <button disabled={busy} className="mt-3 w-full py-3 rounded-xl bg-amber-500 text-white text-sm font-bold flex items-center justify-center gap-2">
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Submit review
      </button>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
    </form>
  );
};

export const PublicTrackView: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const [jobNumber, setJobNumber] = useState(params.get('job') || '');
  const [last4, setLast4] = useState((params.get('p') || '').replace(/\D/g, '').slice(-4));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Tracked | null>(null);
  const [notFound, setNotFound] = useState(false);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setNotFound(false);
    setResult(null);
    const { data, error } = await supabase.rpc('track_job', { p_job_number: jobNumber, p_phone_last4: last4.trim() });
    setBusy(false);
    if (error || !data) setNotFound(true);
    else {
      setResult(data as Tracked);
      if (params.get('review')) setTimeout(() => document.getElementById('review')?.scrollIntoView({ behavior: 'smooth' }), 300);
    }
  };

  React.useEffect(() => {
    if (jobNumber && last4.length === 4) void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const idx = result ? STEPS.findIndex((s) => s.key === result.status) : -1;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center">
            <Wrench className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">Repair Status</h1>
            <p className="text-xs text-slate-500">റിപ്പയർ സ്റ്റാറ്റസ് അറിയാം</p>
          </div>
        </div>

        <form onSubmit={search} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
          <input
            required
            value={jobNumber}
            onChange={(e) => setJobNumber(e.target.value)}
            placeholder="Job number (e.g. SC-2026-101)"
            className="w-full px-3 py-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            required
            inputMode="numeric"
            maxLength={4}
            pattern="[0-9]{4}"
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
            placeholder="Last 4 digits of your phone number"
            className="w-full px-3 py-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button disabled={busy} className="w-full py-3 rounded-xl bg-blue-600 text-white text-sm font-bold flex items-center justify-center gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Check status
          </button>
          {notFound && <p className="text-xs text-red-600">No repair found. Please check the job number and phone digits.</p>}
        </form>

        {result && (
          <div className="mt-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            {result.shopName && <p className="text-xs font-bold text-blue-700">{result.shopName}{result.branchName && !result.branchName.includes(result.shopName) ? ` · ${result.branchName}` : ''}</p>}
            <p className="text-xs text-slate-500">{result.jobNumber}</p>
            <h2 className="text-base font-bold text-slate-900">{result.deviceBrand} {result.deviceModel}</h2>
            {result.customerName && <p className="text-xs text-slate-500 mt-0.5">Hi {result.customerName}</p>}
            {result.status === 'cancelled' ? (
              <p className="mt-4 text-sm font-semibold text-red-600">This job was cancelled. Please contact the shop.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {STEPS.map((s, i) => (
                  <li key={s.key} className="flex items-center gap-3">
                    {i <= idx ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5 text-slate-300" />}
                    <span className={`text-sm ${i === idx ? 'font-bold text-slate-900' : i < idx ? 'text-slate-600' : 'text-slate-400'}`}>
                      {s.label} <span className="text-xs text-slate-400">· {s.ml}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {(result.shopPhone || result.shopAddress) && (
              <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                {result.shopPhone && <a href={`tel:${result.shopPhone}`} className="block font-semibold text-blue-700">📞 {result.shopPhone}</a>}
                {result.shopAddress && <p>📍 {result.shopAddress}</p>}
              </div>
            )}
            {result.dueDate && result.status !== 'delivered' && (
              <p className="mt-4 text-xs text-slate-500">Expected: {result.dueDate}</p>
            )}
          </div>
        )}

        {result && (result.status === 'ready' || result.status === 'delivered') && (
          <ReviewBox key={JSON.stringify(result.feedback || null)} result={result} jobNumber={result.jobNumber} last4={last4} onDone={() => void search()} />
        )}
      </div>
    </div>
  );
};
