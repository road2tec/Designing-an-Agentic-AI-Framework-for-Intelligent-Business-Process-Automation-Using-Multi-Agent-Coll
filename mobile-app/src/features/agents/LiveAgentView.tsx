/* eslint-disable react-hooks/immutability */
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  AnimatedPressable,
  AppText,
  Badge,
  Card,
  Divider,
  ErrorState,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { syncTaskAndMissedEvents } from '@/store/tasksSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { AgentTaskItem, TaskEventItem, TaskStatus } from '@/types';

type NodeKey = 'request' | 'orchestrator' | 'agent' | 'governance' | 'done';

const NODES: { key: NodeKey; label: string }[] = [
  { key: 'request', label: 'Request' },
  { key: 'orchestrator', label: 'Orchestrator' },
  { key: 'agent', label: 'Agent' },
  { key: 'governance', label: 'Governance' },
  { key: 'done', label: 'Done' },
];

function getNodeIndexFromStatus(status: TaskStatus, events: TaskEventItem[]): number {
  const lastNode = events.length > 0 ? events[events.length - 1]?.node : undefined;
  switch (status) {
    case 'RECEIVED':
      return 0;
    case 'ROUTED':
      return 1;
    case 'REASONING':
      return lastNode === 'governance' ? 3 : 2;
    case 'AWAITING_APPROVAL':
    case 'EXECUTING':
      return 3;
    case 'COMPLETED':
    case 'REJECTED':
    case 'FAILED':
      return 4;
  }
}

export function LiveAgentView({
  task,
  events,
}: {
  task: AgentTaskItem;
  events: TaskEventItem[];
}) {
  const { colors, spacing, radii } = useTheme();
  const dispatch = useAppDispatch();
  const agents = useAppSelector((s) => s.tasks.agents);
  const [expandedSeq, setExpandedSeq] = useState<number | null>(null);

  useEffect(() => {
    const lastSeq = events.length > 0 ? events[events.length - 1]!.sequence : 0;
    void dispatch(syncTaskAndMissedEvents({ taskId: task._id, afterSequence: lastSeq }));
  }, [dispatch, task._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeIdx = getNodeIndexFromStatus(task.status, events);
  const isTerminal =
    task.status === 'COMPLETED' ||
    task.status === 'REJECTED' ||
    task.status === 'FAILED';

  const matchedAgent = agents.find((a) => a.id === task.agent);
  const agentColour =
    matchedAgent && matchedAgent.colourKey in colors.agents
      ? colors.agents[matchedAgent.colourKey]
      : colors.primary;

  return (
    <View style={{ gap: spacing.lg }}>
      <Card>
        <View style={[styles.topHeader, { marginBottom: spacing.md, gap: spacing.sm }]}>
          <View style={{ flex: 1 }}>
            <AppText variant="heading" numberOfLines={2}>
              {task.text}
            </AppText>
            <AppText variant="caption" tone="secondary" style={{ marginTop: 2 }}>
              {matchedAgent ? matchedAgent.name : task.agent !== 'unassigned' ? task.agent : 'Routing...'}
              {task.routingMethod ? ` • via ${task.routingMethod}` : ''}
            </AppText>
          </View>
          <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
            <StatusBadge status={task.status} />
            {task.demoMode ? <Badge label="Demo mode" tone="accent" /> : null}
          </View>
        </View>

        <View style={styles.pathRow}>
          {NODES.map((node, idx) => {
            const isCompleted =
              idx < activeIdx || (task.status === 'COMPLETED' && idx === 4);
            const isActive = idx === activeIdx && !isTerminal;
            const isWaiting =
              idx === 3 && task.status === 'AWAITING_APPROVAL';
            const isErrorNode =
              idx === activeIdx &&
              (task.status === 'FAILED' || task.status === 'REJECTED');

            const nodeColor =
              idx === 2 && task.agent !== 'unassigned'
                ? agentColour
                : isErrorNode
                  ? colors.danger
                  : isWaiting
                    ? colors.accent
                    : colors.primary;

            const label =
              idx === 2 && matchedAgent
                ? matchedAgent.name.split(' ')[0] ?? 'Agent'
                : node.label;

            return (
              <React.Fragment key={node.key}>
                <PathNode
                  label={label}
                  completed={isCompleted}
                  active={isActive}
                  waiting={isWaiting}
                  error={isErrorNode}
                  color={nodeColor}
                />
                {idx < NODES.length - 1 ? (
                  <ConnectingBeam
                    active={idx === activeIdx - 1 && !isTerminal}
                    completed={idx < activeIdx}
                    color={colors.primary}
                  />
                ) : null}
              </React.Fragment>
            );
          })}
        </View>

        {task.status === 'FAILED' && task.errorMessage ? (
          <View style={{ marginTop: spacing.md }}>
            <ErrorState title={task.errorCode || 'Task Failed'} message={task.errorMessage} />
          </View>
        ) : null}

        {task.status === 'REJECTED' ? (
          <View
            style={[
              styles.noticeBox,
              {
                marginTop: spacing.md,
                backgroundColor: colors.dangerSoft,
                borderColor: colors.danger,
                borderRadius: radii.md,
                padding: spacing.md,
              },
            ]}
          >
            <AppText variant="label" tone="danger">
              Rejected by Governance
            </AppText>
            <AppText variant="caption" style={{ color: colors.text, marginTop: 2 }}>
              {task.errorMessage || 'Approval was rejected or expired.'}
            </AppText>
          </View>
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
          Live Step Timeline
        </AppText>
        {events.length === 0 ? (
          <AppText variant="body" tone="secondary">
            Waiting for orchestrator events...
          </AppText>
        ) : (
          <View>
            {events.map((ev, i) => {
              const isOpen = expandedSeq === ev.sequence;
              const hasData = ev.data && Object.keys(ev.data).length > 0;
              return (
                <View key={`${ev.taskId}-${ev.sequence}`}>
                  {i > 0 ? <Divider /> : null}
                  <AnimatedPressable
                    onPress={() =>
                      hasData ? setExpandedSeq(isOpen ? null : ev.sequence) : undefined
                    }
                    disabled={!hasData}
                    style={{ paddingVertical: spacing.sm }}
                  >
                    <View style={[styles.timelineRow, { gap: spacing.sm }]}>
                      <Badge label={`#${ev.sequence}`} tone="neutral" />
                      <View style={{ flex: 1 }}>
                        <AppText variant="body">{ev.summary}</AppText>
                        <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                          {new Date(ev.timestamp).toLocaleTimeString()} • {ev.status}
                        </AppText>
                      </View>
                      {hasData ? (
                        <Ionicons
                          name={isOpen ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={colors.textMuted}
                        />
                      ) : null}
                    </View>
                    {isOpen && hasData ? (
                      <View
                        style={{
                          marginTop: spacing.xs,
                          padding: spacing.sm,
                          backgroundColor: colors.surfaceMuted,
                          borderRadius: radii.sm,
                        }}
                      >
                        <AppText variant="caption" tone="secondary">
                          {JSON.stringify(ev.data, null, 2)}
                        </AppText>
                      </View>
                    ) : null}
                  </AnimatedPressable>
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </View>
  );
}

function PathNode({
  label,
  completed,
  active,
  waiting,
  error,
  color,
}: {
  label: string;
  completed: boolean;
  active: boolean;
  waiting: boolean;
  error: boolean;
  color: string;
}) {
  const { colors, reducedMotion } = useTheme();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if ((active || waiting) && !reducedMotion) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.14, { duration: 600 }),
          withTiming(1, { duration: 600 }),
        ),
        -1,
        false,
      );
    } else {
      pulse.value = 1;
    }
  }, [active, pulse, reducedMotion, waiting]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const bg = completed || error || waiting || active ? color : colors.surfaceMuted;
  const iconName: keyof typeof Ionicons.glyphMap = error
    ? 'close'
    : waiting
      ? 'hourglass-outline'
      : completed
        ? 'checkmark'
        : 'ellipse';

  return (
    <View style={styles.nodeCol}>
      <Animated.View
        style={[
          styles.nodeCircle,
          animStyle,
          {
            backgroundColor: bg,
            borderColor: color,
          },
        ]}
      >
        <Ionicons
          name={iconName}
          size={completed || error || waiting ? 16 : 10}
          color={completed || error || waiting || active ? '#FFFFFF' : colors.textMuted}
        />
      </Animated.View>
      <AppText variant="caption" numberOfLines={1} style={{ marginTop: 4 }}>
        {label}
      </AppText>
    </View>
  );
}

function ConnectingBeam({
  active,
  completed,
  color,
}: {
  active: boolean;
  completed: boolean;
  color: string;
}) {
  const { colors, reducedMotion } = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (active && !reducedMotion) {
      progress.value = withRepeat(withTiming(1, { duration: 750 }), -1, false);
    } else {
      progress.value = 0;
    }
  }, [active, progress, reducedMotion]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: active ? 1 : 0,
    transform: [{ translateX: progress.value * 18 }],
  }));

  return (
    <View style={styles.beamWrap}>
      <View
        style={[
          styles.beamLine,
          { backgroundColor: completed ? color : colors.border },
        ]}
      />
      {active ? (
        <Animated.View
          style={[styles.beamDot, dotStyle, { backgroundColor: color }]}
        />
      ) : null}
    </View>
  );
}

function StatusBadge({ status }: { status: TaskStatus }) {
  if (status === 'COMPLETED') return <Badge label="Completed" tone="success" />;
  if (status === 'AWAITING_APPROVAL') return <Badge label="Needs Approval" tone="accent" />;
  if (status === 'REJECTED') return <Badge label="Rejected" tone="danger" />;
  if (status === 'FAILED') return <Badge label="Failed" tone="danger" />;
  return <Badge label={status} tone="primary" />;
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nodeCol: {
    alignItems: 'center',
    width: 56,
  },
  nodeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beamWrap: {
    flex: 1,
    height: 16,
    justifyContent: 'center',
    marginBottom: 18,
  },
  beamLine: {
    height: 2,
    width: '100%',
  },
  beamDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    left: 0,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  noticeBox: {
    borderWidth: 1,
  },
});
