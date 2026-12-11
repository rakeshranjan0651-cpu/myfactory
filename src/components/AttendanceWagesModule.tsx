import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  Edit3,
  LogIn,
  LogOut,
  Plus,
  X,
  XCircle,
} from 'lucide-react';
import { useFactory } from '../context/FactoryContext';
import type { AttendanceRecord } from '../types';
import {
  formatDateTime,
  formatINR,
  formatShortDate,
  formatTimeOnly,
} from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

export function AttendanceWagesModule() {
  const {
    currentUser,
    users,
    attendance,
    wagePayouts,
    clockIn,
    clockOut,
    requestAttendanceCorrection,
    reviewAttendanceCorrection,
    confirmWageDays,
    recordWagePayout,
    createWagePeriodEntry,
    showToast,
  } = useFactory();

  const isSupervisor =
    currentUser.role === 'CEO' ||
    currentUser.role === 'Plant Head' ||
    currentUser.role === 'Department Manager';
  const isAccountsOrCEO =
    currentUser.role === 'Accounts' || currentUser.role === 'CEO';

  const canViewWages =
    currentUser.role === 'Daily-Wage Worker' ||
    isSupervisor ||
    currentUser.role === 'Accounts';

  const [subTab, setSubTab] = useState<'attendance' | 'wages'>('attendance');

  // Correction Request Modal
  const [correctingRecord, setCorrectingRecord] =
    useState<AttendanceRecord | null>(null);
  const [reqClockIn, setReqClockIn] = useState('');
  const [reqClockOut, setReqClockOut] = useState('');
  const [reqReason, setReqReason] = useState('');

  // Wage confirmation inline edit
  const [editingWageId, setEditingWageId] = useState<string | null>(null);
  const [daysInput, setDaysInput] = useState('');
  const [payingWageId, setPayingWageId] = useState<string | null>(null);
  const [wagePayRef, setWagePayRef] = useState('');

  // New wage period modal
  const [newWageOpen, setNewWageOpen] = useState(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [periodLabel, setPeriodLabel] = useState('Dec 01 – Dec 15, 2026');
  const [periodStart, setPeriodStart] = useState('2026-12-01');
  const [periodEnd, setPeriodEnd] = useState('2026-12-15');
  const [initialDays, setInitialDays] = useState('10');

  const activeShift = useMemo(
    () =>
      attendance.find(
        (a) => a.userId === currentUser.uid && a.clockOut === null
      ) || null,
    [attendance, currentUser.uid]
  );

  const visibleAttendance = useMemo(() => {
    if (
      currentUser.role === 'CEO' ||
      currentUser.role === 'Plant Head' ||
      currentUser.role === 'Accounts'
    ) {
      return attendance;
    }
    if (currentUser.role === 'Department Manager') {
      return attendance.filter(
        (a) =>
          a.department === currentUser.department ||
          a.userId === currentUser.uid
      );
    }
    return attendance.filter((a) => a.userId === currentUser.uid);
  }, [attendance, currentUser]);

  const pendingCorrections = useMemo(
    () =>
      visibleAttendance.filter((a) => a.status === 'Correction Pending'),
    [visibleAttendance]
  );

  const visibleWages = useMemo(() => {
    if (
      currentUser.role === 'CEO' ||
      currentUser.role === 'Plant Head' ||
      currentUser.role === 'Accounts'
    ) {
      return wagePayouts;
    }
    if (currentUser.role === 'Department Manager') {
      return wagePayouts.filter((w) => w.department === currentUser.department);
    }
    return wagePayouts.filter((w) => w.workerId === currentUser.uid);
  }, [wagePayouts, currentUser]);

  const dailyWageWorkers = useMemo(
    () => users.filter((u) => u.role === 'Daily-Wage Worker'),
    [users]
  );

  const openCorrectionModal = (rec: AttendanceRecord) => {
    setCorrectingRecord(rec);
    const baseDate = rec.date;
    setReqClockIn(
      rec.clockIn
        ? rec.clockIn.slice(0, 16)
        : `${baseDate}T08:00`
    );
    setReqClockOut(
      rec.clockOut
        ? rec.clockOut.slice(0, 16)
        : `${baseDate}T17:00`
    );
    setReqReason('');
  };

  const submitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingRecord) return;
    if (!reqClockIn || !reqClockOut || !reqReason.trim()) {
      showToast('Enter both times and a correction reason.', 'error');
      return;
    }
    await requestAttendanceCorrection(correctingRecord.id, {
      requestedClockIn: new Date(reqClockIn).toISOString(),
      requestedClockOut: new Date(reqClockOut).toISOString(),
      reason: reqReason.trim(),
    });
    setCorrectingRecord(null);
  };

  const handleCreateWageEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const workerId = selectedWorkerId || dailyWageWorkers[0]?.uid;
    if (!workerId) {
      showToast('No daily-wage workers found.', 'error');
      return;
    }
    await createWagePeriodEntry({
      workerId,
      periodLabel,
      periodStart,
      periodEnd,
      confirmedDays: Number(initialDays) || 0,
    });
    setNewWageOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header + One-Tap Clock In / Clock Out */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Attendance & Daily Wages
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            One-tap shift clock in/out · Supervisor corrections · Daily-wage calculation & payouts
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activeShift ? (
            <button
              type="button"
              onClick={() => clockOut(activeShift.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>
                Clock Out (In since {formatTimeOnly(activeShift.clockIn)})
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={clockIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Clock In Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'attendance'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Attendance & Shift Logs ({visibleAttendance.length})
          </button>
          {canViewWages && (
            <button
              type="button"
              onClick={() => setSubTab('wages')}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'wages'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily Wages Ledger ({visibleWages.length})
            </button>
          )}
        </div>

        {subTab === 'wages' && (isSupervisor || isAccountsOrCEO) && (
          <button
            type="button"
            onClick={() => {
              setSelectedWorkerId(dailyWageWorkers[0]?.uid || '');
              setNewWageOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Wage Period Entry</span>
          </button>
        )}
      </div>

      {subTab === 'attendance' ? (
        <div className="space-y-5">
          {/* Supervisor Correction Queue */}
          {isSupervisor && pendingCorrections.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                <span>
                  Pending Attendance Corrections ({pendingCorrections.length})
                </span>
              </div>
              <div className="space-y-2">
                {pendingCorrections.map((rec) => (
                  <div
                    key={rec.id}
                    className="bg-white border border-amber-200 rounded-md p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">
                        {rec.userName} · {rec.department} ·{' '}
                        {formatShortDate(rec.date)}
                      </div>
                      <div className="text-slate-600 mt-0.5 font-mono-tabular">
                        Requested:{' '}
                        {formatTimeOnly(rec.correctionRequest?.requestedClockIn)} →{' '}
                        {formatTimeOnly(rec.correctionRequest?.requestedClockOut)}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Reason: {rec.correctionRequest?.reason}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => reviewAttendanceCorrection(rec.id, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewAttendanceCorrection(rec.id, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attendance Table */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {isSupervisor || currentUser.role === 'Accounts'
                    ? 'Workforce Attendance Register'
                    : 'My Shift History'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daily clock timestamps and shift duration tracking
                </p>
              </div>
            </div>

            {visibleAttendance.length === 0 ? (
              <div className="p-8 text-center">
                <Clock className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">
                  No attendance entries yet
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Employee</th>
                      <th className="py-2.5 px-4">Dept · Site</th>
                      <th className="py-2.5 px-4">Clock In</th>
                      <th className="py-2.5 px-4">Clock Out</th>
                      <th className="py-2.5 px-4 text-right">Hours</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {visibleAttendance.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                          {formatShortDate(rec.date)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-900">
                            {rec.userName}
                          </div>
                          <div className="text-xs text-slate-500">{rec.role}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {rec.department} · {rec.site}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                          {formatTimeOnly(rec.clockIn)}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                          {rec.clockOut ? formatTimeOnly(rec.clockOut) : 'Active'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-xs font-medium text-slate-900 whitespace-nowrap">
                          {rec.hoursWorked !== null ? `${rec.hoursWorked} h` : '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusBadge status={rec.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {rec.userId === currentUser.uid &&
                            rec.status !== 'Correction Pending' && (
                              <button
                                type="button"
                                onClick={() => openCorrectionModal(rec)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Request Correction</span>
                              </button>
                            )}
                          {rec.userId === currentUser.uid &&
                            rec.status === 'Clocked In' && (
                              <button
                                type="button"
                                onClick={() => clockOut(rec.id)}
                                className="ml-3 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                              >
                                Clock Out
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Daily Wages Tab */
        <div className="bg-white border border-slate-200 rounded-lg">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Daily-Wage Calculation & Payout Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-calculated as <code className="font-mono">confirmed_days × daily_rate (INR)</code>
            </p>
          </div>

          {visibleWages.length === 0 ? (
            <div className="p-8 text-center">
              <Banknote className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                No wage records available
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Worker</th>
                    <th className="py-2.5 px-4">Wage Period</th>
                    <th className="py-2.5 px-4 text-right">Daily Rate</th>
                    <th className="py-2.5 px-4 text-right">Payable Days</th>
                    <th className="py-2.5 px-4 text-right">Amount Owed</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleWages.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {w.workerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {w.department} · {w.site}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {w.periodLabel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                        {formatINR(w.dailyRate)}/day
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-900 whitespace-nowrap">
                        {editingWageId === w.id ? (
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={daysInput}
                            onChange={(e) => setDaysInput(e.target.value)}
                            className="w-20 px-2 py-1 text-right border border-blue-400 rounded text-xs font-mono-tabular"
                          />
                        ) : (
                          `${w.confirmedDays} days`
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {editingWageId === w.id
                          ? formatINR((Number(daysInput) || 0) * w.dailyRate)
                          : formatINR(w.amountOwed)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={w.status} />
                        {w.paymentRef && (
                          <div className="text-[11px] text-slate-500 font-mono-tabular mt-1">
                            {w.paymentRef} · {formatDateTime(w.paidAt)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        {isSupervisor && w.status !== 'Paid' && (
                          <>
                            {editingWageId === w.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await confirmWageDays(
                                    w.id,
                                    Number(daysInput) || 0
                                  );
                                  setEditingWageId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer"
                              >
                                Save & Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWageId(w.id);
                                  setDaysInput(String(w.confirmedDays));
                                }}
                                className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                              >
                                Confirm Days
                              </button>
                            )}
                          </>
                        )}

                        {isAccountsOrCEO && w.status === 'Confirmed' && (
                          <>
                            {payingWageId === w.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={wagePayRef}
                                  onChange={(e) => setWagePayRef(e.target.value)}
                                  placeholder="UPI/Cash Ref"
                                  className="w-28 px-2 py-1 text-xs border border-slate-300 rounded font-mono-tabular"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await recordWagePayout(w.id, wagePayRef);
                                    setPayingWageId(null);
                                    setWagePayRef('');
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700 cursor-pointer"
                                >
                                  Pay
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPayingWageId(w.id)}
                                className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                              >
                                Record Payout
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Attendance Correction Request Modal */}
      {correctingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Request Attendance Correction
              </h3>
              <button
                type="button"
                onClick={() => setCorrectingRecord(null)}
                className="h-8 w-8 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitCorrection} className="pt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Actual Clock In
                </label>
                <input
                  type="datetime-local"
                  required
                  value={reqClockIn}
                  onChange={(e) => setReqClockIn(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Actual Clock Out
                </label>
                <input
                  type="datetime-local"
                  required
                  value={reqClockOut}
                  onChange={(e) => setReqClockOut(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reason for Missed Entry
                </label>
                <textarea
                  rows={2}
                  required
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="e.g., Gate scanner offline during shift exit"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectingRecord(null)}
                  className="px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                >
                  Submit Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Wage Entry Modal */}
      {newWageOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                New Daily-Wage Period Entry
              </h3>
              <button
                type="button"
                onClick={() => setNewWageOpen(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateWageEntry} className="pt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Daily-Wage Worker
                </label>
                <select
                  value={selectedWorkerId}
                  onChange={(e) => setSelectedWorkerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {dailyWageWorkers.map((w) => (
                    <option key={w.uid} value={w.uid}>
                      {w.name} ({w.department} · ₹{w.daily_rate ?? 650}/day)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Period Label
                </label>
                <input
                  type="text"
                  required
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Payable Days
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={initialDays}
                  onChange={(e) => setInitialDays(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewWageOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                >
                  Create Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
