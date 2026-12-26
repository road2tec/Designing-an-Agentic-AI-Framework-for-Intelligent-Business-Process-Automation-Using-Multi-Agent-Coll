import { Redirect } from 'expo-router';
import React from 'react';
import { useAppSelector } from '@/hooks';
import { UserRole } from '@/types';
import { getHomeRouteForRole } from '@/utils/roleRoutes';

export function RoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { status, user } = useAppSelector((s) => s.auth);

  if (status !== 'authenticated' || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role !== allowedRole) {
    return <Redirect href={getHomeRouteForRole(user.role) as never} />;
  }

  return <>{children}</>;
}
