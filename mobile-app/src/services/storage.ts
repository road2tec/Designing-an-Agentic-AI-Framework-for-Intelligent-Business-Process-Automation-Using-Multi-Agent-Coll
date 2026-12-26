import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { ThemePreference } from '@/types';

const TOKEN_KEY = 'retailmind_jwt_token';
const THEME_KEY = 'retailmind_theme_pref';
const ONBOARDING_KEY = 'retailmind_onboarding_seen';
const USER_CACHE_PREFIX = 'retailmind_user_';

export async function getAuthToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setAuthToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearAuthToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Ignore if already absent
  }
}

export async function getThemePreference(): Promise<ThemePreference | null> {
  try {
    const val = await AsyncStorage.getItem(THEME_KEY);
    if (val === 'system' || val === 'light' || val === 'dark') {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export async function setThemePreference(pref: ThemePreference): Promise<void> {
  await AsyncStorage.setItem(THEME_KEY, pref);
}

export async function getOnboardingSeen(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(ONBOARDING_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setOnboardingSeen(seen: boolean): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, seen ? 'true' : 'false');
}

export async function clearUserSessionStorage(): Promise<void> {
  await clearAuthToken();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const userKeys = keys.filter((k) => k.startsWith(USER_CACHE_PREFIX));
    if (userKeys.length > 0) {
      await AsyncStorage.multiRemove(userKeys);
    }
  } catch {
    // Ignore storage cleanup errors
  }
}
