import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from '../firebaseConfig';
import {
  DEFAULT_FACTORY_CONFIG,
  SEED_ATTENDANCE,
  SEED_BILLS,
  SEED_DIESEL_LOGS,
  SEED_EXPENSES,
  SEED_USERS,
  SEED_WAGE_PAYOUTS,
} from '../data/seedData';
import {
  DEFAULT_GUEST_PERMISSIONS,
  getDefaultPermissionsForRole,
  type AttendanceCorrection,
  type AttendanceRecord,
  type AuditEntry,
  type BillType,
  type Department,
  type DieselMeterLog,
  type ExpenseRequest,
  type ExpenseStatus,
  type FactoryConfig,
  type NavSection,
  type OperatingBill,
  type UserPermissions,
  type UserProfile,
  type UserRole,
  type WagePayout,
} from '../types';
import { generateDocId, todayISO } from '../utils/formatters';
import {
  canUserApproveExpense,
  canUserVerifyOrPayExpense,
  computeExpenseRoute,
} from '../utils/routing';

function normalizeUserProfile(
  raw: Record<string, unknown>,
  fallbackUid: string,
  options?: { demoSeedFallback?: boolean }
): UserProfile {
  const role = (typeof raw.role === 'string' ? raw.role : 'guest') as UserRole;
  const createdRaw = raw.createdAt as
    | string
    | { toDate?: () => Date }
    | undefined;
  const createdAt =
    typeof createdRaw === 'string'
      ? createdRaw
      : createdRaw && typeof createdRaw.toDate === 'function'
      ? createdRaw.toDate().toISOString()
      : new Date().toISOString();

  const hasPermsObject = Boolean(raw.permissions && typeof raw.permissions === 'object');
  const rawPerms = (hasPermsObject ? raw.permissions : {}) as Partial<UserPermissions>;
  const demoFallbackPerms =
    options?.demoSeedFallback && !hasPermsObject && role !== 'guest'
      ? getDefaultPermissionsForRole(role)
      : null;

  const permissions: UserPermissions = demoFallbackPerms ?? {
    dashboard: Boolean(rawPerms.dashboard),
    daily_entry: Boolean(rawPerms.daily_entry),
    labour_logs: Boolean(rawPerms.labour_logs),
    utilities_diesel: Boolean(rawPerms.utilities_diesel),
    overheads: Boolean(rawPerms.overheads),
    reports: Boolean(rawPerms.reports),
  };

  const approved =
    options?.demoSeedFallback && typeof raw.approved !== 'boolean'
      ? role !== 'guest'
      : raw.approved === true && role !== 'guest';

  return {
    uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : fallbackUid,
    name: typeof raw.name === 'string' ? raw.name : 'New User',
    email: typeof raw.email === 'string' ? raw.email : '',
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : '',
    role,
    approved,
    permissions,
    department: (typeof raw.department === 'string'
      ? raw.department
      : 'Store') as Department,
    site: typeof raw.site === 'string' ? raw.site : 'Plant 1 - Chakan',
    approval_limit:
      typeof raw.approval_limit === 'number' ? raw.approval_limit : 0,
    ...(typeof raw.daily_rate === 'number'
      ? { daily_rate: raw.daily_rate }
      : {}),
    active: raw.active !== false,
    createdAt,
  };
}

const DEMO_STORAGE_KEY = 'forgeops_demo_state_v2';

interface DemoState {
  users: UserProfile[];
  config: FactoryConfig;
  expenses: ExpenseRequest[];
  attendance: AttendanceRecord[];
  wagePayouts: WagePayout[];
  bills: OperatingBill[];
  dieselLogs: DieselMeterLog[];
}

function loadInitialDemoState(): DemoState {
  try {
    // Clear obsolete pre-RBAC v1 cache if present so stale unpermissioned profiles cannot persist
    if (localStorage.getItem('forgeops_demo_state_v1')) {
      localStorage.removeItem('forgeops_demo_state_v1');
    }
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoState>;
      if (
        parsed &&
        Array.isArray(parsed.users) &&
        parsed.users.length > 0 &&
        Array.isArray(parsed.expenses) &&
        parsed.config
      ) {
        return {
          users: parsed.users.map((u, idx) =>
            normalizeUserProfile(
              u as unknown as Record<string, unknown>,
              u?.uid || `usr-demo-${idx}`,
              { demoSeedFallback: true }
            )
          ),
          config: parsed.config,
          expenses: parsed.expenses,
          attendance: Array.isArray(parsed.attendance) ? parsed.attendance : SEED_ATTENDANCE,
          wagePayouts: Array.isArray(parsed.wagePayouts) ? parsed.wagePayouts : SEED_WAGE_PAYOUTS,
          bills: Array.isArray(parsed.bills) ? parsed.bills : SEED_BILLS,
          dieselLogs: Array.isArray(parsed.dieselLogs) ? parsed.dieselLogs : SEED_DIESEL_LOGS,
        };
      }
    }
  } catch {
    // fallback to seed
  }
  return {
    users: SEED_USERS,
    config: DEFAULT_FACTORY_CONFIG,
    expenses: SEED_EXPENSES,
    attendance: SEED_ATTENDANCE,
    wagePayouts: SEED_WAGE_PAYOUTS,
    bills: SEED_BILLS,
    dieselLogs: SEED_DIESEL_LOGS,
  };
}

interface FactoryContextValue {
  // Mode & Auth
  isFirebaseConfigured: boolean;
  firebaseStatusMessage: string;
  firebaseConnected: boolean;
  firebaseUser: FirebaseUser | null;
  firebaseProfile: UserProfile | null;
  authReady: boolean;
  isApprovedUser: boolean;
  profileSyncError: string | null;
  firestoreAccessError: string | null;
  isDemoPreviewMode: boolean;
  setDemoPreviewMode: (enabled: boolean) => void;
  demoRole: UserRole;
  switchDemoRole: (role: UserRole) => void;
  currentUser: UserProfile;
  refreshApprovalStatus: () => Promise<void>;
  // Navigation
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  // Data
  users: UserProfile[];
  config: FactoryConfig;
  expenses: ExpenseRequest[];
  attendance: AttendanceRecord[];
  wagePayouts: WagePayout[];
  bills: OperatingBill[];
  dieselLogs: DieselMeterLog[];
  loadingData: boolean;
  // Auth Actions
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signupWithEmail: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  // Expense Actions
  createExpense: (input: {
    department: Department;
    site: string;
    category: string;
    description: string;
    estimatedAmount: number;
    costCentre: string;
    receiptUrl: string | null;
    receiptFileName: string | null;
    submitImmediately: boolean;
  }) => Promise<void>;
  updateReturnedOrDraftExpense: (
    expenseId: string,
    updates: {
      category: string;
      description: string;
      estimatedAmount: number;
      costCentre: string;
      receiptUrl: string | null;
      receiptFileName: string | null;
      submitNow: boolean;
    }
  ) => Promise<void>;
  processExpenseApproval: (
    expenseId: string,
    decision: 'Approved' | 'Returned' | 'Rejected' | 'Escalated',
    note: string
  ) => Promise<void>;
  verifyExpenseByAccounts: (expenseId: string, actualAmount: number, note: string) => Promise<void>;
  payExpenseByAccounts: (expenseId: string, paymentReference: string) => Promise<void>;
  closeExpenseByAccounts: (expenseId: string) => Promise<void>;
  // Attendance & Wages Actions
  clockIn: () => Promise<void>;
  clockOut: (recordId: string) => Promise<void>;
  requestAttendanceCorrection: (
    recordId: string,
    correction: Omit<AttendanceCorrection, 'requestedAt' | 'reviewStatus'>
  ) => Promise<void>;
  reviewAttendanceCorrection: (
    recordId: string,
    approve: boolean
  ) => Promise<void>;
  confirmWageDays: (payoutId: string, confirmedDays: number) => Promise<void>;
  recordWagePayout: (payoutId: string, paymentRef: string) => Promise<void>;
  createWagePeriodEntry: (input: {
    workerId: string;
    periodLabel: string;
    periodStart: string;
    periodEnd: string;
    confirmedDays: number;
  }) => Promise<void>;
  // Bills & Diesel Logs
  createOperatingBill: (input: {
    site: string;
    billType: BillType;
    providerName: string;
    billingPeriod: string;
    amount: number;
    dueDate: string;
    invoiceUrl: string | null;
    invoiceFileName: string | null;
  }) => Promise<void>;
  markBillPaid: (billId: string, paymentRef: string) => Promise<void>;
  createDieselLog: (input: {
    site: string;
    date: string;
    electricityMeterReading: number;
    openingDieselStock: number;
    litresReceived: number;
    litresDispensed: number;
    physicalClosingStock: number;
    notes: string;
  }) => Promise<void>;
  acknowledgeDieselDiscrepancy: (logId: string, managerNote: string) => Promise<void>;
  // Admin & Seeding
  upsertUserProfile: (profile: UserProfile) => Promise<void>;
  updateFactoryConfig: (newConfig: FactoryConfig) => Promise<void>;
  seedDatabase: () => Promise<{ count: number; target: 'firestore' | 'demo' }>;
  resetDemoLocalState: () => void;
  // Toast notification
  toastMessage: { text: string; tone: 'success' | 'error' | 'info' } | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const FactoryContext = createContext<FactoryContextValue | null>(null);

export function FactoryProvider({ children }: { children: React.ReactNode }) {
  const [demoState, setDemoState] = useState<DemoState>(loadInitialDemoState);
  // Lockdown: never open demo dashboard by default
  const [demoPreviewMode, setDemoPreviewMode] = useState<boolean>(false);
  const [demoRole, setDemoRole] = useState<UserRole>('CEO');
  const [activeSection, setActiveSection] = useState<NavSection>('overview');

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured);
  const [firebaseProfile, setFirebaseProfile] = useState<UserProfile | null>(null);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);
  const [firestoreAccessError, setFirestoreAccessError] = useState<string | null>(null);
  const [firebaseConnected, setFirebaseConnected] = useState<boolean>(false);
  const [firebaseStatusMessage, setFirebaseStatusMessage] = useState<string>(
    isFirebaseConfigured
      ? 'Connecting to Firebase project my-factory-e065c...'
      : 'Firebase web apiKey/appId not yet configured in src/firebaseConfig.ts.'
  );

  // Live Firestore collections (only populated for approved users)
  const [liveUsers, setLiveUsers] = useState<UserProfile[]>([]);
  const [liveConfig, setLiveConfig] = useState<FactoryConfig>(DEFAULT_FACTORY_CONFIG);
  const [liveExpenses, setLiveExpenses] = useState<ExpenseRequest[]>([]);
  const [liveAttendance, setLiveAttendance] = useState<AttendanceRecord[]>([]);
  const [liveWages, setLiveWages] = useState<WagePayout[]>([]);
  const [liveBills, setLiveBills] = useState<OperatingBill[]>([]);
  const [liveDieselLogs, setLiveDieselLogs] = useState<DieselMeterLog[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
      setToastMessage({ text, tone });
      setTimeout(() => {
        setToastMessage((prev) => (prev?.text === text ? null : prev));
      }, 4200);
    },
    []
  );

  // Persist demo state in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoState));
    } catch {
      // ignore storage quota
    }
  }, [demoState]);

  const fetchOrCreateUserProfile = useCallback(
    async (user: FirebaseUser): Promise<UserProfile | null> => {
      if (!db) return null;
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        return normalizeUserProfile(
          userSnap.data() as Record<string, unknown>,
          user.uid
        );
      }

      const guestPayload = {
        uid: user.uid,
        email: user.email || '',
        name: user.displayName || 'New User',
        photoURL: user.photoURL || '',
        role: 'guest' as const,
        approved: false,
        permissions: { ...DEFAULT_GUEST_PERMISSIONS },
        department: 'Store' as const,
        site: 'Plant 1 - Chakan',
        approval_limit: 0,
        active: true,
        createdAt: serverTimestamp(),
      };

      await setDoc(userRef, guestPayload);
      return normalizeUserProfile(
        {
          ...guestPayload,
          createdAt: new Date().toISOString(),
        },
        user.uid
      );
    },
    []
  );

  // Test Firebase connection & watch auth state (fetches users/{uid} BEFORE rendering UI)
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    testFirestoreConnection().then((res) => {
      setFirebaseConnected(res.connected);
      setFirebaseStatusMessage(res.message);
    });

    let profileUnsub: (() => void) | null = null;

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }

      setAuthReady(false);
      setFirebaseUser(user);
      setProfileSyncError(null);

      if (user && db) {
        try {
          const profile = await fetchOrCreateUserProfile(user);
          setFirebaseProfile(profile);
          setProfileSyncError(null);
          setFirestoreAccessError(null);
          setDemoPreviewMode(false);

          // Listen to own profile document for real-time approval/revocation
          profileUnsub = onSnapshot(
            doc(db, 'users', user.uid),
            (snap) => {
              if (snap.exists()) {
                setProfileSyncError(null);
                const nextProfile = normalizeUserProfile(
                  snap.data() as Record<string, unknown>,
                  user.uid
                );
                setFirebaseProfile((prev) => {
                  // When an unapproved user becomes newly approved, ensure live workspace opens directly
                  if (
                    prev &&
                    (!prev.approved || prev.role === 'guest') &&
                    nextProfile.approved &&
                    nextProfile.role !== 'guest'
                  ) {
                    setDemoPreviewMode(false);
                    setFirestoreAccessError(null);
                  }
                  return nextProfile;
                });
              }
            },
            (err) => {
              const msg = err instanceof Error ? err.message : String(err);
              console.warn('Own profile listener warning:', msg);
              setProfileSyncError(msg);
            }
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn('Could not fetch or create Firestore user profile:', msg);
          setProfileSyncError(msg);
          setFirebaseProfile({
            uid: user.uid,
            email: user.email || '',
            name: user.displayName || 'New User',
            photoURL: user.photoURL || '',
            role: 'guest',
            approved: false,
            permissions: { ...DEFAULT_GUEST_PERMISSIONS },
            department: 'Store',
            site: 'Plant 1 - Chakan',
            approval_limit: 0,
            active: true,
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        setFirebaseProfile(null);
        setProfileSyncError(null);
        setFirestoreAccessError(null);
        setLiveUsers([]);
        setLiveExpenses([]);
        setLiveAttendance([]);
        setLiveWages([]);
        setLiveBills([]);
        setLiveDieselLogs([]);
      }
      setAuthReady(true);
    });

    return () => {
      if (profileUnsub) profileUnsub();
      unsub();
    };
  }, [fetchOrCreateUserProfile]);

  const isApprovedUser = Boolean(
    firebaseUser &&
      firebaseProfile &&
      firebaseProfile.approved === true &&
      firebaseProfile.role !== 'guest' &&
      firebaseProfile.active !== false
  );

  // Demo preview mode is strictly forbidden for unauthenticated or unapproved Firebase users;
  // only an approved CEO (or offline unconfigured build when explicitly toggled) can preview roles.
  const canUseDemoPreview =
    (!isFirebaseConfigured && demoPreviewMode) ||
    (isApprovedUser && firebaseProfile?.role === 'CEO' && demoPreviewMode);

  const usingLiveFirestore =
    isFirebaseConfigured && isApprovedUser && !canUseDemoPreview && Boolean(db);

  // Live Firestore subscriptions ONLY when authenticated, approved, and not in CEO role preview
  useEffect(() => {
    if (!usingLiveFirestore || !db || !firebaseUser || !isApprovedUser || !firebaseProfile) {
      return;
    }
    setLoadingData(true);
    setFirestoreAccessError(null);

    const role = firebaseProfile.role;
    const uid = firebaseUser.uid;
    const dept = firebaseProfile.department;
    const site = firebaseProfile.site;
    const isPlantWideReader =
      role === 'CEO' || role === 'Plant Head' || role === 'Accounts';
    const isDeptMgr = role === 'Department Manager';
    const isGuard = role === 'Security Guard';

    const unsubs: Array<() => void> = [];

    const onListenerError = (path: string, op: OperationType) => (err: unknown) => {
      setLoadingData(false);
      const rawMsg = err instanceof Error ? err.message : String(err);
      try {
        handleFirestoreError(err, op, path);
      } catch (wrapped) {
        const msg = wrapped instanceof Error ? wrapped.message : String(wrapped);
        setFirebaseStatusMessage(
          `Firestore access error on ${path}. Publish firestore.rules to my-factory-e065c.`
        );
        setFirestoreAccessError(`${path}: ${rawMsg}`);
        console.warn('Firestore listener error:', msg);
        showToast(
          `Firestore blocked ${path}. Publish updated firestore.rules in Firebase Console.`,
          'error'
        );
      }
    };

    // 1. Users (scoped per firestore.rules)
    if (isPlantWideReader) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            setLiveUsers(
              snap.docs.map((d) =>
                normalizeUserProfile(d.data() as Record<string, unknown>, d.id)
              )
            );
            setFirestoreAccessError(null);
            setLoadingData(false);
          },
          onListenerError('users', OperationType.LIST)
        )
      );
    } else if (isDeptMgr) {
      let deptUsers: UserProfile[] = [];
      let selfUsers: UserProfile[] = [];
      const syncUsers = () => {
        const map = new Map<string, UserProfile>();
        [...deptUsers, ...selfUsers].forEach((u) => map.set(u.uid, u));
        setLiveUsers(Array.from(map.values()));
        setLoadingData(false);
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), where('department', '==', dept), limit(100)),
          (snap) => {
            deptUsers = snap.docs.map((d) =>
              normalizeUserProfile(d.data() as Record<string, unknown>, d.id)
            );
            syncUsers();
          },
          onListenerError('users', OperationType.LIST)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), where('uid', '==', uid), limit(5)),
          (snap) => {
            selfUsers = snap.docs.map((d) =>
              normalizeUserProfile(d.data() as Record<string, unknown>, d.id)
            );
            syncUsers();
          },
          onListenerError('users', OperationType.LIST)
        )
      );
    } else {
      setLiveUsers([firebaseProfile]);
    }

    // 2. Factory Config (all approved users)
    unsubs.push(
      onSnapshot(
        doc(db, 'factory_config', 'default'),
        (snap) => {
          if (snap.exists()) {
            setLiveConfig(snap.data() as FactoryConfig);
          }
        },
        onListenerError('factory_config/default', OperationType.GET)
      )
    );

    // 3. Expenses (scoped per firestore.rules; sorted client-side when filtered to avoid composite index requirements)
    const sortExpensesDesc = (items: ExpenseRequest[]) =>
      [...items].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

    if (isPlantWideReader) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'expenses'), orderBy('updatedAt', 'desc'), limit(100)),
          (snap) => {
            setLiveExpenses(snap.docs.map((d) => d.data() as ExpenseRequest));
            setLoadingData(false);
          },
          onListenerError('expenses', OperationType.LIST)
        )
      );
    } else if (isDeptMgr) {
      let deptExpenses: ExpenseRequest[] = [];
      let ownExpenses: ExpenseRequest[] = [];
      const syncExpenses = () => {
        const map = new Map<string, ExpenseRequest>();
        [...deptExpenses, ...ownExpenses].forEach((e) => map.set(e.id, e));
        setLiveExpenses(sortExpensesDesc(Array.from(map.values())));
        setLoadingData(false);
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'expenses'), where('department', '==', dept), limit(100)),
          (snap) => {
            deptExpenses = snap.docs.map((d) => d.data() as ExpenseRequest);
            syncExpenses();
          },
          onListenerError('expenses', OperationType.LIST)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'expenses'), where('submitterId', '==', uid), limit(100)),
          (snap) => {
            ownExpenses = snap.docs.map((d) => d.data() as ExpenseRequest);
            syncExpenses();
          },
          onListenerError('expenses', OperationType.LIST)
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'expenses'), where('submitterId', '==', uid), limit(100)),
          (snap) => {
            setLiveExpenses(
              sortExpensesDesc(snap.docs.map((d) => d.data() as ExpenseRequest))
            );
            setLoadingData(false);
          },
          onListenerError('expenses', OperationType.LIST)
        )
      );
    }

    // 4. Attendance (scoped per firestore.rules)
    const sortAttDesc = (items: AttendanceRecord[]) =>
      [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    if (isPlantWideReader) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), orderBy('date', 'desc'), limit(100)),
          (snap) => {
            setLiveAttendance(snap.docs.map((d) => d.data() as AttendanceRecord));
          },
          onListenerError('attendance', OperationType.LIST)
        )
      );
    } else if (isDeptMgr) {
      let deptAtt: AttendanceRecord[] = [];
      let ownAtt: AttendanceRecord[] = [];
      const syncAtt = () => {
        const map = new Map<string, AttendanceRecord>();
        [...deptAtt, ...ownAtt].forEach((a) => map.set(a.id, a));
        setLiveAttendance(sortAttDesc(Array.from(map.values())));
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), where('department', '==', dept), limit(100)),
          (snap) => {
            deptAtt = snap.docs.map((d) => d.data() as AttendanceRecord);
            syncAtt();
          },
          onListenerError('attendance', OperationType.LIST)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), where('userId', '==', uid), limit(100)),
          (snap) => {
            ownAtt = snap.docs.map((d) => d.data() as AttendanceRecord);
            syncAtt();
          },
          onListenerError('attendance', OperationType.LIST)
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), where('userId', '==', uid), limit(100)),
          (snap) => {
            setLiveAttendance(
              sortAttDesc(snap.docs.map((d) => d.data() as AttendanceRecord))
            );
          },
          onListenerError('attendance', OperationType.LIST)
        )
      );
    }

    // 5. Wage Payouts (scoped per firestore.rules)
    const sortWagesDesc = (items: WagePayout[]) =>
      [...items].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

    if (isPlantWideReader) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'wage_payouts'), orderBy('updatedAt', 'desc'), limit(100)),
          (snap) => {
            setLiveWages(snap.docs.map((d) => d.data() as WagePayout));
          },
          onListenerError('wage_payouts', OperationType.LIST)
        )
      );
    } else if (isDeptMgr) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'wage_payouts'), where('department', '==', dept), limit(100)),
          (snap) => {
            setLiveWages(sortWagesDesc(snap.docs.map((d) => d.data() as WagePayout)));
          },
          onListenerError('wage_payouts', OperationType.LIST)
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'wage_payouts'), where('workerId', '==', uid), limit(100)),
          (snap) => {
            setLiveWages(sortWagesDesc(snap.docs.map((d) => d.data() as WagePayout)));
          },
          onListenerError('wage_payouts', OperationType.LIST)
        )
      );
    }

    // 6. Operating Bills (only CEO, Plant Head, Accounts, Department Manager per firestore.rules)
    if (isPlantWideReader || isDeptMgr) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'operating_bills'), orderBy('dueDate', 'asc'), limit(100)),
          (snap) => {
            setLiveBills(snap.docs.map((d) => d.data() as OperatingBill));
          },
          onListenerError('operating_bills', OperationType.LIST)
        )
      );
    } else {
      setLiveBills([]);
    }

    // 7. Diesel & Meter Logs (CEO, Plant Head, Accounts, Dept Manager, or Security Guard for own site)
    const sortDieselDesc = (items: DieselMeterLog[]) =>
      [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    if (isPlantWideReader || isDeptMgr) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'diesel_meter_logs'), orderBy('date', 'desc'), limit(100)),
          (snap) => {
            setLiveDieselLogs(snap.docs.map((d) => d.data() as DieselMeterLog));
          },
          onListenerError('diesel_meter_logs', OperationType.LIST)
        )
      );
    } else if (isGuard) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'diesel_meter_logs'), where('site', '==', site), limit(100)),
          (snap) => {
            setLiveDieselLogs(
              sortDieselDesc(snap.docs.map((d) => d.data() as DieselMeterLog))
            );
          },
          onListenerError('diesel_meter_logs', OperationType.LIST)
        )
      );
    } else {
      setLiveDieselLogs([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [
    usingLiveFirestore,
    firebaseUser,
    isApprovedUser,
    firebaseProfile?.role,
    firebaseProfile?.department,
    firebaseProfile?.site,
    firebaseProfile,
    showToast,
  ]);

  const users = usingLiveFirestore ? liveUsers : demoState.users;
  const config = usingLiveFirestore ? liveConfig : demoState.config;
  const expenses = usingLiveFirestore ? liveExpenses : demoState.expenses;
  const attendance = usingLiveFirestore ? liveAttendance : demoState.attendance;
  const wagePayouts = usingLiveFirestore ? liveWages : demoState.wagePayouts;
  const bills = usingLiveFirestore ? liveBills : demoState.bills;
  const dieselLogs = usingLiveFirestore ? liveDieselLogs : demoState.dieselLogs;

  const currentUser: UserProfile = useMemo(() => {
    if (canUseDemoPreview) {
      const matched =
        demoState.users.find((u) => u.role === demoRole) ||
        demoState.users[0] ||
        SEED_USERS[0];
      return normalizeUserProfile(
        matched as unknown as Record<string, unknown>,
        matched.uid || 'usr-demo',
        { demoSeedFallback: true }
      );
    }
    if (firebaseProfile) {
      return firebaseProfile;
    }
    return {
      uid: firebaseUser?.uid || 'guest',
      name: firebaseUser?.displayName || 'New User',
      email: firebaseUser?.email || '',
      photoURL: firebaseUser?.photoURL || '',
      role: 'guest',
      approved: false,
      permissions: { ...DEFAULT_GUEST_PERMISSIONS },
      department: 'Store',
      site: 'Plant 1 - Chakan',
      approval_limit: 0,
      active: true,
      createdAt: new Date().toISOString(),
    };
  }, [canUseDemoPreview, demoState.users, demoRole, firebaseProfile, firebaseUser]);

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (isFirebaseConfigured && firebaseProfile?.role !== 'CEO') {
        showToast('Role preview is restricted to approved CEOs.', 'error');
        return;
      }
      setDemoRole(role);
      setDemoPreviewMode(true);
      if (role === 'Daily-Wage Worker') {
        setActiveSection('attendance');
      } else if (role === 'Security Guard') {
        setActiveSection('diesel');
      }
      showToast(`Previewing as ${role}`, 'info');
    },
    [isFirebaseConfigured, firebaseProfile?.role, showToast]
  );

  const refreshApprovalStatus = useCallback(async () => {
    if (!firebaseUser || !db) return;
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const normalized = normalizeUserProfile(
          snap.data() as Record<string, unknown>,
          firebaseUser.uid
        );
        setProfileSyncError(null);
        setFirebaseProfile(normalized);
        if (normalized.approved && normalized.role !== 'guest') {
          showToast('Account approved! Loading workspace...', 'success');
        } else {
          showToast('Profile synced. Still awaiting CEO approval.', 'info');
        }
      } else {
        const created = await fetchOrCreateUserProfile(firebaseUser);
        setProfileSyncError(null);
        if (created) setFirebaseProfile(created);
        showToast('Created users/{uid} in Firestore. Awaiting CEO approval.', 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to refresh status';
      setProfileSyncError(msg);
      showToast(msg, 'error');
    }
  }, [firebaseUser, fetchOrCreateUserProfile, showToast]);

  // Auth Actions
  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
    setDemoPreviewMode(false);
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmail(email, password);
      setDemoPreviewMode(false);
    },
    []
  );

  const signupWithEmail = useCallback(
    async (email: string, password: string, name: string) => {
      const cred = await registerWithEmail(email, password);
      if (db && cred.user) {
        const cleanName = name.trim() || cred.user.displayName || 'New User';
        const userRef = doc(db, 'users', cred.user.uid);
        try {
          const existingSnap = await getDoc(userRef);
          if (existingSnap.exists()) {
            await updateDoc(userRef, { name: cleanName });
            setFirebaseProfile(
              normalizeUserProfile(
                { ...existingSnap.data(), name: cleanName },
                cred.user.uid
              )
            );
          } else {
            const guestPayload = {
              uid: cred.user.uid,
              email: cred.user.email || email,
              name: cleanName,
              photoURL: cred.user.photoURL || '',
              role: 'guest' as const,
              approved: false,
              permissions: { ...DEFAULT_GUEST_PERMISSIONS },
              department: 'Store' as const,
              site: 'Plant 1 - Chakan',
              approval_limit: 0,
              active: true,
              createdAt: serverTimestamp(),
            };
            await setDoc(userRef, guestPayload);
            setFirebaseProfile(
              normalizeUserProfile(
                { ...guestPayload, createdAt: new Date().toISOString() },
                cred.user.uid
              )
            );
          }
          setProfileSyncError(null);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          setProfileSyncError(msg);
        }
      }
      setDemoPreviewMode(false);
      showToast('Account registered. Awaiting administrator approval.', 'info');
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    await signOutUser();
    setFirebaseProfile(null);
    setProfileSyncError(null);
    setDemoPreviewMode(false);
    setLiveUsers([]);
    setLiveExpenses([]);
    setLiveAttendance([]);
    setLiveWages([]);
    setLiveBills([]);
    setLiveDieselLogs([]);
    showToast('Signed out', 'info');
  }, [showToast]);

  // --------------------------------------------------------------------------
  // Module 1: Expenses
  // --------------------------------------------------------------------------
  const createExpense = useCallback(
    async (input: {
      department: Department;
      site: string;
      category: string;
      description: string;
      estimatedAmount: number;
      costCentre: string;
      receiptUrl: string | null;
      receiptFileName: string | null;
      submitImmediately: boolean;
    }) => {
      const now = new Date().toISOString();
      const id = generateDocId('exp');
      const status: ExpenseStatus = input.submitImmediately ? 'Submitted' : 'Draft';
      const route = input.submitImmediately
        ? computeExpenseRoute(
            input.department,
            input.estimatedAmount,
            currentUser.role,
            config
          )
        : { routedToRole: 'None' as const, routedToDepartment: input.department };

      const auditEntry: AuditEntry = {
        id: generateDocId('aud'),
        timestamp: now,
        actorId: currentUser.uid,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: input.submitImmediately
          ? `Submitted expense (routed to ${route.routedToRole})`
          : 'Saved as Draft',
        fromStatus: null,
        toStatus: status,
      };

      const record: ExpenseRequest = {
        id,
        submitterId: currentUser.uid,
        submitterName: currentUser.name,
        submitterEmail: currentUser.email,
        submitterRole: currentUser.role,
        department: input.department,
        site: input.site,
        category: input.category,
        description: input.description.trim(),
        estimatedAmount: input.estimatedAmount,
        actualAmount: null,
        costCentre: input.costCentre.trim(),
        receiptUrl: input.receiptUrl,
        receiptFileName: input.receiptFileName,
        status,
        routedToRole: route.routedToRole,
        routedToDepartment: route.routedToDepartment,
        returnReason: null,
        rejectionReason: null,
        paymentReference: null,
        approvedById: null,
        approvedByName: null,
        verifiedById: null,
        verifiedByName: null,
        paidById: null,
        paidByName: null,
        auditTrail: [auditEntry],
        createdAt: now,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'expenses', id), record);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `expenses/${id}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          expenses: [record, ...prev.expenses],
        }));
      }

      showToast(
        input.submitImmediately
          ? `Expense submitted — routed to ${route.routedToRole}`
          : 'Expense saved as draft',
        'success'
      );
    },
    [currentUser, config, usingLiveFirestore, showToast]
  );

  const updateReturnedOrDraftExpense = useCallback(
    async (
      expenseId: string,
      updates: {
        category: string;
        description: string;
        estimatedAmount: number;
        costCentre: string;
        receiptUrl: string | null;
        receiptFileName: string | null;
        submitNow: boolean;
      }
    ) => {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target) return;
      if (target.submitterId !== currentUser.uid) {
        showToast('Only the original submitter can edit this request.', 'error');
        return;
      }
      if (target.status !== 'Draft' && target.status !== 'Returned') {
        showToast('Only Draft or Returned requests can be edited.', 'error');
        return;
      }

      const now = new Date().toISOString();
      const nextStatus: ExpenseStatus = updates.submitNow ? 'Submitted' : 'Draft';
      const route = updates.submitNow
        ? computeExpenseRoute(
            target.department,
            updates.estimatedAmount,
            currentUser.role,
            config
          )
        : { routedToRole: 'None' as const, routedToDepartment: target.department };

      const auditEntry: AuditEntry = {
        id: generateDocId('aud'),
        timestamp: now,
        actorId: currentUser.uid,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: updates.submitNow
          ? `Resubmitted after revision (routed to ${route.routedToRole})`
          : 'Updated draft details',
        fromStatus: target.status,
        toStatus: nextStatus,
      };

      const patch = {
        category: updates.category,
        description: updates.description.trim(),
        estimatedAmount: updates.estimatedAmount,
        costCentre: updates.costCentre.trim(),
        receiptUrl: updates.receiptUrl,
        receiptFileName: updates.receiptFileName,
        status: nextStatus,
        routedToRole: route.routedToRole,
        routedToDepartment: route.routedToDepartment,
        returnReason: null,
        auditTrail: [...target.auditTrail, auditEntry],
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'expenses', expenseId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) =>
            e.id === expenseId ? { ...e, ...patch } : e
          ),
        }));
      }

      showToast(
        updates.submitNow ? 'Expense resubmitted for approval' : 'Draft updated',
        'success'
      );
    },
    [expenses, currentUser, config, usingLiveFirestore, showToast]
  );

  const processExpenseApproval = useCallback(
    async (
      expenseId: string,
      decision: 'Approved' | 'Returned' | 'Rejected' | 'Escalated',
      note: string
    ) => {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target) return;

      // HARD RULE: Block self-approval
      if (target.submitterId === currentUser.uid) {
        showToast('Policy block: You cannot approve or reject your own expense request.', 'error');
        return;
      }
      if (!canUserApproveExpense(currentUser, target)) {
        showToast('You do not have permission to act on this request.', 'error');
        return;
      }

      const now = new Date().toISOString();
      let nextStatus: ExpenseStatus = target.status;
      let nextRoutedRole = target.routedToRole;
      let nextRoutedDept = target.routedToDepartment;
      let returnReason = target.returnReason;
      let rejectionReason = target.rejectionReason;
      let approvedById = target.approvedById;
      let approvedByName = target.approvedByName;
      let actionLabel = '';

      if (decision === 'Approved') {
        if (
          currentUser.role !== 'CEO' &&
          target.estimatedAmount > currentUser.approval_limit
        ) {
          showToast(
            'Amount exceeds your approval limit. Please escalate to Plant Head or CEO.',
            'error'
          );
          return;
        }
        nextStatus = 'Approved';
        nextRoutedRole = 'Accounts';
        nextRoutedDept = 'Accounts';
        approvedById = currentUser.uid;
        approvedByName = currentUser.name;
        actionLabel = `Approved by ${currentUser.role} and forwarded to Accounts`;
      } else if (decision === 'Escalated') {
        nextStatus = 'Submitted';
        nextRoutedRole =
          currentUser.role === 'Department Manager' ? 'Plant Head' : 'CEO';
        nextRoutedDept = 'Executive';
        actionLabel = `Escalated to ${nextRoutedRole}`;
      } else if (decision === 'Returned') {
        nextStatus = 'Returned';
        nextRoutedRole = 'None';
        returnReason = note.trim() || 'Returned for clarification / revised bill.';
        actionLabel = 'Returned to submitter for edits';
      } else if (decision === 'Rejected') {
        nextStatus = 'Rejected';
        nextRoutedRole = 'None';
        rejectionReason = note.trim() || 'Rejected by approver.';
        actionLabel = 'Rejected (terminal)';
      }

      const auditEntry: AuditEntry = {
        id: generateDocId('aud'),
        timestamp: now,
        actorId: currentUser.uid,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: actionLabel,
        fromStatus: target.status,
        toStatus: nextStatus,
        ...(note.trim() ? { note: note.trim() } : {}),
      };

      const patch = {
        status: nextStatus,
        routedToRole: nextRoutedRole,
        routedToDepartment: nextRoutedDept,
        returnReason,
        rejectionReason,
        approvedById,
        approvedByName,
        auditTrail: [...target.auditTrail, auditEntry],
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'expenses', expenseId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) =>
            e.id === expenseId ? { ...e, ...patch } : e
          ),
        }));
      }

      showToast(actionLabel, decision === 'Rejected' ? 'info' : 'success');
    },
    [expenses, currentUser, usingLiveFirestore, showToast]
  );

  const verifyExpenseByAccounts = useCallback(
    async (expenseId: string, actualAmount: number, note: string) => {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target || !canUserVerifyOrPayExpense(currentUser, target)) return;
      if (target.status !== 'Approved') return;

      const now = new Date().toISOString();
      const auditEntry: AuditEntry = {
        id: generateDocId('aud'),
        timestamp: now,
        actorId: currentUser.uid,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Verified actual invoice amount (₹${actualAmount.toLocaleString('en-IN')})`,
        fromStatus: 'Approved',
        toStatus: 'Verified',
        ...(note.trim() ? { note: note.trim() } : {}),
      };

      const patch = {
        status: 'Verified' as ExpenseStatus,
        actualAmount,
        verifiedById: currentUser.uid,
        verifiedByName: currentUser.name,
        auditTrail: [...target.auditTrail, auditEntry],
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'expenses', expenseId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) =>
            e.id === expenseId ? { ...e, ...patch } : e
          ),
        }));
      }
      showToast('Expense bill verified by Accounts', 'success');
    },
    [expenses, currentUser, usingLiveFirestore, showToast]
  );

  const payExpenseByAccounts = useCallback(
    async (expenseId: string, paymentReference: string) => {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target || !canUserVerifyOrPayExpense(currentUser, target)) return;
      if (target.status !== 'Verified') return;

      const now = new Date().toISOString();
      const refCode = paymentReference.trim() || `UTR-${Date.now().toString().slice(-8)}`;
      const auditEntry: AuditEntry = {
        id: generateDocId('aud'),
        timestamp: now,
        actorId: currentUser.uid,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: `Payment recorded (${refCode})`,
        fromStatus: 'Verified',
        toStatus: 'Paid',
      };

      const patch = {
        status: 'Paid' as ExpenseStatus,
        paymentReference: refCode,
        paidById: currentUser.uid,
        paidByName: currentUser.name,
        auditTrail: [...target.auditTrail, auditEntry],
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'expenses', expenseId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) =>
            e.id === expenseId ? { ...e, ...patch } : e
          ),
        }));
      }
      showToast('Payment recorded', 'success');
    },
    [expenses, currentUser, usingLiveFirestore, showToast]
  );

  const closeExpenseByAccounts = useCallback(
    async (expenseId: string) => {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target || !canUserVerifyOrPayExpense(currentUser, target)) return;
      if (target.status !== 'Paid') return;

      const now = new Date().toISOString();
      const auditEntry: AuditEntry = {
        id: generateDocId('aud'),
        timestamp: now,
        actorId: currentUser.uid,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'Reconciled and closed expense',
        fromStatus: 'Paid',
        toStatus: 'Closed',
      };

      const patch = {
        status: 'Closed' as ExpenseStatus,
        routedToRole: 'None' as const,
        auditTrail: [...target.auditTrail, auditEntry],
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'expenses', expenseId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) =>
            e.id === expenseId ? { ...e, ...patch } : e
          ),
        }));
      }
      showToast('Expense closed', 'success');
    },
    [expenses, currentUser, usingLiveFirestore, showToast]
  );

  // --------------------------------------------------------------------------
  // Module 2: Attendance & Daily Wages
  // --------------------------------------------------------------------------
  const clockIn = useCallback(async () => {
    const today = todayISO();
    const openShift = attendance.find(
      (a) => a.userId === currentUser.uid && a.clockOut === null
    );
    if (openShift) {
      showToast('You already have an active clocked-in shift.', 'info');
      return;
    }

    const now = new Date().toISOString();
    const id = generateDocId('att');
    const record: AttendanceRecord = {
      id,
      userId: currentUser.uid,
      userName: currentUser.name,
      role: currentUser.role,
      department: currentUser.department,
      site: currentUser.site,
      date: today,
      clockIn: now,
      clockOut: null,
      hoursWorked: null,
      status: 'Clocked In',
      correctionRequest: null,
      createdAt: now,
      updatedAt: now,
    };

    if (usingLiveFirestore && db) {
      try {
        await setDoc(doc(db, 'attendance', id), record);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `attendance/${id}`);
      }
    } else {
      setDemoState((prev) => ({
        ...prev,
        attendance: [record, ...prev.attendance],
      }));
    }
    showToast('Clocked in successfully', 'success');
  }, [attendance, currentUser, usingLiveFirestore, showToast]);

  const clockOut = useCallback(
    async (recordId: string) => {
      const target = attendance.find((a) => a.id === recordId);
      if (!target || target.clockOut) return;

      const now = new Date().toISOString();
      const diffHours = Math.max(
        0.1,
        Number(
          (
            (new Date(now).getTime() - new Date(target.clockIn).getTime()) /
            3600000
          ).toFixed(2)
        )
      );

      const patch = {
        clockOut: now,
        hoursWorked: diffHours,
        status: 'Completed' as const,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'attendance', recordId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `attendance/${recordId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          attendance: prev.attendance.map((a) =>
            a.id === recordId ? { ...a, ...patch } : a
          ),
        }));
      }
      showToast(`Clocked out (${diffHours} hrs logged)`, 'success');
    },
    [attendance, usingLiveFirestore, showToast]
  );

  const requestAttendanceCorrection = useCallback(
    async (
      recordId: string,
      correction: Omit<AttendanceCorrection, 'requestedAt' | 'reviewStatus'>
    ) => {
      const now = new Date().toISOString();
      const patch = {
        status: 'Correction Pending' as const,
        correctionRequest: {
          ...correction,
          requestedAt: now,
          reviewStatus: 'Pending' as const,
        },
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'attendance', recordId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `attendance/${recordId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          attendance: prev.attendance.map((a) =>
            a.id === recordId ? { ...a, ...patch } : a
          ),
        }));
      }
      showToast('Correction request submitted to supervisor', 'success');
    },
    [usingLiveFirestore, showToast]
  );

  const reviewAttendanceCorrection = useCallback(
    async (recordId: string, approve: boolean) => {
      const target = attendance.find((a) => a.id === recordId);
      if (!target || !target.correctionRequest) return;
      const now = new Date().toISOString();

      let patch: Partial<AttendanceRecord>;
      if (approve) {
        const start = new Date(target.correctionRequest.requestedClockIn).getTime();
        const end = new Date(target.correctionRequest.requestedClockOut).getTime();
        const hours = Math.max(0.1, Number(((end - start) / 3600000).toFixed(2)));
        patch = {
          clockIn: target.correctionRequest.requestedClockIn,
          clockOut: target.correctionRequest.requestedClockOut,
          hoursWorked: hours,
          status: 'Corrected',
          correctionRequest: {
            ...target.correctionRequest,
            reviewStatus: 'Approved',
            reviewedByName: currentUser.name,
          },
          updatedAt: now,
        };
      } else {
        patch = {
          status: target.clockOut ? 'Completed' : 'Clocked In',
          correctionRequest: {
            ...target.correctionRequest,
            reviewStatus: 'Rejected',
            reviewedByName: currentUser.name,
          },
          updatedAt: now,
        };
      }

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'attendance', recordId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `attendance/${recordId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          attendance: prev.attendance.map((a) =>
            a.id === recordId ? { ...a, ...patch } : a
          ),
        }));
      }
      showToast(
        approve ? 'Attendance correction approved' : 'Correction request rejected',
        'success'
      );
    },
    [attendance, currentUser.name, usingLiveFirestore, showToast]
  );

  const confirmWageDays = useCallback(
    async (payoutId: string, confirmedDays: number) => {
      const target = wagePayouts.find((w) => w.id === payoutId);
      if (!target) return;
      const now = new Date().toISOString();
      const amountOwed = Math.round(confirmedDays * target.dailyRate);
      const patch = {
        confirmedDays,
        amountOwed,
        status: 'Confirmed' as const,
        confirmedById: currentUser.uid,
        confirmedByName: currentUser.name,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'wage_payouts', payoutId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `wage_payouts/${payoutId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          wagePayouts: prev.wagePayouts.map((w) =>
            w.id === payoutId ? { ...w, ...patch } : w
          ),
        }));
      }
      showToast(`Confirmed ${confirmedDays} days (₹${amountOwed.toLocaleString('en-IN')})`, 'success');
    },
    [wagePayouts, currentUser, usingLiveFirestore, showToast]
  );

  const recordWagePayout = useCallback(
    async (payoutId: string, paymentRef: string) => {
      const target = wagePayouts.find((w) => w.id === payoutId);
      if (!target) return;
      const now = new Date().toISOString();
      const refCode = paymentRef.trim() || `WAGE-UPI-${Date.now().toString().slice(-6)}`;
      const patch = {
        amountPaid: target.amountOwed,
        status: 'Paid' as const,
        paidAt: now,
        paymentRef: refCode,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'wage_payouts', payoutId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `wage_payouts/${payoutId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          wagePayouts: prev.wagePayouts.map((w) =>
            w.id === payoutId ? { ...w, ...patch } : w
          ),
        }));
      }
      showToast('Wage payout recorded', 'success');
    },
    [wagePayouts, usingLiveFirestore, showToast]
  );

  const createWagePeriodEntry = useCallback(
    async (input: {
      workerId: string;
      periodLabel: string;
      periodStart: string;
      periodEnd: string;
      confirmedDays: number;
    }) => {
      const worker = users.find((u) => u.uid === input.workerId);
      if (!worker) return;
      const dailyRate = worker.daily_rate ?? 650;
      const amountOwed = Math.round(input.confirmedDays * dailyRate);
      const now = new Date().toISOString();
      const id = generateDocId('wage');

      const record: WagePayout = {
        id,
        workerId: worker.uid,
        workerName: worker.name,
        department: worker.department,
        site: worker.site,
        periodLabel: input.periodLabel,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        dailyRate,
        confirmedDays: input.confirmedDays,
        amountOwed,
        amountPaid: 0,
        status: 'Pending Confirmation',
        confirmedById: null,
        confirmedByName: null,
        paidAt: null,
        paymentRef: null,
        createdAt: now,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'wage_payouts', id), record);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `wage_payouts/${id}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          wagePayouts: [record, ...prev.wagePayouts],
        }));
      }
      showToast(`Created wage entry for ${worker.name}`, 'success');
    },
    [users, usingLiveFirestore, showToast]
  );

  // --------------------------------------------------------------------------
  // Module 3: Operating Bills & Diesel Meter Logs
  // --------------------------------------------------------------------------
  const createOperatingBill = useCallback(
    async (input: {
      site: string;
      billType: BillType;
      providerName: string;
      billingPeriod: string;
      amount: number;
      dueDate: string;
      invoiceUrl: string | null;
      invoiceFileName: string | null;
    }) => {
      const now = new Date().toISOString();
      const id = generateDocId('bill');
      const isOverdue = input.dueDate < todayISO();
      const record: OperatingBill = {
        id,
        site: input.site,
        billType: input.billType,
        providerName: input.providerName.trim(),
        billingPeriod: input.billingPeriod.trim(),
        amount: input.amount,
        dueDate: input.dueDate,
        status: isOverdue ? 'Overdue' : 'Due',
        invoiceUrl: input.invoiceUrl,
        invoiceFileName: input.invoiceFileName,
        paidAt: null,
        paymentRef: null,
        createdById: currentUser.uid,
        createdAt: now,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'operating_bills', id), record);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `operating_bills/${id}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          bills: [record, ...prev.bills],
        }));
      }
      showToast('Operating bill logged', 'success');
    },
    [currentUser.uid, usingLiveFirestore, showToast]
  );

  const markBillPaid = useCallback(
    async (billId: string, paymentRef: string) => {
      const now = new Date().toISOString();
      const refCode = paymentRef.trim() || `BILL-PAY-${Date.now().toString().slice(-6)}`;
      const patch = {
        status: 'Paid' as const,
        paidAt: now,
        paymentRef: refCode,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'operating_bills', billId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `operating_bills/${billId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          bills: prev.bills.map((b) => (b.id === billId ? { ...b, ...patch } : b)),
        }));
      }
      showToast('Bill marked as paid', 'success');
    },
    [usingLiveFirestore, showToast]
  );

  const createDieselLog = useCallback(
    async (input: {
      site: string;
      date: string;
      electricityMeterReading: number;
      openingDieselStock: number;
      litresReceived: number;
      litresDispensed: number;
      physicalClosingStock: number;
      notes: string;
    }) => {
      const expectedClosingStock = Number(
        (
          input.openingDieselStock +
          input.litresReceived -
          input.litresDispensed
        ).toFixed(2)
      );
      const discrepancyLitres = Number(
        (input.physicalClosingStock - expectedClosingStock).toFixed(2)
      );
      const hasDiscrepancy = Math.abs(discrepancyLitres) > 0.01;
      const now = new Date().toISOString();
      const id = generateDocId('dml');

      const record: DieselMeterLog = {
        id,
        site: input.site,
        date: input.date,
        guardId: currentUser.uid,
        guardName: currentUser.name,
        electricityMeterReading: input.electricityMeterReading,
        openingDieselStock: input.openingDieselStock,
        litresReceived: input.litresReceived,
        litresDispensed: input.litresDispensed,
        expectedClosingStock,
        physicalClosingStock: input.physicalClosingStock,
        discrepancyLitres,
        hasDiscrepancy,
        notes: input.notes.trim(),
        managerAcknowledged: !hasDiscrepancy,
        managerNote: null,
        acknowledgedByName: null,
        createdAt: now,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'diesel_meter_logs', id), record);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `diesel_meter_logs/${id}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          dieselLogs: [record, ...prev.dieselLogs],
        }));
      }
      showToast(
        hasDiscrepancy
          ? `Log saved with ${discrepancyLitres} L stock discrepancy alert`
          : 'Daily meter & diesel log saved (stock reconciled)',
        hasDiscrepancy ? 'error' : 'success'
      );
    },
    [currentUser, usingLiveFirestore, showToast]
  );

  const acknowledgeDieselDiscrepancy = useCallback(
    async (logId: string, managerNote: string) => {
      const now = new Date().toISOString();
      const patch = {
        managerAcknowledged: true,
        managerNote: managerNote.trim() || 'Reviewed by management; original reading preserved.',
        acknowledgedByName: currentUser.name,
        updatedAt: now,
      };

      if (usingLiveFirestore && db) {
        try {
          await updateDoc(doc(db, 'diesel_meter_logs', logId), patch);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `diesel_meter_logs/${logId}`);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          dieselLogs: prev.dieselLogs.map((l) =>
            l.id === logId ? { ...l, ...patch } : l
          ),
        }));
      }
      showToast('Discrepancy acknowledged (original readings preserved)', 'success');
    },
    [currentUser.name, usingLiveFirestore, showToast]
  );

  // --------------------------------------------------------------------------
  // Admin, Settings & Seeder
  // --------------------------------------------------------------------------
  const upsertUserProfile = useCallback(
    async (profile: UserProfile) => {
      if (usingLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'users', profile.uid), profile, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}`);
        }
      } else {
        setDemoState((prev) => {
          const exists = prev.users.some((u) => u.uid === profile.uid);
          return {
            ...prev,
            users: exists
              ? prev.users.map((u) => (u.uid === profile.uid ? profile : u))
              : [...prev.users, profile],
          };
        });
      }
      showToast(`Saved profile for ${profile.name}`, 'success');
    },
    [usingLiveFirestore, showToast]
  );

  const updateFactoryConfig = useCallback(
    async (newConfig: FactoryConfig) => {
      const payload = { ...newConfig, updatedAt: new Date().toISOString() };
      if (usingLiveFirestore && db) {
        try {
          await setDoc(doc(db, 'factory_config', 'default'), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'factory_config/default');
        }
      } else {
        setDemoState((prev) => ({ ...prev, config: payload }));
      }
      showToast('Factory configuration updated', 'success');
    },
    [usingLiveFirestore, showToast]
  );

  const seedDatabase = useCallback(async (): Promise<{
    count: number;
    target: 'firestore' | 'demo';
  }> => {
    if (isFirebaseConfigured && db && firebaseUser) {
      try {
        const batch = writeBatch(db);
        let count = 0;

        for (const u of SEED_USERS) {
          batch.set(doc(db, 'users', u.uid), u, { merge: true });
          count++;
        }
        batch.set(doc(db, 'factory_config', 'default'), DEFAULT_FACTORY_CONFIG);
        count++;

        for (const exp of SEED_EXPENSES) {
          batch.set(doc(db, 'expenses', exp.id), exp);
          count++;
        }
        for (const att of SEED_ATTENDANCE) {
          batch.set(doc(db, 'attendance', att.id), att);
          count++;
        }
        for (const wage of SEED_WAGE_PAYOUTS) {
          batch.set(doc(db, 'wage_payouts', wage.id), wage);
          count++;
        }
        for (const bill of SEED_BILLS) {
          batch.set(doc(db, 'operating_bills', bill.id), bill);
          count++;
        }
        for (const log of SEED_DIESEL_LOGS) {
          batch.set(doc(db, 'diesel_meter_logs', log.id), log);
          count++;
        }

        await batch.commit();
        showToast(
          `Seeded ${count} Indian factory records into Firestore (my-factory-e065c)`,
          'success'
        );
        return { count, target: 'firestore' };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
      }
    }

    // Fallback to demo state reset
    const fresh: DemoState = {
      users: SEED_USERS,
      config: DEFAULT_FACTORY_CONFIG,
      expenses: SEED_EXPENSES,
      attendance: SEED_ATTENDANCE,
      wagePayouts: SEED_WAGE_PAYOUTS,
      bills: SEED_BILLS,
      dieselLogs: SEED_DIESEL_LOGS,
    };
    setDemoState(fresh);
    const total =
      SEED_USERS.length +
      SEED_EXPENSES.length +
      SEED_ATTENDANCE.length +
      SEED_WAGE_PAYOUTS.length +
      SEED_BILLS.length +
      SEED_DIESEL_LOGS.length +
      1;
    showToast(`Populated ${total} realistic Indian factory sample records`, 'success');
    return { count: total, target: 'demo' };
  }, [firebaseUser, showToast]);

  const resetDemoLocalState = useCallback(() => {
    const fresh: DemoState = {
      users: SEED_USERS,
      config: DEFAULT_FACTORY_CONFIG,
      expenses: SEED_EXPENSES,
      attendance: SEED_ATTENDANCE,
      wagePayouts: SEED_WAGE_PAYOUTS,
      bills: SEED_BILLS,
      dieselLogs: SEED_DIESEL_LOGS,
    };
    setDemoState(fresh);
    showToast('Demo sample data reset to defaults', 'info');
  }, [showToast]);

  const value: FactoryContextValue = {
    isFirebaseConfigured,
    firebaseStatusMessage,
    firebaseConnected,
    firebaseUser,
    firebaseProfile,
    authReady,
    isApprovedUser,
    profileSyncError,
    firestoreAccessError,
    isDemoPreviewMode: canUseDemoPreview,
    setDemoPreviewMode,
    demoRole,
    switchDemoRole,
    currentUser,
    refreshApprovalStatus,
    activeSection,
    setActiveSection,
    users,
    config,
    expenses,
    attendance,
    wagePayouts,
    bills,
    dieselLogs,
    loadingData,
    loginWithGoogle,
    loginWithEmail,
    signupWithEmail,
    logout,
    createExpense,
    updateReturnedOrDraftExpense,
    processExpenseApproval,
    verifyExpenseByAccounts,
    payExpenseByAccounts,
    closeExpenseByAccounts,
    clockIn,
    clockOut,
    requestAttendanceCorrection,
    reviewAttendanceCorrection,
    confirmWageDays,
    recordWagePayout,
    createWagePeriodEntry,
    createOperatingBill,
    markBillPaid,
    createDieselLog,
    acknowledgeDieselDiscrepancy,
    upsertUserProfile,
    updateFactoryConfig,
    seedDatabase,
    resetDemoLocalState,
    toastMessage,
    showToast,
  };

  return (
    <FactoryContext.Provider value={value}>{children}</FactoryContext.Provider>
  );
}

export function useFactory() {
  const ctx = useContext(FactoryContext);
  if (!ctx) {
    throw new Error('useFactory must be used inside FactoryProvider');
  }
  return ctx;
}
