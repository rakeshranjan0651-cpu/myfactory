import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useFactory } from '../context/FactoryContext';
import { uploadAttachment } from '../firebaseConfig';
import type { Department, ExpenseRequest, ExpenseStatus } from '../types';
import { formatDateTime, formatINR } from '../utils/formatters';
import {
  canUserApproveExpense,
  canUserApproveWithinLimit,
  canUserEditExpense,
  canUserVerifyOrPayExpense,
  canViewExpense,
  computeExpenseRoute,
} from '../utils/routing';
import { StatusBadge } from './StatusBadge';

type FilterTab = 'all' | 'pending_me' | 'mine' | 'accounts';

export function ExpenseModule() {
  const {
    currentUser,
    config,
    expenses,
    createExpense,
    updateReturnedOrDraftExpense,
    processExpenseApproval,
    verifyExpenseByAccounts,
    payExpenseByAccounts,
    closeExpenseByAccounts,
    showToast,
  } = useFactory();

  const [tab, setTab] = useState<FilterTab>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRequest | null>(null);
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null);

  // Form states
  const [department, setDepartment] = useState<Department>(
    currentUser.department === 'Executive' || currentUser.department === 'Security'
      ? 'Store'
      : currentUser.department
  );
  const [site, setSite] = useState<string>(currentUser.site);
  const [category, setCategory] = useState<string>(config.categories[0]);
  const [description, setDescription] = useState('');
  const [estimatedAmount, setEstimatedAmount] = useState('');
  const [costCentre, setCostCentre] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submittingForm, setSubmittingForm] = useState(false);

  // Detail modal action inputs
  const [actionNote, setActionNote] = useState('');
  const [actualCostInput, setActualCostInput] = useState('');
  const [paymentRefInput, setPaymentRefInput] = useState('');

  const visibleExpenses = useMemo(
    () => expenses.filter((e) => canViewExpense(currentUser, e)),
    [expenses, currentUser]
  );

  const pendingMyActionCount = useMemo(
    () =>
      visibleExpenses.filter(
        (e) =>
          canUserApproveExpense(currentUser, e) ||
          canUserVerifyOrPayExpense(currentUser, e) ||
          canUserEditExpense(currentUser, e)
      ).length,
    [visibleExpenses, currentUser]
  );

  const filteredExpenses = useMemo(() => {
    return visibleExpenses.filter((e) => {
      if (tab === 'pending_me') {
        const actionable =
          canUserApproveExpense(currentUser, e) ||
          canUserVerifyOrPayExpense(currentUser, e) ||
          canUserEditExpense(currentUser, e);
        if (!actionable) return false;
      } else if (tab === 'mine') {
        if (e.submitterId !== currentUser.uid) return false;
      } else if (tab === 'accounts') {
        if (!['Approved', 'Verified', 'Paid', 'Closed'].includes(e.status)) {
          return false;
        }
      }

      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (deptFilter !== 'ALL' && e.department !== deptFilter) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hit =
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.costCentre.toLowerCase().includes(q) ||
          e.submitterName.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q);
        if (!hit) return false;
      }

      return true;
    });
  }, [visibleExpenses, tab, statusFilter, deptFilter, searchTerm, currentUser]);

  const selectedExpense = useMemo(
    () => expenses.find((e) => e.id === selectedExpenseId) || null,
    [expenses, selectedExpenseId]
  );

  const openNewForm = () => {
    setEditingExpense(null);
    setDepartment(
      currentUser.department === 'Executive' || currentUser.department === 'Security'
        ? 'Store'
        : currentUser.department
    );
    setSite(currentUser.site);
    setCategory(config.categories[0]);
    setDescription('');
    setEstimatedAmount('');
    setCostCentre('');
    setReceiptUrl(null);
    setReceiptFileName(null);
    setFormOpen(true);
  };

  const openEditForm = (exp: ExpenseRequest) => {
    setEditingExpense(exp);
    setDepartment(exp.department);
    setSite(exp.site);
    setCategory(exp.category);
    setDescription(exp.description);
    setEstimatedAmount(String(exp.estimatedAmount));
    setCostCentre(exp.costCentre);
    setReceiptUrl(exp.receiptUrl);
    setReceiptFileName(exp.receiptFileName);
    setSelectedExpenseId(null);
    setFormOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const res = await uploadAttachment('receipts', file);
      setReceiptUrl(res.url);
      setReceiptFileName(res.fileName);
      showToast(`Attached ${res.fileName}`, 'success');
    } catch {
      showToast('Failed to attach receipt file', 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleFormSubmit = async (submitImmediately: boolean) => {
    const amt = Number(estimatedAmount);
    if (!description.trim() || !costCentre.trim() || !amt || amt <= 0) {
      showToast('Please enter description, cost centre, and a valid INR amount.', 'error');
      return;
    }

    setSubmittingForm(true);
    try {
      if (editingExpense) {
        await updateReturnedOrDraftExpense(editingExpense.id, {
          category,
          description,
          estimatedAmount: amt,
          costCentre,
          receiptUrl,
          receiptFileName,
          submitNow: submitImmediately,
        });
      } else {
        await createExpense({
          department,
          site,
          category,
          description,
          estimatedAmount: amt,
          costCentre,
          receiptUrl,
          receiptFileName,
          submitImmediately,
        });
      }
      setFormOpen(false);
    } finally {
      setSubmittingForm(false);
    }
  };

  const previewRoute = computeExpenseRoute(
    department,
    Number(estimatedAmount) || 0,
    currentUser.role,
    config
  );

  const statuses: ExpenseStatus[] = [
    'Draft',
    'Submitted',
    'Returned',
    'Rejected',
    'Approved',
    'Verified',
    'Paid',
    'Closed',
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Expense Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Store Pilot workflow · Department & INR approval routing · Complete audit trail
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Expense Request</span>
        </button>
      </div>

      {/* Segmented Tabs + Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Visible ({visibleExpenses.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('pending_me')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'pending_me'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pending My Action ({pendingMyActionCount})
            </button>
            <button
              type="button"
              onClick={() => setTab('mine')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'mine'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Requests
            </button>
            {(currentUser.role === 'Accounts' ||
              currentUser.role === 'CEO' ||
              currentUser.role === 'Plant Head') && (
              <button
                type="button"
                onClick={() => setTab('accounts')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'accounts'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Verification & Payouts
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search item, cost centre, person..."
                className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
            >
              <option value="ALL">All Departments</option>
              {config.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        {filteredExpenses.length === 0 ? (
          <div className="py-12 text-center border-t border-slate-100">
            <FileText className="h-8 w-8 text-slate-300 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">
              No matching expense requests
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your filters or submit a new expense request.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-3">ID & Description</th>
                  <th className="py-2.5 px-3">Department · Site</th>
                  <th className="py-2.5 px-3">Submitter</th>
                  <th className="py-2.5 px-3">Routed To</th>
                  <th className="py-2.5 px-3 text-right">Est. (INR)</th>
                  <th className="py-2.5 px-3 text-right">Actual (INR)</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredExpenses.map((exp) => {
                  const needsMyAction =
                    canUserApproveExpense(currentUser, exp) ||
                    canUserVerifyOrPayExpense(currentUser, exp) ||
                    canUserEditExpense(currentUser, exp);
                  return (
                    <tr
                      key={exp.id}
                      onClick={() => {
                        setSelectedExpenseId(exp.id);
                        setActionNote('');
                        setActualCostInput(
                          String(exp.actualAmount ?? exp.estimatedAmount)
                        );
                        setPaymentRefInput('');
                      }}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-medium text-slate-900 truncate">
                          {exp.category}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {exp.costCentre} · {exp.description}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {exp.department} · {exp.site}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {exp.submitterName}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {exp.routedToRole === 'None'
                          ? 'Completed / Submitter'
                          : exp.routedToRole}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-medium text-slate-900 whitespace-nowrap">
                        {formatINR(exp.estimatedAmount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatINR(exp.actualAmount)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={exp.status} />
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            needsMyAction ? 'text-blue-600' : 'text-slate-500'
                          }`}
                        >
                          {needsMyAction ? 'Review / Act' : 'Inspect'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New / Edit Expense Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {editingExpense ? 'Edit Expense Request' : 'New Expense Request'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Submitting as {currentUser.name} ({currentUser.role})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close form"
                className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="pt-4 space-y-4">
              {editingExpense?.returnReason && (
                <div className="p-3 rounded-md bg-orange-50 border border-orange-200 text-xs text-orange-900">
                  <strong>Returned Note:</strong> {editingExpense.returnReason}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={department}
                    disabled={Boolean(editingExpense)}
                    onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                  >
                    {config.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Site
                  </label>
                  <select
                    value={site}
                    disabled={Boolean(editingExpense)}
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {config.categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estimated Amount (INR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={estimatedAmount}
                    onChange={(e) => setEstimatedAmount(e.target.value)}
                    placeholder="e.g., 14850"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Cost Centre / Order Reference
                </label>
                <input
                  type="text"
                  value={costCentre}
                  onChange={(e) => setCostCentre(e.target.value)}
                  placeholder="e.g., CC-STR-104 / PO-8821"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description & Justification
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Specify vendor, item quantities, and operational need..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Receipt / Proforma Invoice Attachment
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{uploadingFile ? 'Uploading...' : 'Upload Image / PDF'}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {receiptFileName && (
                    <span className="text-xs text-slate-600 truncate">
                      {receiptFileName}
                    </span>
                  )}
                </div>
              </div>

              {/* Dynamic Routing Preview */}
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600">
                <strong>Approval Route Preview:</strong> On submit, this{' '}
                {department} request routes directly to{' '}
                <strong className="text-slate-900">
                  {previewRoute.routedToRole}
                </strong>
                {department === 'Quality' || department === 'PE/ME'
                  ? ' (Quality & PE/ME policy)'
                  : ''}
                .
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingForm || uploadingFile}
                  onClick={() => handleFormSubmit(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 cursor-pointer disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={submittingForm || uploadingFile}
                  onClick={() => handleFormSubmit(true)}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                >
                  Submit for Approval
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Expense Detail & Audit Trail Drawer */}
      {selectedExpense && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto border-l border-slate-200 p-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-slate-900">
                      {selectedExpense.category}
                    </h2>
                    <StatusBadge status={selectedExpense.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {selectedExpense.id} · {selectedExpense.department} ·{' '}
                    {selectedExpense.site}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedExpenseId(null)}
                  aria-label="Close detail panel"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Financial & Metadata Grid */}
              <div className="grid grid-cols-2 gap-4 p-4 rounded-md bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-xs text-slate-500">Estimated Amount</div>
                  <div className="text-lg font-bold text-slate-900 font-mono-tabular mt-0.5">
                    {formatINR(selectedExpense.estimatedAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Verified Actual Cost</div>
                  <div className="text-lg font-bold text-slate-900 font-mono-tabular mt-0.5">
                    {formatINR(selectedExpense.actualAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Submitter</div>
                  <div className="text-xs font-medium text-slate-800 mt-0.5">
                    {selectedExpense.submitterName} ({selectedExpense.submitterRole})
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Cost Centre / Order</div>
                  <div className="text-xs font-medium text-slate-800 font-mono-tabular mt-0.5">
                    {selectedExpense.costCentre}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-1">
                  Description
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selectedExpense.description}
                </p>
              </div>

              {selectedExpense.receiptFileName && (
                <div className="p-3 rounded-md border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-700 font-medium truncate">
                    Attachment: {selectedExpense.receiptFileName}
                  </span>
                  {selectedExpense.receiptUrl && (
                    <a
                      href={selectedExpense.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 font-medium hover:underline whitespace-nowrap ml-3"
                    >
                      Open Receipt
                    </a>
                  )}
                </div>
              )}

              {selectedExpense.paymentReference && (
                <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <strong>Payment Reference:</strong>{' '}
                  <span className="font-mono-tabular">
                    {selectedExpense.paymentReference}
                  </span>{' '}
                  (Recorded by {selectedExpense.paidByName})
                </div>
              )}

              {/* Hard Rule Self-Approval Guard Notice */}
              {selectedExpense.submitterId === currentUser.uid &&
                selectedExpense.status === 'Submitted' && (
                  <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Self-Approval Blocked:</strong> You submitted this
                      request, so approval, return, and rejection actions are
                      locked for your account. Switch to{' '}
                      <strong>{selectedExpense.routedToRole}</strong> to review.
                    </span>
                  </div>
                )}

              {/* Submitter Edit Action */}
              {canUserEditExpense(currentUser, selectedExpense) && (
                <div className="p-4 rounded-md border border-blue-200 bg-blue-50/50 space-y-2">
                  <div className="text-xs font-semibold text-slate-900">
                    {selectedExpense.status === 'Returned'
                      ? 'Returned for Revision'
                      : 'Draft Expense'}
                  </div>
                  {selectedExpense.returnReason && (
                    <p className="text-xs text-slate-700">
                      Reason: {selectedExpense.returnReason}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditForm(selectedExpense)}
                    className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                  >
                    Edit & Resubmit Request
                  </button>
                </div>
              )}

              {/* Approver Actions (Dept Manager / Plant Head / CEO) */}
              {canUserApproveExpense(currentUser, selectedExpense) && (
                <div className="p-4 rounded-md border border-slate-200 bg-slate-50 space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Approver Decision ({currentUser.role} · Limit{' '}
                    {formatINR(currentUser.approval_limit)})
                  </div>
                  <textarea
                    rows={2}
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder="Optional approval note, or mandatory reason for Return / Reject..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {canUserApproveWithinLimit(currentUser, selectedExpense) ? (
                      <button
                        type="button"
                        onClick={() =>
                          processExpenseApproval(
                            selectedExpense.id,
                            'Approved',
                            actionNote
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          processExpenseApproval(
                            selectedExpense.id,
                            'Escalated',
                            actionNote || 'Exceeds department approval limit'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        <span>Escalate Upward</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        processExpenseApproval(
                          selectedExpense.id,
                          'Returned',
                          actionNote
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-amber-600 text-white rounded-md hover:bg-amber-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Return to Submitter</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        processExpenseApproval(
                          selectedExpense.id,
                          'Rejected',
                          actionNote
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Accounts Verification & Payment Flow */}
              {canUserVerifyOrPayExpense(currentUser, selectedExpense) && (
                <div className="p-4 rounded-md border border-slate-200 bg-slate-50 space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Accounts Verification & Settlement
                  </div>

                  {selectedExpense.status === 'Approved' && (
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Actual Invoice Cost (INR)
                        </label>
                        <input
                          type="number"
                          value={actualCostInput}
                          onChange={(e) => setActualCostInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-mono-tabular"
                        />
                      </div>
                      <input
                        type="text"
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                        placeholder="Verification remark (e.g., GST invoice matched)"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          verifyExpenseByAccounts(
                            selectedExpense.id,
                            Number(actualCostInput) ||
                              selectedExpense.estimatedAmount,
                            actionNote
                          )
                        }
                        className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                      >
                        Verify Bill & Lock Actual Cost
                      </button>
                    </div>
                  )}

                  {selectedExpense.status === 'Verified' && (
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          UTR / NEFT / Cheque Payment Reference
                        </label>
                        <input
                          type="text"
                          value={paymentRefInput}
                          onChange={(e) => setPaymentRefInput(e.target.value)}
                          placeholder="e.g., NEFT-HDFC-26121098"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-mono-tabular"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          payExpenseByAccounts(selectedExpense.id, paymentRefInput)
                        }
                        className="px-3.5 py-2 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700 cursor-pointer"
                      >
                        Record Payment
                      </button>
                    </div>
                  )}

                  {selectedExpense.status === 'Paid' && (
                    <button
                      type="button"
                      onClick={() => closeExpenseByAccounts(selectedExpense.id)}
                      className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
                    >
                      Close Expense Request
                    </button>
                  )}
                </div>
              )}

              {/* Audit Trail */}
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-3">
                  Timestamped Audit Trail ({selectedExpense.auditTrail.length})
                </h3>
                <div className="space-y-3 border-l border-slate-200 pl-4 ml-1">
                  {selectedExpense.auditTrail.map((entry) => (
                    <div key={entry.id} className="text-xs">
                      <div className="font-medium text-slate-900">
                        {entry.action}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {entry.actorName} ({entry.actorRole}) ·{' '}
                        <span className="font-mono-tabular">
                          {formatDateTime(entry.timestamp)}
                        </span>
                      </div>
                      {entry.note && (
                        <div className="mt-1 text-slate-600 italic">
                          "{entry.note}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
