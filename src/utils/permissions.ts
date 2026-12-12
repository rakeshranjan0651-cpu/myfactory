import { DEFAULT_GUEST_PERMISSIONS, type NavSection, type UserProfile } from '../types';

export function isSectionPermitted(
  user: UserProfile,
  section: NavSection
): boolean {
  if (!user || !user.approved || user.role === 'guest' || !user.active) {
    return false;
  }

  const p = user.permissions ?? DEFAULT_GUEST_PERMISSIONS;
  switch (section) {
    case 'overview':
      return Boolean(p.dashboard || p.reports);
    case 'expenses':
      return Boolean(p.daily_entry);
    case 'attendance':
      return Boolean(p.labour_logs);
    case 'bills':
      return Boolean(p.overheads || p.reports);
    case 'diesel':
      return Boolean(p.utilities_diesel);
    case 'settings':
      return user.role === 'CEO' || user.role === 'Plant Head';
    default:
      return false;
  }
}

const SECTION_ORDER: NavSection[] = [
  'overview',
  'expenses',
  'attendance',
  'bills',
  'diesel',
  'settings',
];

export function getAllowedSections(user: UserProfile): NavSection[] {
  return SECTION_ORDER.filter((s) => isSectionPermitted(user, s));
}
