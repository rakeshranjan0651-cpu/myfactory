import { LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useFactory } from '../context/FactoryContext';
import { ALL_ROLES, type UserRole } from '../types';

const ROLE_SHORT_LABEL: Record<Exclude<UserRole, 'guest'>, string> = {
  CEO: 'CEO',
  'Plant Head': 'Plant Head',
  'Department Manager': 'Store In Charge',
  Staff: 'Staff (Store)',
  'Daily-Wage Worker': 'Worker',
  Accounts: 'Accounts',
  'Security Guard': 'Security Guard',
};

export function DemoRoleBanner({ onOpenAuth }: { onOpenAuth: () => void }) {
  const {
    demoRole,
    switchDemoRole,
    isDemoPreviewMode,
    setDemoPreviewMode,
    setActiveSection,
    firebaseUser,
    firebaseProfile,
    isApprovedUser,
    isFirebaseConfigured,
    currentUser,
    logout,
  } = useFactory();

  // Strictly visible ONLY to approved CEOs (or offline unconfigured sandbox when explicitly opened)
  const canShowBanner =
    (isApprovedUser && firebaseProfile?.role === 'CEO') ||
    (!isFirebaseConfigured && isDemoPreviewMode);

  if (!canShowBanner) {
    return null;
  }

  return (
    <div className="bg-slate-900 text-slate-100 border-b border-slate-800 px-3 sm:px-6 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 overflow-x-auto pb-0.5 sm:pb-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            <span>CEO Role Preview:</span>
          </div>

          <div
            className="flex items-center gap-1"
            role="group"
            aria-label="Preview user role"
          >
            {ALL_ROLES.map((role) => {
              const active = isDemoPreviewMode && demoRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => switchDemoRole(role)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {ROLE_SHORT_LABEL[role]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 ml-auto">
          <span className="hidden lg:inline text-xs text-slate-400 whitespace-nowrap">
            Active: <strong className="text-slate-100 font-medium">{currentUser.name}</strong> ·{' '}
            {currentUser.department} · {currentUser.site}
          </span>

          {firebaseUser ? (
            <div className="flex items-center gap-2">
              {isDemoPreviewMode && (
                <button
                  type="button"
                  onClick={() => {
                    setDemoPreviewMode(false);
                    setActiveSection('overview');
                  }}
                  className="px-2.5 py-1 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-500 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Exit Role Preview
                </button>
              )}
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 rounded hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDemoPreviewMode(false)}
                className="px-2.5 py-1 text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 rounded hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                Exit Sandbox
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Connect Firebase</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
