import React, { useState } from 'react';
import { Wrench, Mail, Lock, User as UserIcon, Phone, Loader2, ShieldCheck, Clock, LogOut, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

type Mode = 'signin' | 'signup' | 'forgot';

const Shell: React.FC<{ children: React.ReactNode; subtitle?: string }> = ({ children, subtitle }) => (
  <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 px-4 py-10">
    <div className="w-full max-w-md">
      <div className="flex flex-col items-center mb-7">
        <div className="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/30 mb-3">
          <Wrench className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl font-black text-white tracking-tight">SmartCare</h1>
        <p className="text-sm text-slate-400 mt-1">{subtitle || 'Service Center Management'}</p>
      </div>
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800">
        {children}
      </div>
      <p className="text-center text-[11px] text-slate-500 mt-6">Secure cloud sync · All devices stay in step</p>
    </div>
  </div>
);

const Field: React.FC<{
  icon: React.ElementType;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  required?: boolean;
}> = ({ icon: Icon, type = 'text', placeholder, value, onChange, autoComplete, required = true }) => (
  <label className="relative block">
    <Icon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
    <input
      type={type}
      required={required}
      autoComplete={autoComplete}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
    />
  </label>
);

export const AuthScreen: React.FC = () => {
  const { signIn, signUp, sendPasswordReset } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    let err: string | null = null;
    if (mode === 'signin') err = await signIn(email, password);
    else if (mode === 'signup') {
      if (password.length < 8) err = 'Password must be at least 8 characters.';
      else err = await signUp(email, password, fullName, phone);
    } else {
      err = await sendPasswordReset(email);
      if (!err) setInfo('Password reset link sent. Check your email inbox.');
    }
    setBusy(false);
    if (err) setError(err === 'Invalid login credentials' ? 'Wrong email or password.' : err);
  };

  const title = mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create staff account' : 'Reset password';

  return (
    <Shell>
      <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">{title}</h2>
      <p className="text-xs text-slate-500 mb-5">
        {mode === 'signin' && 'Use your work email to open the service center.'}
        {mode === 'signup' && 'New staff accounts need admin approval before they can open the app.'}
        {mode === 'forgot' && 'We will email you a link to set a new password.'}
      </p>
      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && (
          <>
            <Field icon={UserIcon} placeholder="Full name" value={fullName} onChange={setFullName} autoComplete="name" />
            <Field icon={Phone} type="tel" placeholder="Phone number" value={phone} onChange={setPhone} autoComplete="tel" required={false} />
          </>
        )}
        <Field icon={Mail} type="email" placeholder="Email address" value={email} onChange={setEmail} autoComplete="email" />
        {mode !== 'forgot' && (
          <Field
            icon={Lock}
            type="password"
            placeholder={mode === 'signup' ? 'Password (min 8 characters)' : 'Password'}
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          />
        )}
        {error && <div className="text-xs font-medium text-red-600 bg-red-50 dark:bg-red-950/40 rounded-lg px-3 py-2">{error}</div>}
        {info && <div className="text-xs font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg px-3 py-2">{info}</div>}
        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
        </button>
      </form>
      <div className="mt-5 flex flex-col items-center gap-2 text-xs">
        {mode === 'signin' ? (
          <>
            <button onClick={() => { setMode('forgot'); setError(null); }} className="text-slate-500 hover:text-blue-600">
              Forgot password?
            </button>
            <span className="text-slate-500">
              New staff member?{' '}
              <button onClick={() => { setMode('signup'); setError(null); }} className="text-blue-600 font-semibold hover:underline">
                Create account
              </button>
            </span>
          </>
        ) : (
          <button onClick={() => { setMode('signin'); setError(null); setInfo(null); }} className="text-blue-600 font-semibold hover:underline">
            Back to sign in
          </button>
        )}
      </div>
    </Shell>
  );
};

export const PendingApprovalScreen: React.FC = () => {
  const { profile, signOut } = useAuth();
  const disabled = profile?.role === 'disabled';
  return (
    <Shell>
      <div className="flex flex-col items-center text-center">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${disabled ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
          {disabled ? <ShieldCheck className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {disabled ? 'Account disabled' : 'Waiting for admin approval'}
        </h2>
        <p className="text-sm text-slate-500 mt-2">
          {disabled
            ? 'Your access has been turned off. Contact the shop admin.'
            : <>Signed in as <strong>{profile?.email}</strong>. The admin will approve your account and set your role. This page opens automatically once approved.</>}
        </p>
        <button onClick={signOut} className="mt-6 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-2 text-slate-700 dark:text-slate-200">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
    </Shell>
  );
};

export const SetNewPasswordScreen: React.FC = () => {
  const { updatePassword } = useAuth();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Shell>
      <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Set a new password</h2>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.length < 8) return setError('Password must be at least 8 characters.');
          setBusy(true);
          const err = await updatePassword(pw);
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <Field icon={KeyRound} type="password" placeholder="New password" value={pw} onChange={setPw} autoComplete="new-password" />
        {error && <div className="text-xs text-red-600">{error}</div>}
        <button disabled={busy} className="w-full py-3 rounded-xl bg-blue-600 text-white text-sm font-bold">
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </Shell>
  );
};

export const LoadingScreen: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-300 gap-3">
    <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
    <span className="text-sm">{label}</span>
  </div>
);
