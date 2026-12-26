/* eslint-disable react-hooks/immutability -- Reanimated SharedValue.value is mutated on the UI thread */
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  AccessibilityRole,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

export interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  scaleTo?: number;
  accessibilityRole?: AccessibilityRole;
}

export function AnimatedPressable({
  children,
  style,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  haptic = true,
  scaleTo = 0.97,
  accessibilityRole = 'button',
  ...rest
}: AnimatedPressableProps) {
  const { motion, reducedMotion } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressableBase
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={(e) => {
        if (!disabled && !reducedMotion) {
          scale.value = withSpring(scaleTo, motion.spring);
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reducedMotion) {
          scale.value = withSpring(1, motion.spring);
        }
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && !disabled) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        onPress?.(e);
      }}
      style={[animatedStyle, style]}
      {...rest}
    >
      {children}
    </AnimatedPressableBase>
  );
}
