import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Screen,
  SegmentedControl,
  Skeleton,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import {
  fetchInventoryRequest,
  fetchPurchaseOrdersRequest,
} from '@/services/inventoryService';
import { submitTask } from '@/store/tasksSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { InventoryItem, NormalizedApiError, PurchaseOrderRecord } from '@/types';

type InventoryTab = 'all' | 'low' | 'pos';

function makeRestockKey(sku: string): string {
  return `restock-${sku}-${Date.now()}`;
}

export function InventoryScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const submitting = useAppSelector((s) => s.tasks.submitting);

  const [tab, setTab] = useState<InventoryTab>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'pos') {
        const pos = await fetchPurchaseOrdersRequest();
        setPurchaseOrders(pos);
      } else {
        const inv = await fetchInventoryRequest({
          search,
          lowStockOnly: tab === 'low',
        });
        setItems(inv);
      }
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      setError(apiErr.message || 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [search, tab]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        if (tab === 'pos') {
          const pos = await fetchPurchaseOrdersRequest();
          if (active) {
            setPurchaseOrders(pos);
            setError(null);
          }
        } else {
          const inv = await fetchInventoryRequest({
            search,
            lowStockOnly: tab === 'low',
          });
          if (active) {
            setItems(inv);
            setError(null);
          }
        }
      } catch (err) {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setError(apiErr.message || 'Failed to load inventory.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [search, tab]);

  const handleRestockWithAi = async (item: InventoryItem) => {
    const res = await dispatch(
      submitTask({
        text: `Draft a purchase order for ${item.sku}`,
        idempotencyKey: makeRestockKey(item.sku),
      }),
    );
    if (submitTask.fulfilled.match(res)) {
      router.push('/(staff)/ask-agent' as never);
    } else {
      showToast({
        message: res.payload?.message || 'Unable to start restock task.',
        tone: 'error',
      });
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Inventory & Procurement</AppText>
          <AppText variant="body" tone="secondary">
            Live stock across Main Store and Warehouse
          </AppText>
        </View>

        <SegmentedControl<InventoryTab>
          value={tab}
          onChange={setTab}
          options={[
            { label: 'All Stock', value: 'all' },
            { label: 'Low Stock', value: 'low' },
            { label: 'Orders (PO)', value: 'pos' },
          ]}
        />

        {tab !== 'pos' ? (
          <TextField
            testID="inventory-search"
            label="Search SKU or Product"
            placeholder="e.g. GRN-001 or Basmati"
            value={search}
            onChangeText={setSearch}
          />
        ) : null}

        {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={100} />
            <Skeleton height={100} />
            <Skeleton height={100} />
          </View>
        ) : tab === 'pos' ? (
          purchaseOrders.length === 0 ? (
            <EmptyState
              icon="document-text-outline"
              title="No purchase orders yet"
              description="Draft a purchase order from Low Stock using Restock with AI."
            />
          ) : (
            <View style={{ gap: spacing.md }}>
              {purchaseOrders.map((po) => (
                <Card key={po.id}>
                  <View style={styles.rowBetween}>
                    <AppText variant="heading">
                      {po.supplier?.name ?? 'Supplier'}
                    </AppText>
                    <Badge
                      label={po.status}
                      tone={po.status === 'ordered' || po.status === 'approved' ? 'success' : 'accent'}
                    />
                  </View>
                  <AppText variant="title" tone="primary" style={{ marginTop: spacing.xs }}>
                    Rs. {po.totalRupees.toFixed(2)}
                  </AppText>
                  <AppText variant="caption" tone="secondary" style={{ marginTop: spacing.xs }}>
                    {po.items.length} line item(s) • {new Date(po.createdAt).toLocaleDateString()}
                  </AppText>
                </Card>
              ))}
            </View>
          )
        ) : items.length === 0 ? (
          <EmptyState
            icon="cube-outline"
            title="No matching inventory"
            description="Try clearing your search or switching tabs."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {items.map((item) => (
              <Card key={item.productId}>
                <View style={[styles.rowBetween, { marginBottom: spacing.xs }]}>
                  <View style={{ flex: 1 }}>
                    <AppText variant="heading">{item.name}</AppText>
                    <AppText variant="caption" tone="secondary">
                      {item.sku} • {item.category} • Rs. {item.priceRupees.toFixed(2)}
                    </AppText>
                  </View>
                  <Badge
                    label={item.lowStock ? 'Low Stock' : 'In Stock'}
                    tone={item.lowStock ? 'accent' : 'success'}
                  />
                </View>

                <View style={[styles.rowBetween, { marginVertical: spacing.xs }]}>
                  <AppText variant="body">
                    Total: {item.totalStock} units (ROP: {item.reorderPoint})
                  </AppText>
                </View>

                <AppText variant="caption" tone="muted" style={{ marginBottom: spacing.sm }}>
                  {item.stockByLocation
                    .map((loc) => `${loc.locationName}: ${loc.quantity}`)
                    .join(' • ') || 'No location stock'}
                </AppText>

                {item.lowStock ? (
                  <Button
                    title="Restock with AI"
                    variant="secondary"
                    loading={submitting}
                    onPress={() => void handleRestockWithAi(item)}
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
