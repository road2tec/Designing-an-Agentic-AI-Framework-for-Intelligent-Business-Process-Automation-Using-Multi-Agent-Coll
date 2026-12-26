import { Tabs } from 'expo-router';
import React from 'react';
import { RoleGuard } from '@/components/RoleGuard';
import { AnimatedTabBar, TabBarConfigItem } from '@/components/ui';

export const OWNER_TABS: TabBarConfigItem[] = [
  { name: 'insights', label: 'Insights', icon: 'analytics-outline', activeIcon: 'analytics' },
  { name: 'agents', label: 'Agents', icon: 'git-network-outline', activeIcon: 'git-network' },
  { name: 'users', label: 'Users', icon: 'people-outline', activeIcon: 'people' },
  { name: 'policies', label: 'Policies', icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark' },
  { name: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

export default function OwnerLayout() {
  return (
    <RoleGuard allowedRole="owner">
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <AnimatedTabBar {...props} items={OWNER_TABS} />}
      >
        <Tabs.Screen name="insights" />
        <Tabs.Screen name="agents" />
        <Tabs.Screen name="users" />
        <Tabs.Screen name="policies" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </RoleGuard>
  );
}
