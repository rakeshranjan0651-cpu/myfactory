import React, { useState } from 'react';
import { AlertCircle, KeyRound, X } from 'lucide-react';
import { useFactory } from '../context/FactoryContext';

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    isFirebaseConfigured,
    firebaseStatusMessage,
    loginWithGoogle,
    loginWithEmail,
    signupWithEmail,
  } = useFactory();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await loginWithEmail(email, password);
      } else {
        await signupWithEmail(email, password, name);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Firebase Authentication
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Project ID: my-factory-e065c
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isFirebaseConfigured ? (
          <div className="py-5 space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              <KeyRound className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Paste Web App Credentials</p>
                <p className="text-xs text-amber-800 mt-1">
                  {firebaseStatusMessage} Open{' '}
                  <code className="font-mono bg-amber-100 px-1 rounded">
                    src/firebaseConfig.ts
                  </code>{' '}
                  and paste your <code className="font-mono">apiKey</code> and{' '}
                  <code className="font-mono">appId</code> for{' '}
                  <code className="font-mono">my-factory-e065c</code> (or set{' '}
                  <code className="font-mono">VITE_FIREBASE_API_KEY</code> and{' '}
                  <code className="font-mono">VITE_FIREBASE_APP_ID</code>).
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Meanwhile, you can test every role and workflow using the Demo Role
              Switcher at the top of the screen.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Continue in Demo Preview
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-5 space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogle}
              disabled={submitting}
              className="w-full py-2.5 px-4 border border-slate-300 rounded-md text-sm font-medium text-slate-800 bg-white hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Continue with Google
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="mx-3 text-xs text-slate-400">or with email</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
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
                  Email Address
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
                  ? 'Authenticating...'
                  : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
              </button>
            </form>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
                className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                {mode === 'signin'
                  ? 'Need an account? Register with email'
                  : 'Already have an account? Sign in'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
