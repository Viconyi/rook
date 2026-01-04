import * as ScreenCapture from 'expo-screen-capture';
import React, { useEffect, useRef, useState } from 'react';
import {
    AppState,
    Platform,
    StyleSheet,
    useColorScheme,
    View,
} from 'react-native';

import {
    DEFAULT_DOCTOR_SETTINGS,
    DoctorSettings,
    loadDoctorSettings,
    subscribeDoctorSettings,
} from '@/utils/settingsStorage';

export default function SecurityPrivacyGate({ children }: { children: React.ReactNode }) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [settings, setSettings] = useState<DoctorSettings>(DEFAULT_DOCTOR_SETTINGS);
  const [isObscured, setIsObscured] = useState(false);

  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const run = async () => {
      const loaded = await loadDoctorSettings();
      setSettings(loaded);
    };
    run();

    const unsubscribe = subscribeDoctorSettings((next) => setSettings(next));
    return () => {
      unsubscribe();
    };
  }, []);

  // Enforce screenshot prevention.
  useEffect(() => {
    if (Platform.OS === 'web') return;

    (async () => {
      try {
        if (settings.privacy.preventScreenshots) {
          await ScreenCapture.preventScreenCaptureAsync();
        } else {
          await ScreenCapture.allowScreenCaptureAsync();
        }
      } catch {
        // Best-effort only.
      }
    })();
  }, [settings.privacy.preventScreenshots]);

  // Hide on background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;

      const shouldObscure = settings.privacy.hideOnBackground && (nextState === 'inactive' || nextState === 'background');
      setIsObscured(shouldObscure);
    });

    return () => sub.remove();
  }, [settings.privacy.hideOnBackground]);

  return (
    <View style={{ flex: 1 }}>
      {children}

      {isObscured && (
        <View
          pointerEvents="auto"
          style={[styles.obscure, { backgroundColor: isDark ? '#181a20' : '#fff' }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  obscure: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
