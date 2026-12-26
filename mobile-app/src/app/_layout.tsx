import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { ApprovalBanner } from '@/components/ApprovalBanner';
import { ToastProvider } from '@/components/ui';
import { useAppSelector } from '@/hooks';
import { registerSessionExpiredHandler } from '@/services/api';
import { connectSocket, disconnectSocket } from '@/services/socket';
import { store } from '@/store';
import { bootstrapSession, expireSession } from '@/store/authSlice';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { isDark } = useTheme();
  const authStatus = useAppSelector((s) => s.auth.status);

  useEffect(() => {
    if (authStatus === 'authenticated') {
      void connectSocket();
    } else if (authStatus === 'unauthenticated') {
      disconnectSocket();
    }
  }, [authStatus]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(staff)" />
        <Stack.Screen name="(manager)" />
        <Stack.Screen name="(customer)" />
        <Stack.Screen name="(owner)" />
        <Stack.Screen name="component-gallery" />
      </Stack>
      <ApprovalBanner />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      store.dispatch(expireSession());
    });
    void store.dispatch(bootstrapSession());
  }, []);

  useEffect(() => {
    if (fontsLoaded) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <ThemeProvider>
            <ToastProvider>
              <RootNavigator />
            </ToastProvider>
          </ThemeProvider>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
