import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
  TextField,
  useToast,
} from '@/components/ui';
import {
  CustomerProduct,
  fetchProductsRequest,
  placeOrderRequest,
} from '@/services/customerService';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError } from '@/types';

const CATEGORIES = [
  'All',
  'Staples & Grains',
  'Cooking Oils & Ghee',
  'Dairy & Eggs',
  'Spices & Condiments',
  'Beverages & Snacks',
  'Household & Personal Care',
];

export function ShopScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [products, setProducts] = useState<CustomerProduct[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProductsRequest({
      search,
      category: category === 'All' ? undefined : category,
    })
      .then((data) => {
        if (active) {
          setProducts(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const apiErr = err as NormalizedApiError;
          setError(apiErr.message || 'Failed to load products.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, category]);

  const addToCart = (id: string) => {
    setCart((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const cartEntries = Object.entries(cart).filter(([, qty]) => qty > 0);
  const cartTotalRupees = cartEntries.reduce((sum, [id, qty]) => {
    const prod = products.find((p) => p.id === id);
    return sum + (prod ? prod.priceRupees * qty : 0);
  }, 0);

  const handlePlaceOrder = async () => {
    if (cartEntries.length === 0) return;
    setPlacing(true);
    try {
      const order = await placeOrderRequest(
        cartEntries.map(([productId, quantity]) => ({ productId, quantity })),
      );
      setCart({});
      showToast({
        message: `Order ${order.orderNumber} placed (Rs. ${order.totalRupees.toFixed(2)})`,
        tone: 'success',
      });
      router.push('/(customer)/orders' as never);
    } catch (err) {
      const apiErr = err as NormalizedApiError;
      showToast({ message: apiErr.message || 'Failed to place order.', tone: 'error' });
    } finally {
      setPlacing(false);
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Grocery Shop</AppText>
          <AppText variant="body" tone="secondary">
            Browse fresh groceries and place test orders
          </AppText>
        </View>

        <TextField
          label="Search Products"
          placeholder="Search rice, oil, spices..."
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={[styles.chipsRow, { gap: spacing.xs }]}>
            {CATEGORIES.map((cat) => (
              <Chip
                key={cat}
                label={cat}
                selected={category === cat}
                onPress={() => setCategory(cat)}
              />
            ))}
          </View>
        </ScrollView>

        {cartEntries.length > 0 ? (
          <Card>
            <View style={styles.rowBetween}>
              <View>
                <AppText variant="heading">
                  Cart ({cartEntries.reduce((s, [, q]) => s + q, 0)} items)
                </AppText>
                <AppText variant="title" tone="primary">
                  Rs. {cartTotalRupees.toFixed(2)}
                </AppText>
              </View>
              <Button
                title="Place Order"
                fullWidth={false}
                loading={placing}
                onPress={() => void handlePlaceOrder()}
              />
            </View>
          </Card>
        ) : null}

        {error ? <ErrorState message={error} /> : null}

        {loading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={90} />
            <Skeleton height={90} />
          </View>
        ) : products.length === 0 ? (
          <EmptyState
            icon="bag-handle-outline"
            title="No products found"
            description="Try a different search term or category."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {products.map((p) => {
              const qty = cart[p.id] ?? 0;
              return (
                <Card key={p.id}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="heading">{p.name}</AppText>
                      <AppText variant="caption" tone="secondary">
                        {p.category}
                      </AppText>
                      <AppText variant="title" tone="primary" style={{ marginTop: 4 }}>
                        Rs. {p.priceRupees.toFixed(2)}
                      </AppText>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
                      {qty > 0 ? <Badge label={`In cart: ${qty}`} tone="primary" /> : null}
                      <Button
                        title="Add"
                        variant="secondary"
                        fullWidth={false}
                        onPress={() => addToCart(p.id)}
                      />
                    </View>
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
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
