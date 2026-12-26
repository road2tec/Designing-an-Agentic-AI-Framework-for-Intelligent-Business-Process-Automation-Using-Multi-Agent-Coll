import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Badge, EmptyState, Screen } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export function PlaceholderTabScreen({
  title,
  stepLabel,
  description,
  icon,
}: {
  title: string;
  stepLabel: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  const { spacing } = useTheme();

  return (
    <Screen scroll contentContainerStyle={styles.center}>
      <View style={[styles.wrap, { gap: spacing.md }]}>
        <View style={styles.badgeWrap}>
          <Badge label={stepLabel} tone="accent" />
        </View>
        <AppText variant="title" align="center">
          {title}
        </AppText>
        <EmptyState icon={icon} title="Coming in a later step" description={description} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: 'center',
  },
  wrap: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  badgeWrap: {
    alignItems: 'center',
  },
});
