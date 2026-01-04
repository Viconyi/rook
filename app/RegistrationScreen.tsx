import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';

const API_BASE = 'https://aux.lynmercan.com/api/v1';
const TOKEN_KEY = 'api_token';
const USER_KEY = 'user';

export default function RegistrationScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { enableBiometric: enableFingerprint, isBiometricAvailable, setTokenManually } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [enableBiometric, setEnableBiometric] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [showFingerprintSetupModal, setShowFingerprintSetupModal] = useState(false);
  const [isEnablingFingerprint, setIsEnablingFingerprint] = useState(false);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    contact?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const stripWhitespace = (value: string) => value.replace(/\s+/g, '');

  const validateForm = () => {
    const newErrors: typeof errors = {};
    
    if (!firstName.trim()) newErrors.firstName = 'First name is required';
    if (!lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!email.trim()) newErrors.email = 'Email is required';
    else if (!email.includes('@')) newErrors.email = 'Invalid email format';
    if (!contact.trim()) newErrors.contact = 'Contact is required';
    
    if (!password) newErrors.password = 'Password is required';
    else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    
    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const registerRequest = async (name: string, regEmail: string, regPassword: string) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email: regEmail, password: regPassword }),
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg = json?.message ?? text ?? `HTTP ${res.status}`;
      throw new Error(String(msg));
    }

    const receivedToken = json?.token ?? null;
    const receivedUser = json?.user ?? null;
    if (receivedToken) {
      await AsyncStorage.setItem(TOKEN_KEY, String(receivedToken));
      await setTokenManually(String(receivedToken));
    }
    if (receivedUser) {
      // preserve contact locally if backend doesn't store it
      const userToStore = { ...receivedUser, contact };
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(userToStore));
    }
    await AsyncStorage.setItem('account_owner_name', String(name));
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    setIsRegistering(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await registerRequest(fullName, email.trim(), password);

      if (enableBiometric) {
        if (!isBiometricAvailable) {
          Alert.alert('Fingerprint Not Available', 'This device does not have fingerprint set up. Add a fingerprint in your phone settings, then enable fingerprint sign-in later.');
          router.replace('/(tabs)');
          return;
        }
        setShowFingerprintSetupModal(true);
        return;
      }

      Alert.alert('Success', 'Account created successfully!', [
        {
          text: 'OK',
          onPress: () => router.replace('/(tabs)'),
        },
      ]);
    } catch (error) {
      Alert.alert('Registration Failed', error instanceof Error ? error.message : 'An error occurred');
    } finally {
      setIsRegistering(false);
    }
  };

  const handleEnableFingerprint = async () => {
    setIsEnablingFingerprint(true);
    try {
      const ok = await enableFingerprint();
      if (!ok) {
        Alert.alert('Fingerprint Setup', 'Fingerprint setup was cancelled or failed. You can enable it later.');
        setShowFingerprintSetupModal(false);
        router.replace('/(tabs)');
        return;
      }

      Alert.alert('Fingerprint Enabled', 'You can now sign in with fingerprint.', [
        {
          text: 'OK',
          onPress: () => {
            setShowFingerprintSetupModal(false);
            router.replace('/(tabs)');
          },
        },
      ]);
    } catch (error) {
      Alert.alert('Fingerprint Setup Failed', error instanceof Error ? error.message : 'An error occurred');
    } finally {
      setIsEnablingFingerprint(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Back Button */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          disabled={isRegistering}
        >
          <Ionicons
            name="chevron-back"
            size={28}
            color={isDark ? '#fff' : '#111'}
          />
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.header}>
          <Ionicons
            name="person-add-outline"
            size={80}
            color={isDark ? '#2196F3' : '#1976d2'}
            style={styles.icon}
          />
          <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>
            Create Account
          </Text>
          <Text style={[styles.subtitle, { color: isDark ? '#aaa' : '#666' }]}>
            Auxilliator
          </Text>
        </View>

        {/* First Name Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>First Name</Text>
          <View
            style={[
              styles.inputContainer,
              {
                borderColor: errors.firstName ? '#e53935' : isDark ? '#444' : '#ccc',
                backgroundColor: isDark ? '#23272e' : '#f5f5f5',
              },
            ]}
          >
            <Ionicons
              name="person-outline"
              size={20}
              color={isDark ? '#90caf9' : '#1976d2'}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
              placeholder="Enter your first name"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={firstName}
              onChangeText={(text) => {
                setFirstName(stripWhitespace(text));
                if (errors.firstName) setErrors({ ...errors, firstName: undefined });
              }}
              editable={!isRegistering}
            />
          </View>
          {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
        </View>

        {/* Last Name Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Last Name</Text>
          <View
            style={[
              styles.inputContainer,
              {
                borderColor: errors.lastName ? '#e53935' : isDark ? '#444' : '#ccc',
                backgroundColor: isDark ? '#23272e' : '#f5f5f5',
              },
            ]}
          >
            <Ionicons
              name="person-outline"
              size={20}
              color={isDark ? '#90caf9' : '#1976d2'}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
              placeholder="Enter your last name"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={lastName}
              onChangeText={(text) => {
                setLastName(stripWhitespace(text));
                if (errors.lastName) setErrors({ ...errors, lastName: undefined });
              }}
              editable={!isRegistering}
            />
          </View>
          {errors.lastName && <Text style={styles.errorText}>{errors.lastName}</Text>}
        </View>

        {/* Email Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Email</Text>
          <View
            style={[
              styles.inputContainer,
              {
                borderColor: errors.email ? '#e53935' : isDark ? '#444' : '#ccc',
                backgroundColor: isDark ? '#23272e' : '#f5f5f5',
              },
            ]}
          >
            <Ionicons
              name="mail-outline"
              size={20}
              color={isDark ? '#90caf9' : '#1976d2'}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
              placeholder="Enter your email"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errors.email) setErrors({ ...errors, email: undefined });
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!isRegistering}
            />
          </View>
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
        </View>

        {/* Contact Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Contact</Text>
          <View
            style={[
              styles.inputContainer,
              {
                borderColor: errors.contact ? '#e53935' : isDark ? '#444' : '#ccc',
                backgroundColor: isDark ? '#23272e' : '#f5f5f5',
              },
            ]}
          >
            <Ionicons
              name="call-outline"
              size={20}
              color={isDark ? '#90caf9' : '#1976d2'}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
              placeholder="Enter your phone/contact"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={contact}
              onChangeText={(text) => {
                setContact(text);
                if (errors.contact) setErrors({ ...errors, contact: undefined });
              }}
              keyboardType="phone-pad"
              editable={!isRegistering}
            />
          </View>
          {errors.contact && <Text style={styles.errorText}>{errors.contact}</Text>}
        </View>

        {/* Password Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>Password</Text>
          <View
            style={[
              styles.inputContainer,
              {
                borderColor: errors.password ? '#e53935' : isDark ? '#444' : '#ccc',
                backgroundColor: isDark ? '#23272e' : '#f5f5f5',
              },
            ]}
          >
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={isDark ? '#90caf9' : '#1976d2'}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
              placeholder="Enter password (min. 6 characters)"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors({ ...errors, password: undefined });
              }}
              secureTextEntry={!showPassword}
              editable={!isRegistering}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              disabled={isRegistering}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={isDark ? '#90caf9' : '#1976d2'}
              />
            </TouchableOpacity>
          </View>
          {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
        </View>

        {/* Confirm Password Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>
            Confirm Password
          </Text>
          <View
            style={[
              styles.inputContainer,
              {
                borderColor: errors.confirmPassword ? '#e53935' : isDark ? '#444' : '#ccc',
                backgroundColor: isDark ? '#23272e' : '#f5f5f5',
              },
            ]}
          >
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={isDark ? '#90caf9' : '#1976d2'}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: isDark ? '#fff' : '#111' }]}
              placeholder="Confirm your password"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: undefined });
              }}
              secureTextEntry={!showConfirmPassword}
              editable={!isRegistering}
            />
            <TouchableOpacity
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              disabled={isRegistering}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={isDark ? '#90caf9' : '#1976d2'}
              />
            </TouchableOpacity>
          </View>
          {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}
        </View>

        {/* Biometric Toggle */}
        {isBiometricAvailable && (
          <View style={[styles.biometricToggle, { backgroundColor: isDark ? '#23272e' : '#f5f5f5' }]}>
            <View style={styles.biometricToggleContent}>
              <Ionicons
                name="finger-print"
                size={24}
                color={isDark ? '#2196F3' : '#1976d2'}
                style={styles.biometricIcon}
              />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.biometricLabel, { color: isDark ? '#fff' : '#111' }]}>
                  Enable Fingerprint Login
                </Text>
                <Text style={[styles.biometricDescription, { color: isDark ? '#aaa' : '#666' }]}>
                  Use fingerprint to sign in faster
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.toggleSwitch,
                { backgroundColor: enableBiometric ? '#4caf50' : isDark ? '#444' : '#ccc' },
              ]}
              onPress={() => setEnableBiometric(!enableBiometric)}
              disabled={isRegistering}
            >
              <View
                style={[
                  styles.toggleThumb,
                  {
                    transform: enableBiometric ? [{ translateX: 24 }] : [{ translateX: 0 }],
                  },
                ]}
              />
            </TouchableOpacity>
          </View>
        )}

        {/* Fingerprint Setup Modal */}
        <Modal
          visible={showFingerprintSetupModal}
          animationType="slide"
          transparent
          onRequestClose={() => {
            if (!isEnablingFingerprint) setShowFingerprintSetupModal(false);
          }}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ width: '92%', maxWidth: 420, borderRadius: 16, padding: 18, backgroundColor: isDark ? '#23272e' : '#fff' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <Ionicons name="finger-print" size={26} color={isDark ? '#90caf9' : '#1976d2'} />
                <Text style={{ marginLeft: 10, fontSize: 18, fontWeight: 'bold', color: isDark ? '#fff' : '#1976d2' }}>
                  Set up Fingerprint Login
                </Text>
              </View>

              <Text style={{ color: isDark ? '#ccc' : '#333', fontSize: 15, lineHeight: 21, marginBottom: 10 }}>
                Before you continue:
              </Text>
              <Text style={{ color: isDark ? '#aaa' : '#555', fontSize: 14, lineHeight: 20, marginBottom: 6 }}>
                1. Make sure at least one fingerprint is added in your phone settings.
              </Text>
              <Text style={{ color: isDark ? '#aaa' : '#555', fontSize: 14, lineHeight: 20, marginBottom: 6 }}>
                2. Press “Enable Fingerprint” and scan your fingerprint.
              </Text>
              <Text style={{ color: isDark ? '#aaa' : '#555', fontSize: 14, lineHeight: 20, marginBottom: 12 }}>
                3. This links fingerprint sign-in to this account on this device.
              </Text>

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  onPress={() => {
                    if (isEnablingFingerprint) return;
                    setShowFingerprintSetupModal(false);
                    router.replace('/(tabs)');
                  }}
                  style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#888', marginRight: 8 }}
                  disabled={isEnablingFingerprint}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>Not now</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleEnableFingerprint}
                  style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, backgroundColor: isDark ? '#2196F3' : '#1976d2' }}
                  disabled={isEnablingFingerprint}
                >
                  {isEnablingFingerprint ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>Enable Fingerprint</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Register Button */}
        <TouchableOpacity
          style={[
            styles.registerButton,
            {
              backgroundColor: isDark ? '#2196F3' : '#1976d2',
              opacity: isRegistering ? 0.6 : 1,
            },
          ]}
          onPress={handleRegister}
          disabled={isRegistering}
        >
          {isRegistering ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.registerButtonText}>Create Account</Text>
          )}
        </TouchableOpacity>

        {/* Login Link */}
        <View style={styles.loginLinkContainer}>
          <Text style={[styles.loginLinkText, { color: isDark ? '#aaa' : '#666' }]}>
            Already have an account?{' '}
          </Text>
          <TouchableOpacity onPress={() => router.back()} disabled={isRegistering}>
            <Text style={[styles.loginLinkButton, { color: isDark ? '#90caf9' : '#1976d2' }]}>
              Sign In
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 16,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 8,
    padding: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  icon: {
    marginBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
  },
  inputGroup: {
    marginBottom: 20,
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
  eyeButton: {
    padding: 8,
  },
  errorText: {
    color: '#e53935',
    fontSize: 13,
    marginTop: 6,
  },
  biometricToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  biometricToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  biometricIcon: {
    marginRight: 12,
  },
  biometricLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  biometricDescription: {
    fontSize: 13,
  },
  toggleSwitch: {
    width: 56,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    padding: 2,
  },
  toggleThumb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fff',
  },
  registerButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loginLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginLinkText: {
    fontSize: 14,
  },
  loginLinkButton: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});
