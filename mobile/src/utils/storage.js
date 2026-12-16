import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

function webStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export async function getStoredItem(key) {
  if (Platform.OS !== 'web') return SecureStore.getItemAsync(key);
  return webStorage()?.getItem(key) ?? null;
}

export async function setStoredItem(key, value) {
  if (Platform.OS !== 'web') {
    await SecureStore.setItemAsync(key, value);
    return;
  }
  webStorage()?.setItem(key, value);
}

export async function deleteStoredItem(key) {
  if (Platform.OS !== 'web') {
    await SecureStore.deleteItemAsync(key);
    return;
  }
  webStorage()?.removeItem(key);
}
