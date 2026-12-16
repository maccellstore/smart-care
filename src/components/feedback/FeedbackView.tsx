import React, { useMemo, useState } from 'react';
import {
  Star, Sparkles, MessageSquare, Send, Loader2, Bot, Settings2, CheckCircle2, AlertCircle, ExternalLink, Copy, Megaphone, Pencil, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { openWhatsApp, buildReviewRequest, reviewLink } from '../../lib/whatsapp';
import type { CustomerFeedback, Job } from '../../types';

const Stars: React.FC<{ n: number; size?: string }> = ({ n, size = 'w-4 h-4' }) => (
  <span className="inline-flex gap-0.5">
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`${size} ${i <= n ? 'fill-amber-400 text-amber-400' : 'text-slate-200 dark:text-slate-700'}`} />)}
  </span>
);

const fmt = (d?: string) => {
  if (!d) return '';
  const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d);
  return isNaN(dt.getTime()) ? d : dt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

const ReviewCard: React.FC<{ fb: CustomerFeedback; job?: Job }> = ({ fb, job }) => {
  const { generateReviewReply, replyToFeedback, resolveFeedback, businessProfile, addToast, currentRole } = useApp();
  const [editing, setEditing] = useState(!fb.reply);
  const [text, setText] = useState(fb.reply || fb.aiDraft || '');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(fb.adminNotes || '');
  const canReply = currentRole !== 'technician';
  const isGoogle = fb.source === 'google';
  const phone = isGoogle ? '' : (fb.customerPhone || job?.customerPhone || '');
  const low = fb.rating <= 3;

  React.useEffect(() => { if (!fb.reply && fb.aiDraft && !text) setText(fb.aiDraft); }, [fb.aiDraft]); // eslint-disable-line

  const ai = async () => {
    setBusy(true);
    try {
      setText(await generateReviewReply(fb));
    } catch {
      addToast('AI could not write a reply right now — try again', 'error');
    }
    setBusy(false);
  };

  const save = () => { replyToFeedback(fb.id, text, false); setEditing(false); };

  const sendWhatsApp = () => {
    const link = job ? reviewLink(job) : '';
    openWhatsApp(phone, `${fb.reply || text}${link ? `\n\n${link}` : ''}`);
  };

  return (
    <div className={`p-4 rounded-2xl border bg-white dark:bg-slate-900 ${low && !fb.resolved ? 'border-rose-200 dark:border-rose-900' : 'border-slate-200 dark:border-slate-800'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {isGoogle && fb.reviewerPhoto && <img src={fb.reviewerPhoto} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-full" />}
            <Stars n={fb.rating} />
            <span className="text-sm font-bold text-slate-900 dark:text-white">{fb.customerName || 'Customer'}</span>
            {isGoogle && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">Google Maps</span>}
            {!isGoogle && fb.source !== 'customer_link' && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">entered by staff</span>}
          </div>
          <p className="text-[11px] text-slate-500">{isGoogle ? `Google review · ${fmt(fb.date)}` : `${fb.jobNumber} · ${fb.deviceModel} · ${fmt(fb.date)}`}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {fb.reply ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40">Replied{fb.replyByAI ? ' · AI' : ''}</span>
          ) : (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40">Needs reply</span>
          )}
          {fb.googleReviewClicked && <span className="text-[10px] font-bold text-blue-600">Opened Google review</span>}
        </div>
      </div>

      <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">{fb.comment ? `"${fb.comment}"` : <span className="italic text-slate-400">No comment, stars only</span>}</p>

      {!editing && fb.reply ? (
        <div className="mt-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
              {fb.replyByAI ? <Bot className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />} Your reply · {fb.repliedBy} · {fmt(fb.repliedAt)}
            </p>
            {canReply && <button onClick={() => { setText(fb.reply || ''); setEditing(true); }} className="text-[11px] text-blue-600 font-semibold flex items-center gap-0.5"><Pencil className="w-3 h-3" /> Edit</button>}
          </div>
          <p className="mt-1 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line">{fb.reply}</p>
          {isGoogle && (
            <p className={`mt-2 text-[11px] font-semibold ${fb.googlePending ? 'text-amber-600' : fb.googleReplyState === 'REJECTED' ? 'text-rose-600' : 'text-emerald-600'}`}>
              {fb.googlePending ? '⏳ Will be posted on Google Maps within an hour'
                : fb.googleReplyState === 'REJECTED' ? '✗ Google rejected this reply — edit and save again'
                : fb.googleReplyState === 'PENDING' ? '⏳ Posted — Google is checking it'
                : '✓ Live on Google Maps'}
            </p>
          )}
          {phone && <button onClick={sendWhatsApp} className="mt-2 text-[11px] font-bold text-emerald-700 flex items-center gap-1"><Send className="w-3 h-3" /> Send this reply on WhatsApp</button>}
        </div>
      ) : canReply ? (
        <div className="mt-3 space-y-2">
          {fb.aiDraft && !fb.reply && text === fb.aiDraft && (
            <p className="text-[11px] text-purple-600 font-semibold flex items-center gap-1"><Bot className="w-3.5 h-3.5" /> AI draft ready — check it and press Save reply</p>
          )}
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Write a reply to the customer…"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
          <div className="flex flex-wrap gap-2">
            <button onClick={ai} disabled={busy} className="px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white text-xs font-bold flex items-center gap-1.5">
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} {text ? 'Rewrite with AI' : 'Write reply with AI'}
            </button>
            <button onClick={save} disabled={!text.trim()} className="px-3 py-2 rounded-xl bg-blue-600 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> {isGoogle ? 'Save & post on Google' : 'Save reply'}
            </button>
            {phone && text.trim() && (
              <button onClick={() => { save(); openWhatsApp(phone, `${text}${job ? `\n\n${reviewLink(job)}` : ''}`); }} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5" /> Save & WhatsApp
              </button>
            )}
            {fb.reply && <button onClick={() => setEditing(false)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs"><X className="w-3.5 h-3.5" /></button>}
          </div>
        </div>
      ) : null}

      {low && canReply && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {fb.resolved ? (
            <p className="text-[11px] text-emerald-600 font-semibold">✓ Issue resolved{fb.adminNotes ? ` — ${fb.adminNotes}` : ''}</p>
          ) : (
            <div className="flex gap-2">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note: what we did (called customer, re-fixed…)"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs" />
              <button onClick={() => resolveFeedback(fb.id, note)} className="px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold">Mark solved</button>
            </div>
          )}
          {phone && !fb.resolved && <a href={`tel:${phone}`} className="mt-2 inline-block text-[11px] font-bold text-rose-600">📞 Call {fb.customerName?.split(' ')[0]} — {phone}</a>}
        </div>
      )}
    </div>
  );
};

export const FeedbackView: React.FC = () => {
  const { feedbacks: allFeedbacks, jobs, businessProfile, updateBusinessProfile, reviewSettings, updateReviewSettings, currentRole, addToast, googleReviews } = useApp();
  const [tab, setTab] = useState<'needs' | 'all' | 'low' | 'ask'>('needs');
  const [src, setSrc] = useState<'all' | 'app' | 'google'>('all');
  const feedbacks = allFeedbacks.filter((f) => src === 'all' || (src === 'google' ? f.source === 'google' : f.source !== 'google'));
  const googleCount = allFeedbacks.filter((f) => f.source === 'google').length;
  const [showSetup, setShowSetup] = useState(false);
  const [gUrl, setGUrl] = useState(businessProfile.googleReviewUrl || '');
  const [tone, setTone] = useState(reviewSettings.tone || '');
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState(30);
  const isBoss = currentRole === 'admin' || currentRole === 'manager';

  const sorted = useMemo(() => [...feedbacks].sort((a, b) => (b.date || '').localeCompare(a.date || '')), [feedbacks]);
  const jobById = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const reviewedJobIds = new Set(allFeedbacks.map((f) => f.jobId));
  const askList = jobs
    .filter((j) => (j.status === 'delivered' || j.status === 'ready') && !reviewedJobIds.has(j.id) && (j.customerPhone || '').replace(/\D/g, '').length >= 10)
    .slice(0, 40);

  const n = feedbacks.length;
  const avg = n ? feedbacks.reduce((s, f) => s + f.rating, 0) / n : 0;
  const five = feedbacks.filter((f) => f.rating === 5).length;
  const needs = feedbacks.filter((f) => !f.reply);
  const lowOpen = feedbacks.filter((f) => f.rating <= 3 && !f.resolved).length;
  const gClicks = feedbacks.filter((f) => f.googleReviewClicked).length;
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, c: feedbacks.filter((f) => f.rating === s).length }));

  const list = tab === 'needs' ? sorted.filter((f) => !f.reply) : tab === 'low' ? sorted.filter((f) => f.rating <= 3) : sorted;

  const saveSetup = () => {
    const url = gUrl.trim();
    if (url && !/^https?:\/\//.test(url)) return addToast('Google link must start with https://', 'error');
    updateBusinessProfile({ googleReviewUrl: url });
    updateReviewSettings({ tone: tone.trim() });
    addToast('Review settings saved', 'success');
    setShowSetup(false);
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2"><Star className="w-6 h-6 fill-amber-400 text-amber-400" /> Customer Reviews</h1>
          <p className="text-xs text-slate-500">Customers rate you from their WhatsApp tracking link. Reply here — they see your reply on the same link.</p>
        </div>
        {isBoss && (
          <button onClick={() => setShowSetup((v) => !v)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold">
            <Settings2 className="w-4 h-4" /> Review settings
          </button>
        )}
      </div>

      {isBoss && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 to-fuchsia-50 dark:from-purple-950/30 dark:to-fuchsia-950/20 border border-purple-200 dark:border-purple-900">
          <div className="flex items-center gap-2 text-sm font-black text-purple-800 dark:text-purple-200"><Bot className="w-4 h-4" /> AI auto-reply</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {([
              ['off', 'Off — I reply myself'],
              ['positive', 'Auto-reply 4–5★, draft for 1–3★ (recommended)'],
              ['all', 'Auto-reply to every review'],
            ] as const).map(([v, l]) => (
              <button key={v} onClick={() => updateReviewSettings({ autoReply: v })}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${reviewSettings.autoReply === v ? 'bg-purple-600 border-purple-600 text-white' : 'border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-200 bg-white/60 dark:bg-transparent'}`}>
                {l}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-purple-700/80 dark:text-purple-300/80">
            AI replies in the customer's own language (Malayalam / English). New Google Maps reviews get the same treatment, but AI posts on Google only for 4–5★ — lower ratings always wait for you. It runs while the app is open on an admin or manager device — usually within a few seconds of the review. Bad reviews get a draft for you to check first, unless you choose "every review".
          </p>
        </div>
      )}

      {showSetup && isBoss && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Google review link</label>
            <input value={gUrl} onChange={(e) => setGUrl(e.target.value)} placeholder="https://g.page/r/…/review"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs" />
            <p className="mt-1 text-[11px] text-slate-500">
              Google Maps → your shop → "Ask for reviews" / "Share review form" → copy link. Customers who give 4–5★ get a button to post on Google too.
            </p>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">AI reply style (optional)</label>
            <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="e.g. Always mention 6 months warranty. Keep it short."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowSetup(false)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">Cancel</button>
            <button onClick={saveSetup} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Save</button>
          </div>
        </div>
      )}

      {isBoss && !businessProfile.googleReviewUrl && !showSetup && (
        <button onClick={() => setShowSetup(true)} className="w-full text-left p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Add your <strong>Google review link</strong> so happy customers can also review you on Google Maps. Tap to add.</span>
        </button>
      )}

      {googleCount > 0 && (
        <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 text-xs flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-black text-blue-800 dark:text-blue-200">Google Maps connected</span>
          {googleReviews.average ? <span><strong>{Number(googleReviews.average).toFixed(1)}★</strong> on Google · {googleReviews.total} reviews</span> : null}
          {googleReviews.lastSync && <span className="text-slate-500">Last checked {fmt(googleReviews.lastSync)} · checks every hour</span>}
          {googleReviews.mapsUri && <a href={googleReviews.mapsUri} target="_blank" rel="noreferrer" className="text-blue-600 font-semibold inline-flex items-center gap-0.5">Open on Maps <ExternalLink className="w-3 h-3" /></a>}
        </div>
      )}

      <div className="flex gap-1.5">
        {([['all', 'All sources'], ['google', `Google Maps (${googleCount})`], ['app', `From app link (${allFeedbacks.length - googleCount})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setSrc(k)} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold ${src === k ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>{l}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 col-span-2 lg:col-span-1">
          <div className="text-2xl font-black text-slate-900 dark:text-white">{n ? avg.toFixed(1) : '–'}</div>
          <Stars n={Math.round(avg)} />
          <div className="text-[11px] text-slate-500 mt-1">{n} review{n === 1 ? '' : 's'}</div>
        </div>
        {[
          { l: '5★ reviews', v: n ? `${Math.round((five / n) * 100)}%` : '–', c: 'text-amber-600' },
          { l: 'Waiting for reply', v: String(needs.length), c: 'text-blue-600' },
          { l: 'Unhappy, not solved', v: String(lowOpen), c: 'text-rose-600' },
          { l: 'Went to Google', v: String(gClicks), c: 'text-emerald-600' },
        ].map((k) => (
          <div key={k.l} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className={`text-2xl font-black ${k.c}`}>{k.v}</div>
            <div className="text-[11px] text-slate-500">{k.l}</div>
          </div>
        ))}
      </div>

      {n > 0 && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
          {dist.map((d) => (
            <div key={d.s} className="flex items-center gap-2 text-xs">
              <span className="w-6 font-bold">{d.s}★</span>
              <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${(d.c / n) * 100}%` }} /></div>
              <span className="w-6 text-right text-slate-500">{d.c}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {([
          ['needs', `Needs reply (${needs.length})`],
          ['all', `All reviews (${n})`],
          ['low', `1–3★ (${feedbacks.filter((f) => f.rating <= 3).length})`],
          ['ask', `Ask for reviews (${askList.length})`],
        ] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${tab === k ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent' : 'border-slate-200 dark:border-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'ask' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="p-4 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
            <Megaphone className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Finished jobs with no review yet. Tap WhatsApp to send the customer a review link — they tap the stars and it shows up here. (The "Ready" and "Delivered" WhatsApp updates also include this link now.)</span>
          </div>
          {askList.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">Nothing to ask — every finished job has a review, or no job is ready/delivered yet.</p>
          ) : askList.map((j) => (
            <div key={j.id} className="p-3.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold truncate">{j.customerName}</div>
                <div className="text-[11px] text-slate-500 truncate">{j.jobNumber} · {j.deviceBrand} {j.deviceModel} · {j.status}</div>
              </div>
              <button onClick={() => { navigator.clipboard?.writeText(reviewLink(j)); addToast('Review link copied', 'success'); }} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700"><Copy className="w-3.5 h-3.5" /></button>
              <button onClick={() => { openWhatsApp(j.customerPhone, buildReviewRequest(j, businessProfile.name)); setAsked((s) => new Set(s).add(j.id)); }}
                className={`px-3 py-2 rounded-xl text-white text-[11px] font-bold flex items-center gap-1 ${asked.has(j.id) ? 'bg-slate-400' : 'bg-emerald-600'}`}>
                <Send className="w-3.5 h-3.5" /> {asked.has(j.id) ? 'Sent' : 'WhatsApp'}
              </button>
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="py-14 text-center text-xs text-slate-500 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
          <Star className="w-8 h-8 mx-auto mb-2 text-slate-300" />
          {tab === 'needs' && n > 0 ? 'All reviews are replied 👍' : 'No reviews yet. Open "Ask for reviews" to send customers the link.'}
        </div>
      ) : (
        <div className="space-y-3">
          {list.slice(0, shown).map((fb) => <ReviewCard key={fb.id} fb={fb} job={jobById.get(fb.jobId)} />)}
          {list.length > shown && (
            <button onClick={() => setShown((n) => n + 30)} className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">Show more ({list.length - shown} left)</button>
          )}
        </div>
      )}

      {businessProfile.googleReviewUrl && (
        <a href={businessProfile.googleReviewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-blue-600 font-semibold">
          Open your Google review page <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
};
