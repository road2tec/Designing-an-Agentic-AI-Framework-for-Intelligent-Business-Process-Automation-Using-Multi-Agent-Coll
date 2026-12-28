import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  Badge,
  BottomSheet,
  Card,
  EmptyState,
  IconButton,
  ListRow,
  OfflineBanner,
  Screen,
  Skeleton,
} from '@/components/ui';
import { useAppSelector } from '@/hooks';
import { fetchHealthRequest } from '@/services/authService';
import {
  fetchNotificationsRequest,
  markNotificationReadRequest,
  NotificationRecord,
} from '@/services/managementService';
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
  const { colors, spacing } = useTheme();
  const user = useAppSelector((s) => s.auth.user);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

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

    fetchNotificationsRequest()
      .then((res) => {
        if (active) {
          setNotifications(res.notifications);
          setUnreadCount(res.unreadCount);
        }
      })
      .catch(() => {});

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
          <IconButton
            accessibilityLabel="Notifications"
            variant="muted"
            onPress={() => setNotifOpen(true)}
            icon={
              <Ionicons
                name={unreadCount > 0 ? 'notifications' : 'notifications-outline'}
                size={20}
                color={unreadCount > 0 ? colors.accent : colors.text}
              />
            }
          />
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

      <BottomSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        title={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
      >
        {notifications.length === 0 ? (
          <EmptyState
            icon="notifications-off-outline"
            title="No notifications"
            description="Agent actions, approvals, and refunds will notify you here."
          />
        ) : (
          <View style={{ gap: spacing.xs }}>
            {notifications.slice(0, 8).map((n) => (
              <ListRow
                key={n._id}
                title={n.title}
                subtitle={n.body}
                right={!n.isRead ? <Badge label="New" tone="accent" /> : undefined}
                onPress={() => {
                  if (!n.isRead) {
                    void markNotificationReadRequest(n._id).then(() => {
                      setNotifications((prev) =>
                        prev.map((item) =>
                          item._id === n._id ? { ...item, isRead: true } : item,
                        ),
                      );
                      setUnreadCount((c) => Math.max(0, c - 1));
                    });
                  }
                }}
              />
            ))}
          </View>
        )}
      </BottomSheet>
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
