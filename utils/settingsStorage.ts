import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'clinician' | 'admin' | 'research';

export type ProfessionalTitle =
  | 'Doctor'
  | 'Intern'
  | 'Medical Officer'
  | 'Registrar'
  | 'Consultant'
  | 'Nurse'
  | 'Clinical Officer'
  | 'Paramedic'
  | 'Other';

export interface ProfessionalProfileSettings {
  firstName: string;
  lastName: string;
  title: ProfessionalTitle;
  prNumber?: string;
  prNumberConfirmed?: boolean;
  profilePhotoUri?: string;
  role: UserRole;
}

export interface SecuritySettings {
  // PIN removed (was annoying). Keep object for forward compatibility.
}

export interface PrivacySettings {
  hideOnBackground: boolean;
  preventScreenshots: boolean;
}

export interface NotificationCategorySettings {
  enabled: boolean;
}

export interface NotificationsSettings {
  appEnabled: boolean;
  categories: {
    labCritical: NotificationCategorySettings;
    sepsis: NotificationCategorySettings;
    maternity: NotificationCategorySettings;
    paeds: NotificationCategorySettings;
    theatre: NotificationCategorySettings;
  };
}

export interface AdvancedSettings {
  enabled: boolean;
  researchModeEnabled: boolean;
}

export interface PrivateTeamMember {
  id: string;

  /**
   * Display name for the member.
   */
  name: string;

  /**
   * Primary label for the member in this build.
   */
  phoneNumber: string;

  /**
   * Local-only user id (when the member joined on this device).
   * Used to match the signed-in user to their team membership.
   */
  userId?: string;

  /**
   * Legacy field (older builds). Kept for backward compatibility.
   */
  displayName?: string;

  /**
   * Legacy field (older builds). PR number or email.
   * Kept so older teams still match permissions.
   */
  identifier?: string;
  /**
   * Legacy field (older builds). Kept for backward compatibility.
   * Prefer `permissions`.
   */
  permission?: 'read' | 'write';
  permissions?: TeamMemberPermissions;
  addedAt: number;
}

export interface TeamMemberPermissions {
  editTeam: boolean;
  managePatients: boolean;
  manageMembers: boolean;
}

export const DEFAULT_TEAM_MEMBER_PERMISSIONS: TeamMemberPermissions = {
  editTeam: false,
  managePatients: false,
  manageMembers: false,
};

export function normalizeTeamMemberPermissions(member: Partial<PrivateTeamMember> | undefined): TeamMemberPermissions {
  if (!member) return DEFAULT_TEAM_MEMBER_PERMISSIONS;
  const maybe = (member as any).permissions;
  if (maybe && typeof maybe === 'object') {
    return {
      editTeam: Boolean((maybe as any).editTeam),
      managePatients: Boolean((maybe as any).managePatients),
      manageMembers: Boolean((maybe as any).manageMembers),
    };
  }

  // Legacy mapping
  if ((member as any).permission === 'write') {
    return { editTeam: true, managePatients: true, manageMembers: true };
  }
  return DEFAULT_TEAM_MEMBER_PERMISSIONS;
}

export interface PrivateTeam {
  id: string;
  name: string;
  createdAt: number;
  createdBy?: {
    userId?: string;
    email?: string;
  };
  expiresAt?: number;
  archived?: boolean;
  members: PrivateTeamMember[];
  patientIds: string[];
}

export function isTeamOwner(team: PrivateTeam | undefined, user: { id?: string; email?: string } | null | undefined) {
  if (!team || !user) return false;
  const email = user.email?.toLowerCase();
  const ownerEmail = team.createdBy?.email?.toLowerCase();
  if (email && ownerEmail && email === ownerEmail) return true;
  if (user.id && team.createdBy?.userId && user.id === team.createdBy.userId) return true;
  return false;
}

export function findTeamMemberForUser(
  team: PrivateTeam | undefined,
  user: { id?: string; email?: string } | null | undefined,
  professionalIdentifier?: string
) {
  if (!team) return undefined;
  const uid = user?.id ? String(user.id) : undefined;
  const email = user?.email?.trim().toLowerCase();
  const pid = professionalIdentifier?.trim().toLowerCase();
  return team.members.find((m) => {
    if (uid && m.userId && String(m.userId) === uid) return true;

    // Legacy matching by email/PR.
    const ident = (m.identifier ?? '').trim().toLowerCase();
    if (ident) {
      if (email && ident === email) return true;
      if (pid && ident === pid) return true;
    }
    return false;
  });
}

export function getEffectiveTeamPermissions(
  team: PrivateTeam | undefined,
  user: { id?: string; email?: string } | null | undefined,
  professionalIdentifier?: string
): { isOwner: boolean; permissions: TeamMemberPermissions } {
  const owner = isTeamOwner(team, user);
  if (owner) {
    return {
      isOwner: true,
      permissions: { editTeam: true, managePatients: true, manageMembers: true },
    };
  }
  const member = findTeamMemberForUser(team, user, professionalIdentifier);
  return { isOwner: false, permissions: normalizeTeamMemberPermissions(member) };
}

export interface DoctorSettings {
  professional: ProfessionalProfileSettings;
  security: SecuritySettings;
  privacy: PrivacySettings;
  notifications: NotificationsSettings;
  advanced: AdvancedSettings;
  activeTeamId?: string;
  privateTeams: PrivateTeam[];
}

const SETTINGS_KEY = 'doctor_settings_v1';

type DoctorSettingsListener = (next: DoctorSettings) => void;
const doctorSettingsListeners = new Set<DoctorSettingsListener>();

export function subscribeDoctorSettings(listener: DoctorSettingsListener) {
  doctorSettingsListeners.add(listener);
  return () => {
    doctorSettingsListeners.delete(listener);
  };
}

function notifyDoctorSettingsSaved(next: DoctorSettings) {
  doctorSettingsListeners.forEach((listener) => {
    try {
      listener(next);
    } catch {
      // ignore listener errors
    }
  });
}

export const DEFAULT_DOCTOR_SETTINGS: DoctorSettings = {
  professional: {
    firstName: '',
    lastName: '',
    title: 'Doctor',
    role: 'clinician',
    prNumber: '',
    prNumberConfirmed: false,
    profilePhotoUri: undefined,
  },
  security: {
  },
  privacy: {
    hideOnBackground: true,
    preventScreenshots: false,
  },
  notifications: {
    appEnabled: true,
    categories: {
      labCritical: { enabled: true },
      sepsis: { enabled: true },
      maternity: { enabled: true },
      paeds: { enabled: true },
      theatre: { enabled: true },
    },
  },
  advanced: {
    enabled: false,
    researchModeEnabled: false,
  },
  activeTeamId: undefined,
  privateTeams: [],
};

export async function loadDoctorSettings(): Promise<DoctorSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_DOCTOR_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DoctorSettings>;

    const now = Date.now();

    const rawTeams: any[] = Array.isArray((parsed as any).privateTeams) ? ((parsed as any).privateTeams as any[]) : [];
    const migratedTeams: PrivateTeam[] = rawTeams
      .filter((t) => t && typeof t === 'object')
      .map((t) => {
        const membersRaw: any[] = Array.isArray((t as any).members) ? ((t as any).members as any[]) : [];
        const members: PrivateTeamMember[] = membersRaw
          .filter((m) => m && typeof m === 'object')
          .map((m) => {
            const legacyPermission = (m as any).permission;
            const nextPermissions = normalizeTeamMemberPermissions(m);
            const legacyDisplayName = typeof (m as any).displayName === 'string' ? String((m as any).displayName) : '';
            const phoneNumber = typeof (m as any).phoneNumber === 'string'
              ? String((m as any).phoneNumber)
              : legacyDisplayName;

            const name = typeof (m as any).name === 'string'
              ? String((m as any).name)
              : legacyDisplayName || String((m as any).identifier ?? '') || String(phoneNumber ?? '');

            const userId = typeof (m as any).userId === 'string' ? String((m as any).userId) : undefined;
            return {
              id: String((m as any).id ?? newId('member')),
              name: String(name ?? ''),
              phoneNumber: String(phoneNumber ?? ''),
              userId,
              displayName: legacyDisplayName || undefined,
              identifier: typeof (m as any).identifier === 'string' ? String((m as any).identifier) : undefined,
              permission: legacyPermission === 'read' || legacyPermission === 'write' ? legacyPermission : undefined,
              permissions: nextPermissions,
              addedAt: typeof (m as any).addedAt === 'number' ? Number((m as any).addedAt) : Date.now(),
            };
          });

        const createdByRaw = (t as any).createdBy;
        const createdBy = createdByRaw && typeof createdByRaw === 'object'
          ? {
              userId: typeof (createdByRaw as any).userId === 'string' ? String((createdByRaw as any).userId) : undefined,
              email: typeof (createdByRaw as any).email === 'string' ? String((createdByRaw as any).email) : undefined,
            }
          : undefined;

        const expiresAt = typeof (t as any).expiresAt === 'number' ? Number((t as any).expiresAt) : undefined;
        const archived = Boolean((t as any).archived) || (typeof expiresAt === 'number' && expiresAt <= now);

        return {
          id: String((t as any).id ?? newId('team')),
          name: String((t as any).name ?? 'Team'),
          createdAt: typeof (t as any).createdAt === 'number' ? Number((t as any).createdAt) : Date.now(),
          createdBy,
          expiresAt,
          archived,
          members,
          patientIds: Array.isArray((t as any).patientIds) ? (t as any).patientIds.map((id: any) => String(id)) : [],
        };
      });

    const parsedActiveTeamId = typeof (parsed as any).activeTeamId === 'string' ? String((parsed as any).activeTeamId) : undefined;
    const activeTeamIsUsable = !!parsedActiveTeamId && migratedTeams.some((t) => t.id === parsedActiveTeamId && !t.archived);
    const nextActiveTeamId = activeTeamIsUsable ? parsedActiveTeamId : migratedTeams.find((t) => !t.archived)?.id;

    return {
      ...DEFAULT_DOCTOR_SETTINGS,
      ...parsed,
      professional: {
        ...DEFAULT_DOCTOR_SETTINGS.professional,
        ...(parsed.professional ?? {}),
      },
      security: {
        ...DEFAULT_DOCTOR_SETTINGS.security,
        ...(parsed.security ?? {}),
      },
      privacy: {
        ...DEFAULT_DOCTOR_SETTINGS.privacy,
        ...(parsed.privacy ?? {}),
      },
      notifications: {
        ...DEFAULT_DOCTOR_SETTINGS.notifications,
        ...(parsed.notifications ?? {}),
        categories: {
          ...DEFAULT_DOCTOR_SETTINGS.notifications.categories,
          ...((parsed.notifications as any)?.categories ?? {}),
        },
      },
      advanced: {
        ...DEFAULT_DOCTOR_SETTINGS.advanced,
        ...(parsed.advanced ?? {}),
      },
      activeTeamId: nextActiveTeamId,
      privateTeams: migratedTeams,
    };
  } catch {
    return DEFAULT_DOCTOR_SETTINGS;
  }
}

export async function saveDoctorSettings(next: DoctorSettings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  notifyDoctorSettingsSaved(next);
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function stripAllWhitespace(value: string) {
  return value.replace(/\s+/g, '');
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}
