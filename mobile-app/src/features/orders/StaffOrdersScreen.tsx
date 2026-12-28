import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  SegmentedControl,
  Skeleton,
  useToast,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { fetchOrdersRequest } from '@/services/orderService';
import { submitTask } from '@/store/tasksSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError, OrderRecord } from '@/types';

type OrderFilter = 'all' | 'pending' | 'shipped' | 'delivered';

function makeFulfilKey(orderNumber: string): string {
  return `fulfil-${orderNumber}-${Date.now()}`;
}

export function StaffOrdersScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const submitting = useAppSelector((s) => s.tasks.submitting);

  const [filter, setFilter] = useState<OrderFilter>('all');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    let active = true;
    fetchOrdersRequest(filter)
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
  }, [filter]);

  const handleFulfilWithAi = async (order: OrderRecord) => {
    const res = await dispatch(
      submitTask({
        text: `Assign location and book shipment for ${order.orderNumber}`,
        idempotencyKey: makeFulfilKey(order.orderNumber),
      }),
    );
    if (submitTask.fulfilled.match(res)) {
      router.push('/(staff)/ask-agent' as never);
    } else {
      showToast({
        message: res.payload?.message || 'Unable to start fulfilment task.',
        tone: 'error',
      });
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Orders & Fulfilment</AppText>
          <AppText variant="body" tone="secondary">
            Assign store locations and book courier shipments
          </AppText>
        </View>

        <SegmentedControl<OrderFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { label: 'All', value: 'all' },
            { label: 'Pending', value: 'pending' },
            { label: 'Shipped', value: 'shipped' },
            { label: 'Delivered', value: 'delivered' },
          ]}
        />

        {error ? <ErrorState message={error} /> : null}

        {loading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={100} />
            <Skeleton height={100} />
          </View>
        ) : orders.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No orders found"
            description="Try switching the status filter above."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {orders.map((ord) => (
              <Card key={ord.id}>
                <View style={[styles.rowBetween, { marginBottom: spacing.xs }]}>
                  <AppText variant="heading">{ord.orderNumber}</AppText>
                  <Badge
                    label={ord.status}
                    tone={
                      ord.status === 'delivered'
                        ? 'success'
                        : ord.status === 'cancelled'
                          ? 'danger'
                          : ord.status === 'pending'
                            ? 'accent'
                            : 'primary'
                    }
                  />
                </View>

                <AppText variant="title" tone="primary">
                  Rs. {ord.totalRupees.toFixed(2)}
                </AppText>
                <AppText variant="caption" tone="secondary" style={{ marginTop: 2 }}>
                  {ord.items.length} item(s) • {ord.channel.toUpperCase()} •{' '}
                  {new Date(ord.createdAt).toLocaleDateString()}
                </AppText>

                {ord.shipment ? (
                  <AppText variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>
                    {ord.shipment.courier} • {ord.shipment.trackingNo}
                  </AppText>
                ) : null}

                <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.md }]}>
                  {ord.status === 'pending' || ord.status === 'confirmed' || ord.status === 'packed' ? (
                    <Button
                      title="Fulfil with AI"
                      variant="secondary"
                      loading={submitting}
                      onPress={() => void handleFulfilWithAi(ord)}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                  {ord.shipment ? (
                    <Button
                      title="Track"
                      variant="ghost"
                      fullWidth={false}
                      onPress={() => setSelectedOrder(ord)}
                    />
                  ) : null}
                </View>
              </Card>
            ))}
          </View>
        )}
      </View>

      <BottomSheet
        visible={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Shipment • ${selectedOrder.orderNumber}` : 'Shipment'}
      >
        {selectedOrder?.shipment ? (
          <View style={{ gap: spacing.xs }}>
            <ListRow title="Courier" subtitle={selectedOrder.shipment.courier} />
            <ListRow title="Tracking No" subtitle={selectedOrder.shipment.trackingNo} />
            <ListRow title="Status" subtitle={selectedOrder.shipment.status} />
            <ListRow
              title="ETA"
              subtitle={new Date(selectedOrder.shipment.eta).toLocaleDateString()}
            />
          </View>
        ) : null}
      </BottomSheet>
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
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
