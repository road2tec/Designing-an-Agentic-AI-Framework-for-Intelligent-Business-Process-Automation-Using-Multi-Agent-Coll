import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppText, Button, Card, ListRow, Screen } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { getApiUrlStatus } from '@/utils/envCheck';

export interface ConnectionScreenProps {
  message?: string | null;
  onRetry: () => void;
  retrying?: boolean;
}

export function ConnectionScreen({
  message,
  onRetry,
  retrying = false,
}: ConnectionScreenProps) {
  const { colors, spacing } = useTheme();
  const apiStatus = getApiUrlStatus();

  return (
    <Screen scroll contentContainerStyle={styles.center}>
      <View style={[styles.container, { gap: spacing.lg }]}>
        <View style={styles.illustration}>
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Circle cx="48" cy="48" r="44" fill={colors.accentSoft} />
            <Path
              d="M28 54 C36 44, 60 44, 68 54"
              stroke={colors.accent}
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M36 63 C42 57, 54 57, 60 63"
              stroke={colors.accent}
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx="48" cy="72" r="3.5" fill={colors.accent} />
          </Svg>
        </View>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="title" align="center">
            Unable to Connect
          </AppText>
          <AppText variant="body" tone="secondary" align="center">
            {!apiStatus.isValid && apiStatus.message
              ? apiStatus.message
              : message ||
                'We could not reach the RetailMind API Gateway. Your session is still saved.'}
          </AppText>
        </View>

        {__DEV__ && apiStatus.url ? (
          <Card elevated={false} style={{ backgroundColor: colors.surfaceMuted }}>
            <AppText variant="caption" tone="muted">
              Configured API URL (dev only)
            </AppText>
            <AppText variant="label" style={{ marginTop: 4 }}>
              {apiStatus.url}
            </AppText>
          </Card>
        ) : null}

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Quick checks
          </AppText>
          <ListRow
            title="Same Wi-Fi network"
            subtitle="Ensure your phone and laptop are on the same Wi-Fi."
            left={<Ionicons name="wifi-outline" size={20} color={colors.primary} />}
          />
          <ListRow
            title="API Gateway running"
            subtitle="Verify the backend server is running on port 4000."
            left={<Ionicons name="server-outline" size={20} color={colors.primary} />}
          />
          <ListRow
            title="Correct IP address"
            subtitle="Use your laptop LAN IPv4 in mobile-app/.env, not localhost."
            left={<Ionicons name="globe-outline" size={20} color={colors.primary} />}
          />
        </Card>

        <Button
          title="Retry Connection"
          onPress={onRetry}
          loading={retrying}
          testID="retry-connection-btn"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  illustration: {
    alignItems: 'center',
  },
});
