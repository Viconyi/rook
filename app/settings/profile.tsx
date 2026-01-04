import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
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
import { useAuth } from '../../context/AuthContext';

  const USER_KEY = 'user';

const stripWhitespace = (value: string) => value.replace(/\s+/g, '');

function splitName(fullName: string) {
  const trimmed = String(fullName ?? '').trim();
  if (!trimmed) return { firstName: '', lastName: '' };
  const parts = trimmed.split(' ');
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export default function ProfileSettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { user } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  const fullName = useMemo(() => {
    const fn = firstName.trim();
    const ln = lastName.trim();
    return `${fn} ${ln}`.trim();
  }, [firstName, lastName]);

  useEffect(() => {
    (async () => {
      try {
        if (!user) {
          setIsLoadingProfile(false);
          return;
        }

        const base = splitName(String((user as any)?.name ?? ''));
        setFirstName(base.firstName);
        setLastName(base.lastName);
        setEmail(String((user as any)?.email ?? ''));
        setContact(String((user as any)?.contact ?? ''));
      } catch {
        // ignore
      } finally {
        setIsLoadingProfile(false);
      }
    })();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;

    const trimmedEmail = String(email ?? '').trim();
    const trimmedContact = String(contact ?? '').trim();

    if (!firstName.trim()) {
      Alert.alert('Profile', 'First name is required');
      return;
    }
    if (!lastName.trim()) {
      Alert.alert('Profile', 'Last name is required');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Profile', 'Enter a valid email');
      return;
    }
    if (!trimmedContact) {
      Alert.alert('Profile', 'Contact is required');
      return;
    }

    setIsSaving(true);
    try {
      const nextUser = {
        ...(typeof user === 'object' && user ? user : {}),
        name: fullName,
        email: trimmedEmail,
        contact: trimmedContact,
      };
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      await AsyncStorage.setItem('account_owner_name', String(fullName));
      Alert.alert('Saved', 'Profile updated successfully.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (error) {
      Alert.alert('Profile', error instanceof Error ? error.message : 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton} disabled={isSaving}>
            <Ionicons name="chevron-back" size={28} color={isDark ? '#fff' : '#111'} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        {isLoadingProfile ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={isDark ? '#2196F3' : '#1976d2'} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>First Name</Text>
              <View
                style={[
                  styles.inputContainer,
                  { borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#f5f5f5' },
                ]}
              >
                <Ionicons name="person-outline" size={20} color={isDark ? '#90caf9' : '#1976d2'} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
                  value={firstName}
                  onChangeText={(t) => setFirstName(stripWhitespace(t))}
                  editable={!isSaving}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Last Name</Text>
              <View
                style={[
                  styles.inputContainer,
                  { borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#f5f5f5' },
                ]}
              >
                <Ionicons name="person-outline" size={20} color={isDark ? '#90caf9' : '#1976d2'} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
                  value={lastName}
                  onChangeText={(t) => setLastName(stripWhitespace(t))}
                  editable={!isSaving}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Email</Text>
              <View
                style={[
                  styles.inputContainer,
                  { borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#f5f5f5' },
                ]}
              >
                <Ionicons name="mail-outline" size={20} color={isDark ? '#90caf9' : '#1976d2'} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
                  value={email}
                  onChangeText={(t) => setEmail(t)}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!isSaving}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Contact</Text>
              <View
                style={[
                  styles.inputContainer,
                  { borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#f5f5f5' },
                ]}
              >
                <Ionicons name="call-outline" size={20} color={isDark ? '#90caf9' : '#1976d2'} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
                  value={contact}
                  onChangeText={(t) => setContact(t)}
                  keyboardType="phone-pad"
                  editable={!isSaving}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.saveButton,
                { backgroundColor: isDark ? '#2196F3' : '#1976d2', opacity: isSaving ? 0.6 : 1 },
              ]}
              onPress={handleSave}
              disabled={isSaving}
            >
              {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save</Text>}
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>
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
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
  },
  saveButton: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
