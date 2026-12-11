import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Factory,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import heroFactoryFloorImg from '../assets/images/hero_factory_floor_1796995055597.jpg';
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const accessSectionRef = useRef<HTMLElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const jumpToAccess = (nextMode: 'signin' | 'signup') => {
    setErrorMsg(null);
    setMode(nextMode);
    accessSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 350);
  };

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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ForgeOps
          </a>

          <nav
            aria-label="Homepage sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#capabilities"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#controls"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Controls
            </a>
            <a
              href="#audit"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Audit Trail
            </a>
            <a
              href="#access"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Access
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => jumpToAccess('signin')}
              className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section with 16:9 Factory Floor Picture */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 min-h-[460px] sm:min-h-[520px] lg:min-h-[580px] flex items-end">
            {!heroImgFailed ? (
              <img
                src={heroFactoryFloorImg}
                alt="Precision CNC machining and manufacturing plant floor illuminated by skylights"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex items-center justify-center">
                <Factory className="h-24 w-24 text-slate-700" aria-hidden="true" />
              </div>
            )}

            {/* Measured scrim for WCAG AA contrast across image */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/20"
            />

            <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 max-w-3xl space-y-5">
              <div className="text-xs font-medium text-slate-200 tracking-wide">
                Plant 1 Chakan · Plant 2 Bhosari · HQ Pune
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[3.25rem] font-bold text-white tracking-tight leading-[1.1] [text-wrap:balance]">
                Operational control across every plant floor, shift, and rupee.
              </h1>

              <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                Unify department expense approvals, daily-wage attendance and payouts,
                operating utility bills, and security-gate diesel meter reconciliation
                inside a strict role-gated workspace.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => jumpToAccess('signin')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Sign In to Workspace</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => jumpToAccess('signup')}
                  className="text-sm font-medium text-slate-100 hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Request employee access
                </button>
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Operational Baseline Strip */}
          <div className="mt-6 bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
                7
              </div>
              <div className="text-xs font-semibold text-slate-800 mt-1">
                Plant Departments
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Store, Quality, PE/ME, PPC & Accounts
              </div>
            </div>

            <div className="p-5">
              <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
                6 Stages
              </div>
              <div className="text-xs font-semibold text-slate-800 mt-1">
                Expense Audit Workflow
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Draft to Verified, Paid & Closed
              </div>
            </div>

            <div className="p-5">
              <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
                100%
              </div>
              <div className="text-xs font-semibold text-slate-800 mt-1">
                Immutable Gate Logs
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Auto-carried opening diesel stock
              </div>
            </div>

            <div className="p-5">
              <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
                0
              </div>
              <div className="text-xs font-semibold text-slate-800 mt-1">
                Self-Approval Loopholes
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Blocked in UI and Firestore rules
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento Grid */}
        <section
          id="capabilities"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6"
        >
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              Built for shop-floor workflows from Store requisition to Accounts close.
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Every module enforces departmental routing rules, Indian Rupee thresholds,
              and tamper-resistant logs across manufacturing sites.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <article className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  01. Multi-Tier Expense Management & Receipt Storage
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Store staff submit requisitions with cost-centre references and receipt
                  uploads. Requests route automatically to the Store In Charge, escalate to
                  the Plant Head or CEO above INR limits, and move directly to Accounts for
                  actual invoice verification and UTR payout tracking.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                <span>Store Pilot Routing</span>
                <span aria-hidden="true">·</span>
                <span>Quality & PE/ME Direct to CEO</span>
                <span aria-hidden="true">·</span>
                <span>Full Timestamped Audit Trail</span>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  02. Attendance & Daily Wages
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  One-tap shift Clock In and Clock Out, supervisor correction approvals,
                  agreed daily rates in INR, and automated payable-days settlement ledgers.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
                Payable calculation: confirmed days × agreed daily rate
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  03. Operating Bills Ledger
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Track site-wise electricity, generator, and utility invoices with due
                  status visibility, invoice attachments, and payment references.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
                Due · Overdue · Paid site reconciliation
              </div>
            </article>

            <article className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  04. Security Guard Diesel Stock & Meter Reconciliation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Security guards log daily electricity meter readings alongside diesel
                  receipts and generator dispensing. Opening stock carries forward
                  automatically from the previous physical closing balance, flagging any
                  stock variance immediately for management acknowledgment without altering
                  original readings.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                <span>Site-Scoped Entry</span>
                <span aria-hidden="true">·</span>
                <span>Automated Discrepancy Alerts</span>
                <span aria-hidden="true">·</span>
                <span>Immutable Original Readings</span>
              </div>
            </article>
          </div>
        </section>

        {/* Governance & Audit Controls */}
        <section
          id="controls"
          className="border-y border-slate-200 bg-white py-12"
        >
          <div
            id="audit"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start"
          >
            <div className="space-y-3">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
                Default-deny security before a single factory record loads.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Unauthenticated browsers see only this portal. Newly registered Google or
                email accounts receive an unapproved <code className="font-mono text-slate-800">guest</code>{' '}
                profile with zero module permissions until a CEO administrator explicitly
                approves their role and assigns section access.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Anti-Self-Approval Rule
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Submitters are blocked from approving, returning, verifying, or closing
                  their own expense requests at both UI and database rule layers.
                </p>
              </div>

              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Module-Level Permissions
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Administrators grant granular access across Dashboard, Daily Entry,
                  Attendance & Wages, Diesel Log, Overheads, and Reports.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Access & Sign-In Section */}
        <section
          ref={accessSectionRef}
          id="access"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left column: Role onboarding overview */}
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Workspace Access Portal</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
                  Sign in with your approved factory account.
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Every login checks <code className="font-mono text-slate-800">users/{'{uid}'}</code>{' '}
                  in Firestore prior to loading plant dashboards.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                <div className="p-4 flex items-start gap-3">
                  <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-slate-900">
                      1. Authenticate with Google or Work Email
                    </div>
                    <p className="text-slate-600 mt-0.5">
                      New accounts are created automatically as restricted{' '}
                      <code className="font-mono">guest</code> profiles with{' '}
                      <code className="font-mono">approved: false</code>.
                    </p>
                  </div>
                </div>
                <div className="p-4 flex items-start gap-3">
                  <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-slate-900">
                      2. CEO Role & Permission Assignment
                    </div>
                    <p className="text-slate-600 mt-0.5">
                      Your CEO approves the account and enables only the modules required
                      for your role (CEO, Plant Head, Store In Charge, Staff, Worker,
                      Accounts, or Security Guard).
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: Live Firebase Auth Card */}
            <div className="lg:col-span-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                    {mode === 'signin'
                      ? 'Sign in to Factory Workspace'
                      : 'Register Employee Account'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Connected to Firebase project <code className="font-mono">my-factory-e065c</code>
                  </p>
                </div>

                {!isFirebaseConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 p-3.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                      <KeyRound className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Firebase Web Credentials Needed</p>
                        <p className="mt-1 text-amber-800 leading-relaxed">
                          {firebaseStatusMessage} Add{' '}
                          <code className="font-mono">VITE_FIREBASE_API_KEY</code> and{' '}
                          <code className="font-mono">VITE_FIREBASE_APP_ID</code> in your
                          environment or <code className="font-mono">src/firebaseConfig.ts</code>.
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
                          ref={emailInputRef}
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
                    New sign-ins default to unapproved <code className="font-mono text-slate-700">guest</code>{' '}
                    access until an administrator assigns role and module permissions.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="font-semibold text-slate-900">ForgeOps</div>
          <div className="flex items-center gap-6">
            <a href="#capabilities" className="hover:text-slate-900">
              Capabilities
            </a>
            <a href="#controls" className="hover:text-slate-900">
              Controls
            </a>
            <a href="#access" className="hover:text-slate-900">
              Sign In
            </a>
          </div>
          <div className="font-mono-tabular">Firebase: my-factory-e065c</div>
        </div>
      </footer>
    </div>
  );
}
