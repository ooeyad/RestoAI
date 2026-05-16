import React from 'react';
import { Text as RNText, TextProps as RNTextProps, TextStyle } from 'react-native';
import { colors, typography, type TypographyToken, type ColorToken } from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyToken;
  color?: ColorToken;
  align?: TextStyle['textAlign'];
}

export function Text({
  variant = 'body',
  color = 'ink',
  align,
  style,
  children,
  ...rest
}: TextProps) {
  return (
    <RNText
      {...rest}
      style={[
        typography[variant] as TextStyle,
        { color: colors[color], textAlign: align },
        style,
      ]}
    >
      {children}
    </RNText>
  );
}
