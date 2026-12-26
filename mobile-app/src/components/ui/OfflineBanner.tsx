import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { AnimatedPressable } from './AnimatedPressable';
import { AppText } from './AppText';

export interface OfflineBannerProps {
  message?: string;
  onRetry?: () => void;
}

export function OfflineBanner({
  message = 'Server unreachable. Check Wi-Fi and API settings.',
  onRetry,
}: OfflineBannerProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colors.accentSoft,
          borderColor: colors.accent,
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          gap: spacing.sm,
        },
      ]}
    >
      <Ionicons name="cloud-offline-outline" size={20} color={colors.accent} />
      <AppText variant="label" style={{ color: colors.text, flex: 1 }}>
        {message}
      </AppText>
      {onRetry ? (
        <AnimatedPressable
          onPress={onRetry}
          accessibilityLabel="Retry connection"
          style={[
            styles.retryBtn,
            {
              backgroundColor: colors.accent,
              borderRadius: radii.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <AppText variant="label" style={{ color: colors.onAccent }}>
            Retry
          </AppText>
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  retryBtn: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
