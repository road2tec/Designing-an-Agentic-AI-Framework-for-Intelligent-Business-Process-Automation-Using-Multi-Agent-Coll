import React, { useEffect, useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  helperText?: string;
  rightElement?: React.ReactNode;
  shakeKey?: number;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<ViewStyle>;
}

export function TextField({
  label,
  error,
  helperText,
  rightElement,
  shakeKey = 0,
  containerStyle,
  onFocus,
  onBlur,
  editable = true,
  ...rest
}: TextFieldProps) {
  const { colors, radii, spacing, typography, motion, reducedMotion } = useTheme();
  const [focused, setFocused] = useState(false);

  const shakeX = useSharedValue(0);
  const focusProgress = useSharedValue(0);

  useEffect(() => {
    focusProgress.value = withTiming(focused ? 1 : 0, {
      duration: reducedMotion ? 0 : motion.fast,
    });
  }, [focused, focusProgress, motion.fast, reducedMotion]);

  useEffect(() => {
    if (shakeKey > 0 && error && !reducedMotion) {
      shakeX.value = withSequence(
        withTiming(-6, { duration: 45 }),
        withTiming(6, { duration: 45 }),
        withTiming(-4, { duration: 45 }),
        withTiming(0, { duration: 45 }),
      );
    }
  }, [shakeKey, error, shakeX, reducedMotion]);

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const borderColor = error
    ? colors.danger
    : focused
      ? colors.borderFocused
      : colors.border;

  const labelTone = error ? 'danger' : focused ? 'primary' : 'secondary';

  return (
    <Animated.View style={[styles.wrapper, containerAnimatedStyle, containerStyle]}>
      <AppText
        variant="label"
        tone={labelTone}
        style={{ marginBottom: spacing.xs }}
      >
        {label}
      </AppText>

      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: editable ? colors.surface : colors.surfaceMuted,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
            borderRadius: radii.md,
            paddingLeft: spacing.md,
            paddingRight: rightElement ? spacing.xs : spacing.md,
          },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          editable={editable}
          placeholderTextColor={colors.textMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            typography.body,
            { color: colors.text, paddingVertical: spacing.md },
          ]}
          {...rest}
        />
        {rightElement}
      </View>

      {error ? (
        <AppText
          variant="caption"
          tone="danger"
          accessibilityLiveRegion="polite"
          style={{ marginTop: spacing.xs }}
        >
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>
          {helperText}
        </AppText>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  inputBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: 46,
  },
});
