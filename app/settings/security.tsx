import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';

export default function SecuritySettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { isBiometricAvailable, biometricData, enableBiometric, disableBiometric } = useAuth();

  const [isWorking, setIsWorking] = useState(false);

  const handleEnable = async () => {
    setIsWorking(true);
    try {
      await enableBiometric();
      Alert.alert('Fingerprint', 'Fingerprint sign-in enabled.');
    } catch (error) {
      Alert.alert('Fingerprint', error instanceof Error ? error.message : 'Failed to enable fingerprint sign-in');
    } finally {
      setIsWorking(false);
    }
  };

  const handleDisable = async () => {
    setIsWorking(true);
    try {
      await disableBiometric();
      Alert.alert('Fingerprint', 'Fingerprint sign-in disabled.');
    } catch (error) {
      Alert.alert('Fingerprint', error instanceof Error ? error.message : 'Failed to disable fingerprint sign-in');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton} disabled={isWorking}>
          <Ionicons name="chevron-back" size={28} color={isDark ? '#fff' : '#111'} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>Security</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: isDark ? '#23272e' : '#f5f5f5', borderColor: isDark ? '#444' : '#ddd' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="finger-print" size={22} color={isDark ? '#90caf9' : '#1976d2'} />
            <Text style={[styles.cardTitle, { color: isDark ? '#fff' : '#111' }]}>Fingerprint sign-in</Text>
          </View>
          <Text style={[styles.cardSub, { color: isDark ? '#aaa' : '#666' }]}>
            {isBiometricAvailable
              ? 'Use your device fingerprint to sign in faster.'
              : 'Fingerprint authentication is not available on this device.'}
          </Text>

          <View style={styles.divider} />

          <Text style={[styles.meta, { color: isDark ? '#aaa' : '#666' }]}>
            Status: <Text style={{ fontWeight: '700', color: isDark ? '#fff' : '#111' }}>{biometricData.enabled ? 'Enabled' : 'Disabled'}</Text>
          </Text>

          {isWorking ? (
            <View style={{ marginTop: 12 }}>
              <ActivityIndicator color={isDark ? '#2196F3' : '#1976d2'} />
            </View>
          ) : biometricData.enabled ? (
            <TouchableOpacity
              style={[styles.buttonDanger, { opacity: isBiometricAvailable ? 1 : 0.6 }]}
              onPress={handleDisable}
              disabled={!isBiometricAvailable}
            >
              <Text style={styles.buttonText}>Disable Fingerprint</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: isDark ? '#2196F3' : '#1976d2', opacity: isBiometricAvailable ? 1 : 0.6 }]}
              onPress={handleEnable}
              disabled={!isBiometricAvailable}
            >
              <Text style={styles.buttonText}>Enable Fingerprint</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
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
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  cardTitle: {
    marginLeft: 10,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginVertical: 12,
  },
  meta: {
    fontSize: 13,
  },
  button: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDanger: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#d32f2f',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
