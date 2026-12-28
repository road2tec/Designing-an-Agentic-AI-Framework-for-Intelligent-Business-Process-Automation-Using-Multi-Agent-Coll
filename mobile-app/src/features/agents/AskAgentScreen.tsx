import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  Skeleton,
  TextField,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import {
  clearTaskError,
  loadAgents,
  loadTasks,
  setActiveTaskId,
  submitTask,
} from '@/store/tasksSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { LiveAgentView } from './LiveAgentView';

const DEFAULT_SUGGESTIONS = [
  'Run a system check',
  'Run a test action of Rs. 800',
  'Run a test action of Rs. 3500',
  'Draft a purchase order for GRN-001',
];

function createIdempotencyKey(): string {
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AskAgentScreen({
  title = 'Ask RetailMind AI',
  subtitle = 'Submit a task to the orchestrator and watch it execute live.',
  suggestions = DEFAULT_SUGGESTIONS,
}: {
  title?: string;
  subtitle?: string;
  suggestions?: string[];
}) {
  const { colors, spacing } = useTheme();
  const dispatch = useAppDispatch();
  const {
    tasks,
    activeTaskId,
    eventsByTaskId,
    loadingTasks,
    submitting,
    error,
  } = useAppSelector((s) => s.tasks);

  const [promptText, setPromptText] = useState('');

  useEffect(() => {
    void dispatch(loadTasks());
    void dispatch(loadAgents());
  }, [dispatch]);

  const activeTask = tasks.find((t) => t._id === activeTaskId) ?? null;
  const activeEvents = activeTask ? eventsByTaskId[activeTask._id] ?? [] : [];

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? promptText).trim();
    if (text.length < 2) return;
    dispatch(clearTaskError());
    const result = await dispatch(
      submitTask({ text, idempotencyKey: createIdempotencyKey() }),
    );
    if (submitTask.fulfilled.match(result)) {
      setPromptText('');
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="title">{title}</AppText>
          <AppText variant="body" tone="secondary">
            {subtitle}
          </AppText>
        </View>

        {error ? <ErrorState message={error} onRetry={() => void dispatch(loadTasks())} /> : null}

        <Card>
          <View style={{ gap: spacing.md }}>
            <TextField
              testID="ask-agent-input"
              label="Task Request"
              placeholder="e.g. Run a system check"
              value={promptText}
              onChangeText={setPromptText}
              multiline
            />

            <View style={[styles.chips, { gap: spacing.xs }]}>
              {suggestions.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  onPress={() => setPromptText(s)}
                />
              ))}
            </View>

            <Button
              testID="ask-agent-submit"
              title="Run Task"
              loading={submitting}
              disabled={promptText.trim().length < 2}
              onPress={() => void handleSend()}
            />
          </View>
        </Card>

        {activeTask ? (
          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionHeader}>
              <AppText variant="heading">Live Agent View</AppText>
              <Button
                title="Close"
                variant="ghost"
                fullWidth={false}
                onPress={() => dispatch(setActiveTaskId(null))}
              />
            </View>
            <LiveAgentView task={activeTask} events={activeEvents} />
          </View>
        ) : null}

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Recent Tasks
          </AppText>
          {loadingTasks ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton height={20} width="90%" />
              <Skeleton height={20} width="75%" />
            </View>
          ) : tasks.length === 0 ? (
            <EmptyState
              icon="sparkles-outline"
              title="No tasks yet"
              description="Tap a suggestion above or type a request to run your first agent task."
            />
          ) : (
            <View>
              {tasks.map((task) => (
                <ListRow
                  key={task._id}
                  title={task.text}
                  subtitle={`${task.agent} • ${new Date(task.createdAt).toLocaleTimeString()}`}
                  onPress={() => dispatch(setActiveTaskId(task._id))}
                  right={
                    <View style={[styles.rowRight, { gap: spacing.xs }]}>
                      <Badge
                        label={task.status}
                        tone={
                          task.status === 'COMPLETED'
                            ? 'success'
                            : task.status === 'AWAITING_APPROVAL'
                              ? 'accent'
                              : task.status === 'FAILED' || task.status === 'REJECTED'
                                ? 'danger'
                                : 'primary'
                        }
                      />
                      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </View>
                  }
                />
              ))}
            </View>
          )}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
