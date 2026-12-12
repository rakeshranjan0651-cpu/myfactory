import React, { useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Database,
  Plus,
  RotateCcw,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useFactory } from '../context/FactoryContext';
import { firebaseConfig } from '../firebaseConfig';
import {
  ALL_DEPARTMENTS,
  ALL_ROLES,
  DEFAULT_GUEST_PERMISSIONS,
  getDefaultPermissionsForRole,
  PERMISSION_LABELS,
  type Department,
  type UserPermissions,
  type UserProfile,
  type UserRole,
} from '../types';
import { formatDateTime, formatINR, generateDocId } from '../utils/formatters';

export function SettingsModule() {
  const {
    currentUser,
    isFirebaseConfigured,
    firebaseStatusMessage,
    firebaseUser,
    users,
    config,
    upsertUserProfile,
    updateFactoryConfig,
    seedDatabase,
    resetDemoLocalState,
    showToast,
  } = useFactory();

  const isCEO = currentUser.role === 'CEO';
  const [seeding, setSeeding] = useState(false);

  // CEO Config state
  const [deptMgrLimit, setDeptMgrLimit] = useState(
    String(config.defaultLimits['Department Manager'])
  );
  const [plantHeadLimit, setPlantHeadLimit] = useState(
    String(config.defaultLimits['Plant Head'])
  );
  const [newCategory, setNewCategory] = useState('');
  const [newSite, setNewSite] = useState('');

  // Add/Edit/Approve User Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState<UserRole>('Staff');
  const [uApproved, setUApproved] = useState<boolean>(true);
  const [uPermissions, setUPermissions] = useState<UserPermissions>(
    getDefaultPermissionsForRole('Staff')
  );
  const [uDept, setUDept] = useState<Department>('Store');
  const [uSite, setUSite] = useState(config.sites[0]);
  const [uLimit, setULimit] = useState('0');
  const [uDailyRate, setUDailyRate] = useState('650');

  const pendingUsers = users.filter((u) => !u.approved || u.role === 'guest');
  const approvedUsers = users.filter((u) => u.approved && u.role !== 'guest');

  const handleSeedClick = async () => {
    setSeeding(true);
    try {
      await seedDatabase();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Seed failed', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveLimits = async () => {
    await updateFactoryConfig({
      ...config,
      defaultLimits: {
        ...config.defaultLimits,
        'Department Manager': Number(deptMgrLimit) || 25000,
        'Plant Head': Number(plantHeadLimit) || 250000,
      },
    });
  };

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return;
    if (config.categories.includes(newCategory.trim())) return;
    await updateFactoryConfig({
      ...config,
      categories: [...config.categories, newCategory.trim()],
    });
    setNewCategory('');
  };

  const handleAddSite = async () => {
    if (!newSite.trim()) return;
    if (config.sites.includes(newSite.trim())) return;
    await updateFactoryConfig({
      ...config,
      sites: [...config.sites, newSite.trim()],
    });
    setNewSite('');
  };

  const openUserModal = (existing?: UserProfile, approveMode = false) => {
    if (existing) {
      const initialRole: UserRole =
        approveMode && existing.role === 'guest' ? 'Staff' : existing.role;
      const initialPermissions =
        approveMode && existing.role === 'guest'
          ? getDefaultPermissionsForRole(initialRole)
          : existing.permissions || getDefaultPermissionsForRole(initialRole);

      setEditingUser(existing);
      setUName(existing.name);
      setUEmail(existing.email);
      setURole(initialRole);
      setUApproved(approveMode ? true : existing.approved);
      setUPermissions({ ...initialPermissions });
      setUDept(existing.department);
      setUSite(existing.site);
      setULimit(String(existing.approval_limit));
      setUDailyRate(String(existing.daily_rate ?? 650));
    } else {
      setEditingUser(null);
      setUName('');
      setUEmail('');
      setURole('Staff');
      setUApproved(true);
      setUPermissions(getDefaultPermissionsForRole('Staff'));
      setUDept('Store');
      setUSite(config.sites[0]);
      setULimit('0');
      setUDailyRate('650');
    }
    setUserModalOpen(true);
  };

  const handleRoleChangeInModal = (nextRole: UserRole) => {
    setURole(nextRole);
    setUPermissions(getDefaultPermissionsForRole(nextRole));
    if (nextRole === 'guest') {
      setUApproved(false);
      setULimit('0');
    } else {
      setUApproved(true);
      if (nextRole === 'Department Manager') {
        setULimit(String(config.defaultLimits['Department Manager']));
      } else if (nextRole === 'Plant Head') {
        setULimit(String(config.defaultLimits['Plant Head']));
      } else if (nextRole === 'CEO') {
        setULimit(String(config.defaultLimits.CEO));
      } else {
        setULimit('0');
      }
    }
  };

  const togglePermission = (key: keyof UserPermissions) => {
    setUPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uName.trim() || !uEmail.trim()) return;
    const isGuest = uRole === 'guest';
    const finalApproved = isGuest ? false : uApproved;
    const finalPermissions = finalApproved
      ? uPermissions
      : { ...DEFAULT_GUEST_PERMISSIONS };

    const profile: UserProfile = {
      uid: editingUser ? editingUser.uid : generateDocId('usr'),
      name: uName.trim(),
      email: uEmail.trim(),
      photoURL: editingUser?.photoURL || '',
      role: uRole,
      approved: finalApproved,
      permissions: finalPermissions,
      department: uDept,
      site: uSite,
      approval_limit: finalApproved ? Number(uLimit) || 0 : 0,
      ...(uRole === 'Daily-Wage Worker'
        ? { daily_rate: Number(uDailyRate) || 650 }
        : {}),
      active: editingUser ? editingUser.active : true,
      createdAt: editingUser ? editingUser.createdAt : new Date().toISOString(),
    };
    await upsertUserProfile(profile);
    setUserModalOpen(false);
  };

  const handleRevokeAccess = async (target: UserProfile) => {
    if (target.uid === currentUser.uid) {
      showToast('You cannot revoke your own CEO access.', 'error');
      return;
    }
    await upsertUserProfile({
      ...target,
      role: 'guest',
      approved: false,
      permissions: { ...DEFAULT_GUEST_PERMISSIONS },
      approval_limit: 0,
    });
  };

  const countEnabledPermissions = (perms?: Partial<UserPermissions>) =>
    PERMISSION_LABELS.filter(({ key }) => Boolean(perms?.[key])).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          Settings, User Approvals & Sample Data
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Firebase project <code className="font-mono">my-factory-e065c</code> configuration, user approval queue, and CEO RBAC controls
        </p>
      </div>

      {/* Firebase Connection & One-Click Sample Data Seeder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Shield className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>Firebase Project Connection</span>
          </div>

          <div className="text-xs space-y-2 text-slate-600">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span>Project ID</span>
              <span className="font-mono text-slate-900 font-medium">
                {firebaseConfig.projectId}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span>Auth Domain</span>
              <span className="font-mono text-slate-900">
                {firebaseConfig.authDomain}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span>Storage Bucket</span>
              <span className="font-mono text-slate-900">
                {firebaseConfig.storageBucket}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span>SDK Status</span>
              <span className="font-medium text-slate-900">
                {isFirebaseConfigured ? 'Configured' : 'Awaiting apiKey / appId'}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600">
            {firebaseStatusMessage} Security rules in{' '}
            <code className="font-mono">firestore.rules</code> enforce{' '}
            <code className="font-mono">approved == true</code> and{' '}
            <code className="font-mono">role != &apos;guest&apos;</code> for all plant
            collections.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Database className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <span>One-Click Sample Data Seeder</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Populate realistic Indian factory test records across Store, Quality,
              PE/ME, Accounts, Daily-Wage Workers, Operating Bills, and Security Guard
              diesel/meter logs into <code className="font-mono">my-factory-e065c</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={seeding || !isCEO}
              onClick={handleSeedClick}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {seeding
                  ? 'Seeding Database...'
                  : isFirebaseConfigured && firebaseUser
                  ? 'Seed Sample Data to Firestore'
                  : 'Seed Sample Data'}
              </span>
            </button>

            <button
              type="button"
              onClick={resetDemoLocalState}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Preview State</span>
            </button>
          </div>
        </div>
      </div>

      {/* CEO RBAC, Pending Approvals & System Administration */}
      {isCEO ? (
        <div className="space-y-5">
          {/* Pending User Approvals Queue */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Pending User Approvals ({pendingUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Newly signed-in users default to <code className="font-mono">guest</code> with zero module access until approved
                  </p>
                </div>
              </div>
            </div>

            {pendingUsers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No unapproved guest accounts waiting in queue.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">User · Email</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">UID</th>
                      <th className="py-2.5 px-4">Signed Up</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {pendingUsers.map((u) => (
                      <tr key={u.uid} className="hover:bg-slate-50">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-amber-700 whitespace-nowrap">
                          Awaiting Approval ({u.role})
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                          {u.uid}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
                          {formatDateTime(u.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openUserModal(u, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Assign Role & Approve</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Approved Users & Permissions Directory */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Approved Personnel & Module Permissions ({approvedUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage roles, department/site scope, module permissions, and INR approval thresholds
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openUserModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add User Profile</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Name · Email</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Department · Site</th>
                    <th className="py-2.5 px-4">Modules</th>
                    <th className="py-2.5 px-4 text-right">Approval Limit</th>
                    <th className="py-2.5 px-4 text-right">Daily Rate</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {approvedUsers.map((u) => {
                    const enabledCount = countEnabledPermissions(u.permissions);
                    return (
                      <tr key={u.uid} className="hover:bg-slate-50">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                          {u.role}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {u.department} · {u.site}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono-tabular text-slate-700 whitespace-nowrap">
                          {enabledCount}/{PERMISSION_LABELS.length} enabled
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-900 whitespace-nowrap">
                          {u.approval_limit > 0 ? formatINR(u.approval_limit) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                          {u.daily_rate ? `${formatINR(u.daily_rate)}/d` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => openUserModal(u)}
                            className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                          >
                            Edit Access
                          </button>
                          {u.uid !== currentUser.uid && (
                            <button
                              type="button"
                              onClick={() => handleRevokeAccess(u)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                            >
                              <Ban className="h-3 w-3" aria-hidden="true" />
                              <span>Revoke</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Thresholds, Categories & Sites */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Routing Thresholds (INR)
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Department Manager Auto-Escalation Limit (INR)
                  </label>
                  <input
                    type="number"
                    value={deptMgrLimit}
                    onChange={(e) => setDeptMgrLimit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Plant Head Approval Limit (INR)
                  </label>
                  <input
                    type="number"
                    value={plantHeadLimit}
                    onChange={(e) => setPlantHeadLimit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveLimits}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Save Thresholds
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Expense Categories & Plant Sites
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Add Expense Category ({config.categories.length} active)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      placeholder="e.g., CNC Coolant & Oils"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="px-3 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Add Plant Site ({config.sites.length} active)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSite}
                      onChange={(e) => setNewSite(e.target.value)}
                      placeholder="e.g., Plant 3 - Ranjangaon"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={handleAddSite}
                      className="px-3 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-5 text-xs text-slate-600">
          User approvals, module permission assignments, category definitions, and
          INR approval thresholds are restricted to the <strong>CEO</strong> role.
        </div>
      )}

      {/* User Approve / Edit Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editingUser
                  ? !editingUser.approved || editingUser.role === 'guest'
                    ? 'Approve User & Assign Permissions'
                    : 'Edit User Role & Permissions'
                  : 'Add Factory User'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="pt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={uName}
                    onChange={(e) => setUName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={uEmail}
                    onChange={(e) => setUEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Role
                  </label>
                  <select
                    value={uRole}
                    onChange={(e) => handleRoleChangeInModal(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                    <option value="guest">guest (Unapproved)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={uDept}
                    onChange={(e) => setUDept(e.target.value as Department)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {ALL_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Site
                  </label>
                  <select
                    value={uSite}
                    onChange={(e) => setUSite(e.target.value)}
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
                    Approval Limit (INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={uLimit}
                    onChange={(e) => setULimit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>

              {uRole === 'Daily-Wage Worker' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Agreed Daily Rate (INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={uDailyRate}
                    onChange={(e) => setUDailyRate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              )}

              {/* Approval Switch */}
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uRole !== 'guest' && uApproved}
                    disabled={uRole === 'guest'}
                    onChange={(e) => setUApproved(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>
                    Approved for Workspace Access (required alongside non-guest role)
                  </span>
                </label>
              </div>

              {/* Granular Module Permissions */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-700">
                  Module Permissions
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-md border border-slate-200 bg-white">
                  {PERMISSION_LABELS.map(({ key, label }) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={uPermissions[key]}
                        disabled={uRole === 'guest' || !uApproved}
                        onChange={() => togglePermission(key)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                >
                  {uApproved && uRole !== 'guest'
                    ? 'Save & Approve Access'
                    : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
