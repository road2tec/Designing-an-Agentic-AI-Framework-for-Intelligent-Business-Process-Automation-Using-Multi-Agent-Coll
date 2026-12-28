import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  AppText,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  Skeleton,
} from '@/components/ui';
import { AuditLogItem, fetchAuditLogsRequest } from '@/services/managementService';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError } from '@/types';

export function AuditLogsScreen() {
  const { spacing } = useTheme();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAuditLogsRequest()
      .then((data) => {
        if (active) {
          setLogs(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setError(apiErr.message || 'Failed to load audit logs.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Audit Log</AppText>
          <AppText variant="body" tone="secondary">
            Append-only record of agent actions, policies, and approvals
          </AppText>
        </View>

        {error ? <ErrorState message={error} /> : null}

        {loading ? (
          <View style={{ gap: spacing.sm }}>
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : logs.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No audit entries yet"
            description="Agent tool calls, policy evaluations, and approvals will appear here."
          />
        ) : (
          <Card padded={false}>
            <View style={{ paddingHorizontal: spacing.lg }}>
              {logs.map((log) => (
                <ListRow
                  key={log._id}
                  title={log.action}
                  subtitle={`${log.agent} • ${new Date(log.timestamp).toLocaleString()}`}
                  right={<Badge label={log.agent} tone="neutral" />}
                />
              ))}
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}
