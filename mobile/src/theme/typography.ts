import { TextStyle } from 'react-native';

export const typography = {
  display: { fontSize: 36, lineHeight: 42, fontWeight: '800', letterSpacing: -0.5 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.3 },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  h3: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyBold: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  small: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  button: { fontSize: 16, lineHeight: 20, fontWeight: '600', letterSpacing: 0.2 },
  price: { fontSize: 18, lineHeight: 22, fontWeight: '700' },
} satisfies Record<string, TextStyle>;

export type TypographyToken = keyof typeof typography;
