import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { AnimatedPressable } from './AnimatedPressable';

export interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  padded?: boolean;
  elevated?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  onPress,
  padded = true,
  elevated = true,
  accessibilityLabel,
  style,
}: CardProps) {
  const { colors, radii, spacing, shadows } = useTheme();

  const cardStyle: ViewStyle = {
    backgroundColor: elevated ? colors.surfaceElevated : colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: padded ? spacing.lg : 0,
    ...(elevated ? shadows.card : {}),
  };

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        style={[styles.base, cardStyle, style]}
      >
        {children}
      </AnimatedPressable>
    );
  }

  return <View style={[styles.base, cardStyle, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});
