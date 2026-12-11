export type UserRole =
  | 'CEO'
  | 'Plant Head'
  | 'Department Manager'
  | 'Staff'
  | 'Daily-Wage Worker'
  | 'Accounts'
  | 'Security Guard';

export type Department =
  | 'Store'
  | 'Quality'
  | 'PE/ME'
  | 'PPC'
  | 'Customer Coordination'
  | 'Accounts'
  | 'Consultation'
  | 'Security'
  | 'Executive';

export const ALL_ROLES: UserRole[] = [
  'CEO',
  'Plant Head',
  'Department Manager',
  'Staff',
  'Daily-Wage Worker',
  'Accounts',
  'Security Guard',
];

export const PLANT_DEPARTMENTS: Department[] = [
  'Store',
  'Quality',
  'PE/ME',
  'PPC',
  'Customer Coordination',
  'Accounts',
  'Consultation',
];

export const ALL_DEPARTMENTS: Department[] = [
  ...PLANT_DEPARTMENTS,
  'Security',
  'Executive',
];

export const DEFAULT_SITES = [
  'Plant 1 - Chakan',
  'Plant 2 - Bhosari',
  'HQ - Pune',
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Raw Materials & Consumables',
  'Tooling & Spares',
  'Electrical Maintenance',
  'Calibration & Testing',
  'Safety & PPE',
  'Packaging & Dispatch',
  'Logistics & Freight',
  'Admin & Welfare',
];

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department: Department;
  site: string;
  approval_limit: number;
  daily_rate?: number;
  active: boolean;
  createdAt: string;
}

export type ExpenseStatus =
  | 'Draft'
  | 'Submitted'
  | 'Returned'
  | 'Rejected'
  | 'Approved'
  | 'Verified'
  | 'Paid'
  | 'Closed';

export type RoutedRole =
  | 'Department Manager'
  | 'Plant Head'
  | 'CEO'
  | 'Accounts'
  | 'None';

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  fromStatus: ExpenseStatus | null;
  toStatus: ExpenseStatus;
  note?: string;
}

export interface ExpenseRequest {
  id: string;
  submitterId: string;
  submitterName: string;
  submitterEmail: string;
  submitterRole: UserRole;
  department: Department;
  site: string;
  category: string;
  description: string;
  estimatedAmount: number;
  actualAmount: number | null;
  costCentre: string;
  receiptUrl: string | null;
  receiptFileName: string | null;
  status: ExpenseStatus;
  routedToRole: RoutedRole;
  routedToDepartment: string;
  returnReason: string | null;
  rejectionReason: string | null;
  paymentReference: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  verifiedById: string | null;
  verifiedByName: string | null;
  paidById: string | null;
  paidByName: string | null;
  auditTrail: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export type AttendanceStatus =
  | 'Clocked In'
  | 'Completed'
  | 'Correction Pending'
  | 'Corrected';

export interface AttendanceCorrection {
  requestedClockIn: string;
  requestedClockOut: string;
  reason: string;
  requestedAt: string;
  reviewedByName?: string;
  reviewStatus: 'Pending' | 'Approved' | 'Rejected';
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  role: UserRole;
  department: Department;
  site: string;
  date: string; // YYYY-MM-DD
  clockIn: string; // ISO
  clockOut: string | null; // ISO
  hoursWorked: number | null;
  status: AttendanceStatus;
  correctionRequest: AttendanceCorrection | null;
  createdAt: string;
  updatedAt: string;
}

export type WagePayoutStatus = 'Pending Confirmation' | 'Confirmed' | 'Paid';

export interface WagePayout {
  id: string;
  workerId: string;
  workerName: string;
  department: Department;
  site: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  dailyRate: number;
  confirmedDays: number;
  amountOwed: number;
  amountPaid: number;
  status: WagePayoutStatus;
  confirmedById: string | null;
  confirmedByName: string | null;
  paidAt: string | null;
  paymentRef: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BillStatus = 'Due' | 'Overdue' | 'Paid';
export type BillType = 'Electricity' | 'Generator / DG' | 'Water & Utility';

export interface OperatingBill {
  id: string;
  site: string;
  billType: BillType;
  providerName: string;
  billingPeriod: string;
  amount: number;
  dueDate: string;
  status: BillStatus;
  invoiceUrl: string | null;
  invoiceFileName: string | null;
  paidAt: string | null;
  paymentRef: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface DieselMeterLog {
  id: string;
  site: string;
  date: string;
  guardId: string;
  guardName: string;
  electricityMeterReading: number;
  openingDieselStock: number;
  litresReceived: number;
  litresDispensed: number;
  expectedClosingStock: number;
  physicalClosingStock: number;
  discrepancyLitres: number;
  hasDiscrepancy: boolean;
  notes: string;
  managerAcknowledged: boolean;
  managerNote: string | null;
  acknowledgedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FactoryConfig {
  departments: Department[];
  categories: string[];
  sites: string[];
  defaultLimits: {
    'Department Manager': number;
    'Plant Head': number;
    CEO: number;
  };
  updatedAt: string;
}

export type NavSection =
  | 'overview'
  | 'expenses'
  | 'attendance'
  | 'bills'
  | 'diesel'
  | 'settings';
