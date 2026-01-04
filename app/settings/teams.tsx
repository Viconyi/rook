import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Share,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';

import { AuthContext } from '@/context/AuthContext';
import { appendAudit } from '@/utils/auditLog';
import {
    DEFAULT_DOCTOR_SETTINGS,
    DoctorSettings,
    getEffectiveTeamPermissions,
    loadDoctorSettings,
    newId,
    saveDoctorSettings,
    TeamMemberPermissions,
} from '@/utils/settingsStorage';

type MinimalPatient = {
  id: string;
  firstName?: string;
  lastName?: string;
  ward?: string;
  ipNumber?: string;
};

const PATIENTS_KEY = 'patients_list';

function TeamCard({ isDark, children }: { isDark: boolean; children: React.ReactNode }) {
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

function PillButton({
  isDark,
  title,
  onPress,
  disabled,
  variant,
}: {
  isDark: boolean;
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'default' | 'danger' | 'primary';
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.pillButton,
        variant === 'danger' ? styles.dangerPillButton : null,
        variant === 'primary' ? styles.primaryPillButton : null,
        disabled ? { opacity: 0.55 } : null,
      ]}
    >
      <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>{title}</Text>
    </TouchableOpacity>
  );
}

function PatientLabel(p: MinimalPatient) {
  const name = [p.firstName, p.lastName].filter(Boolean).join(' ').trim() || `Patient ${p.id}`;
  const bits = [p.ward, p.ipNumber ? `IP: ${p.ipNumber}` : ''].filter(Boolean).join(' · ');
  return bits ? `${name} · ${bits}` : name;
}

function normalizePhoneNumber(value: string) {
  return value.replace(/\s+/g, '');
}

function normalizeMemberName(value: string) {
  return value.trim();
}

function isValidMemberPhoneNumber(value: string) {
  // Required formats:
  // - 07XXXXXXXX (10 digits)
  // - 01XXXXXXXXX (11 digits)
  if (!/^\d+$/.test(value)) return false;
  if (/^07\d{8}$/.test(value)) return true;
  if (/^01\d{9}$/.test(value)) return true;
  return false;
}

function PermissionRow({
  isDark,
  label,
  value,
  onToggle,
  disabled,
}: {
  isDark: boolean;
  label: string;
  value: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const labelColor = disabled ? (isDark ? '#888' : '#999') : isDark ? '#fff' : '#111';
  return (
    <View style={[styles.permissionRow, disabled ? { opacity: 0.7 } : null]}>
      <Text style={[styles.permissionLabel, { color: labelColor }]}>{label}</Text>
      <Switch value={value} onValueChange={onToggle} disabled={disabled} />
    </View>
  );
}

export default function TeamsSettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const auth = useContext(AuthContext);
  const params = useLocalSearchParams();

  const [doctorSettings, setDoctorSettings] = useState<DoctorSettings>(DEFAULT_DOCTOR_SETTINGS);
  const [patientsIndex, setPatientsIndex] = useState<MinimalPatient[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const [renameDraft, setRenameDraft] = useState('');

  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');

  const [expandedMemberPermissions, setExpandedMemberPermissions] = useState<Record<string, boolean>>({});

  const [patientSearch, setPatientSearch] = useState('');

  const currentUser = auth?.user ?? null;
  const currentIdentifier = doctorSettings.professional.prNumber?.trim() ? doctorSettings.professional.prNumber.trim() : undefined;

  const selectedTeam = useMemo(() => {
    const id = selectedTeamId ?? doctorSettings.activeTeamId ?? null;
    if (!id) return null;
    return doctorSettings.privateTeams.find((t) => t.id === id) ?? null;
  }, [doctorSettings.activeTeamId, doctorSettings.privateTeams, selectedTeamId]);

  const permissions = useMemo(() => {
    if (!selectedTeam) {
      return { isOwner: false, permissions: { editTeam: false, managePatients: false, manageMembers: false } };
    }
    return getEffectiveTeamPermissions(selectedTeam, currentUser, currentIdentifier);
  }, [currentIdentifier, currentUser, selectedTeam]);

  const setCurrentTeam = async (teamId: string) => {
    if (!teamId) return;
    setSelectedTeamId(teamId);
    if (doctorSettings.activeTeamId !== teamId) {
      await persist({ ...doctorSettings, activeTeamId: teamId });
      await appendAudit('TEAM_UPDATED', `activeTeamId=${teamId}`);
    }
  };

  const persist = async (next: DoctorSettings) => {
    setDoctorSettings(next);
    await saveDoctorSettings(next);
  };

  const shareInviteLink = async () => {
    if (!selectedTeam) return;
    if (!permissions.permissions.manageMembers) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can invite members.');
      return;
    }

    const payload = {
      v: 1,
      team: {
        id: selectedTeam.id,
        name: selectedTeam.name,
        createdAt: selectedTeam.createdAt,
        createdBy: selectedTeam.createdBy,
        expiresAt: selectedTeam.expiresAt,
      },
    };

    const url = Linking.createURL('/settings/join-team', {
      queryParams: {
        data: JSON.stringify(payload),
      },
    });

    await Share.share({
      message: `Join my team "${selectedTeam.name}" on Auxilliator:\n${url}`,
    });
  };

  useEffect(() => {
    const run = async () => {
      const loaded = await loadDoctorSettings();

      // Load patients list for team assignment
      try {
        const rawPatients = await AsyncStorage.getItem(PATIENTS_KEY);
        const list = rawPatients ? JSON.parse(rawPatients) : [];
        const cleaned: MinimalPatient[] = Array.isArray(list)
          ? list
              .filter((p: any) => p && typeof p.id === 'string')
              .map((p: any) => ({
                id: String(p.id),
                firstName: p.firstName ? String(p.firstName) : undefined,
                lastName: p.lastName ? String(p.lastName) : undefined,
                ward: p.ward ? String(p.ward) : undefined,
                ipNumber: p.ipNumber ? String(p.ipNumber) : undefined,
              }))
          : [];
        setPatientsIndex(cleaned);
      } catch {
        setPatientsIndex([]);
      }

      let next = loaded;
      const hasActive = next.activeTeamId && next.privateTeams.some((t) => t.id === next.activeTeamId);
      if (!hasActive) {
        const fallback = next.privateTeams.find((t) => !t.archived)?.id;
        next = { ...next, activeTeamId: fallback };
        await saveDoctorSettings(next);
      }

      setDoctorSettings(next);
      const fromParam = typeof params.teamId === 'string' ? params.teamId : Array.isArray(params.teamId) ? params.teamId[0] : undefined;
      const initial = fromParam && next.privateTeams.some((t) => t.id === fromParam) ? fromParam : (next.activeTeamId ?? null);
      setSelectedTeamId(initial);
    };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If we navigate here with a different teamId later, focus it.
  useEffect(() => {
    const fromParam = typeof params.teamId === 'string' ? params.teamId : Array.isArray(params.teamId) ? params.teamId[0] : undefined;
    if (!fromParam) return;
    if (doctorSettings.privateTeams.some((t) => t.id === fromParam)) {
      setSelectedTeamId(fromParam);
    }
  }, [doctorSettings.privateTeams, params.teamId]);

  useEffect(() => {
    if (selectedTeam) setRenameDraft(selectedTeam.name);
  }, [selectedTeam?.id]);

  const renameTeam = async () => {
    if (!selectedTeam) return;
    if (!permissions.permissions.editTeam) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can edit this team.');
      return;
    }
    const name = renameDraft.trim();
    if (!name) {
      Alert.alert('Team name required', 'Enter a team name.');
      return;
    }

    const nextTeams = doctorSettings.privateTeams.map((t) => (t.id === selectedTeam.id ? { ...t, name } : t));
    await persist({ ...doctorSettings, privateTeams: nextTeams });
    await appendAudit('TEAM_UPDATED', `rename:${selectedTeam.id}:${name}`);
  };

  const claimOwnership = async () => {
    if (!selectedTeam) return;
    if (!currentUser?.email && !currentUser?.id) {
      Alert.alert('Not signed in', 'Sign in to claim ownership.');
      return;
    }
    if (selectedTeam.createdBy?.email || selectedTeam.createdBy?.userId) {
      return;
    }

    Alert.alert(
      'Claim ownership',
      'This team was created in an older version and has no recorded owner. Set you as the owner on this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Set owner',
          style: 'default',
          onPress: async () => {
            const nextTeams = doctorSettings.privateTeams.map((t) =>
              t.id === selectedTeam.id
                ? {
                    ...t,
                    createdBy: {
                      userId: currentUser?.id ? String(currentUser.id) : undefined,
                      email: currentUser?.email ? String(currentUser.email) : undefined,
                    },
                  }
                : t
            );
            await persist({ ...doctorSettings, privateTeams: nextTeams });
            await appendAudit('TEAM_UPDATED', `claimedOwner:${selectedTeam.id}`);
          },
        },
      ]
    );
  };

  const toggleArchive = async () => {
    if (!selectedTeam) return;
    if (!permissions.permissions.editTeam) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can archive/unarchive this team.');
      return;
    }

    const nextArchived = !selectedTeam.archived;
    const title = nextArchived ? 'Archive team' : 'Unarchive team';
    const message = nextArchived
      ? `Archive "${selectedTeam.name}"? You can unarchive later.`
      : `Unarchive "${selectedTeam.name}"?`;

    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: nextArchived ? 'Archive' : 'Unarchive',
        style: nextArchived ? 'destructive' : 'default',
        onPress: async () => {
          const nextTeams = doctorSettings.privateTeams.map((t) =>
            t.id === selectedTeam.id ? { ...t, archived: nextArchived } : t
          );
          const nextActive = (doctorSettings.activeTeamId === selectedTeam.id && nextArchived)
            ? nextTeams.find((t) => !t.archived)?.id
            : doctorSettings.activeTeamId;

          await persist({ ...doctorSettings, privateTeams: nextTeams, activeTeamId: nextActive });
          await appendAudit('TEAM_ARCHIVED', `${selectedTeam.name}:${nextArchived}`);
        },
      },
    ]);
  };

  const deleteTeam = async () => {
    if (!selectedTeam) return;
    if (!permissions.permissions.editTeam) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can delete this team.');
      return;
    }

    Alert.alert(
      'Delete team',
      `Delete "${selectedTeam.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const nextTeams = doctorSettings.privateTeams.filter((t) => t.id !== selectedTeam.id);
            const nextActive = doctorSettings.activeTeamId === selectedTeam.id ? nextTeams.find((t) => !t.archived)?.id : doctorSettings.activeTeamId;
            await persist({ ...doctorSettings, privateTeams: nextTeams, activeTeamId: nextActive });
            setSelectedTeamId(nextActive ?? null);
            await appendAudit('TEAM_DELETED', selectedTeam.name);
          },
        },
      ]
    );
  };

  const addMember = async () => {
    if (!selectedTeam) return;
    if (!permissions.permissions.manageMembers) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can add members.');
      return;
    }

    const name = normalizeMemberName(memberName);
    const phoneNumber = normalizePhoneNumber(memberPhone);

    if (!name) {
      Alert.alert('Name required', 'Enter a name for the team member.');
      return;
    }
    if (!phoneNumber) {
      Alert.alert('Phone number required', 'Enter a phone number for the team member.');
      return;
    }
    if (!isValidMemberPhoneNumber(phoneNumber)) {
      Alert.alert(
        'Invalid phone number',
        'Use digits only, in the format 0718656629 (10 digits starting 07) or 01118656629 (11 digits starting 01).'
      );
      return;
    }
    const newMemberId = newId('member');
    let didAdd = false;

    const nextTeams = doctorSettings.privateTeams.map((t) => {
      if (t.id !== selectedTeam.id) return t;
      const exists = t.members.some((m) => String(m.phoneNumber ?? '').toLowerCase() === phoneNumber.toLowerCase());
      if (exists) return t;
      didAdd = true;
      return {
        ...t,
        members: [
          ...t.members,
          {
            id: newMemberId,
            name,
            phoneNumber,
            permissions: { editTeam: false, managePatients: false, manageMembers: false },
            addedAt: Date.now(),
          },
        ],
      };
    });

    await persist({ ...doctorSettings, privateTeams: nextTeams });
    if (didAdd) {
      // Collapse the newly-added member's permission controls by default.
      setExpandedMemberPermissions((prev) => ({ ...prev, [newMemberId]: false }));
    }
    setMemberName('');
    setMemberPhone('');
    await appendAudit('TEAM_MEMBER_ADDED', `${selectedTeam.name}:${name}:${phoneNumber}`);
  };

  const removeMember = async (memberId: string) => {
    if (!selectedTeam) return;
    if (!permissions.permissions.manageMembers) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can remove members.');
      return;
    }

    const member = selectedTeam.members.find((m) => m.id === memberId);
    const label = member?.name || member?.phoneNumber || 'this member';

    Alert.alert('Remove member', `Remove ${label} from "${selectedTeam.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const nextTeams = doctorSettings.privateTeams.map((t) => {
            if (t.id !== selectedTeam.id) return t;
            return { ...t, members: t.members.filter((m) => m.id !== memberId) };
          });

          await persist({ ...doctorSettings, privateTeams: nextTeams });
          await appendAudit('TEAM_MEMBER_REMOVED', `${selectedTeam.name}:${memberId}`);
        },
      },
    ]);
  };

  const updateMemberPermissions = async (memberId: string, patch: Partial<TeamMemberPermissions>) => {
    if (!selectedTeam) return;
    if (!permissions.isOwner) {
      // Requirement: creator must allow others.
      Alert.alert('Owner only', 'Only the team creator can change member permissions.');
      return;
    }

    const nextTeams = doctorSettings.privateTeams.map((t) => {
      if (t.id !== selectedTeam.id) return t;
      return {
        ...t,
        members: t.members.map((m) => {
          if (m.id !== memberId) return m;
          const nextPerms = {
            editTeam: Boolean(m.permissions?.editTeam),
            managePatients: Boolean(m.permissions?.managePatients),
            manageMembers: Boolean(m.permissions?.manageMembers),
            ...patch,
          };
          return { ...m, permissions: nextPerms, permission: undefined };
        }),
      };
    });

    await persist({ ...doctorSettings, privateTeams: nextTeams });
    await appendAudit('TEAM_UPDATED', `memberPerms:${selectedTeam.id}:${memberId}`);
  };

  const filteredPatients = useMemo(() => {
    const s = patientSearch.trim().toLowerCase();
    const list = patientsIndex.filter((p) => {
      if (!s) return true;
      const hay = `${p.firstName ?? ''} ${p.lastName ?? ''} ${p.ward ?? ''} ${p.ipNumber ?? ''} ${p.id}`.toLowerCase();
      return hay.includes(s);
    });
    return list.slice(0, 12);
  }, [patientSearch, patientsIndex]);

  const togglePatient = async (patientId: string) => {
    if (!selectedTeam) return;
    if (!permissions.permissions.managePatients) {
      Alert.alert('View only', 'Only the team creator (or someone granted permission) can add/remove patients.');
      return;
    }

    const isIn = selectedTeam.patientIds.includes(patientId);

    const applyToggle = async () => {
      const nextTeams = doctorSettings.privateTeams.map((t) => {
        if (t.id !== selectedTeam.id) return t;
        const ids = Array.isArray(t.patientIds) ? t.patientIds.map(String) : [];
        return {
          ...t,
          patientIds: isIn ? ids.filter((id) => id !== patientId) : [...ids, patientId],
        };
      });

      await persist({ ...doctorSettings, privateTeams: nextTeams });
      await appendAudit(isIn ? 'TEAM_PATIENT_REMOVED' : 'TEAM_PATIENT_ADDED', `${selectedTeam.name}:${patientId}`);
    };

    if (!isIn) {
      await applyToggle();
      return;
    }

    const p = patientsIndex.find((x) => x.id === patientId);
    const patientLabel = p ? PatientLabel(p) : `Patient ${patientId}`;
    Alert.alert('Remove patient', `Remove ${patientLabel} from "${selectedTeam.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: applyToggle },
    ]);
  };

  const summary = useMemo(() => {
    if (!selectedTeam) return null;
    const ownerEmail = selectedTeam.createdBy?.email;
    const expires = selectedTeam.expiresAt ? new Date(selectedTeam.expiresAt).toLocaleDateString() : null;
    return {
      ownerEmail,
      expires,
    };
  }, [selectedTeam]);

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
        <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>
          {selectedTeam?.name ?? 'Teams'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {doctorSettings.privateTeams.length > 0 ? (
          <TeamCard isDark={isDark}>
            <View style={styles.sectionHeader}>
              <View style={styles.rowLeft}>
                <Ionicons name="people-outline" size={22} color={isDark ? '#90caf9' : '#1976d2'} />
                <Text style={[styles.sectionTitle, { color: isDark ? '#fff' : '#111' }]}>Current team</Text>
              </View>
            </View>

            <Text style={[styles.currentTeamName, { color: isDark ? '#fff' : '#111' }]} numberOfLines={1}>
              {selectedTeam?.name ?? doctorSettings.privateTeams.find((t) => t.id === doctorSettings.activeTeamId)?.name ?? 'Select a team'}
            </Text>

            <View style={[styles.pickerWrap, { borderColor: isDark ? '#444' : '#ddd' }]}>
              <Picker
                selectedValue={selectedTeamId ?? doctorSettings.activeTeamId ?? ''}
                onValueChange={(value) => setCurrentTeam(String(value))}
                style={[styles.picker, { color: isDark ? '#fff' : '#111' }]}
                dropdownIconColor={isDark ? '#fff' : '#111'}
              >
                {doctorSettings.privateTeams.map((t) => (
                  <Picker.Item key={t.id} label={t.archived ? `${t.name} (archived)` : t.name} value={t.id} />
                ))}
              </Picker>
            </View>
          </TeamCard>
        ) : (
          <TeamCard isDark={isDark}>
            <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>No teams yet. Create one in Settings → Teams.</Text>
          </TeamCard>
        )}

        {selectedTeam ? (
          <>
            <TeamCard isDark={isDark}>
              <View style={styles.sectionHeader}>
                <View style={styles.rowLeft}>
                  <Ionicons name="information-circle-outline" size={22} color={isDark ? '#90caf9' : '#1976d2'} />
                  <Text style={[styles.sectionTitle, { color: isDark ? '#fff' : '#111' }]}>Team details</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <PillButton
                    isDark={isDark}
                    title="Invite"
                    onPress={shareInviteLink}
                    disabled={!permissions.permissions.manageMembers}
                  />
                  {!permissions.permissions.editTeam && (
                    <Text style={[styles.badge, { color: isDark ? '#aaa' : '#666' }]}>View only</Text>
                  )}
                </View>
              </View>

              <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>Owner: {summary?.ownerEmail ?? 'Unknown (legacy team)'}</Text>
              {!selectedTeam.createdBy?.email && !selectedTeam.createdBy?.userId ? (
                <View style={{ marginTop: 10 }}>
                  <PillButton isDark={isDark} title="Set me as owner" onPress={claimOwnership} />
                </View>
              ) : null}
              {summary?.expires ? (
                <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>Expires: {summary.expires}</Text>
              ) : null}

              <View style={styles.inlineRow}>
                <TextInput
                  value={renameDraft}
                  onChangeText={setRenameDraft}
                  editable={permissions.permissions.editTeam}
                  placeholder="Team name"
                  placeholderTextColor={isDark ? '#888' : '#999'}
                  style={[
                    styles.inlineInput,
                    { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' },
                    !permissions.permissions.editTeam ? { opacity: 0.7 } : null,
                  ]}
                />
                <PillButton
                  isDark={isDark}
                  title="Save"
                  onPress={renameTeam}
                  disabled={!permissions.permissions.editTeam}
                  variant="primary"
                />
              </View>

              <View style={styles.inlineRow}>
                <PillButton
                  isDark={isDark}
                  title={selectedTeam.archived ? 'Unarchive' : 'Archive'}
                  onPress={toggleArchive}
                  disabled={!permissions.permissions.editTeam}
                />
                <PillButton
                  isDark={isDark}
                  title="Delete"
                  onPress={deleteTeam}
                  disabled={!permissions.permissions.editTeam}
                  variant="danger"
                />
              </View>
            </TeamCard>

            <TeamCard isDark={isDark}>
              <View style={styles.sectionHeader}>
                <View style={styles.rowLeft}>
                  <Ionicons name="person-add-outline" size={22} color={isDark ? '#90caf9' : '#1976d2'} />
                  <Text style={[styles.sectionTitle, { color: isDark ? '#fff' : '#111' }]}>Members</Text>
                </View>
                <Text style={[styles.badge, { color: isDark ? '#aaa' : '#666' }]}>Owner controls permissions</Text>
              </View>

              {selectedTeam.members.length === 0 ? (
                <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>No members yet.</Text>
              ) : (
                <View style={{ gap: 12 }}>
                  {selectedTeam.members.map((m) => {
                    const perms = {
                      editTeam: Boolean(m.permissions?.editTeam),
                      managePatients: Boolean(m.permissions?.managePatients),
                      manageMembers: Boolean(m.permissions?.manageMembers),
                    };
                    const ownerCanEdit = permissions.isOwner;
                    const isExpanded = expandedMemberPermissions[m.id] ?? false;
                    const toggleExpanded = () =>
                      setExpandedMemberPermissions((prev) => ({ ...prev, [m.id]: !(prev[m.id] ?? false) }));

                    return (
                      <View key={m.id} style={styles.memberCard}>
                        <View style={styles.memberRow}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[styles.memberName, { color: isDark ? '#fff' : '#111' }]} numberOfLines={1}>
                              {m.name || m.displayName || m.phoneNumber || 'Unknown'}
                            </Text>
                            <Text style={[styles.memberMeta, { color: isDark ? '#aaa' : '#666' }]} numberOfLines={1}>
                              {m.phoneNumber}
                            </Text>
                          </View>
                          <PillButton
                            isDark={isDark}
                            title="Remove"
                            onPress={() => removeMember(m.id)}
                            disabled={!permissions.permissions.manageMembers}
                            variant="danger"
                          />
                        </View>

                        <TouchableOpacity style={styles.permissionsToggleRow} onPress={toggleExpanded}>
                          <Text style={[styles.permissionsToggleText, { color: isDark ? '#aaa' : '#666' }]}
                          >
                            {ownerCanEdit ? 'Permissions' : 'Permissions (view only)'}
                          </Text>
                          <Ionicons
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={isDark ? '#aaa' : '#666'}
                          />
                        </TouchableOpacity>

                        {isExpanded ? (
                          <View style={{ gap: 8 }}>
                            <PermissionRow
                              isDark={isDark}
                              label="Can edit team"
                              value={perms.editTeam}
                              disabled={!ownerCanEdit}
                              onToggle={() => updateMemberPermissions(m.id, { editTeam: !perms.editTeam })}
                            />
                            <PermissionRow
                              isDark={isDark}
                              label="Can manage patients"
                              value={perms.managePatients}
                              disabled={!ownerCanEdit}
                              onToggle={() => updateMemberPermissions(m.id, { managePatients: !perms.managePatients })}
                            />
                            <PermissionRow
                              isDark={isDark}
                              label="Can manage members"
                              value={perms.manageMembers}
                              disabled={!ownerCanEdit}
                              onToggle={() => updateMemberPermissions(m.id, { manageMembers: !perms.manageMembers })}
                            />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}

              <View style={styles.inlineRow}>
                <TextInput
                  value={memberName}
                  onChangeText={setMemberName}
                  placeholder="Name"
                  placeholderTextColor={isDark ? '#888' : '#999'}
                  style={[styles.inlineInput, { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' }]}
                  editable={permissions.permissions.manageMembers}
                />
                <TextInput
                  value={memberPhone}
                  onChangeText={setMemberPhone}
                  placeholder="Phone number"
                  placeholderTextColor={isDark ? '#888' : '#999'}
                  style={[styles.inlineInput, { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' }]}
                  editable={permissions.permissions.manageMembers}
                  keyboardType="phone-pad"
                />
              </View>
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: isDark ? '#90caf9' : '#1976d2', opacity: permissions.permissions.manageMembers ? 1 : 0.6 }]}
                onPress={addMember}
                disabled={!permissions.permissions.manageMembers}
              >
                <Text style={[styles.primaryButtonText, { color: isDark ? '#111' : '#fff' }]}>Add member</Text>
              </TouchableOpacity>

              {!permissions.permissions.manageMembers && (
                <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>You have view-only access to members.</Text>
              )}
            </TeamCard>

            <TeamCard isDark={isDark}>
              <View style={styles.sectionHeader}>
                <View style={styles.rowLeft}>
                  <Ionicons name="medkit-outline" size={22} color={isDark ? '#90caf9' : '#1976d2'} />
                  <Text style={[styles.sectionTitle, { color: isDark ? '#fff' : '#111' }]}>Patients</Text>
                </View>
                {!permissions.permissions.managePatients && (
                  <Text style={[styles.badge, { color: isDark ? '#aaa' : '#666' }]}>View only</Text>
                )}
              </View>

              <TextInput
                value={patientSearch}
                onChangeText={setPatientSearch}
                placeholder="Search patients (name, ward, IP, id)"
                placeholderTextColor={isDark ? '#888' : '#999'}
                style={[styles.inlineInput, { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' }]}
              />

              {patientsIndex.length === 0 ? (
                <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>No patients found on device.</Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {filteredPatients.map((p) => {
                    const inTeam = selectedTeam.patientIds.includes(p.id);
                    return (
                      <View key={p.id} style={styles.patientRow}>
                        <Text style={[styles.patientLabel, { color: isDark ? '#fff' : '#111' }]} numberOfLines={2}>
                          {PatientLabel(p)}
                        </Text>
                        <PillButton
                          isDark={isDark}
                          title={inTeam ? 'Remove' : 'Add'}
                          onPress={() => togglePatient(p.id)}
                          disabled={!permissions.permissions.managePatients}
                          variant={inTeam ? 'danger' : 'default'}
                        />
                      </View>
                    );
                  })}
                  {patientSearch.trim() === '' && patientsIndex.length > filteredPatients.length && (
                    <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>
                      Showing first {filteredPatients.length}. Use search to find more.
                    </Text>
                  )}
                </View>
              )}

              {!permissions.permissions.managePatients && (
                <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>You can view assigned patients, but cannot add/remove.</Text>
              )}
            </TeamCard>
          </>
        ) : (
          <TeamCard isDark={isDark}>
            <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>No teams yet. Create a team to start.</Text>
          </TeamCard>
        )}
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
    paddingBottom: 24,
    gap: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
  },
  sectionTitle: {
    marginLeft: 12,
    fontSize: 16,
    fontWeight: '700',
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 18,
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
  },
  currentTeamName: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 10,
  },
  pickerWrap: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  picker: {
    width: '100%',
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  inlineInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 0,
  },
  primaryButton: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontWeight: '800',
    fontSize: 15,
  },
  pillButton: {
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  dangerPillButton: {
    backgroundColor: 'rgba(211,47,47,0.12)',
  },
  primaryPillButton: {
    backgroundColor: 'rgba(25,118,210,0.14)',
  },
  pillButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  memberCard: {
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.10)',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '800',
  },
  memberMeta: {
    fontSize: 12,
  },
  permissionsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  permissionsToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  permissionLabel: {
    fontSize: 13,
    fontWeight: '600',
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
    fontSize: 13,
    fontWeight: '600',
  },
});
