import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  Badge,
  Card,
  EmptyState,
  OfflineBanner,
  Screen,
  Skeleton,
} from '@/components/ui';
import { useAppSelector } from '@/hooks';
import { fetchHealthRequest } from '@/services/authService';
import { useTheme } from '@/theme/ThemeProvider';
import { HealthData, NormalizedApiError } from '@/types';
import { getRoleLabel } from '@/utils/roleRoutes';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function RoleHomeScreen({
  comingSoonTitle,
  comingSoonDescription,
}: {
  comingSoonTitle: string;
  comingSoonDescription: string;
}) {
  const { spacing } = useTheme();
  const user = useAppSelector((s) => s.auth.user);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchHealthRequest();
      setHealth(data);
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      setErrorMsg(apiErr.message || 'Unable to reach /health');
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchHealthRequest()
      .then((data) => {
        if (active) {
          setHealth(data);
          setErrorMsg(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setErrorMsg(apiErr.message || 'Unable to reach /health');
          setHealth(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={[styles.headerRow, { gap: spacing.md }]}>
          <Avatar name={user?.name ?? 'User'} size={50} />
          <View style={styles.headerText}>
            <AppText variant="caption" tone="secondary">
              {getGreeting()}
            </AppText>
            <AppText variant="title" numberOfLines={1}>
              {user?.name ?? 'Welcome'}
            </AppText>
          </View>
          {user ? <Badge label={getRoleLabel(user.role)} tone="primary" /> : null}
        </View>

        {errorMsg ? (
          <OfflineBanner message={errorMsg} onRetry={() => void loadHealth()} />
        ) : null}

        <Card>
          <View style={[styles.cardHeader, { marginBottom: spacing.sm }]}>
            <AppText variant="heading">System Connection</AppText>
            <Badge
              label={
                loading
                  ? 'Checking'
                  : health?.server === 'up' && health.mongodb.status === 'up'
                    ? 'Healthy'
                    : 'Degraded'
              }
              tone={
                loading
                  ? 'neutral'
                  : health?.server === 'up' && health.mongodb.status === 'up'
                    ? 'success'
                    : 'accent'
              }
            />
          </View>

          {loading ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton height={16} width="70%" />
              <Skeleton height={16} width="55%" />
            </View>
          ) : health ? (
            <View style={{ gap: spacing.xs }}>
              <StatusItem
                label="API Gateway"
                ok={health.server === 'up'}
                detail={`Uptime ${health.uptimeSeconds}s`}
              />
              <StatusItem
                label="MongoDB Atlas"
                ok={health.mongodb.status === 'up'}
                detail={
                  health.mongodb.latencyMs !== undefined
                    ? `${health.mongodb.latencyMs} ms`
                    : health.mongodb.status
                }
              />
              <StatusItem
                label="Agent Service"
                ok={health.agentService?.status === 'up'}
                detail={
                  health.agentService?.latencyMs !== undefined
                    ? `${health.agentService.latencyMs} ms`
                    : (health.agentService?.status ?? 'down')
                }
              />
            </View>
          ) : (
            <AppText variant="body" tone="secondary">
              Connection status unavailable. Tap Retry above to check again.
            </AppText>
          )}
        </Card>

        <EmptyState
          icon="sparkles-outline"
          title={comingSoonTitle}
          description={comingSoonDescription}
        />
      </View>
    </Screen>
  );
}

function StatusItem({
  label,
  ok,
  detail,
}: {
  label: string;
  ok: boolean;
  detail: string;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.statusRow, { gap: spacing.sm }]}>
      <Ionicons
        name={ok ? 'checkmark-circle' : 'alert-circle'}
        size={18}
        color={ok ? colors.success : colors.accent}
      />
      <AppText variant="body" style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText variant="caption" tone="secondary">
        {detail}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
});
