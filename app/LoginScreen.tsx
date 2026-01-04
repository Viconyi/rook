import { loadDoctorSettings } from '@/utils/settingsStorage';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { useAuth } from '../context/AuthContext';

export default function LoginScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const {
    login,
    loginWithBiometric,
    enableBiometric,
    isBiometricAvailable,
    biometricData,
    isLoading,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [accountOwnerName, setAccountOwnerName] = useState<string>('');
  const [profilePhotoUri, setProfilePhotoUri] = useState<string | null>(null);

  useEffect(() => {
    // Only show biometric button, don't auto-trigger
    // User must press the button manually
  }, [isBiometricAvailable]);

  useEffect(() => {
    (async () => {
      try {
        const storedName = await AsyncStorage.getItem('account_owner_name');
        if (storedName) setAccountOwnerName(storedName);
      } catch {
        // ignore
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const settings = await loadDoctorSettings();
        const uri = settings.professional.profilePhotoUri;
        setProfilePhotoUri(typeof uri === 'string' && uri.trim() ? uri : null);
      } catch {
        setProfilePhotoUri(null);
      }
    })();
  }, []);

  const validateForm = () => {
    const newErrors: { email?: string; password?: string } = {};
    if (!email) newErrors.email = 'Email is required';
    if (!password) newErrors.password = 'Password is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validateForm()) return;

    setIsAuthenticating(true);
    try {
      await login(email, password);

      if (isBiometricAvailable && !biometricData.enabled) {
        Alert.alert(
          'Enable Fingerprint Sign-In?',
          'You can use your fingerprint for faster sign-in on this device. This does not create a new fingerprint; it just allows this app to use the fingerprint already enrolled on your phone.',
          [
            {
              text: 'Not now',
              style: 'cancel',
              onPress: () => router.replace('/(tabs)'),
            },
            {
              text: 'Enable',
              onPress: async () => {
                try {
                  await enableBiometric();
                } catch (error) {
                  Alert.alert(
                    'Fingerprint',
                    error instanceof Error ? error.message : 'Failed to enable fingerprint sign-in.'
                  );
                } finally {
                  router.replace('/(tabs)');
                }
              },
            },
          ]
        );
        return;
      }

      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Login Failed', error instanceof Error ? error.message : 'An error occurred');
      setPassword('');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleBiometricLogin = async () => {
    if (!isBiometricAvailable) {
      Alert.alert('Fingerprint', 'Fingerprint authentication is not available on this device.');
      return;
    }

    if (!biometricData.enabled) {
      Alert.alert(
        'Fingerprint not set up',
        'Sign in with your email and password first, then enable fingerprint sign-in when prompted. This just allows the app to use the fingerprint already enrolled on your phone.',
        [{ text: 'OK' }]
      );
      return;
    }

    setIsAuthenticating(true);
    try {
      const success = await loginWithBiometric();
      if (success) {
        router.replace('/(tabs)');
      } else {
        Alert.alert('Biometric Authentication', 'Authentication failed. Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Biometric authentication failed');
    } finally {
      setIsAuthenticating(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}>
        <ActivityIndicator size="large" color={isDark ? '#2196F3' : '#1976d2'} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          {profilePhotoUri ? (
            <Image source={{ uri: profilePhotoUri }} style={styles.profilePhoto} />
          ) : (
            <Ionicons
              name="person-circle"
              size={80}
              color={isDark ? '#2196F3' : '#1976d2'}
              style={styles.icon}
            />
          )}
          <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>
            {accountOwnerName || 'Auxilliator'}
          </Text>
          <Text style={[styles.subtitle, { color: isDark ? '#aaa' : '#666' }]}>
            Sign in to your account
          </Text>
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
              editable={!isAuthenticating}
            />
          </View>
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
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
              placeholder="Enter your password"
              placeholderTextColor={isDark ? '#888' : '#999'}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors({ ...errors, password: undefined });
              }}
              secureTextEntry={!showPassword}
              editable={!isAuthenticating}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              disabled={isAuthenticating}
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

        {/* Forgot Password Link */}
        <TouchableOpacity
          onPress={() => router.push('/PasswordResetScreen')}
          disabled={isAuthenticating}
          style={styles.forgotPasswordButton}
        >
          <Text style={[styles.forgotPasswordText, { color: isDark ? '#90caf9' : '#1976d2' }]}>
            Forgot password?
          </Text>
        </TouchableOpacity>

        {/* Login Button */}
        <TouchableOpacity
          style={[
            styles.loginButton,
            {
              backgroundColor: isDark ? '#2196F3' : '#1976d2',
              opacity: isAuthenticating ? 0.6 : 1,
            },
          ]}
          onPress={handleLogin}
          disabled={isAuthenticating}
        >
          {isAuthenticating ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.loginButtonText}>Sign In</Text>
          )}
        </TouchableOpacity>

        {/* Biometric Login Button */}
        {isBiometricAvailable && (
          <TouchableOpacity
            style={[
              styles.biometricButton,
              { backgroundColor: isDark ? '#388e3c' : '#4caf50' },
            ]}
            onPress={handleBiometricLogin}
            disabled={isAuthenticating}
          >
            <Ionicons
              name="finger-print"
              size={24}
              color="#fff"
              style={styles.biometricIcon}
            />
            <Text style={styles.biometricButtonText}>
              {biometricData.enabled ? 'Sign in with Fingerprint' : 'Set up Fingerprint Sign-In'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Divider */}
        <View style={[styles.dividerContainer, { marginVertical: 20 }]}>
          <View style={[styles.divider, { backgroundColor: isDark ? '#444' : '#ddd' }]} />
          <Text style={[styles.dividerText, { color: isDark ? '#888' : '#999' }]}>
            Don't have an account?
          </Text>
          <View style={[styles.divider, { backgroundColor: isDark ? '#444' : '#ddd' }]} />
        </View>

        {/* Register Link */}
        <TouchableOpacity
          style={[
            styles.registerButton,
            { backgroundColor: isDark ? '#23272e' : '#e3f2fd' },
          ]}
          onPress={() => router.push('/RegistrationScreen')}
          disabled={isAuthenticating}
        >
          <Text style={[styles.registerButtonText, { color: isDark ? '#90caf9' : '#1976d2' }]}>
            Create New Account
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  icon: {
    marginBottom: 16,
  },
  profilePhoto: {
    width: 80,
    height: 80,
    borderRadius: 40,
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
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '600',
  },
  loginButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  biometricButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 16,
  },
  biometricIcon: {
    marginRight: 12,
  },
  biometricButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 13,
  },
  registerButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2196F3',
  },
  registerButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
});
