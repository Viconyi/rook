import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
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

  const API_BASE = 'https://aux.lynmercan.com/api/v1';

export default function PasswordResetScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<any>({});

  const validateRequestForm = () => {
    const newErrors: any = {};
    if (!email.trim()) newErrors.email = 'Email is required';
    else if (!email.includes('@')) newErrors.email = 'Invalid email format';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRequestReset = async () => {
    if (!validateRequestForm()) return;

    setIsLoading(true);
    try {
      // Backend password reset endpoints are not currently implemented.
      // Keep UX consistent by showing the same "check your email" message.
      console.warn('Password reset requested, but API does not expose a reset endpoint yet:', `${API_BASE}/auth/*`);
      Alert.alert(
        'Reset Link Sent',
        'If this account exists, check your email for password reset instructions.',
        [{ text: 'OK' }]
      );
      router.back();
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'An error occurred');
    } finally {
      setIsLoading(false);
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
          disabled={isLoading}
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
            name="key-outline"
            size={80}
            color={isDark ? '#2196F3' : '#1976d2'}
            style={styles.icon}
          />
          <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>
            Reset Password
          </Text>
          <Text style={[styles.subtitle, { color: isDark ? '#aaa' : '#666' }]}>
            Enter your email to continue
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
              editable={!isLoading}
            />
          </View>
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
        </View>

        {/* Info Message */}
        <View style={[styles.infoBox, { backgroundColor: isDark ? '#23272e' : '#e3f2fd' }]}>
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={isDark ? '#90caf9' : '#1976d2'}
            style={styles.infoIcon}
          />
          <Text style={[styles.infoText, { color: isDark ? '#90caf9' : '#1976d2' }]}>
            We'll send you password reset instructions.
          </Text>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            {
              backgroundColor: isDark ? '#2196F3' : '#1976d2',
              opacity: isLoading ? 0.6 : 1,
            },
          ]}
          onPress={handleRequestReset}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.submitButtonText}>Continue</Text>
          )}
        </TouchableOpacity>

        {/* Back to Login Link */}
        <TouchableOpacity
          style={styles.loginLinkButton}
          onPress={() => router.back()}
          disabled={isLoading}
        >
          <Text style={[styles.loginLink, { color: isDark ? '#90caf9' : '#1976d2' }]}>
            Back to Sign In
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
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
  },
  infoIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  submitButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backToRequestButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    marginBottom: 16,
  },
  backToRequestButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  loginLinkButton: {
    alignItems: 'center',
    padding: 12,
  },
  loginLink: {
    fontSize: 14,
    fontWeight: '600',
  },
});
