import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export type BadgeTone =
  | 'neutral'
  | 'primary'
  | 'accent'
  | 'danger'
  | 'success'
  | 'procurement'
  | 'fulfilment'
  | 'customer'
  | 'insight';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}

export function Badge({ label, tone = 'neutral', style }: BadgeProps) {
  const { colors, radii, spacing } = useTheme();

  const toneMap: Record<BadgeTone, { bg: string; text: string }> = {
    neutral: { bg: colors.surfaceMuted, text: colors.textSecondary },
    primary: { bg: colors.primarySoft, text: colors.primary },
    accent: { bg: colors.accentSoft, text: colors.accent },
    danger: { bg: colors.dangerSoft, text: colors.danger },
    success: { bg: colors.successSoft, text: colors.success },
    procurement: { bg: colors.primarySoft, text: colors.agents.procurement },
    fulfilment: { bg: colors.surfaceMuted, text: colors.agents.fulfilment },
    customer: { bg: colors.surfaceMuted, text: colors.agents.customer },
    insight: { bg: colors.accentSoft, text: colors.agents.insight },
  };

  const current = toneMap[tone];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: current.bg,
          borderRadius: radii.pill,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
        },
        style,
      ]}
    >
      <AppText variant="label" style={{ color: current.text }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
  },
});
