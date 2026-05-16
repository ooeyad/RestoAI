export { colors } from './colors';
export type { ColorToken } from './colors';
export { typography } from './typography';
export type { TypographyToken } from './typography';
export { spacing, radius, shadows } from './spacing';

export const theme = {
  colors: require('./colors').colors,
  typography: require('./typography').typography,
  spacing: require('./spacing').spacing,
  radius: require('./spacing').radius,
  shadows: require('./spacing').shadows,
};
