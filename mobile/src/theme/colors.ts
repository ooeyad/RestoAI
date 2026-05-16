/**
 * Warm & appetizing palette.
 * Inspired by terracotta clay, saffron, golden olive oil, fresh basil.
 */
export const colors = {
  // Brand
  terracotta: '#C8553D',
  terracottaDark: '#A33E2A',
  terracottaSoft: '#F4D6CD',
  saffron: '#E89A3C',
  saffronSoft: '#FCE3C0',
  basil: '#3F5E40',
  basilSoft: '#D9E4DA',

  // Neutrals (warm tinted)
  cream: '#FBF6EE',
  ivory: '#FFFBF3',
  sand: '#F1E9DB',
  paper: '#FFFFFF',

  // Text
  ink: '#2A1F17',
  charcoal: '#4A3B2E',
  smoke: '#7A6B5C',
  mist: '#B5A89A',

  // Status
  success: '#3F5E40',
  successSoft: '#D9E4DA',
  warning: '#E89A3C',
  danger: '#C8553D',
  info: '#5B7B9A',

  // Surfaces
  border: '#E8DFD0',
  divider: '#F1E9DB',
  shadow: 'rgba(74, 59, 46, 0.12)',
  scrim: 'rgba(42, 31, 23, 0.5)',
} as const;

export type ColorToken = keyof typeof colors;
