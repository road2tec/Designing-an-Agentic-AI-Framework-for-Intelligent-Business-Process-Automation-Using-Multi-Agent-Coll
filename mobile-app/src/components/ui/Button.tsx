import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { AnimatedPressable } from './AnimatedPressable';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = true,
  leftIcon,
  accessibilityLabel,
  testID,
  style,
}: ButtonProps) {
  const { colors, radii, spacing } = useTheme();
  const isDisabled = disabled || loading;

  const variantStyles: Record<
    ButtonVariant,
    { bg: string; borderColor: string; textColor: string }
  > = {
    primary: {
      bg: colors.primary,
      borderColor: colors.primary,
      textColor: colors.onPrimary,
    },
    secondary: {
      bg: colors.surfaceMuted,
      borderColor: colors.border,
      textColor: colors.text,
    },
    ghost: {
      bg: 'transparent',
      borderColor: 'transparent',
      textColor: colors.primary,
    },
    danger: {
      bg: colors.danger,
      borderColor: colors.danger,
      textColor: colors.onDanger,
    },
  };

  const current = variantStyles[variant];

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor: current.bg,
          borderColor: current.borderColor,
          borderRadius: radii.md,
          paddingHorizontal: spacing.lg,
          opacity: isDisabled ? 0.55 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          testID={testID ? `${testID}-spinner` : 'button-spinner'}
          size="small"
          color={current.textColor}
        />
      ) : (
        <View style={[styles.row, { gap: spacing.sm }]}>
          {leftIcon}
          <AppText variant="heading" style={{ color: current.textColor }}>
            {title}
          </AppText>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
