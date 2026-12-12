import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Fuel,
  ReceiptIndianRupee,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo } from 'react';
import { useFactory } from '../context/FactoryContext';
import { PLANT_DEPARTMENTS } from '../types';
import { formatDateTime, formatINR, todayISO } from '../utils/formatters';
import {
  canUserApproveExpense,
  canUserEditExpense,
  canUserVerifyOrPayExpense,
  canViewExpense,
} from '../utils/routing';
import { isSectionPermitted } from '../utils/permissions';
import { StatusBadge } from './StatusBadge';

export function OverviewDashboard() {
  const {
    currentUser,
    expenses,
    attendance,
    bills,
    dieselLogs,
    setActiveSection,
  } = useFactory();

  const visibleExpenses = useMemo(
    () => expenses.filter((e) => canViewExpense(currentUser, e)),
    [expenses, currentUser]
  );

  const pendingActionExpenses = useMemo(
    () =>
      visibleExpenses.filter(
        (e) =>
          canUserApproveExpense(currentUser, e) ||
          canUserVerifyOrPayExpense(currentUser, e) ||
          canUserEditExpense(currentUser, e)
      ),
    [visibleExpenses, currentUser]
  );

  const openPipelineTotal = useMemo(
    () =>
      visibleExpenses
        .filter((e) => e.status !== 'Rejected' && e.status !== 'Closed')
        .reduce((acc, e) => acc + (e.actualAmount ?? e.estimatedAmount), 0),
    [visibleExpenses]
  );

  const mySubmittedExpenses = useMemo(
    () => visibleExpenses.filter((e) => e.submitterId === currentUser.uid),
    [visibleExpenses, currentUser.uid]
  );

  const myRejectedExpenses = useMemo(
    () => mySubmittedExpenses.filter((e) => e.status === 'Rejected'),
    [mySubmittedExpenses]
  );

  const today = todayISO();
  const visibleAttendance = useMemo(() => {
    if (
      currentUser.role === 'CEO' ||
      currentUser.role === 'Plant Head' ||
      currentUser.role === 'Accounts'
    ) {
      return attendance;
    }
    if (currentUser.role === 'Department Manager') {
      return attendance.filter((a) => a.department === currentUser.department);
    }
    return attendance.filter((a) => a.userId === currentUser.uid);
  }, [attendance, currentUser]);

  const activeOnShiftToday = useMemo(
    () =>
      visibleAttendance.filter(
        (a) => a.date === today && a.status === 'Clocked In'
      ).length,
    [visibleAttendance, today]
  );

  const pendingCorrectionsCount = useMemo(
    () =>
      visibleAttendance.filter((a) => a.status === 'Correction Pending').length,
    [visibleAttendance]
  );

  const overdueBills = useMemo(
    () => bills.filter((b) => b.status === 'Overdue'),
    [bills]
  );

  const unackDiscrepancies = useMemo(
    () => dieselLogs.filter((l) => l.hasDiscrepancy && !l.managerAcknowledged),
    [dieselLogs]
  );

  const canSeeAllDepartments =
    currentUser.role === 'CEO' ||
    currentUser.role === 'Plant Head' ||
    currentUser.role === 'Accounts';

  const canSeeOpsAlerts =
    currentUser.role === 'CEO' ||
    currentUser.role === 'Plant Head' ||
    currentUser.role === 'Department Manager' ||
    currentUser.role === 'Accounts';

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Operations Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {currentUser.role} · {currentUser.department} · {currentUser.site}
          </p>
        </div>
        {isSectionPermitted(currentUser, 'expenses') && (
          <button
            type="button"
            onClick={() => setActiveSection('expenses')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Open Expense Workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending My Action</span>
            <ReceiptIndianRupee className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {pendingActionExpenses.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {myRejectedExpenses.length > 0
              ? `${myRejectedExpenses.length} rejected request${myRejectedExpenses.length > 1 ? 's' : ''} · review below`
              : 'Requests awaiting your decision'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Expense Pipeline</span>
            <CheckCircle2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {formatINR(openPipelineTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {visibleExpenses.filter((e) => e.status !== 'Closed' && e.status !== 'Rejected').length}{' '}
            open requests in scope
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Attendance & Shifts</span>
            <Users className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {activeOnShiftToday}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Clocked in today · {pendingCorrectionsCount} correction pending
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Facility Alerts</span>
            <Fuel className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {canSeeOpsAlerts ? unackDiscrepancies.length + overdueBills.length : 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {canSeeOpsAlerts
              ? `${unackDiscrepancies.length} diesel variance · ${overdueBills.length} overdue bill`
              : 'Restricted to supervisors & accounts'}
          </div>
        </div>
      </div>

      {/* Rejected Expense Alert Banner for Submitter */}
      {myRejectedExpenses.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <XCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-red-900">
                {myRejectedExpenses.length} Expense Request
                {myRejectedExpenses.length > 1 ? 's Were' : ' Was'} Rejected
              </h2>
              <p className="text-xs text-red-800 mt-1">
                {myRejectedExpenses[0].category} ({formatINR(myRejectedExpenses[0].estimatedAmount)}):{' '}
                <strong>
                  {myRejectedExpenses[0].rejectionReason || 'Rejected by approver.'}
                </strong>
              </p>
            </div>
          </div>
          {isSectionPermitted(currentUser, 'expenses') && (
            <button
              type="button"
              onClick={() => setActiveSection('expenses')}
              className="px-3.5 py-2 text-xs font-medium bg-red-700 text-white rounded-md hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View in Expenses
            </button>
          )}
        </div>
      )}

      {/* Diesel Stock Discrepancy Alert Banner for Managers / Plant Head / CEO */}
      {canSeeOpsAlerts && unackDiscrepancies.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-red-900">
                Diesel Stock Reconciliation Discrepancy Detected
              </h2>
              <p className="text-xs text-red-800 mt-1">
                {unackDiscrepancies[0].site} on {unackDiscrepancies[0].date}: Expected{' '}
                <span className="font-mono-tabular font-semibold">
                  {unackDiscrepancies[0].expectedClosingStock} L
                </span>{' '}
                vs Physical{' '}
                <span className="font-mono-tabular font-semibold">
                  {unackDiscrepancies[0].physicalClosingStock} L
                </span>{' '}
                (Variance:{' '}
                <span className="font-mono-tabular font-semibold">
                  {unackDiscrepancies[0].discrepancyLitres} L
                </span>
                ). Original guard readings are locked in the audit log.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('diesel')}
            className="px-3.5 py-2 text-xs font-medium bg-red-700 text-white rounded-md hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inspect & Acknowledge
          </button>
        </div>
      )}

      {/* Pending My Action Queue */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pending My Action Queue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Items routed to {currentUser.role} requiring approval, revision, or verification
            </p>
          </div>
          {isSectionPermitted(currentUser, 'expenses') && (
            <button
              type="button"
              onClick={() => setActiveSection('expenses')}
              className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap cursor-pointer"
            >
              View all expenses
            </button>
          )}
        </div>

        {pendingActionExpenses.length === 0 ? (
          <div className="p-8 text-center">
            <Clock className="h-8 w-8 text-slate-300 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">
              No pending actions in your queue
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {currentUser.role === 'CEO'
                ? 'Use the CEO Role Preview bar above or review items in Expenses.'
                : 'Your approval and revision queue is currently clear.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Request</th>
                  <th className="py-2.5 px-4">Department</th>
                  <th className="py-2.5 px-4">Submitter</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pendingActionExpenses.map((exp) => (
                  <tr
                    key={exp.id}
                    onClick={() => setActiveSection('expenses')}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-900 truncate">
                        {exp.category}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {exp.description}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {exp.department} · {exp.site}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {exp.submitterName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-medium text-slate-900 whitespace-nowrap">
                      {formatINR(exp.estimatedAmount)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={exp.status} />
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                      {formatDateTime(exp.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* My Submitted Expenses & Decisions (shows Rejected, Returned, Approved, Paid, Closed) */}
      {mySubmittedExpenses.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                My Submitted Expenses & Decisions ({mySubmittedExpenses.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All expense requests you submitted, including rejected, returned, and settled items
              </p>
            </div>
            {isSectionPermitted(currentUser, 'expenses') && (
              <button
                type="button"
                onClick={() => setActiveSection('expenses')}
                className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap cursor-pointer"
              >
                Open Expenses
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Request</th>
                  <th className="py-2.5 px-4">Decision / Reason</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {mySubmittedExpenses.slice(0, 10).map((exp) => {
                  const decisionNote =
                    exp.status === 'Rejected'
                      ? exp.rejectionReason || 'Rejected by approver'
                      : exp.status === 'Returned'
                      ? exp.returnReason || 'Returned for edits'
                      : exp.paymentReference
                      ? `Ref: ${exp.paymentReference}`
                      : exp.routedToRole !== 'None'
                      ? `With ${exp.routedToRole}`
                      : 'Completed';
                  return (
                    <tr
                      key={exp.id}
                      onClick={() => {
                        if (isSectionPermitted(currentUser, 'expenses')) {
                          setActiveSection('expenses');
                        }
                      }}
                      className={`hover:bg-slate-50 transition-colors ${
                        isSectionPermitted(currentUser, 'expenses')
                          ? 'cursor-pointer'
                          : ''
                      }`}
                    >
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-slate-900 truncate">
                          {exp.category}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {exp.costCentre} · {exp.description}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-xs text-xs">
                        <span
                          className={
                            exp.status === 'Rejected'
                              ? 'text-red-700 font-medium'
                              : exp.status === 'Returned'
                              ? 'text-orange-700 font-medium'
                              : 'text-slate-600'
                          }
                        >
                          {decisionNote}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-medium text-slate-900 whitespace-nowrap">
                        {formatINR(exp.estimatedAmount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={exp.status} />
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                        {formatDateTime(exp.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7-Department Plant Visibility Grid (Plant Head & CEO) */}
      {canSeeAllDepartments && (
        <div className="bg-white border border-slate-200 rounded-lg">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              7-Department Plant Rollup
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Expense requests and active attendance across Store, Quality, PE/ME, PPC, Customer Coordination, Accounts, and Consultation
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Department</th>
                  <th className="py-2.5 px-4">Approval Routing</th>
                  <th className="py-2.5 px-4 text-right">Requests</th>
                  <th className="py-2.5 px-4 text-right">Total Value</th>
                  <th className="py-2.5 px-4 text-right">Shift Logs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {PLANT_DEPARTMENTS.map((dept) => {
                  const deptExpenses = expenses.filter((e) => e.department === dept);
                  const deptTotal = deptExpenses.reduce(
                    (sum, e) => sum + (e.actualAmount ?? e.estimatedAmount),
                    0
                  );
                  const deptAttendance = attendance.filter(
                    (a) => a.department === dept
                  ).length;
                  const routingText =
                    dept === 'Quality' || dept === 'PE/ME'
                      ? 'Direct to CEO'
                      : 'Dept Manager → Plant Head → CEO';
                  return (
                    <tr key={dept} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {dept}
                        {dept === 'Store' && (
                          <span className="ml-2 text-xs font-normal text-blue-700">
                            · Pilot Priority
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {routingText}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                        {deptExpenses.length}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-medium text-slate-900">
                        {formatINR(deptTotal)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                        {deptAttendance}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
