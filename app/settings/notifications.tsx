import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';

type PermissionStatus = Notifications.PermissionStatus | 'unknown';

export default function NotificationsSettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [isLoading, setIsLoading] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('unknown');

  const refreshPermission = async () => {
    try {
      const perm = await Notifications.getPermissionsAsync();
      setPermissionStatus(perm.status);
    } catch {
      setPermissionStatus('unknown');
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem('notifications_enabled');
        setNotificationsEnabled(stored === 'true');
        await refreshPermission();
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const requestOsPermission = async () => {
    try {
      const result = await Notifications.requestPermissionsAsync();
      setPermissionStatus(result.status);
      return result.status === 'granted';
    } catch (error) {
      Alert.alert('Notifications', error instanceof Error ? error.message : 'Failed to request permission');
      return false;
    }
  };

  const handleToggle = async (next: boolean) => {
    if (next) {
      const granted = await requestOsPermission();
      if (!granted) {
        await AsyncStorage.setItem('notifications_enabled', 'false');
        setNotificationsEnabled(false);
        Alert.alert('Notifications', 'Permission not granted. You can enable notifications from your phone settings.');
        return;
      }
      await AsyncStorage.setItem('notifications_enabled', 'true');
      setNotificationsEnabled(true);
      return;
    }

    await AsyncStorage.setItem('notifications_enabled', 'false');
    setNotificationsEnabled(false);
  };

  const statusLabel =
    permissionStatus === 'granted'
      ? 'Granted'
      : permissionStatus === 'denied'
        ? 'Denied'
        : permissionStatus === 'undetermined'
          ? 'Not requested'
          : 'Unknown';

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#181a20' : '#fff' }]}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color={isDark ? '#fff' : '#111'} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: isDark ? '#fff' : '#1976d2' }]}>Notifications</Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={isDark ? '#2196F3' : '#1976d2'} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, { backgroundColor: isDark ? '#23272e' : '#f5f5f5', borderColor: isDark ? '#444' : '#ddd' }]}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.cardTitle, { color: isDark ? '#fff' : '#111' }]}>Enable notifications</Text>
                <Text style={[styles.cardSub, { color: isDark ? '#aaa' : '#666' }]}>
                  Controls whether the app should show notifications.
                </Text>
              </View>
              <Switch value={notificationsEnabled} onValueChange={handleToggle} />
            </View>

            <View style={styles.divider} />

            <View style={styles.rowBetween}>
              <Text style={[styles.metaLabel, { color: isDark ? '#aaa' : '#666' }]}>OS permission</Text>
              <Text style={[styles.metaValue, { color: isDark ? '#fff' : '#111' }]}>{statusLabel}</Text>
            </View>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: isDark ? '#2196F3' : '#1976d2' }]}
              onPress={async () => {
                const granted = await requestOsPermission();
                if (!granted) {
                  Alert.alert('Notifications', 'Permission not granted. You can enable it in phone settings.');
                }
              }}
            >
              <Text style={styles.buttonText}>Request Permission</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.buttonSecondary, { borderColor: isDark ? '#444' : '#ddd' }]}
              onPress={refreshPermission}
            >
              <Text style={[styles.buttonSecondaryText, { color: isDark ? '#fff' : '#111' }]}>Refresh Status</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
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
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingBottom: 24,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginVertical: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  metaLabel: {
    fontSize: 13,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  button: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  buttonSecondary: {
    marginTop: 10,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  buttonSecondaryText: {
    fontWeight: '700',
    fontSize: 15,
  },
});
