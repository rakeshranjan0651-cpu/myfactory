import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Plus, Upload, X } from 'lucide-react';
import { useFactory } from '../context/FactoryContext';
import { uploadAttachment } from '../firebaseConfig';
import type { BillType } from '../types';
import { formatINR, formatShortDate, todayISO } from '../utils/formatters';
import { AttachmentModal } from './AttachmentModal';
import { StatusBadge } from './StatusBadge';

export function BillsModule() {
  const { currentUser, config, bills, createOperatingBill, markBillPaid, showToast } =
    useFactory();

  const canCreateOrPay =
    currentUser.role === 'CEO' ||
    currentUser.role === 'Plant Head' ||
    currentUser.role === 'Accounts';

  const [siteFilter, setSiteFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);

  const [site, setSite] = useState(config.sites[0]);
  const [billType, setBillType] = useState<BillType>('Electricity');
  const [providerName, setProviderName] = useState('MSEDCL Industrial');
  const [billingPeriod, setBillingPeriod] = useState('Dec 2026');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);
  const [invoiceFileName, setInvoiceFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<{
    url: string;
    fileName: string | null;
  } | null>(null);

  const [payingBillId, setPayingBillId] = useState<string | null>(null);
  const [payRef, setPayRef] = useState('');

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (siteFilter !== 'ALL' && b.site !== siteFilter) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      return true;
    });
  }, [bills, siteFilter, statusFilter]);

  const totalDue = useMemo(
    () =>
      bills
        .filter((b) => b.status === 'Due' || b.status === 'Overdue')
        .reduce((acc, b) => acc + b.amount, 0),
    [bills]
  );

  const overdueTotal = useMemo(
    () =>
      bills
        .filter((b) => b.status === 'Overdue')
        .reduce((acc, b) => acc + b.amount, 0),
    [bills]
  );

  const handleInvoiceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadAttachment('invoices', file);
      setInvoiceUrl(res.url);
      setInvoiceFileName(res.fileName);
      showToast(
        res.storageMode === 'inline'
          ? `Attached ${res.fileName} (saved inline)`
          : `Uploaded ${res.fileName}`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to upload invoice',
        'error'
      );
    } finally {
      setUploading(false);
      input.value = '';
    }
  };

  const handleSubmitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!providerName.trim() || !billingPeriod.trim() || !numAmt || numAmt <= 0) {
      showToast('Enter provider, period, and valid INR amount.', 'error');
      return;
    }
    try {
      await createOperatingBill({
        site,
        billType,
        providerName,
        billingPeriod,
        amount: numAmt,
        dueDate,
        invoiceUrl,
        invoiceFileName,
      });
      setFormOpen(false);
      setAmount('');
      setInvoiceUrl(null);
      setInvoiceFileName(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save operating bill.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Operating Bills
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Site-wise electricity, generator fuel, and utility invoices
          </p>
        </div>

        {canCreateOrPay && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Log Operating Bill</span>
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Outstanding (Due + Overdue)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-tabular">
            {formatINR(totalDue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Overdue Amount</div>
          <div className="mt-1.5 text-2xl font-bold text-red-700 font-mono-tabular">
            {formatINR(overdueTotal)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Bills Tracked</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-tabular">
            {bills.length}
          </div>
        </div>
      </div>

      {/* Bills Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Utility & Generator Ledger
          </h2>
          <div className="flex items-center gap-2">
            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              aria-label="Filter bills by site"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Sites</option>
              {config.sites.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter bills by status"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="Due">Due</option>
              <option value="Overdue">Overdue</option>
              <option value="Paid">Paid</option>
            </select>
          </div>
        </div>

        {filteredBills.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100">
            <FileSpreadsheet className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              No operating bills match your filters
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-3">Site · Type</th>
                  <th className="py-2.5 px-3">Provider</th>
                  <th className="py-2.5 px-3">Billing Period</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3 text-right">Amount (INR)</th>
                  <th className="py-2.5 px-3">Invoice</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{bill.site}</div>
                      <div className="text-xs text-slate-500">{bill.billType}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {bill.providerName}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {bill.billingPeriod}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {formatShortDate(bill.dueDate)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      {formatINR(bill.amount)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {bill.invoiceUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewInvoice({
                              url: bill.invoiceUrl!,
                              fileName: bill.invoiceFileName,
                            })
                          }
                          className="text-blue-600 hover:underline cursor-pointer"
                        >
                          {bill.invoiceFileName || 'View Invoice'}
                        </button>
                      ) : (
                        bill.invoiceFileName || '—'
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={bill.status} />
                      {bill.paymentRef && (
                        <div className="text-[11px] text-slate-500 font-mono-tabular mt-1">
                          {bill.paymentRef}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {canCreateOrPay && bill.status !== 'Paid' && (
                        <>
                          {payingBillId === bill.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="text"
                                value={payRef}
                                onChange={(e) => setPayRef(e.target.value)}
                                placeholder="UTR / Ref"
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded font-mono-tabular"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  await markBillPaid(bill.id, payRef);
                                  setPayingBillId(null);
                                  setPayRef('');
                                }}
                                className="px-2.5 py-1 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700 cursor-pointer"
                              >
                                Confirm
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPayingBillId(bill.id)}
                              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                            >
                              Mark Paid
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

      {/* Add Bill Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Log Operating Bill
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitBill} className="pt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Site
                  </label>
                  <select
                    value={site}
                    onChange={(e) => setSite(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                    Bill Type
                  </label>
                  <select
                    value={billType}
                    onChange={(e) => setBillType(e.target.value as BillType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Electricity">Electricity</option>
                    <option value="Generator / DG">Generator / DG</option>
                    <option value="Water & Utility">Water & Utility</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Provider Name
                </label>
                <input
                  type="text"
                  required
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Billing Period
                  </label>
                  <input
                    type="text"
                    required
                    value={billingPeriod}
                    onChange={(e) => setBillingPeriod(e.target.value)}
                    placeholder="Dec 2026"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount (INR)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g., 245000"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice File (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Attach Invoice'}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleInvoiceUpload}
                      className="hidden"
                    />
                  </label>
                  {invoiceFileName && (
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-slate-600 truncate">
                        {invoiceFileName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setInvoiceUrl(null);
                          setInvoiceFileName(null);
                        }}
                        aria-label="Remove invoice file"
                        className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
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
                  disabled={uploading}
                  className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                >
                  Save Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <AttachmentModal
        url={previewInvoice?.url || null}
        fileName={previewInvoice?.fileName || null}
        onClose={() => setPreviewInvoice(null)}
      />
    </div>
  );
}
