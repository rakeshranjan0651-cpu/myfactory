import { useEffect, useState } from 'react';
import { Loader2, LogOut, Menu, ShieldAlert } from 'lucide-react';
import { AttendanceWagesModule } from './components/AttendanceWagesModule';
import { AuthModal } from './components/AuthModal';
import { BillsModule } from './components/BillsModule';
import { DemoRoleBanner } from './components/DemoRoleBanner';
import { DieselLogModule } from './components/DieselLogModule';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseModule } from './components/ExpenseModule';
import { LandingGate } from './components/LandingGate';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PendingApprovalScreen } from './components/PendingApprovalScreen';
import { SettingsModule } from './components/SettingsModule';
import { Sidebar } from './components/Sidebar';
import { FactoryProvider, useFactory } from './context/FactoryContext';
import { getAllowedSections, isSectionPermitted } from './utils/permissions';

function FactoryWorkspace() {
  const {
    authReady,
    firebaseUser,
    firebaseProfile,
    isApprovedUser,
    firestoreAccessError,
    isDemoPreviewMode,
    activeSection,
    setActiveSection,
    currentUser,
    toastMessage,
    loadingData,
    logout,
  } = useFactory();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const allowedSections = getAllowedSections(currentUser);

  // Automatically select the first permitted module when switching roles or signing in
  useEffect(() => {
    if (
      allowedSections.length > 0 &&
      !allowedSections.includes(activeSection)
    ) {
      setActiveSection(allowedSections[0]);
    }
  }, [allowedSections, activeSection, setActiveSection]);

  const toastNode = toastMessage ? (
    <div
      role="status"
      className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-md border text-xs font-medium shadow-sm ${
        toastMessage.tone === 'error'
          ? 'bg-red-50 border-red-200 text-red-900'
          : toastMessage.tone === 'success'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-slate-900 border-slate-800 text-white'
      }`}
    >
      {toastMessage.text}
    </div>
  ) : null;

  // Gate 1: Wait for Firebase Auth + Firestore users/{uid} resolution BEFORE rendering UI
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 px-4 text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-700">
          Verifying account & module permissions...
        </p>
        {toastNode}
      </div>
    );
  }

  // Gate 2: Unauthenticated users NEVER see the dashboard
  if (!firebaseUser && !isDemoPreviewMode) {
    return (
      <>
        <LandingGate />
        {toastNode}
      </>
    );
  }

  // Gate 3: Authenticated users without approval or with role === 'guest' NEVER see the dashboard
  if (firebaseUser && !isDemoPreviewMode && !isApprovedUser) {
    return (
      <>
        <PendingApprovalScreen />
        {toastNode}
      </>
    );
  }

  const sectionLabel: Record<string, string> = {
    overview: 'Operations Overview',
    expenses: 'Expense Management',
    attendance: 'Attendance & Daily Wages',
    bills: 'Operating Bills',
    diesel: 'Diesel & Meter Log',
    settings: 'Settings & User Approvals',
  };

  const renderSection = () => {
    if (!isSectionPermitted(currentUser, activeSection)) {
      return (
        <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-lg mx-auto text-center space-y-3">
          <ShieldAlert className="h-8 w-8 text-amber-600 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Module Access Restricted
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Your account does not currently have permission to view this section.
            Contact a CEO administrator to update your module permissions.
          </p>
        </div>
      );
    }

    switch (activeSection) {
      case 'overview':
        return <OverviewDashboard />;
      case 'expenses':
        return <ExpenseModule />;
      case 'attendance':
        return <AttendanceWagesModule />;
      case 'bills':
        return <BillsModule />;
      case 'diesel':
        return <DieselLogModule />;
      case 'settings':
        return <SettingsModule />;
      default:
        return <OverviewDashboard />;
    }
  };

  const showTopBanner =
    (isApprovedUser && firebaseProfile?.role === 'CEO') || isDemoPreviewMode;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* CEO-only Demo Role Switcher Banner */}
      <DemoRoleBanner onOpenAuth={() => setAuthModalOpen(true)} />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Compact Workspace Top Bar */}
          <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="text-sm font-medium text-slate-600 truncate">
                <span>ForgeOps</span>
                <span className="mx-2 text-slate-300">/</span>
                <span className="text-slate-900 font-semibold">
                  {sectionLabel[activeSection]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-xs text-slate-500 whitespace-nowrap">
                <span className="font-medium text-slate-800">{currentUser.role}</span>
                <span className="hidden sm:inline"> · {currentUser.site}</span>
              </div>

              {firebaseUser && !showTopBanner && (
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              )}
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
            {firestoreAccessError && !isDemoPreviewMode && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">Firestore read blocked:</span>{' '}
                  <span className="font-mono">{firestoreAccessError}</span>. Publish the updated{' '}
                  <code className="font-mono">firestore.rules</code> in Firebase Console → Firestore Database → Rules for{' '}
                  <code className="font-mono">my-factory-e065c</code>.
                </div>
              </div>
            )}
            {loadingData ? (
              <div className="space-y-4">
                <div className="h-24 bg-slate-200/70 rounded-lg animate-pulse" />
                <div className="h-64 bg-slate-200/70 rounded-lg animate-pulse" />
              </div>
            ) : (
              renderSection()
            )}
          </main>
        </div>
      </div>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      {toastNode}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FactoryProvider>
        <FactoryWorkspace />
      </FactoryProvider>
    </ErrorBoundary>
  );
}
