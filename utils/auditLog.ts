import AsyncStorage from '@react-native-async-storage/async-storage';

export type AuditAction =
  | 'PROFILE_UPDATED'
  | 'PR_NUMBER_CONFIRMED'
  | 'NOTIFICATIONS_TOGGLED'
  | 'NOTIFICATION_PERMISSION_REQUESTED'
  | 'BIOMETRIC_ENABLED'
  | 'BIOMETRIC_DISABLED'
  | 'PASSWORD_CHANGED'
  | 'PIN_ENABLED'
  | 'PIN_DISABLED'
  | 'PIN_CHANGED'
  | 'AUTO_LOCK_CHANGED'
  | 'PRIVACY_CHANGED'
  | 'TEAM_CREATED'
  | 'TEAM_UPDATED'
  | 'TEAM_ARCHIVED'
  | 'TEAM_DELETED'
  | 'TEAM_LEFT'
  | 'TEAM_MEMBER_ADDED'
  | 'TEAM_MEMBER_REMOVED'
  | 'TEAM_PATIENT_ADDED'
  | 'TEAM_PATIENT_REMOVED'
  | 'ADVANCED_TOGGLED'
  | 'DIAGNOSTICS_VIEWED'
  | 'PLACEHOLDER_ACTION';

export interface AuditEntry {
  id: string;
  ts: number;
  action: AuditAction;
  details?: string;
}

const AUDIT_KEY = 'audit_log';

export async function appendAudit(action: AuditAction, details?: string) {
  try {
    const raw = await AsyncStorage.getItem(AUDIT_KEY);
    const list: AuditEntry[] = raw ? JSON.parse(raw) : [];
    const entry: AuditEntry = {
      id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
      ts: Date.now(),
      action,
      details,
    };
    const next = [entry, ...(Array.isArray(list) ? list : [])].slice(0, 500);
    await AsyncStorage.setItem(AUDIT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export async function getAuditLog(): Promise<AuditEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(AUDIT_KEY);
    const list: AuditEntry[] = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function clearAuditLog() {
  await AsyncStorage.removeItem(AUDIT_KEY);
}
