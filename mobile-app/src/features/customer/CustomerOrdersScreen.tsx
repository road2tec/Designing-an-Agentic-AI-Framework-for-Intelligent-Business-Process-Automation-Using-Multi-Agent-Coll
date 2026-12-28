import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Screen,
  Skeleton,
  useToast,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { fetchOrdersRequest } from '@/services/orderService';
import { submitTask } from '@/store/tasksSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError, OrderRecord } from '@/types';

function makeRefundKey(orderNumber: string): string {
  return `refund-${orderNumber}-${Date.now()}`;
}

export function CustomerOrdersScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const submitting = useAppSelector((s) => s.tasks.submitting);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchOrdersRequest()
      .then((data) => {
        if (active) {
          setOrders(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setError(apiErr.message || 'Failed to load orders.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRefundWithAi = async (ord: OrderRecord) => {
    const res = await dispatch(
      submitTask({
        text: `Request return and refund for ${ord.orderNumber}`,
        idempotencyKey: makeRefundKey(ord.orderNumber),
      }),
    );
    if (submitTask.fulfilled.match(res)) {
      router.push('/(customer)/support' as never);
    } else {
      showToast({
        message: res.payload?.message || 'Unable to start return request.',
        tone: 'error',
      });
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">My Orders & Returns</AppText>
          <AppText variant="body" tone="secondary">
            Track deliveries and request returns
          </AppText>
        </View>

        {error ? <ErrorState message={error} /> : null}

        {loading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={100} />
            <Skeleton height={100} />
          </View>
        ) : orders.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No orders yet"
            description="Visit the Shop tab to place your first grocery order."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {orders.map((ord) => (
              <Card key={ord.id}>
                <View style={styles.rowBetween}>
                  <AppText variant="heading">{ord.orderNumber}</AppText>
                  <Badge
                    label={ord.status}
                    tone={ord.status === 'delivered' ? 'success' : 'primary'}
                  />
                </View>
                <AppText variant="title" tone="primary" style={{ marginTop: spacing.xs }}>
                  Rs. {ord.totalRupees.toFixed(2)}
                </AppText>
                <AppText variant="caption" tone="secondary" style={{ marginTop: 2 }}>
                  {ord.items.length} item(s) • {new Date(ord.createdAt).toLocaleDateString()}
                </AppText>
                {ord.shipment ? (
                  <AppText variant="caption" tone="muted" style={{ marginTop: 4 }}>
                    {ord.shipment.courier} • {ord.shipment.trackingNo} ({ord.shipment.status})
                  </AppText>
                ) : null}
                {ord.status === 'delivered' ? (
                  <Button
                    title="Request Return / Refund"
                    variant="secondary"
                    loading={submitting}
                    onPress={() => void handleRefundWithAi(ord)}
                    style={{ marginTop: spacing.md }}
                  />
                ) : null}
              </Card>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
