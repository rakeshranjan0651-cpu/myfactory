import React, { useState } from 'react';
import { AlertCircle, Factory, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useFactory } from '../context/FactoryContext';

export function LandingGate() {
  const {
    isFirebaseConfigured,
    firebaseStatusMessage,
    loginWithGoogle,
    loginWithEmail,
    signupWithEmail,
    setDemoPreviewMode,
  } = useFactory();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await loginWithEmail(email, password);
      } else {
        await signupWithEmail(email, password, name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8 sm:px-6">
      {/* Top minimal identity bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-md bg-slate-900 text-white flex items-center justify-center">
            <Factory className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900 leading-none">
              ForgeOps
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Factory Operations & Expense Control
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-500 font-mono-tabular hidden sm:block">
          Firebase: my-factory-e065c
        </div>
      </header>

      {/* Main Auth Card */}
      <main className="max-w-md w-full mx-auto my-8">
        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 shadow-xs space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Authorized Access Only</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              {mode === 'signin'
                ? 'Sign in to Factory Workspace'
                : 'Request Workspace Access'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Every account is verified against Firestore role & module permissions
              before any plant data is loaded.
            </p>
          </div>

          {!isFirebaseConfigured ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <KeyRound className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Firebase Web Credentials Needed</p>
                  <p className="mt-1 text-amber-800 leading-relaxed">
                    {firebaseStatusMessage} Add <code className="font-mono">VITE_FIREBASE_API_KEY</code> and{' '}
                    <code className="font-mono">VITE_FIREBASE_APP_ID</code> in your environment or{' '}
                    <code className="font-mono">src/firebaseConfig.ts</code>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDemoPreviewMode(true)}
                className="w-full py-2.5 px-4 bg-slate-900 text-white text-sm font-medium rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Open Offline Local Sandbox
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting}
                className="w-full py-2.5 px-4 border border-slate-300 rounded-md text-sm font-medium text-slate-800 bg-white hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.03 14.04A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.82l4 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="mx-3 text-xs text-slate-400">or with email</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Suresh Nair"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.in"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? 'Verifying...'
                    : mode === 'signin'
                    ? 'Sign In'
                    : 'Register Account'}
                </button>
              </form>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode(mode === 'signin' ? 'signup' : 'signin');
                  }}
                  className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  {mode === 'signin'
                    ? 'New employee or operator? Register account'
                    : 'Already have an account? Sign in'}
                </button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              New sign-ins are created as unapproved <code className="font-mono text-slate-700">guest</code> accounts
              until an administrator assigns role and module permissions.
            </span>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-400">
        ForgeOps · Role-Based Factory Management System
      </footer>
    </div>
  );
}
