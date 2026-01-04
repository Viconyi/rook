import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useContext, useEffect, useState } from 'react';

const API_BASE = 'https://aux.lynmercan.com/api/v1';
const TOKEN_KEY = 'api_token';
const USER_KEY = 'user';
const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
const BIOMETRIC_TOKEN_KEY = 'biometric_token'; // stored in SecureStore

type User = { [k: string]: any } | null;
type BiometricData = { enabled: boolean };

type AuthContextType = {
  user: User;
  token: string | null;
  loading: boolean;
  isLoading: boolean;
  isBiometricAvailable: boolean;
  biometricData: BiometricData;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setTokenManually: (t: string | null) => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
  enableBiometric: () => Promise<boolean>;
  loginWithBiometric: () => Promise<boolean>;
  disableBiometric: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState<boolean>(true); // initial load
  const [isLoading, setIsLoading] = useState<boolean>(false); // operations
  const [isBiometricAvailable, setIsBiometricAvailable] = useState<boolean>(false);
  const [biometricData, setBiometricData] = useState<BiometricData>({ enabled: false });

  // initial load: token, user, biometric flag
  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser, bioFlag] = await Promise.all([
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
        setBiometricData({ enabled: bioFlag === 'true' });
      } catch (e) {
        console.warn('AuthProvider initial load error', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // check biometric availability
  useEffect(() => {
    (async () => {
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        setIsBiometricAvailable(Boolean(hasHardware && isEnrolled));
      } catch (e) {
        console.warn('biometric availability check failed', e);
        setIsBiometricAvailable(false);
      }
    })();
  }, []);

  const setTokenManually = async (newToken: string | null) => {
    if (newToken) {
      await AsyncStorage.setItem(TOKEN_KEY, newToken);
      setToken(newToken);
    } else {
      await AsyncStorage.removeItem(TOKEN_KEY);
      setToken(null);
    }
  };

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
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
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await Promise.all([
        AsyncStorage.removeItem(TOKEN_KEY),
        AsyncStorage.removeItem(USER_KEY),
        // keep biometric token if you want biometric login to still work after logout;
        // if you prefer clearing biometric token on logout, also removeBIOMETRIC_TOKEN here.
      ]);
      setToken(null);
      setUser(null);
    } catch (e) {
      console.warn('logout error', e);
    } finally {
      setIsLoading(false);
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
    setIsLoading(true);
    try {
      const currentToken = token ?? (await AsyncStorage.getItem(TOKEN_KEY));
      if (!currentToken) {
        console.warn('enableBiometric: no token available to save');
        return false;
      }
      // store biometric token in SecureStore (more secure than AsyncStorage)
      try {
        await SecureStore.setItemAsync(BIOMETRIC_TOKEN_KEY, currentToken, {
          keychainAccessible: SecureStore.ALWAYS_THIS_DEVICE_ONLY,
        });
      } catch (e) {
        console.warn('enableBiometric: secure store write failed, falling back to AsyncStorage', e);
        await AsyncStorage.setItem(BIOMETRIC_TOKEN_KEY, currentToken);
      }
      await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
      setBiometricData({ enabled: true });
      return true;
    } catch (e) {
      console.warn('enableBiometric error', e);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithBiometric = async (): Promise<boolean> => {
    setIsLoading(true);
    try {
      if (!isBiometricAvailable) {
        console.warn('loginWithBiometric: biometric not available');
        return false;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to sign in',
        fallbackLabel: 'Use passcode',
      });

      if (!result.success) {
        console.warn('loginWithBiometric: biometric authentication failed', result);
        return false;
      }

      // attempt to read from SecureStore first, fall back to AsyncStorage
      let saved: string | null = null;
      try {
        saved = await SecureStore.getItemAsync(BIOMETRIC_TOKEN_KEY);
      } catch (e) {
        console.warn('secure store read failed', e);
      }
      if (!saved) {
        try {
          saved = await AsyncStorage.getItem(BIOMETRIC_TOKEN_KEY);
        } catch {
          // ignore
        }
      }
      if (!saved) {
        console.warn('loginWithBiometric: no saved biometric token');
        return false;
      }

      await AsyncStorage.setItem(TOKEN_KEY, saved);
      setToken(saved);

      // Optionally: try to restore user from storage if available
      const storedUser = await AsyncStorage.getItem(USER_KEY);
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          setUser(null);
        }
      }
      return true;
    } catch (e) {
      console.warn('loginWithBiometric error', e);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const disableBiometric = async (): Promise<void> => {
    setIsLoading(true);
    try {
      try {
        await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY);
      } catch (e) {
        console.warn('disableBiometric: secure store delete failed', e);
      }
      await AsyncStorage.removeItem(BIOMETRIC_TOKEN_KEY);
      await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, 'false');
      setBiometricData({ enabled: false });
    } catch (e) {
      console.warn('disableBiometric error', e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isLoading,
        isBiometricAvailable,
        biometricData,
        login,
        logout,
        setTokenManually,
        getAuthHeaders,
        enableBiometric,
        loginWithBiometric,
        disableBiometric,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

export { AuthContext };
