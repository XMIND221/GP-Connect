import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const isWeb = Platform.OS === 'web';

/** Stockage session : SecureStore (iOS/Android), localStorage (web — expo-secure-store n’y est pas supporté). */
export async function storageGetItem(key: string): Promise<string | null> {
  if (isWeb) {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key);
      }
    } catch {
      return null;
    }
    return null;
  }
  return SecureStore.getItemAsync(key);
}

export async function storageSetItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      /* ignore */
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function storageRemoveItem(key: string): Promise<void> {
  if (isWeb) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch {
      /* ignore */
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/** Pour @supabase/supabase-js (persistSession) */
export const supabaseStorageAdapter = {
  getItem: (key: string) => storageGetItem(key),
  setItem: (key: string, value: string) => storageSetItem(key, value),
  removeItem: (key: string) => storageRemoveItem(key),
};
