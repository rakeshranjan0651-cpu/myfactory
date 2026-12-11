import { useState } from 'react';
import { Menu } from 'lucide-react';
import { AttendanceWagesModule } from './components/AttendanceWagesModule';
import { AuthModal } from './components/AuthModal';
import { BillsModule } from './components/BillsModule';
import { DemoRoleBanner } from './components/DemoRoleBanner';
import { DieselLogModule } from './components/DieselLogModule';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseModule } from './components/ExpenseModule';
import { OverviewDashboard } from './components/OverviewDashboard';
import { SettingsModule } from './components/SettingsModule';
import { Sidebar } from './components/Sidebar';
import { FactoryProvider, useFactory } from './context/FactoryContext';

function FactoryWorkspace() {
  const { activeSection, currentUser, toastMessage, loadingData } = useFactory();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const sectionLabel: Record<string, string> = {
    overview: 'Operations Overview',
    expenses: 'Expense Management',
    attendance: 'Attendance & Daily Wages',
    bills: 'Operating Bills',
    diesel: 'Diesel & Meter Log',
    settings: 'Settings & Seed Data',
  };

  const renderSection = () => {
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Demo Role Switcher Banner */}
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

            <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              <span className="font-medium text-slate-800">{currentUser.role}</span>
              <span className="hidden sm:inline"> · {currentUser.site}</span>
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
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

      {/* Toast Feedback */}
      {toastMessage && (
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
      )}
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
