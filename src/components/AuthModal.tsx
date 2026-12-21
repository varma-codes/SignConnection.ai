import React, { useState } from 'react';
import { Cloud, Lock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthModal() {
  const { modalOpen, closeAuthModal, signIn, signUp, isConfigured } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!modalOpen || !isConfigured) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    const res =
      mode === 'signin'
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password);

    setSubmitting(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    if ('needsConfirmation' in res && res.needsConfirmation) {
      setInfoMsg('Check your email to confirm your account, then sign in.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="gt-card gt-safe-bottom max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Cloud className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900">
                {mode === 'signin' ? 'Sign In for Cloud Sync' : 'Create Optional Account'}
              </h2>
              <p className="text-xs text-slate-500">
                Optional: sync communication history securely with Supabase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="auth-email" className="block text-sm font-semibold text-slate-700">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-600"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-semibold text-slate-700">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-600"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorMsg}
            </p>
          )}
          {infoMsg && (
            <p role="status" className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800">
              {infoMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="gt-btn-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-800 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className="font-semibold text-sky-700 hover:underline"
          >
            {mode === 'signin'
              ? 'Need an account? Create one'
              : 'Already have an account? Sign in'}
          </button>
          <button
            type="button"
            onClick={closeAuthModal}
            className="font-medium text-slate-500 hover:text-slate-700"
          >
            Continue in Guest Mode
          </button>
        </div>
      </div>
    </div>
  );
}
