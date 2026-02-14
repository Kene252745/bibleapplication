import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemePreference } from './theme';

const THEME_PREFERENCE_KEY = '@search_the_scriptures/theme_preference';
const VALID_THEME_PREFERENCES: ThemePreference[] = ['system', 'light', 'dark'];

export async function loadThemePreference(): Promise<ThemePreference> {
  try {
    const saved = await AsyncStorage.getItem(THEME_PREFERENCE_KEY);
    if (saved && VALID_THEME_PREFERENCES.includes(saved as ThemePreference)) {
      return saved as ThemePreference;
    }
  } catch {
    // Ignore read errors and fallback to system preference.
  }

  return 'system';
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  await AsyncStorage.setItem(THEME_PREFERENCE_KEY, preference);
}
