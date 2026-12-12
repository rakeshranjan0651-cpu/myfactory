import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Factory,
  LogOut,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useFactory } from '../context/FactoryContext';

export function PendingApprovalScreen() {
  const {
    firebaseUser,
    firebaseProfile,
    profileSyncError,
    refreshApprovalStatus,
    logout,
  } = useFactory();

  const [checking, setChecking] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const uid = firebaseProfile?.uid || firebaseUser?.uid || '';
  const displayName =
    firebaseProfile?.name || firebaseUser?.displayName || 'New User';
  const email = firebaseProfile?.email || firebaseUser?.email || '';
  const photoURL =
    firebaseProfile?.photoURL || firebaseUser?.photoURL || '';
  const role = firebaseProfile?.role || 'guest';
  const approved = firebaseProfile?.approved === true;

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'NU';

  const handleRefresh = async () => {
    setChecking(true);
    try {
      await refreshApprovalStatus();
    } finally {
      setChecking(false);
    }
  };

  const handleCopyUid = async () => {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8 sm:px-6">
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-md bg-slate-900 text-white flex items-center justify-center">
            <Factory className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900 leading-none">
              ForgeOps
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Project: my-factory-e065c
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white text-slate-700 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="max-w-lg w-full mx-auto my-8">
        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 shadow-xs space-y-6">
          {profileSyncError && (
            <div className="flex items-start gap-3 p-3.5 rounded-md bg-red-50 border border-red-200 text-red-900">
              <AlertTriangle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs space-y-1">
                <div className="font-semibold text-red-950">
                  Firestore Profile Write Blocked
                </div>
                <p className="text-red-800 leading-relaxed">
                  Your login succeeded, but Firestore rejected writing{' '}
                  <code className="font-mono">users/{uid}</code> ({profileSyncError}).
                  Publish the updated <code className="font-mono">firestore.rules</code>{' '}
                  in Firebase Console → Firestore Database → Rules, then click{' '}
                  <strong>Check Approval Status</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Status Banner */}
          <div className="flex items-start gap-3 p-3.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900">
            <Clock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="text-sm font-semibold text-amber-950">
                Account Pending Administrator Approval
              </h1>
              <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                Your authentication succeeded, but your factory profile has not yet been
                approved or assigned module permissions. No plant data is accessible until
                a CEO administrator activates your account.
              </p>
            </div>
          </div>

          {/* Account Identity Card */}
          <div className="flex items-center gap-3.5 p-4 rounded-md border border-slate-200 bg-slate-50/70">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                className="h-11 w-11 rounded-md object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="h-11 w-11 rounded-md bg-slate-900 text-white font-semibold text-sm flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {displayName}
              </div>
              <div className="text-xs text-slate-500 truncate">{email}</div>
            </div>
          </div>

          {/* Access Metadata */}
          <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500">Assigned Role</span>
              <span className="font-mono font-medium text-slate-900">{role}</span>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500">Approval Status</span>
              <span className="font-medium text-amber-700">
                {approved ? 'Approved' : 'Unapproved (Restricted)'}
              </span>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 shrink-0">User UID</span>
              <div className="flex items-center gap-2 min-w-0">
                <code className="font-mono text-slate-700 truncate">{uid}</code>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  aria-label="Copy User UID"
                  className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  {copiedUid ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={checking}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{checking ? 'Checking...' : 'Check Approval Status'}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* First-time Owner Bootstrap Hint */}
          <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
            <ShieldAlert className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="leading-relaxed">
              <strong className="text-slate-700 font-medium">
                Database empty in Firebase Console?
              </strong>{' '}
              Publish <code className="font-mono">firestore.rules</code> under{' '}
              <strong>Firestore → Rules</strong> first so the app can create{' '}
              <code className="font-mono">users/{uid || '<uid>'}</code>, then promote{' '}
              <code className="font-mono">role: "CEO"</code>,{' '}
              <code className="font-mono">approved: true</code>, and all{' '}
              <code className="font-mono">permissions.*: true</code>. Once inside as CEO,
              open <strong>Settings & Approvals → Seed Sample Data to Firestore</strong>.
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-4xl w-full mx-auto text-center text-xs text-slate-400">
        ForgeOps · Access restricted to approved plant personnel
      </footer>
    </div>
  );
}
