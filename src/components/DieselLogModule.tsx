import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fuel,
  Lock,
  Plus,
  X,
} from 'lucide-react';
import { useFactory } from '../context/FactoryContext';
import { formatShortDate, todayISO } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

export function DieselLogModule() {
  const {
    currentUser,
    config,
    dieselLogs,
    createDieselLog,
    acknowledgeDieselDiscrepancy,
    showToast,
  } = useFactory();

  const isSecurityGuard = currentUser.role === 'Security Guard';
  const isSupervisor =
    currentUser.role === 'CEO' ||
    currentUser.role === 'Plant Head' ||
    currentUser.role === 'Department Manager';
  const canLogEntry = isSecurityGuard || isSupervisor;

  const [siteFilter, setSiteFilter] = useState(
    isSecurityGuard ? currentUser.site : 'ALL'
  );
  const [formOpen, setFormOpen] = useState(false);

  // Form states
  const [site, setSite] = useState(currentUser.site || config.sites[0]);
  const [date, setDate] = useState(todayISO());
  const [meterReading, setMeterReading] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [received, setReceived] = useState('0');
  const [dispensed, setDispensed] = useState('0');
  const [physicalClosing, setPhysicalClosing] = useState('');
  const [notes, setNotes] = useState('');

  // Manager acknowledgment input
  const [ackLogId, setAckLogId] = useState<string | null>(null);
  const [ackNote, setAckNote] = useState('');

  const visibleLogs = useMemo(() => {
    const base = isSecurityGuard
      ? dieselLogs.filter((l) => l.site === currentUser.site)
      : dieselLogs;
    return base
      .filter((l) => siteFilter === 'ALL' || l.site === siteFilter)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [dieselLogs, isSecurityGuard, currentUser.site, siteFilter]);

  // Auto-carry forward previous day's physical closing stock for selected site
  const latestSiteLog = useMemo(() => {
    return dieselLogs
      .filter((l) => l.site === site)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0];
  }, [dieselLogs, site]);

  useEffect(() => {
    if (formOpen) {
      setOpeningStock(
        latestSiteLog ? String(latestSiteLog.physicalClosingStock) : '0'
      );
      if (latestSiteLog) {
        setMeterReading(String(latestSiteLog.electricityMeterReading + 1250));
      }
    }
  }, [formOpen, latestSiteLog]);

  const expectedClosing = useMemo(() => {
    const o = Number(openingStock) || 0;
    const r = Number(received) || 0;
    const d = Number(dispensed) || 0;
    return Number((o + r - d).toFixed(2));
  }, [openingStock, received, dispensed]);

  const previewDiscrepancy = useMemo(() => {
    if (physicalClosing === '') return 0;
    return Number((Number(physicalClosing) - expectedClosing).toFixed(2));
  }, [physicalClosing, expectedClosing]);

  const unacknowledgedDiscrepancies = useMemo(
    () => visibleLogs.filter((l) => l.hasDiscrepancy && !l.managerAcknowledged),
    [visibleLogs]
  );

  const handleCreateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (meterReading === '' || physicalClosing === '') {
      showToast(
        'Enter electricity meter reading and physical closing diesel stock.',
        'error'
      );
      return;
    }
    await createDieselLog({
      site,
      date,
      electricityMeterReading: Number(meterReading),
      openingDieselStock: Number(openingStock) || 0,
      litresReceived: Number(received) || 0,
      litresDispensed: Number(dispensed) || 0,
      physicalClosingStock: Number(physicalClosing),
      notes,
    });
    setFormOpen(false);
    setReceived('0');
    setDispensed('0');
    setPhysicalClosing('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Security Guard Diesel & Electricity Meter Log
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daily site meter readings · Auto-carried opening diesel stock · Immutable audit reconciliation
          </p>
        </div>

        {canLogEntry && (
          <button
            type="button"
            onClick={() => {
              setSite(isSecurityGuard ? currentUser.site : config.sites[0]);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Log Daily Reading</span>
          </button>
        )}
      </div>

      {/* Discrepancy Alert Panel */}
      {unacknowledgedDiscrepancies.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-900">
            <AlertTriangle className="h-4 w-4 text-red-700" aria-hidden="true" />
            <span>
              Stock Discrepancy Alert ({unacknowledgedDiscrepancies.length})
            </span>
          </div>
          {unacknowledgedDiscrepancies.map((log) => (
            <div
              key={log.id}
              className="bg-white border border-red-200 rounded-md p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-xs">
                <div className="font-semibold text-slate-900">
                  {log.site} · {formatShortDate(log.date)} · Logged by {log.guardName}
                </div>
                <div className="text-red-800 mt-0.5 font-mono-tabular">
                  Expected Closing: {log.expectedClosingStock} L · Physical Dipstick:{' '}
                  {log.physicalClosingStock} L · Variance:{' '}
                  <strong>{log.discrepancyLitres} L</strong>
                </div>
                {log.notes && (
                  <div className="text-slate-600 mt-0.5">Guard Note: {log.notes}</div>
                )}
              </div>

              {isSupervisor && (
                <div className="shrink-0">
                  {ackLogId === log.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={ackNote}
                        onChange={(e) => setAckNote(e.target.value)}
                        placeholder="Manager investigation note..."
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded w-52"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await acknowledgeDieselDiscrepancy(log.id, ackNote);
                          setAckLogId(null);
                          setAckNote('');
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800 cursor-pointer"
                      >
                        Save Note
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAckLogId(log.id)}
                      className="px-3 py-1.5 text-xs font-medium bg-red-700 text-white rounded hover:bg-red-800 cursor-pointer"
                    >
                      Acknowledge Variance
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Immutable Audit Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              Original guard meter and diesel stock readings are immutable once recorded
            </span>
          </div>

          {!isSecurityGuard && (
            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              aria-label="Filter logs by site"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Sites</option>
              {config.sites.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>

        {visibleLogs.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100">
            <Fuel className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              No meter or diesel logs found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-3">Date · Site</th>
                  <th className="py-2.5 px-3 text-right">Meter (kWh)</th>
                  <th className="py-2.5 px-3 text-right">Opening (L)</th>
                  <th className="py-2.5 px-3 text-right">Received (L)</th>
                  <th className="py-2.5 px-3 text-right">Dispensed (L)</th>
                  <th className="py-2.5 px-3 text-right">Expected (L)</th>
                  <th className="py-2.5 px-3 text-right">Physical (L)</th>
                  <th className="py-2.5 px-3">Reconciliation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleLogs.map((log) => (
                  <tr
                    key={log.id}
                    className={
                      log.hasDiscrepancy ? 'bg-red-50/40 hover:bg-red-50/70' : 'hover:bg-slate-50'
                    }
                  >
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900 font-mono-tabular text-xs">
                        {formatShortDate(log.date)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {log.site} · {log.guardName}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-xs text-slate-800 whitespace-nowrap">
                      {log.electricityMeterReading.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {log.openingDieselStock}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-xs text-emerald-700 whitespace-nowrap">
                      +{log.litresReceived}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-xs text-amber-700 whitespace-nowrap">
                      -{log.litresDispensed}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-xs font-medium text-slate-900 whitespace-nowrap">
                      {log.expectedClosingStock}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-xs font-bold text-slate-900 whitespace-nowrap">
                      {log.physicalClosingStock}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      {log.hasDiscrepancy ? (
                        <div className="space-y-1">
                          <StatusBadge status="Discrepancy" />
                          <div className="text-[11px] font-mono-tabular text-red-700">
                            Variance: {log.discrepancyLitres} L
                          </div>
                          {log.managerAcknowledged && (
                            <div className="text-[11px] text-slate-600 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              <span>
                                Ack ({log.acknowledgedByName}): {log.managerNote}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <StatusBadge status="Reconciled" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log Daily Reading Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Daily Electricity Meter & Diesel Stock Entry
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Guard: {currentUser.name} · Readings become immutable after submit
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLog} className="pt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Site
                  </label>
                  <select
                    value={site}
                    disabled={isSecurityGuard}
                    onChange={(e) => setSite(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                  >
                    {config.sites.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Log Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Main Electricity Meter Reading (kWh)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  required
                  value={meterReading}
                  onChange={(e) => setMeterReading(e.target.value)}
                  placeholder="e.g., 187250"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Opening Diesel Stock (L)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    required
                    value={openingStock}
                    onChange={(e) => setOpeningStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-slate-50 font-mono-tabular"
                  />
                  <span className="text-[11px] text-slate-500">
                    Auto-carried from prev. closing
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Litres Received (L)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    required
                    value={received}
                    onChange={(e) => setReceived(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Litres Dispensed to DG (L)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    required
                    value={dispensed}
                    onChange={(e) => setDispensed(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Physical Closing Stock (L)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    required
                    value={physicalClosing}
                    onChange={(e) => setPhysicalClosing(e.target.value)}
                    placeholder="Dipstick reading"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>

              {/* Live Auto-Reconciliation Check */}
              <div
                className={`p-3 rounded-md border text-xs ${
                  physicalClosing !== '' && Math.abs(previewDiscrepancy) > 0.01
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>Expected Closing (Open + Recv - Disp):</span>
                  <strong className="font-mono-tabular">{expectedClosing} L</strong>
                </div>
                {physicalClosing !== '' && (
                  <div className="flex items-center justify-between mt-1">
                    <span>Stock Variance:</span>
                    <strong className="font-mono-tabular">
                      {previewDiscrepancy === 0
                        ? '0 L (Matched)'
                        : `${previewDiscrepancy} L — Triggers Manager Alert`}
                    </strong>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Shift & Generator Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="DG run hours, seal number, or reason for any variance..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                >
                  Submit Daily Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
