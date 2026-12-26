import { Tabs } from 'expo-router';
import React from 'react';
import { RoleGuard } from '@/components/RoleGuard';
import { AnimatedTabBar, TabBarConfigItem } from '@/components/ui';

export const STAFF_TABS: TabBarConfigItem[] = [
  { name: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { name: 'inventory', label: 'Inventory', icon: 'cube-outline', activeIcon: 'cube' },
  { name: 'orders', label: 'Orders', icon: 'receipt-outline', activeIcon: 'receipt' },
  { name: 'ask-agent', label: 'Ask Agent', icon: 'sparkles-outline', activeIcon: 'sparkles' },
  { name: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

export default function StaffLayout() {
  return (
    <RoleGuard allowedRole="staff">
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <AnimatedTabBar {...props} items={STAFF_TABS} />}
      >
        <Tabs.Screen name="home" />
        <Tabs.Screen name="inventory" />
        <Tabs.Screen name="orders" />
        <Tabs.Screen name="ask-agent" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </RoleGuard>
  );
}
