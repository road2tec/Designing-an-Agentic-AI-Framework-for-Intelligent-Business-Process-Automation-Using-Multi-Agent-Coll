import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ConnectedNodesLogo } from '@/components/ConnectedNodesLogo';
import { ConnectionScreen } from '@/components/ConnectionScreen';
import { AppText, Screen } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { getOnboardingSeen } from '@/services/storage';
import { bootstrapSession } from '@/store/authSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { getHomeRouteForRole } from '@/utils/roleRoutes';

export default function IndexSplashScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { status, user, connectionError } = useAppSelector((s) => s.auth);
  const [minDelayDone, setMinDelayDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, 900);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!minDelayDone) return;
    if (status === 'idle' || status === 'checking' || status === 'connection_error') {
      return;
    }

    if (status === 'authenticated' && user) {
      router.replace(getHomeRouteForRole(user.role) as never);
      return;
    }

    if (status === 'unauthenticated') {
      void getOnboardingSeen().then((seen) => {
        router.replace(seen ? '/(auth)/login' : '/(auth)/onboarding');
      });
    }
  }, [minDelayDone, router, status, user]);

  if (status === 'connection_error') {
    return (
      <ConnectionScreen
        message={connectionError}
        retrying={false}
        onRetry={() => void dispatch(bootstrapSession())}
      />
    );
  }

  return (
    <Screen padded={false} contentContainerStyle={styles.center}>
      <View style={[styles.logoWrap, { gap: spacing.md }]}>
        <ConnectedNodesLogo size={96} />
        <AppText variant="display">RetailMind AI</AppText>
        <AppText variant="body" tone="secondary">
          Intelligent Retail Operations
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    alignItems: 'center',
  },
});
