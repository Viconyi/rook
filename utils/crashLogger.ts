import AsyncStorage from '@react-native-async-storage/async-storage';

const CRASH_LOGS_KEY = 'crash_logs';

export async function getCrashLogs(): Promise<any[]> {
  try {
    const raw = await AsyncStorage.getItem(CRASH_LOGS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to read crash logs', e);
    return [];
  }
}

export async function clearCrashLogs(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CRASH_LOGS_KEY);
  } catch (e) {
    console.error('Failed to clear crash logs', e);
  }
}

export async function addCrashLog(entry: { date: string; error: string; errorInfo?: string }) {
  try {
    const logs = await getCrashLogs();
    logs.push(entry);
    await AsyncStorage.setItem(CRASH_LOGS_KEY, JSON.stringify(logs));
  } catch (e) {
    console.error('Failed to add crash log', e);
  }
}
