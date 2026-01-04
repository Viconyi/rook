import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';

import { AuthContext } from '@/context/AuthContext';
import { appendAudit } from '@/utils/auditLog';
import { DEFAULT_DOCTOR_SETTINGS, DoctorSettings, loadDoctorSettings, newId, saveDoctorSettings } from '@/utils/settingsStorage';

function normalizePhoneNumber(value: string) {
  return value.replace(/\s+/g, '');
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
}: {
  isDark: boolean;
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[styles.pillButton, disabled ? { opacity: 0.55 } : null]}
    >
      <Text style={[styles.pillButtonText, { color: isDark ? '#fff' : '#111' }]}>{title}</Text>
    </TouchableOpacity>
  );
}

type InvitePayload = {
  v: number;
  team: {
    id: string;
    name: string;
    createdAt?: number;
    createdBy?: { userId?: string; email?: string };
    expiresAt?: number;
  };
};

export default function JoinTeamScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const auth = useContext(AuthContext);
  const params = useLocalSearchParams();

  const [doctorSettings, setDoctorSettings] = useState<DoctorSettings>(DEFAULT_DOCTOR_SETTINGS);
  const [loading, setLoading] = useState(true);

  const [yourName, setYourName] = useState('');
  const [yourPhone, setYourPhone] = useState('');

  useEffect(() => {
    const run = async () => {
      const loaded = await loadDoctorSettings();
      setDoctorSettings(loaded);
      setLoading(false);
    };
    run();
  }, []);

  const invite: InvitePayload | null = useMemo(() => {
    const raw = typeof params.data === 'string' ? params.data : Array.isArray(params.data) ? params.data[0] : '';
    if (!raw) return null;

    const decoded = (() => {
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    })();

    try {
      const parsed = JSON.parse(decoded);
      if (!parsed || typeof parsed !== 'object') return null;
      if (typeof (parsed as any).v !== 'number') return null;
      const team = (parsed as any).team;
      if (!team || typeof team !== 'object') return null;
      if (typeof team.id !== 'string' || typeof team.name !== 'string') return null;
      return parsed as InvitePayload;
    } catch {
      return null;
    }
  }, [params.data]);

  const existingTeam = useMemo(() => {
    if (!invite) return null;
    return doctorSettings.privateTeams.find((t) => t.id === invite.team.id) ?? null;
  }, [doctorSettings.privateTeams, invite]);

  const joinTeam = async () => {
    if (!invite) {
      Alert.alert('Invalid invite', 'This invite link is invalid or incomplete.');
      return;
    }

    const name = yourName.trim();
    const phoneNumber = normalizePhoneNumber(yourPhone);

    if (!name) {
      Alert.alert('Name required', 'Enter your name.');
      return;
    }
    if (!phoneNumber) {
      Alert.alert('Phone required', 'Enter your phone number.');
      return;
    }
    if (!isValidMemberPhoneNumber(phoneNumber)) {
      Alert.alert(
        'Invalid phone number',
        'Use digits only, in the format 0718656629 (10 digits starting 07) or 01118656629 (11 digits starting 01).'
      );
      return;
    }

    const currentUser = auth?.user ?? null;
    const uid = currentUser?.id ? String(currentUser.id) : undefined;

    const nextTeams = (() => {
      const baseTeam = existingTeam
        ? existingTeam
        : {
            id: invite.team.id,
            name: invite.team.name,
            createdAt: typeof invite.team.createdAt === 'number' ? invite.team.createdAt : Date.now(),
            createdBy: invite.team.createdBy,
            expiresAt: typeof invite.team.expiresAt === 'number' ? invite.team.expiresAt : undefined,
            archived: false,
            members: [],
            patientIds: [],
          };

      const alreadyMember = baseTeam.members.some((m: any) => {
        if (uid && m.userId && String(m.userId) === uid) return true;
        return String(m.phoneNumber ?? '').toLowerCase() === phoneNumber.toLowerCase();
      });

      const nextMembers = alreadyMember
        ? baseTeam.members
        : [
            ...baseTeam.members,
            {
              id: newId('member'),
              name,
              phoneNumber,
              userId: uid,
              permissions: { editTeam: false, managePatients: false, manageMembers: false },
              addedAt: Date.now(),
            },
          ];

      const nextTeam = { ...baseTeam, members: nextMembers };

      if (existingTeam) {
        return doctorSettings.privateTeams.map((t) => (t.id === existingTeam.id ? nextTeam : t));
      }

      return [...doctorSettings.privateTeams, nextTeam];
    })();

    const nextSettings: DoctorSettings = {
      ...doctorSettings,
      privateTeams: nextTeams,
      activeTeamId: invite.team.id,
    };

    setDoctorSettings(nextSettings);
    await saveDoctorSettings(nextSettings);
    await appendAudit(existingTeam ? 'TEAM_UPDATED' : 'TEAM_CREATED', `${invite.team.name}:joined:${phoneNumber}`);

    router.replace({ pathname: '/settings/teams', params: { teamId: invite.team.id } });
  };

  const openTeam = () => {
    if (!invite) return;
    router.replace({ pathname: '/settings/teams', params: { teamId: invite.team.id } });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: isDark ? '#0b0f14' : '#ffffff' }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={isDark ? '#fff' : '#111'} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: isDark ? '#fff' : '#111' }]}>Join team</Text>
          <View style={styles.headerSpacer} />
        </View>

        {!invite ? (
          <TeamCard isDark={isDark}>
            <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>This invite link is invalid.</Text>
          </TeamCard>
        ) : (
          <>
            <TeamCard isDark={isDark}>
              <Text style={[styles.sectionTitle, { color: isDark ? '#fff' : '#111' }]}>{invite.team.name}</Text>
              <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}
              >
                Owner: {invite.team.createdBy?.email ?? 'Unknown'}
              </Text>
              {existingTeam ? (
                <View style={{ marginTop: 10 }}>
                  <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>You already have this team on this device.</Text>
                  <View style={{ marginTop: 10 }}>
                    <PillButton isDark={isDark} title="Open team" onPress={openTeam} />
                  </View>
                </View>
              ) : null}
            </TeamCard>

            <TeamCard isDark={isDark}>
              <Text style={[styles.sectionTitle, { color: isDark ? '#fff' : '#111' }]}>Your details</Text>
              <Text style={[styles.mutedText, { color: isDark ? '#aaa' : '#666' }]}>Enter your name and phone number to join.</Text>

              <View style={styles.inlineRow}>
                <TextInput
                  value={yourName}
                  onChangeText={setYourName}
                  placeholder="Name"
                  placeholderTextColor={isDark ? '#888' : '#999'}
                  style={[styles.inlineInput, { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' }]}
                />
                <TextInput
                  value={yourPhone}
                  onChangeText={setYourPhone}
                  placeholder="Phone number"
                  placeholderTextColor={isDark ? '#888' : '#999'}
                  style={[styles.inlineInput, { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ddd' }]}
                  keyboardType="phone-pad"
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: isDark ? '#90caf9' : '#1976d2', opacity: loading ? 0.6 : 1 }]}
                onPress={joinTeam}
                disabled={loading}
              >
                <Text style={[styles.primaryButtonText, { color: isDark ? '#111' : '#fff' }]}>Join</Text>
              </TouchableOpacity>
            </TeamCard>
          </>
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 18,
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
  pillButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
