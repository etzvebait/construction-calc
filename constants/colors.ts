export const Colors = {
  background: '#1a1f2e',
  surface: '#242938',
  surfaceElevated: '#2d3348',
  border: '#3a4060',
  borderLight: '#4a5170',

  text: '#f0f0f0',
  textSecondary: '#9aa0b4',
  textMuted: '#6b7280',

  primary: '#4f8ef7',
  primaryDark: '#3b7ae8',
  primaryLight: '#7aaeff',

  success: '#34d399',
  warning: '#fbbf24',
  error: '#f87171',
  info: '#60a5fa',

  // Calculator accent colors
  area: '#a78bfa',
  framing: '#fb923c',
  stairs: '#34d399',
  roofing: '#60a5fa',
  projects: '#f472b6',

  // Project color palette
  projectColors: [
    '#4f8ef7',
    '#a78bfa',
    '#34d399',
    '#fb923c',
    '#f472b6',
    '#fbbf24',
    '#60a5fa',
    '#f87171',
  ],
} as const;

export type ColorKey = keyof typeof Colors;
