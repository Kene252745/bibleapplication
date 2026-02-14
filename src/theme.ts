export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export type AppTheme = {
  background: string;
  surface: string;
  card: string;
  text: string;
  mutedText: string;
  border: string;
  primary: string;
  inputBg: string;
  buttonBg: string;
  buttonText: string;
};

const lightTheme: AppTheme = {
  background: '#f7f8fb',
  surface: '#ffffff',
  card: '#f1f4f9',
  text: '#111827',
  mutedText: '#6b7280',
  border: '#d1d5db',
  primary: '#2563eb',
  inputBg: '#ffffff',
  buttonBg: '#2563eb',
  buttonText: '#ffffff',
};

const darkTheme: AppTheme = {
  background: '#0f172a',
  surface: '#111827',
  card: '#1f2937',
  text: '#f9fafb',
  mutedText: '#cbd5e1',
  border: '#374151',
  primary: '#60a5fa',
  inputBg: '#1f2937',
  buttonBg: '#1d4ed8',
  buttonText: '#f8fafc',
};

export function resolveThemeMode(preference: ThemePreference, systemScheme: 'light' | 'dark' | null): ResolvedTheme {
  if (preference === 'dark') {
    return 'dark';
  }

  if (preference === 'light') {
    return 'light';
  }

  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function getTheme(mode: ResolvedTheme): AppTheme {
  return mode === 'dark' ? darkTheme : lightTheme;
}
