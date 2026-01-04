import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';

import { AuthContext } from '@/context/AuthContext';
import { appendAudit, getAuditLog } from '@/utils/auditLog';
import {
    DEFAULT_DOCTOR_SETTINGS,
    DoctorSettings,
    loadDoctorSettings,
    newId,
    ProfessionalTitle,
    saveDoctorSettings,
    stripAllWhitespace
} from '@/utils/settingsStorage';

function SettingsCard({
  isDark,
  children,
}: {
  isDark: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: isDark ? '#23272e' : '#f5f5f5', borderColor: isDark ? '#444' : '#ddd' },
      ]}
    >
      {children}
    </View>
  );
}

function SettingsItemRow({
  isDark,
  title,
  subtitle,
  right,
}: {
  isDark: boolean;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.itemRow}>
      <View style={styles.itemRowTop}>
        <View style={styles.itemTextBlock}>
          <Text
            style={[styles.itemTitle, { color: isDark ? '#fff' : '#111' }]}
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {title}
          </Text>
        </View>
        {!!right && <View style={styles.itemRight}>{right}</View>}
      </View>
      {!!subtitle && <Text style={[styles.itemSub, { color: isDark ? '#aaa' : '#666' }]}>{subtitle}</Text>}
    </View>
  );
}

function SettingsSection({
  isDark,
  title,
  icon,
  children,
}: {
  isDark: boolean;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <SettingsCard isDark={isDark}>
      <TouchableOpacity
        onPress={() => setOpen((v) => !v)}
        activeOpacity={0.8}
        style={styles.sectionHeader}
      >
        <View style={styles.rowLeft}>
          <Ionicons name={icon} size={22} color={isDark ? '#90caf9' : '#1976d2'} />
          <Text style={[styles.rowTitle, { color: isDark ? '#fff' : '#111', marginLeft: 12 }]}>{title}</Text>
        </View>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={20} color={isDark ? '#aaa' : '#888'} />
      </TouchableOpacity>
      {open && <View style={styles.sectionContent}>{children}</View>}
    </SettingsCard>
  );
}


export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const auth = useContext(AuthContext);

  const [doctorSettings, setDoctorSettings] = useState<DoctorSettings>(DEFAULT_DOCTOR_SETTINGS);
  const [isDoctorSettingsLoaded, setIsDoctorSettingsLoaded] = useState(false);
  const [auditPreview, setAuditPreview] = useState<{ ts: number; action: string; details?: string }[]>([]);

  const [newTeamNameDraft, setNewTeamNameDraft] = useState('');
  const [newTeamAutoArchiveDays, setNewTeamAutoArchiveDays] = useState<number | null>(90);


  const isAdmin = doctorSettings.professional.role === 'admin';
  const isResearch = doctorSettings.professional.role === 'research' || isAdmin;

  const professionalTitles = useMemo<ProfessionalTitle[]>(
    () => [
      'Doctor',
      'Intern',
      'Medical Officer',
      'Registrar',
      'Consultant',
      'Nurse',
      'Clinical Officer',
      'Paramedic',
      'Other',
    ],
    []
  );

  useEffect(() => {
    const run = async () => {
      const loaded = await loadDoctorSettings();

      // Best-effort init from account profile if empty.
      const userName = auth?.user?.name ?? '';
      const parts = userName.trim().split(/\s+/).filter(Boolean);
      const firstNameFromUser = parts[0] ?? '';
      const lastNameFromUser = parts.slice(1).join(' ');

      let next = loaded;
      if (!next.professional.firstName && firstNameFromUser) {
        next = {
          ...next,
          professional: {
            ...next.professional,
            firstName: stripAllWhitespace(firstNameFromUser),
          },
        };
      }
      if (!next.professional.lastName && lastNameFromUser) {
        next = {
          ...next,
          professional: {
            ...next.professional,
            lastName: stripAllWhitespace(lastNameFromUser),
          },
        };
      }

      setDoctorSettings(next);
      setIsDoctorSettingsLoaded(true);

      const logs = await getAuditLog();
      setAuditPreview(logs.slice(0, 10).map((e) => ({ ts: e.ts, action: e.action, details: e.details })));
    };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateTeams = async (
    updater: (prevTeams: DoctorSettings['privateTeams']) => DoctorSettings['privateTeams'],
    audit?: { action: Parameters<typeof appendAudit>[0]; details?: string }
  ) => {
    const nextTeams = updater(doctorSettings.privateTeams);

    const activeId = doctorSettings.activeTeamId;
    const activeStillExists = !!activeId && nextTeams.some((t) => t.id === activeId);
    const nextActive = activeStillExists ? activeId : nextTeams.find((t) => !t.archived)?.id;

    await persistDoctorSettings({ ...doctorSettings, privateTeams: nextTeams, activeTeamId: nextActive }, audit);
  };

  const persistDoctorSettings = async (next: DoctorSettings, audit?: { action: Parameters<typeof appendAudit>[0]; details?: string }) => {
    setDoctorSettings(next);
    await saveDoctorSettings(next);
    if (audit) {
      await appendAudit(audit.action, audit.details);
      const logs = await getAuditLog();
      setAuditPreview(logs.slice(0, 10).map((e) => ({ ts: e.ts, action: e.action, details: e.details })));
    }
  };

  const cycle = <T,>(arr: T[], current: T) => {
    const idx = arr.indexOf(current);
    return arr[(idx + 1) % arr.length];
  };

  const autoArchiveOptions: Array<number | null> = [90, 180, 365, 30, 7, null];
  const formatAutoArchiveLabel = (days: number | null) => {
    if (days == null) return 'Never';
    if (days === 7) return '7 days';
    if (days === 30) return '30 days';
    if (days === 90) return '3 months';
    if (days === 180) return '6 months';
    if (days === 365) return '1 year';
    return `${days} days`;
  };

  const createPrivateTeam = async () => {
    const name = newTeamNameDraft.trim();
    if (!name) {
      Alert.alert('Team name required', 'Enter a team name.');
      return;
    }

    const currentUser = auth?.user ?? null;
    const expiresAt = newTeamAutoArchiveDays == null
      ? undefined
      : Date.now() + newTeamAutoArchiveDays * 24 * 60 * 60 * 1000;
    const team = {
      id: newId('team'),
      name,
      createdAt: Date.now(),
      createdBy: {
        userId: currentUser?.id ? String(currentUser.id) : undefined,
        email: currentUser?.email ? String(currentUser.email) : undefined,
      },
      expiresAt,
      archived: false,
      members: [],
      patientIds: [],
    };

    const next: DoctorSettings = {
      ...doctorSettings,
      privateTeams: [team, ...doctorSettings.privateTeams],
      activeTeamId: team.id,
    };

    await persistDoctorSettings(next, { action: 'TEAM_CREATED', details: name });
    setNewTeamNameDraft('');
  };

  // helper components moved to module scope to prevent remounting on every keystroke

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 0}
    >
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color={isDark ? '#fff' : '#111'} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <SettingsSection isDark={isDark} title="Profile" icon="medkit-outline">
          <SettingsItemRow
            isDark={isDark}
            title="Profile"
            subtitle="Name, email, and contact"
            right={
              <TouchableOpacity onPress={() => router.push('./settings/profile')} style={styles.pillButton}>
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Open</Text>
              </TouchableOpacity>
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="Professional title"
            subtitle={`Tap to change (currently: ${doctorSettings.professional.title})`}
            right={
              <TouchableOpacity
                onPress={async () => {
                  const nextTitle = cycle(professionalTitles, doctorSettings.professional.title);
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      professional: { ...doctorSettings.professional, title: nextTitle },
                    },
                    { action: 'PROFILE_UPDATED', details: `title=${nextTitle}` }
                  );
                }}
                style={styles.pillButton}
              >
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Change</Text>
              </TouchableOpacity>
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="PR number"
            subtitle={doctorSettings.professional.prNumberConfirmed ? 'Confirmed (locked)' : 'Enter and confirm to lock'}
            right={
              <TextInput
                value={doctorSettings.professional.prNumber ?? ''}
                editable={!doctorSettings.professional.prNumberConfirmed}
                onChangeText={(t) =>
                  setDoctorSettings((s) => ({
                    ...s,
                    professional: { ...s.professional, prNumber: stripAllWhitespace(t) },
                  }))
                }
                placeholder="e.g. PR12345"
                placeholderTextColor={isDark ? '#888' : '#999'}
                style={[
                  styles.input,
                  {
                    color: isDark ? '#fff' : '#111',
                    borderColor: isDark ? '#444' : '#ddd',
                    opacity: doctorSettings.professional.prNumberConfirmed ? 0.6 : 1,
                  },
                ]}
              />
            }
          />

          {!doctorSettings.professional.prNumberConfirmed && (
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: isDark ? '#90caf9' : '#1976d2' }]}
              onPress={async () => {
                const pr = (doctorSettings.professional.prNumber ?? '').trim();
                if (!pr) {
                  Alert.alert('PR number required', 'Enter a PR number before confirming.');
                  return;
                }

                Alert.alert(
                  'Confirm PR number',
                  'After confirming, the PR number becomes read-only. Continue?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Confirm',
                      style: 'destructive',
                      onPress: async () => {
                        await persistDoctorSettings(
                          {
                            ...doctorSettings,
                            professional: { ...doctorSettings.professional, prNumberConfirmed: true },
                          },
                          { action: 'PR_NUMBER_CONFIRMED', details: pr }
                        );
                      },
                    },
                  ]
                );
              }}
            >
              <Text style={[styles.primaryButtonText, { color: isDark ? '#111' : '#fff' }]}>Confirm PR number</Text>
            </TouchableOpacity>
          )}

          <SettingsItemRow
            isDark={isDark}
            title="Role"
            subtitle={`Controls visibility (currently: ${doctorSettings.professional.role})`}
            right={
              <TouchableOpacity
                onPress={async () => {
                  const nextRole = cycle(['clinician', 'admin', 'research'] as const, doctorSettings.professional.role);
                  await persistDoctorSettings(
                    { ...doctorSettings, professional: { ...doctorSettings.professional, role: nextRole } },
                    { action: 'PROFILE_UPDATED', details: `role=${nextRole}` }
                  );
                }}
                style={styles.pillButton}
              >
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Change</Text>
              </TouchableOpacity>
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="Profile photo"
            subtitle={doctorSettings.professional.profilePhotoUri ? 'Stored on-device' : 'Optional'}
            right={
              <TouchableOpacity
                onPress={async () => {
                  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                  if (!perm.granted) {
                    Alert.alert('Permission required', 'Media library permission is needed to choose a photo.');
                    return;
                  }
                  const res = await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ImagePicker.MediaTypeOptions.Images,
                    allowsEditing: true,
                    quality: 0.7,
                  });
                  if (res.canceled) return;
                  const uri = res.assets?.[0]?.uri;
                  if (!uri) return;
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      professional: { ...doctorSettings.professional, profilePhotoUri: uri },
                    },
                    { action: 'PROFILE_UPDATED', details: 'profilePhotoUri=updated' }
                  );
                }}
                style={styles.pillButton}
              >
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Choose</Text>
              </TouchableOpacity>
            }
          />

          {!!doctorSettings.professional.profilePhotoUri && (
            <View style={styles.photoRow}>
              <Image source={{ uri: doctorSettings.professional.profilePhotoUri }} style={styles.photo} />
              <TouchableOpacity
                onPress={async () => {
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      professional: { ...doctorSettings.professional, profilePhotoUri: undefined },
                    },
                    { action: 'PROFILE_UPDATED', details: 'profilePhotoUri=cleared' }
                  );
                }}
                style={styles.dangerPillButton}
              >
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Remove</Text>
              </TouchableOpacity>
            </View>
          )}
        </SettingsSection>

        <SettingsSection isDark={isDark} title="Notifications" icon="notifications-outline">
          <SettingsItemRow
            isDark={isDark}
            title="OS permission"
            subtitle="Manage OS permission on Notifications page"
            right={
              <TouchableOpacity onPress={() => router.push('./settings/notifications')} style={styles.pillButton}>
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Open</Text>
              </TouchableOpacity>
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="App notifications"
            subtitle={doctorSettings.notifications.appEnabled ? 'Enabled' : 'Disabled'}
            right={
              <Switch
                value={doctorSettings.notifications.appEnabled}
                onValueChange={async (v) => {
                  const next: DoctorSettings = {
                    ...doctorSettings,
                    notifications: { ...doctorSettings.notifications, appEnabled: v },
                  };
                  await persistDoctorSettings(next, { action: 'NOTIFICATIONS_TOGGLED', details: `appEnabled=${v}` });
                }}
              />
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="Critical labs"
            subtitle="Category toggle"
            right={
              <Switch
                value={doctorSettings.notifications.categories.labCritical.enabled}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      notifications: {
                        ...doctorSettings.notifications,
                        categories: {
                          ...doctorSettings.notifications.categories,
                          labCritical: { enabled: v },
                        },
                      },
                    },
                    { action: 'NOTIFICATIONS_TOGGLED', details: `labCritical=${v}` }
                  );
                }}
              />
            }
          />
          <SettingsItemRow
            isDark={isDark}
            title="Sepsis alerts"
            subtitle="Category toggle"
            right={
              <Switch
                value={doctorSettings.notifications.categories.sepsis.enabled}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      notifications: {
                        ...doctorSettings.notifications,
                        categories: {
                          ...doctorSettings.notifications.categories,
                          sepsis: { enabled: v },
                        },
                      },
                    },
                    { action: 'NOTIFICATIONS_TOGGLED', details: `sepsis=${v}` }
                  );
                }}
              />
            }
          />
          <SettingsItemRow
            isDark={isDark}
            title="Maternity"
            subtitle="Category toggle"
            right={
              <Switch
                value={doctorSettings.notifications.categories.maternity.enabled}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      notifications: {
                        ...doctorSettings.notifications,
                        categories: {
                          ...doctorSettings.notifications.categories,
                          maternity: { enabled: v },
                        },
                      },
                    },
                    { action: 'NOTIFICATIONS_TOGGLED', details: `maternity=${v}` }
                  );
                }}
              />
            }
          />
          <SettingsItemRow
            isDark={isDark}
            title="Paediatrics"
            subtitle="Category toggle"
            right={
              <Switch
                value={doctorSettings.notifications.categories.paeds.enabled}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      notifications: {
                        ...doctorSettings.notifications,
                        categories: {
                          ...doctorSettings.notifications.categories,
                          paeds: { enabled: v },
                        },
                      },
                    },
                    { action: 'NOTIFICATIONS_TOGGLED', details: `paeds=${v}` }
                  );
                }}
              />
            }
          />
          <SettingsItemRow
            isDark={isDark}
            title="Theatre"
            subtitle="Category toggle"
            right={
              <Switch
                value={doctorSettings.notifications.categories.theatre.enabled}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    {
                      ...doctorSettings,
                      notifications: {
                        ...doctorSettings.notifications,
                        categories: {
                          ...doctorSettings.notifications.categories,
                          theatre: { enabled: v },
                        },
                      },
                    },
                    { action: 'NOTIFICATIONS_TOGGLED', details: `theatre=${v}` }
                  );
                }}
              />
            }
          />
        </SettingsSection>

        <SettingsSection isDark={isDark} title="Security & privacy" icon="shield-checkmark-outline">
          <SettingsItemRow
            isDark={isDark}
            title="Fingerprint sign-in"
            subtitle="Manage fingerprint on the Security page"
            right={
              <TouchableOpacity onPress={() => router.push('./settings/security')} style={styles.pillButton}>
                <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Open</Text>
              </TouchableOpacity>
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="Hide on background"
            subtitle="Hides app contents when backgrounded"
            right={
              <Switch
                value={doctorSettings.privacy.hideOnBackground}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    { ...doctorSettings, privacy: { ...doctorSettings.privacy, hideOnBackground: v } },
                    { action: 'PRIVACY_CHANGED', details: `hideOnBackground=${v}` }
                  );
                }}
              />
            }
          />
          <SettingsItemRow
            isDark={isDark}
            title="Prevent screenshots"
            subtitle="Blocks screenshots / screen recording"
            right={
              <Switch
                value={doctorSettings.privacy.preventScreenshots}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    { ...doctorSettings, privacy: { ...doctorSettings.privacy, preventScreenshots: v } },
                    { action: 'PRIVACY_CHANGED', details: `preventScreenshots=${v}` }
                  );
                }}
              />
            }
          />

          <SettingsItemRow
            isDark={isDark}
            title="2FA"
            subtitle="Placeholder (not enabled in this build)"
            right={<Text style={[styles.badge, { color: isDark ? '#aaa' : '#666' }]}>Coming soon</Text>}
          />
          <SettingsItemRow
            isDark={isDark}
            title="Trusted devices"
            subtitle="Placeholder (local-only session today)"
            right={<Text style={[styles.badge, { color: isDark ? '#aaa' : '#666' }]}>Coming soon</Text>}
          />
        </SettingsSection>

        <SettingsSection isDark={isDark} title="Teams" icon="people-outline">
          <Text style={[styles.subHeader, { color: isDark ? '#fff' : '#111' }]}>Create team</Text>
          <View style={[styles.inlineRow, { marginBottom: 8 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowSub, { color: isDark ? '#aaa' : '#666' }]}>
                Auto-archive after: {formatAutoArchiveLabel(newTeamAutoArchiveDays)}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setNewTeamAutoArchiveDays(cycle(autoArchiveOptions, newTeamAutoArchiveDays))}
              style={styles.pillButton}
            >
              <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Change</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.inlineRow}>
            <TextInput
              value={newTeamNameDraft}
              onChangeText={setNewTeamNameDraft}
              placeholder="Team name"
              placeholderTextColor={isDark ? '#888' : '#999'}
              style={[styles.inlineInput, { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' }]}
            />
            <TouchableOpacity
              style={[styles.pillButton, !newTeamNameDraft.trim() ? { opacity: 0.6 } : null]}
              onPress={createPrivateTeam}
              disabled={!newTeamNameDraft.trim()}
            >
              <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Create</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>
            {doctorSettings.privateTeams.length === 0
              ? 'No private teams yet.'
              : `Teams: ${doctorSettings.privateTeams.length} (active team controls patient access)`}
          </Text>

          {doctorSettings.privateTeams.length > 0 && (
            <View style={{ marginTop: 12, gap: 10 }}>
              {doctorSettings.privateTeams.map((t) => {
                const membersCount = Array.isArray(t.members) ? t.members.length : 0;
                const patientsCount = Array.isArray(t.patientIds) ? t.patientIds.length : 0;
                const isActive = doctorSettings.activeTeamId === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() =>
                      router.push({
                        pathname: '/settings/teams',
                        params: { teamId: t.id },
                      })
                    }
                    activeOpacity={0.85}
                    style={[styles.teamCard, { borderColor: isDark ? '#444' : '#ddd' }]}
                  >
                    <View style={styles.teamHeader}>
                      <View style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
                        <Text style={[styles.rowTitle, { color: isDark ? '#fff' : '#111' }]} numberOfLines={2}>
                          {t.name}
                        </Text>
                        <Text style={[styles.rowSub, { color: isDark ? '#aaa' : '#666' }]} numberOfLines={2}>
                          Members: {membersCount} · Patients: {patientsCount}
                          {t.archived ? ' · Archived' : ''}
                          {isActive ? ' · Active' : ''}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={isDark ? '#aaa' : '#888'} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </SettingsSection>

        <SettingsSection isDark={isDark} title="Advanced / research" icon="flask-outline">
          <SettingsItemRow
            isDark={isDark}
            title="Advanced settings"
            subtitle={doctorSettings.advanced.enabled ? 'Enabled' : 'Disabled'}
            right={
              <Switch
                value={doctorSettings.advanced.enabled}
                onValueChange={async (v) => {
                  await persistDoctorSettings(
                    { ...doctorSettings, advanced: { ...doctorSettings.advanced, enabled: v } },
                    { action: 'ADVANCED_TOGGLED', details: `enabled=${v}` }
                  );
                }}
              />
            }
          />

          {doctorSettings.advanced.enabled && (
            <>
              {isResearch && (
                <SettingsItemRow
                  isDark={isDark}
                  title="Research mode"
                  subtitle={doctorSettings.advanced.researchModeEnabled ? 'Enabled' : 'Disabled'}
                  right={
                    <Switch
                      value={doctorSettings.advanced.researchModeEnabled}
                      onValueChange={async (v) => {
                        await persistDoctorSettings(
                          { ...doctorSettings, advanced: { ...doctorSettings.advanced, researchModeEnabled: v } },
                          { action: 'ADVANCED_TOGGLED', details: `researchMode=${v}` }
                        );
                      }}
                    />
                  }
                />
              )}
              {!isResearch && (
                <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>Research controls are hidden for your role.</Text>
              )}

              {isAdmin && (
                <SettingsItemRow
                  isDark={isDark}
                  title="Admin diagnostics"
                  subtitle="Placeholder"
                  right={<Text style={[styles.badge, { color: isDark ? '#aaa' : '#666' }]}>Coming soon</Text>}
                />
              )}
            </>
          )}
        </SettingsSection>

        <SettingsSection isDark={isDark} title="Audit log" icon="reader-outline">
          {auditPreview.length === 0 ? (
            <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>No audit entries yet.</Text>
          ) : (
            auditPreview.map((e, idx) => (
              <View key={`${e.ts}_${idx}`} style={styles.auditRow}>
                <Text style={[styles.auditLine, { color: isDark ? '#fff' : '#111' }]}>
                  {new Date(e.ts).toLocaleString()} · {e.action}
                </Text>
                {!!e.details && <Text style={[styles.auditDetails, { color: isDark ? '#aaa' : '#666' }]}>{e.details}</Text>}
              </View>
            ))
          )}

          <TouchableOpacity
            onPress={async () => {
              await appendAudit('PLACEHOLDER_ACTION', 'audit refreshed');
              const logs = await getAuditLog();
              setAuditPreview(logs.slice(0, 10).map((e) => ({ ts: e.ts, action: e.action, details: e.details })));
            }}
            style={styles.pillButton}
          >
            <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>Refresh</Text>
          </TouchableOpacity>
        </SettingsSection>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 48,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  headerSpacer: {
    width: 44,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  content: {
    paddingVertical: 8,
    paddingBottom: 28,
    gap: 14,
  },
  sectionLabel: {
    marginTop: 10,
    marginBottom: -2,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  row: {
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 12,
    minWidth: 0,
  },
  rowTextBlock: {
    marginLeft: 12,
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  rowSub: {
    marginTop: 2,
    fontSize: 13,
    flexShrink: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionContent: {
    marginTop: 14,
    gap: 14,
  },
  itemRow: {
    gap: 6,
  },
  itemRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  itemTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  itemRight: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemSub: {
    marginTop: 2,
    fontSize: 12,
  },
  input: {
    minWidth: 120,
    maxWidth: 200,
    flexShrink: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    textAlign: 'right',
  },
  primaryButton: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontWeight: '800',
    fontSize: 14,
  },
  pillButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderColor: '#999',
  },
  dangerPillButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderColor: '#c62828',
  },
  pillButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
  },
  mutedText: {
    fontSize: 13,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  inlineInput: {
    flex: 1,
    minWidth: 180,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 13,
  },
  teamCard: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 12,
  },
  teamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 10,
  },
  teamBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  subHeader: {
    fontSize: 13,
    fontWeight: '800',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  memberName: {
    fontSize: 13,
    fontWeight: '800',
  },
  memberMeta: {
    marginTop: 2,
    fontSize: 12,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  patientLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '700',
  },
  auditRow: {
    paddingVertical: 6,
  },
  auditLine: {
    fontSize: 12,
    fontWeight: '700',
  },
  auditDetails: {
    marginTop: 2,
    fontSize: 12,
  },
});
