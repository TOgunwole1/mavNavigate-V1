import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { memoryTokenStore, type Tokens, type TokenStore } from './session.ts';

const TOKENS = 'session';
const EMAIL = 'email';
const INSTALLED = '@mavNavigate_signedInHere';
/** Never copied to another phone with a backup. */
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** Storage that fails must not stop a sign-in or a sign-out: the session itself still works. */
const orWarn = (work: Promise<unknown>, code: string) =>
  work.then(
    () => {},
    () => console.warn(code)
  );

const phoneStore: TokenStore = {
  async load() {
    const saved = await SecureStore.getItemAsync(TOKENS, OPTIONS);
    if (!saved) return null;
    // An iPhone keeps these after the app is deleted. Installed again, it must start signed out.
    if ((await AsyncStorage.getItem(INSTALLED)) === null) {
      await phoneStore.clear();
      return null;
    }
    try {
      return JSON.parse(saved) as Tokens;
    } catch {
      return null;
    }
  },
  save: (tokens) =>
    orWarn(
      Promise.all([
        SecureStore.setItemAsync(TOKENS, JSON.stringify(tokens), OPTIONS),
        AsyncStorage.setItem(INSTALLED, 'yes'),
      ]),
      'tokens_not_saved'
    ),
  clear: () =>
    orWarn(
      Promise.all([
        SecureStore.deleteItemAsync(TOKENS, OPTIONS),
        SecureStore.deleteItemAsync(EMAIL, OPTIONS),
      ]),
      'tokens_not_cleared'
    ),
};

// A browser has no secure storage, so there a sign-in lasts until the page closes.
export const secureTokenStore = Platform.OS === 'web' ? memoryTokenStore() : phoneStore;

/** The address that signed in, for when Accounts asks to confirm it again. Signing out removes it. */
export const saveEmail = async (email: string) => {
  if (Platform.OS !== 'web') await orWarn(SecureStore.setItemAsync(EMAIL, email, OPTIONS), 'email_not_saved');
};

export const savedEmail = async () =>
  Platform.OS === 'web' ? null : SecureStore.getItemAsync(EMAIL, OPTIONS).catch(() => null);
