import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { createContext, useContext, useEffect, useState } from 'react';

const API_BASE = 'https://aux.lynmercan.com/api/v1';
const TOKEN_KEY = 'api_token';
const USER_KEY = 'user';
const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
const BIOMETRIC_TOKEN_KEY = 'biometric_token';

type User = {
  id?: string;
  name?: string;
  email?: string;
  [k: string]: any;
};

type BiometricData = {
  enabled: boolean;
};

export type AuthContextType = {
  user: User | null;
  token: string | null;

  // Initial bootstrap/loading
  loading: boolean;

  // Loading state for biometric operations
  isLoading: boolean;

  // Biometric support
  isBiometricAvailable: boolean;
  biometricData: BiometricData;
  enableBiometric: () => Promise<boolean>;
  loginWithBiometric: () => Promise<boolean>;

  // Core auth helpers
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setTokenManually: (token: string | null) => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [biometricLoading, setBiometricLoading] = useState<boolean>(false);

  const [isBiometricAvailable, setIsBiometricAvailable] = useState<boolean>(false);
  const [biometricData, setBiometricData] = useState<BiometricData>({ enabled: false });

  useEffect(() => {
    // Load token/user and biometric capability/flags on mount.
    (async () => {
      try {
        const [storedToken, storedUser, biometricEnabledRaw] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
          AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY),
        ]);

        if (storedToken) setToken(storedToken);

        if (storedUser) {
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            setUser(null);
          }
        }

        const biometricEnabled = biometricEnabledRaw === 'true';
        setBiometricData({ enabled: biometricEnabled });

        try {
          const hasHardware = await LocalAuthentication.hasHardwareAsync();
          const isEnrolled = await LocalAuthentication.isEnrolledAsync();
          setIsBiometricAvailable(Boolean(hasHardware && isEnrolled));
        } catch (e) {
          console.warn('AuthProvider biometric availability check error', e);
          setIsBiometricAvailable(false);
        }
      } catch (e) {
        console.warn('AuthProvider load error', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const setTokenManually = async (newToken: string | null) => {
    try {
      if (newToken) {
        await AsyncStorage.setItem(TOKEN_KEY, newToken);
        setToken(newToken);
      } else {
        await AsyncStorage.removeItem(TOKEN_KEY);
        setToken(null);
      }
    } catch (e) {
      console.warn('setTokenManually storage error', e);
      // Still update in-memory state to avoid UI dead-ends.
      setToken(newToken);
    }
  };

  const login = async (email: string, password: string) => {
    // Temporary/demo account (offline/local access)
    if (email === 'doctor' && password === 'doctor') {
      const demoUser: User = { id: 'demo', name: 'doctor', email: 'doctor' };
      try {
        await Promise.all([
          AsyncStorage.setItem(USER_KEY, JSON.stringify(demoUser)),
          AsyncStorage.removeItem(TOKEN_KEY),
        ]);
      } catch (e) {
        console.warn('Demo login storage error', e);
      }
      setUser(demoUser);
      setToken(null);
      return;
    }

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    if (!res.ok) {
      // Provide a consistent, user-friendly error for credential mismatches.
      if (res.status === 401 || res.status === 422) {
        throw new Error('Invalid email or password');
      }

      const msg = json?.message ?? text ?? `HTTP ${res.status}`;
      throw new Error(String(msg));
    }

    const receivedToken = json?.token ?? null;
    const receivedUser = json?.user ?? null;

    if (receivedToken) {
      await AsyncStorage.setItem(TOKEN_KEY, String(receivedToken));
      setToken(String(receivedToken));
    }

    if (receivedUser) {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(receivedUser));
      setUser(receivedUser);
    }
  };

  const logout = async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem(TOKEN_KEY),
        AsyncStorage.removeItem(USER_KEY),
      ]);
    } catch (e) {
      console.warn('logout storage clear error', e);
    } finally {
      setToken(null);
      setUser(null);
    }
  };

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const t = token ?? (await AsyncStorage.getItem(TOKEN_KEY));
    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: t ? `Bearer ${t}` : '',
    };
  };

  const enableBiometric = async (): Promise<boolean> => {
    try {
      const currentToken = token ?? (await AsyncStorage.getItem(TOKEN_KEY));
      if (!currentToken) {
        console.warn('enableBiometric: no token available');
        return false;
      }

      await Promise.all([
        AsyncStorage.setItem(BIOMETRIC_TOKEN_KEY, currentToken),
        AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true'),
      ]);

      setBiometricData({ enabled: true });
      return true;
    } catch (e) {
      console.warn('enableBiometric error', e);
      return false;
    }
  };

  const loginWithBiometric = async (): Promise<boolean> => {
    if (!isBiometricAvailable) return false;
    if (!biometricData.enabled) return false;

    setBiometricLoading(true);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to sign in',
      });

      if (!result.success) return false;

      const storedBiometricToken = await AsyncStorage.getItem(BIOMETRIC_TOKEN_KEY);
      if (!storedBiometricToken) {
        console.warn('loginWithBiometric: biometric token missing');
        return false;
      }

      await setTokenManually(storedBiometricToken);

      // Best-effort user restore from storage (optional)
      try {
        const storedUser = await AsyncStorage.getItem(USER_KEY);
        if (storedUser) {
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore
      }

      return true;
    } catch (e) {
      console.warn('loginWithBiometric error', e);
      return false;
    } finally {
      setBiometricLoading(false);
    }
  };

  // For compatibility with screens that treat "isLoading" as the overall loading flag.
  const isLoading = loading || biometricLoading;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isLoading,
        isBiometricAvailable,
        biometricData,
        enableBiometric,
        loginWithBiometric,
        login,
        logout,
        setTokenManually,
        getAuthHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
