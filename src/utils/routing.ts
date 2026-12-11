import type {
  Department,
  ExpenseRequest,
  FactoryConfig,
  RoutedRole,
  UserProfile,
  UserRole,
} from '../types';

/**
 * Determines which role an expense should route to on submission.
 * - Quality & PE/ME always route directly to CEO.
 * - Store & other departments route to Department Manager first (unless submitter is Dept Manager
 *   or amount exceeds Dept Manager limit, in which case it routes to Plant Head or CEO).
 */
export function computeExpenseRoute(
  department: Department,
  estimatedAmount: number,
  submitterRole: UserRole,
  config: FactoryConfig
): { routedToRole: RoutedRole; routedToDepartment: string } {
  if (department === 'Quality' || department === 'PE/ME') {
    return { routedToRole: 'CEO', routedToDepartment: 'Executive' };
  }

  const deptMgrLimit = config.defaultLimits['Department Manager'] ?? 25000;
  const plantHeadLimit = config.defaultLimits['Plant Head'] ?? 250000;

  if (submitterRole === 'CEO') {
    // Hard rule: never self-approve; if CEO submits, Plant Head must counter-sign or route to Plant Head
    return { routedToRole: 'Plant Head', routedToDepartment: 'Executive' };
  }

  if (submitterRole === 'Plant Head') {
    return { routedToRole: 'CEO', routedToDepartment: 'Executive' };
  }

  if (submitterRole === 'Department Manager') {
    if (estimatedAmount <= plantHeadLimit) {
      return { routedToRole: 'Plant Head', routedToDepartment: 'Executive' };
    }
    return { routedToRole: 'CEO', routedToDepartment: 'Executive' };
  }

  // Staff / Worker / Guard / Accounts
  if (estimatedAmount <= deptMgrLimit) {
    return { routedToRole: 'Department Manager', routedToDepartment: department };
  }
  if (estimatedAmount <= plantHeadLimit) {
    return { routedToRole: 'Plant Head', routedToDepartment: 'Executive' };
  }
  return { routedToRole: 'CEO', routedToDepartment: 'Executive' };
}

/**
 * Checks if the active user is allowed to take approval/return/reject action on an expense.
 * Enforces Hard Rule: NEVER allow self-approval.
 */
export function canUserApproveExpense(
  user: UserProfile,
  expense: ExpenseRequest
): boolean {
  if (expense.status !== 'Submitted') return false;
  // HARD RULE: Block self-approval
  if (expense.submitterId === user.uid) return false;

  if (user.role === 'CEO') {
    return (
      expense.routedToRole === 'CEO' ||
      expense.routedToRole === 'Plant Head' ||
      expense.routedToRole === 'Department Manager'
    );
  }

  if (user.role === 'Plant Head') {
    return (
      expense.routedToRole === 'Plant Head' &&
      expense.estimatedAmount <= user.approval_limit
    );
  }

  if (user.role === 'Department Manager') {
    return (
      expense.routedToRole === 'Department Manager' &&
      expense.department === user.department
    );
  }

  return false;
}

export function canUserApproveWithinLimit(
  user: UserProfile,
  expense: ExpenseRequest
): boolean {
  if (!canUserApproveExpense(user, expense)) return false;
  if (user.role === 'CEO') return true;
  return expense.estimatedAmount <= user.approval_limit;
}

export function canUserVerifyOrPayExpense(
  user: UserProfile,
  expense: ExpenseRequest
): boolean {
  if (user.role !== 'Accounts') return false;
  if (expense.submitterId === user.uid) return false;
  return (
    expense.status === 'Approved' ||
    expense.status === 'Verified' ||
    expense.status === 'Paid'
  );
}

export function canUserEditExpense(
  user: UserProfile,
  expense: ExpenseRequest
): boolean {
  return (
    expense.submitterId === user.uid &&
    (expense.status === 'Draft' || expense.status === 'Returned')
  );
}

export function canViewExpense(
  user: UserProfile,
  expense: ExpenseRequest
): boolean {
  if (
    user.role === 'CEO' ||
    user.role === 'Plant Head' ||
    user.role === 'Accounts'
  ) {
    return true;
  }
  if (user.role === 'Department Manager') {
    return (
      expense.department === user.department ||
      expense.submitterId === user.uid
    );
  }
  return expense.submitterId === user.uid;
}
