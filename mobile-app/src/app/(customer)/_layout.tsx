import { Tabs } from 'expo-router';
import React from 'react';
import { RoleGuard } from '@/components/RoleGuard';
import { AnimatedTabBar, TabBarConfigItem } from '@/components/ui';

export const CUSTOMER_TABS: TabBarConfigItem[] = [
  { name: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { name: 'shop', label: 'Shop', icon: 'bag-handle-outline', activeIcon: 'bag-handle' },
  { name: 'orders', label: 'Orders', icon: 'receipt-outline', activeIcon: 'receipt' },
  { name: 'support', label: 'Support', icon: 'chatbubble-ellipses-outline', activeIcon: 'chatbubble-ellipses' },
  { name: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

export default function CustomerLayout() {
  return (
    <RoleGuard allowedRole="customer">
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <AnimatedTabBar {...props} items={CUSTOMER_TABS} />}
      >
        <Tabs.Screen name="home" />
        <Tabs.Screen name="shop" />
        <Tabs.Screen name="orders" />
        <Tabs.Screen name="support" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </RoleGuard>
  );
}
