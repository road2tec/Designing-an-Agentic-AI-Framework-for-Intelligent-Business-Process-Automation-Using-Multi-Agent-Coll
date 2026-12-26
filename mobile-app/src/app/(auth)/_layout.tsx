import { Redirect, Stack } from 'expo-router';
import React from 'react';
import { useAppSelector } from '@/hooks';
import { getHomeRouteForRole } from '@/utils/roleRoutes';

export default function AuthLayout() {
  const { status, user } = useAppSelector((s) => s.auth);

  if (status === 'authenticated' && user) {
    return <Redirect href={getHomeRouteForRole(user.role) as never} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
