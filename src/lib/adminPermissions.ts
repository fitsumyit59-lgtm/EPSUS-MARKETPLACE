export type AdminRoleId =
  | 'super_admin'
  | 'admin'
  | 'event_manager'
  | 'finance_manager'
  | 'ticketing_manager'
  | 'checkin_staff'
  | 'content_moderator'
  | 'marketing_manager'
  | 'analyst';

export type AdminPermission =
  | '*'
  | 'overview.view'
  | 'users.view'
  | 'users.manage'
  | 'users.delete'
  | 'events.view'
  | 'events.manage'
  | 'events.delete'
  | 'tickets.view'
  | 'tickets.manage'
  | 'tickets.checkin'
  | 'payments.view'
  | 'payments.manage'
  | 'payments.refund'
  | 'payment_settings.manage'
  | 'sponsors.view'
  | 'sponsors.manage'
  | 'ads.view'
  | 'ads.manage'
  | 'ads.moderate'
  | 'memories.view'
  | 'memories.manage'
  | 'notifications.view'
  | 'notifications.manage'
  | 'media.view'
  | 'media.manage'
  | 'customization.view'
  | 'customization.manage'
  | 'analytics.view'
  | 'security.view'
  | 'security.manage'
  | 'system.view'
  | 'system.manage'
  | 'settings.view'
  | 'settings.manage';

export interface RoleDefinition {
  id: AdminRoleId;
  label: string;
  shortLabel: string;
  description: string;
  badgeColor: string;
  permissions: AdminPermission[];
}

export const ALL_ADMIN_PERMISSIONS: Array<{
  id: AdminPermission;
  group: string;
  label: string;
}> = [
  { id: 'overview.view', group: 'Command Center', label: 'View executive overview & KPIs' },
  { id: 'users.view', group: 'Users', label: 'View member directory & profiles' },
  { id: 'users.manage', group: 'Users', label: 'Verify, edit, suspend, and reset passwords' },
  { id: 'users.delete', group: 'Users', label: 'Permanently delete user accounts' },
  { id: 'events.view', group: 'Events', label: 'View events, drafts, and schedules' },
  { id: 'events.manage', group: 'Events', label: 'Create, edit, duplicate, publish & archive events' },
  { id: 'events.delete', group: 'Events', label: 'Delete events without orders' },
  { id: 'tickets.view', group: 'Ticketing', label: 'View issued passes and gate logs' },
  { id: 'tickets.checkin', group: 'Ticketing', label: 'Scan QR codes & check in attendees' },
  { id: 'tickets.manage', group: 'Ticketing', label: 'Issue, transfer, or cancel tickets' },
  { id: 'payments.view', group: 'Finance', label: 'View orders, proofs, and transaction ledger' },
  { id: 'payments.manage', group: 'Finance', label: 'Approve or reject payment proofs' },
  { id: 'payments.refund', group: 'Finance', label: 'Record refunds & financial adjustments' },
  { id: 'payment_settings.manage', group: 'Finance', label: 'Configure payment gateways & fees' },
  { id: 'sponsors.view', group: 'Sponsors', label: 'View sponsor directory & placements' },
  { id: 'sponsors.manage', group: 'Sponsors', label: 'Create, edit & assign sponsors' },
  { id: 'ads.view', group: 'Advertising', label: 'View campaigns & ad performance' },
  { id: 'ads.manage', group: 'Advertising', label: 'Create, schedule, pause & edit ad campaigns' },
  { id: 'ads.moderate', group: 'Advertising', label: 'Moderate reported advertisements' },
  { id: 'memories.view', group: 'Community', label: 'View community memories & reports' },
  { id: 'memories.manage', group: 'Community', label: 'Hide, restore, moderate & delete memories' },
  { id: 'notifications.view', group: 'Communications', label: 'View broadcasts, templates & scheduled logs' },
  { id: 'notifications.manage', group: 'Communications', label: 'Send announcements, campaigns & schedules' },
  { id: 'media.view', group: 'Media Library', label: 'Browse uploaded assets & storage inventory' },
  { id: 'media.manage', group: 'Media Library', label: 'Upload, archive & restore media assets' },
  { id: 'customization.view', group: 'Customization', label: 'View storefront & theme configuration' },
  { id: 'customization.manage', group: 'Customization', label: 'Edit themes, brand identity, videos & copy' },
  { id: 'analytics.view', group: 'Intelligence', label: 'View analytics & export BI CSV/JSON reports' },
  { id: 'security.view', group: 'Security', label: 'View audit logs, active sessions & alerts' },
  { id: 'security.manage', group: 'Security', label: 'Manage roles, custom groups & revoke sessions' },
  { id: 'system.view', group: 'System Ops', label: 'View health telemetry, backups & verification' },
  { id: 'system.manage', group: 'System Ops', label: 'Run backups, restores, migrations & maintenance' },
  { id: 'settings.view', group: 'Settings', label: 'View platform configuration & policies' },
  { id: 'settings.manage', group: 'Settings', label: 'Modify global platform & policy settings' },
];

export const ADMIN_ROLE_DEFINITIONS: Record<AdminRoleId, RoleDefinition> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Administrator',
    shortLabel: 'Super Admin',
    description: 'Full unrestricted control across infrastructure, security, finance, and operations.',
    badgeColor: '#F59E0B',
    permissions: ['*'],
  },
  admin: {
    id: 'admin',
    label: 'Administrator',
    shortLabel: 'Admin',
    description: 'Full operational management with read access to security and system health.',
    badgeColor: '#38BDF8',
    permissions: [
      'overview.view',
      'users.view',
      'users.manage',
      'events.view',
      'events.manage',
      'events.delete',
      'tickets.view',
      'tickets.manage',
      'tickets.checkin',
      'payments.view',
      'payments.manage',
      'payments.refund',
      'payment_settings.manage',
      'sponsors.view',
      'sponsors.manage',
      'ads.view',
      'ads.manage',
      'ads.moderate',
      'memories.view',
      'memories.manage',
      'notifications.view',
      'notifications.manage',
      'media.view',
      'media.manage',
      'customization.view',
      'customization.manage',
      'analytics.view',
      'security.view',
      'system.view',
      'settings.view',
      'settings.manage',
    ],
  },
  event_manager: {
    id: 'event_manager',
    label: 'Event Manager',
    shortLabel: 'Events',
    description: 'Creates, edits, duplicates, schedules, and monitors events and ticket capacities.',
    badgeColor: '#10B981',
    permissions: [
      'overview.view',
      'events.view',
      'events.manage',
      'tickets.view',
      'sponsors.view',
      'media.view',
      'media.manage',
      'analytics.view',
    ],
  },
  finance_manager: {
    id: 'finance_manager',
    label: 'Finance Manager',
    shortLabel: 'Finance',
    description: 'Verifies payment proofs, reconciles fees, processes refunds, and configures payment channels.',
    badgeColor: '#22C55E',
    permissions: [
      'overview.view',
      'payments.view',
      'payments.manage',
      'payments.refund',
      'payment_settings.manage',
      'tickets.view',
      'sponsors.view',
      'analytics.view',
    ],
  },
  ticketing_manager: {
    id: 'ticketing_manager',
    label: 'Ticketing Manager',
    shortLabel: 'Ticketing',
    description: 'Manages digital passes, transfers, cancellations, and gate verification operations.',
    badgeColor: '#8B5CF6',
    permissions: [
      'overview.view',
      'events.view',
      'tickets.view',
      'tickets.manage',
      'tickets.checkin',
      'payments.view',
      'sponsors.view',
    ],
  },
  checkin_staff: {
    id: 'checkin_staff',
    label: 'Check-in Staff',
    shortLabel: 'Gate Staff',
    description: 'Least-privilege gate scanner operator for QR verification and attendee check-in.',
    badgeColor: '#06B6D4',
    permissions: ['tickets.view', 'tickets.checkin'],
  },
  content_moderator: {
    id: 'content_moderator',
    label: 'Content Moderator',
    shortLabel: 'Moderator',
    description: 'Moderates Event Memories, community comments, user reports, and reported ads.',
    badgeColor: '#EC4899',
    permissions: [
      'overview.view',
      'memories.view',
      'memories.manage',
      'ads.view',
      'ads.moderate',
      'media.view',
    ],
  },
  marketing_manager: {
    id: 'marketing_manager',
    label: 'Marketing Manager',
    shortLabel: 'Marketing',
    description: 'Manages sponsors, ad campaigns, notifications, targeted communications, and assets.',
    badgeColor: '#F97316',
    permissions: [
      'overview.view',
      'sponsors.view',
      'sponsors.manage',
      'ads.view',
      'ads.manage',
      'notifications.view',
      'notifications.manage',
      'media.view',
      'media.manage',
      'analytics.view',
    ],
  },
  analyst: {
    id: 'analyst',
    label: 'Analyst',
    shortLabel: 'Analyst',
    description: 'Read-only access to dashboards, revenue performance, conversion, and BI exports.',
    badgeColor: '#6366F1',
    permissions: [
      'overview.view',
      'analytics.view',
      'events.view',
      'tickets.view',
      'payments.view',
      'sponsors.view',
      'ads.view',
    ],
  },
};

export interface PermissionHolderLike {
  role?: string;
  adminRole?: AdminRoleId | string | null;
  customPermissions?: AdminPermission[] | string[] | null;
  customRoleGroupId?: string | null;
  resolvedPermissions?: AdminPermission[] | string[];
}

export function resolveEffectivePermissions(
  user: PermissionHolderLike | null | undefined,
  customGroupPermissions?: string[] | null
): AdminPermission[] {
  if (!user) return [];
  if (Array.isArray(user.resolvedPermissions) && user.resolvedPermissions.length > 0) {
    return user.resolvedPermissions as AdminPermission[];
  }
  const hasAdminFlag = user.role === 'admin' || Boolean(user.adminRole);
  if (!hasAdminFlag) return [];

  // Backward compatibility: legacy role === 'admin' without adminRole resolves to super_admin
  const roleId: AdminRoleId =
    user.adminRole && user.adminRole in ADMIN_ROLE_DEFINITIONS
      ? (user.adminRole as AdminRoleId)
      : 'super_admin';

  const base = ADMIN_ROLE_DEFINITIONS[roleId]?.permissions || [];
  const merged = new Set<AdminPermission>(base);
  if (Array.isArray(customGroupPermissions)) {
    for (const p of customGroupPermissions) merged.add(p as AdminPermission);
  }
  if (Array.isArray(user.customPermissions)) {
    for (const p of user.customPermissions) merged.add(p as AdminPermission);
  }
  return Array.from(merged);
}

export function hasAdminPermission(
  user: PermissionHolderLike | null | undefined,
  required: AdminPermission | AdminPermission[]
): boolean {
  const effective = resolveEffectivePermissions(user);
  if (effective.length === 0) return false;
  if (effective.includes('*')) return true;
  if (Array.isArray(required)) {
    return required.some((perm) => effective.includes(perm));
  }
  return effective.includes(required);
}

export function canAccessAdminPortal(user: PermissionHolderLike | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(user.adminRole && user.adminRole in ADMIN_ROLE_DEFINITIONS);
}

export function getAdminRoleLabel(user: PermissionHolderLike | null | undefined): string {
  if (!user) return 'Member';
  if (!canAccessAdminPortal(user)) return 'Member';
  const roleId: AdminRoleId =
    user.adminRole && user.adminRole in ADMIN_ROLE_DEFINITIONS
      ? (user.adminRole as AdminRoleId)
      : 'super_admin';
  return ADMIN_ROLE_DEFINITIONS[roleId].label;
}
