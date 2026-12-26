import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { loadApprovals } from '@/store/approvalsSlice';
import { useTheme } from '@/theme/ThemeProvider';

export function ApprovalsScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { items, pendingCount, loading, error } = useAppSelector((s) => s.approvals);
  const [filter, setFilter] = useState<'pending' | 'decided'>('pending');

  useEffect(() => {
    void dispatch(loadApprovals());
  }, [dispatch]);

  const filtered = items.filter((item) =>
    filter === 'pending' ? item.status === 'pending' : item.status !== 'pending',
  );

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={styles.header}>
          <AppText variant="title">Approvals</AppText>
          <Badge
            label={`${pendingCount} Pending`}
            tone={pendingCount > 0 ? 'accent' : 'neutral'}
          />
        </View>

        <SegmentedControl
          value={filter}
          onChange={setFilter}
          options={[
            { label: 'Pending', value: 'pending' },
            { label: 'Decided', value: 'decided' },
          ]}
        />

        {error ? (
          <ErrorState message={error} onRetry={() => void dispatch(loadApprovals())} />
        ) : null}

        {loading ? (
          <View style={{ gap: spacing.sm }}>
            <Skeleton height={68} />
            <Skeleton height={68} />
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="checkmark-done-circle-outline"
            title={filter === 'pending' ? 'No pending approvals' : 'No decided approvals yet'}
            description={
              filter === 'pending'
                ? 'High-value agent actions requiring manager sign-off will appear here.'
                : 'Approved, rejected, and expired requests appear here.'
            }
          />
        ) : (
          <Card padded={false}>
            <View style={{ paddingHorizontal: spacing.lg }}>
              {filtered.map((item) => (
                <ListRow
                  key={item._id}
                  title={`${item.actionType} • Rs. ${(item.valuePaise / 100).toFixed(2)}`}
                  subtitle={item.reason || `Agent: ${item.agent ?? 'system'}`}
                  onPress={() =>
                    router.push(`/(manager)/approvals/${item._id}` as never)
                  }
                  right={
                    <View style={styles.right}>
                      <Badge
                        label={item.status}
                        tone={
                          item.status === 'approved'
                            ? 'success'
                            : item.status === 'pending'
                              ? 'accent'
                              : 'danger'
                        }
                      />
                      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </View>
                  }
                />
              ))}
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
