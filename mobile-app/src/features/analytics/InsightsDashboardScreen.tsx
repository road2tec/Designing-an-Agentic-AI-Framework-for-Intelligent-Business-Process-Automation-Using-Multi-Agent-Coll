import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Card,
  ErrorState,
  ListRow,
  OfflineBanner,
  Screen,
  Skeleton,
} from '@/components/ui';
import {
  AnalyticsOverview,
  fetchAnalyticsOverviewRequest,
} from '@/services/managementService';
import { useTheme } from '@/theme/ThemeProvider';
import { NormalizedApiError } from '@/types';

const CACHE_KEY = 'retailmind_user_analytics_cache';

export function InsightsDashboardScreen({ title }: { title: string }) {
  const { spacing } = useTheme();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCached, setIsCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAnalyticsOverviewRequest()
      .then((overview) => {
        if (active) {
          setData(overview);
          setIsCached(false);
          setError(null);
          void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(overview));
        }
      })
      .catch(async (err: unknown) => {
        const apiErr = err as NormalizedApiError;
        const cachedRaw = await AsyncStorage.getItem(CACHE_KEY);
        if (active && cachedRaw) {
          setData(JSON.parse(cachedRaw) as AnalyticsOverview);
          setIsCached(true);
          setError(null);
        } else if (active) {
          setError(apiErr.message || 'Failed to load analytics.');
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
          <AppText variant="title">{title}</AppText>
          <AppText variant="body" tone="secondary">
            30-day revenue, expenses, and sales anomaly intelligence
          </AppText>
        </View>

        {isCached ? (
          <OfflineBanner message="Showing cached offline analytics data." />
        ) : null}

        {error ? <ErrorState message={error} /> : null}

        {loading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={110} />
            <Skeleton height={110} />
          </View>
        ) : data ? (
          <>
            <View style={[styles.kpiRow, { gap: spacing.md }]}>
              <Card style={{ flex: 1 }}>
                <AppText variant="caption" tone="secondary">
                  30d Revenue
                </AppText>
                <AppText variant="title" tone="primary" style={{ marginTop: 4 }}>
                  Rs. {data.totalRevenueRupees.toLocaleString('en-IN')}
                </AppText>
              </Card>
              <Card style={{ flex: 1 }}>
                <AppText variant="caption" tone="secondary">
                  30d Expenses
                </AppText>
                <AppText variant="title" style={{ marginTop: 4 }}>
                  Rs. {data.totalExpensesRupees.toLocaleString('en-IN')}
                </AppText>
              </Card>
            </View>

            <Card>
              <View style={styles.rowBetween}>
                <AppText variant="heading">Sales Anomaly Monitor</AppText>
                <Badge
                  label={
                    data.anomaly.isAnomaly
                      ? `Anomaly (z=${data.anomaly.zScore})`
                      : `Normal (z=${data.anomaly.zScore})`
                  }
                  tone={data.anomaly.isAnomaly ? 'danger' : 'success'}
                />
              </View>
              <AppText variant="body" tone="secondary" style={{ marginTop: spacing.xs }}>
                {data.anomaly.isAnomaly
                  ? 'Yesterday’s sales deviated significantly (> 2.5 std) from the 30-day baseline.'
                  : 'Sales are within normal 30-day operating range.'}
              </AppText>
            </Card>

            <Card>
              <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
                Top Categories (30d)
              </AppText>
              {data.topCategories.map((c) => (
                <ListRow
                  key={c.category}
                  title={c.category}
                  right={
                    <AppText variant="label" tone="primary">
                      Rs. {c.revenueRupees.toLocaleString('en-IN')}
                    </AppText>
                  }
                />
              ))}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
