/* eslint-disable react-hooks/immutability, react-hooks/refs -- Reanimated SharedValue & Gesture worklet callbacks */
import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  durationMs?: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors, radii, spacing, shadows, motion, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const translateY = useSharedValue(-120);
  const opacity = useSharedValue(0);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const done = () => setToast(null);
    if (reducedMotion) {
      translateY.value = -120;
      opacity.value = 0;
      done();
      return;
    }
    opacity.value = withTiming(0, { duration: motion.fast });
    translateY.value = withTiming(-120, { duration: motion.fast }, (finished) => {
      if (finished) {
        runOnJS(done)();
      }
    });
  }, [motion.fast, opacity, reducedMotion, translateY]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setToast(options);
      if (reducedMotion) {
        translateY.value = 0;
        opacity.value = 1;
      } else {
        translateY.value = withSpring(0, motion.spring);
        opacity.value = withTiming(1, { duration: motion.fast });
      }
      timerRef.current = setTimeout(() => {
        hideToast();
      }, options.durationMs ?? 3200);
    },
    [hideToast, motion.fast, motion.spring, opacity, reducedMotion, translateY],
  );

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY < 0) {
        translateY.value = e.translationY;
      }
    })
    .onEnd((e) => {
      if (e.translationY < -30 || e.velocityY < -400) {
        runOnJS(hideToast)();
      } else {
        translateY.value = withSpring(0, motion.spring);
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const toneConfig: Record<
    ToastTone,
    { bg: string; border: string; icon: keyof typeof Ionicons.glyphMap; iconColor: string }
  > = {
    info: {
      bg: colors.surfaceElevated,
      border: colors.primary,
      icon: 'information-circle-outline',
      iconColor: colors.primary,
    },
    success: {
      bg: colors.successSoft,
      border: colors.success,
      icon: 'checkmark-circle-outline',
      iconColor: colors.success,
    },
    warning: {
      bg: colors.accentSoft,
      border: colors.accent,
      icon: 'warning-outline',
      iconColor: colors.accent,
    },
    error: {
      bg: colors.dangerSoft,
      border: colors.danger,
      icon: 'alert-circle-outline',
      iconColor: colors.danger,
    },
  };

  const currentTone = toast ? toneConfig[toast.tone ?? 'info'] : null;

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      <View style={styles.root}>
        {children}
        {toast && currentTone ? (
          <GestureDetector gesture={panGesture}>
            <Animated.View
              accessibilityRole="alert"
              style={[
                styles.toast,
                shadows.floating,
                animatedStyle,
                {
                  top: insets.top + spacing.sm,
                  left: spacing.lg,
                  right: spacing.lg,
                  backgroundColor: currentTone.bg,
                  borderColor: currentTone.border,
                  borderRadius: radii.md,
                  padding: spacing.md,
                  gap: spacing.sm,
                },
              ]}
            >
              <Ionicons name={currentTone.icon} size={20} color={currentTone.iconColor} />
              <AppText variant="label" style={{ flex: 1, color: colors.text }}>
                {toast.message}
              </AppText>
            </Animated.View>
          </GestureDetector>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  toast: {
    position: 'absolute',
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
});
