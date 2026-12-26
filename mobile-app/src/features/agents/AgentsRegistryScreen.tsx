import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Screen,
  Skeleton,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { loadAgents } from '@/store/tasksSlice';
import { useTheme } from '@/theme/ThemeProvider';

export function AgentsRegistryScreen({ allowAskAgent = false }: { allowAskAgent?: boolean }) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { agents, loadingAgents, error } = useAppSelector((s) => s.tasks);

  useEffect(() => {
    void dispatch(loadAgents());
  }, [dispatch]);

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="title">AI Agents</AppText>
            <AppText variant="body" tone="secondary">
              Orchestrator registry and active capabilities
            </AppText>
          </View>
          {allowAskAgent ? (
            <Button
              title="Ask Agent"
              fullWidth={false}
              onPress={() => router.push('/(manager)/ask-agent' as never)}
            />
          ) : null}
        </View>

        {error ? (
          <ErrorState message={error} onRetry={() => void dispatch(loadAgents())} />
        ) : null}

        {loadingAgents ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={110} />
            <Skeleton height={110} />
          </View>
        ) : agents.length === 0 ? (
          <EmptyState
            icon="git-network-outline"
            title="No agents loaded"
            description="Ensure agent-service is running and tap retry."
            actionLabel="Retry"
            onAction={() => void dispatch(loadAgents())}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {agents.map((agent) => {
              const agentColor =
                agent.colourKey in colors.agents
                  ? colors.agents[agent.colourKey]
                  : colors.primary;

              return (
                <Card
                  key={agent.id}
                  style={{ borderLeftWidth: 4, borderLeftColor: agentColor }}
                >
                  <View style={[styles.cardTop, { marginBottom: spacing.xs }]}>
                    <AppText variant="heading" style={{ flex: 1 }}>
                      {agent.name}
                    </AppText>
                    <Badge
                      label={agent.status === 'active' ? 'Active' : 'Coming soon'}
                      tone={agent.status === 'active' ? 'success' : 'neutral'}
                    />
                  </View>
                  <AppText variant="body" tone="secondary" style={{ marginBottom: spacing.sm }}>
                    {agent.description}
                  </AppText>
                  <View style={[styles.capsRow, { gap: spacing.xs }]}>
                    {agent.capabilities.map((cap) => (
                      <Chip key={cap} label={cap} />
                    ))}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
