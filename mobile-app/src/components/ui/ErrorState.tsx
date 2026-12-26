import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  style,
}: ErrorStateProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor: colors.dangerSoft,
          borderColor: colors.danger,
          borderRadius: radii.card,
          padding: spacing.lg,
          gap: spacing.sm,
        },
        style,
      ]}
    >
      <View style={[styles.header, { gap: spacing.sm }]}>
        <Ionicons name="alert-circle-outline" size={22} color={colors.danger} />
        <AppText variant="heading" tone="danger">
          {title}
        </AppText>
      </View>
      <AppText variant="body" style={{ color: colors.text }}>
        {message}
      </AppText>
      {onRetry ? (
        <Button
          title={retryLabel}
          onPress={onRetry}
          variant="danger"
          fullWidth={false}
          style={{ marginTop: spacing.xs }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
