import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { RoleGuard } from '@/components/RoleGuard';
import { AnimatedTabBar, TabBarConfigItem } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { loadApprovals } from '@/store/approvalsSlice';

export const MANAGER_TABS: TabBarConfigItem[] = [
  { name: 'dashboard', label: 'Dashboard', icon: 'grid-outline', activeIcon: 'grid' },
  { name: 'approvals', label: 'Approvals', icon: 'checkmark-done-circle-outline', activeIcon: 'checkmark-done-circle' },
  { name: 'agents', label: 'Agents', icon: 'git-network-outline', activeIcon: 'git-network' },
  { name: 'audit', label: 'Audit', icon: 'document-text-outline', activeIcon: 'document-text' },
  { name: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

export default function ManagerLayout() {
  const dispatch = useAppDispatch();
  const pendingCount = useAppSelector((s) => s.approvals.pendingCount);

  useEffect(() => {
    void dispatch(loadApprovals());
  }, [dispatch]);

  const tabsWithBadge = MANAGER_TABS.map((t) =>
    t.name === 'approvals' ? { ...t, badgeCount: pendingCount } : t,
  );

  return (
    <RoleGuard allowedRole="manager">
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <AnimatedTabBar {...props} items={tabsWithBadge} />}
      >
        <Tabs.Screen name="dashboard" />
        <Tabs.Screen name="approvals" />
        <Tabs.Screen name="agents" />
        <Tabs.Screen name="audit" />
        <Tabs.Screen name="profile" />
        <Tabs.Screen name="ask-agent" options={{ href: null }} />
      </Tabs>
    </RoleGuard>
  );
}
