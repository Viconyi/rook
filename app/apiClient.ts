import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = 'https://aux.lynmercan.com/api/v1';
const TOKEN_KEY = 'api_token';

/**
 * Return headers containing the stored Bearer token (if any).
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: token ? `Bearer ${token}` : '',
  };
}

/**
 * Fetch patients list. Returns an object with status, text, and parsed json (if parseable).
 */
export async function fetchPatients(): Promise<{ status: number; text: string; json: any | null }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/patients`, {
    method: 'GET',
    headers,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, text, json };
}

/**
 * Call the login endpoint and return the parsed response (do not store token here).
 * AuthContext should handle saving tokens to AsyncStorage.
 */
export async function loginRequest(email: string, password: string): Promise<any> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, text, json };
}
