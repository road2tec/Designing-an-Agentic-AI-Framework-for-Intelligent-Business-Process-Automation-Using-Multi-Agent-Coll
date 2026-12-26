import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export type TabIconName = keyof typeof Ionicons.glyphMap;

export interface TabBarConfigItem {
  name: string;
  label: string;
  icon: TabIconName;
  activeIcon: TabIconName;
  badgeCount?: number;
}

interface AnimatedTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  emitter: {
    emit: (options: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented?: boolean };
  };
  navigateToTab: (routeKey: string) => void;
  items: TabBarConfigItem[];
}

export function AnimatedTabBar({ state, emitter, navigateToTab, items }: AnimatedTabBarProps) {
  const { colors, radii, spacing, motion, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);

  const visibleRoutes = state.routes.filter((r) =>
    items.some((item) => item.name === r.name),
  );
  const count = Math.max(1, visibleRoutes.length);
  const tabWidth = barWidth > 0 ? barWidth / count : 0;

  const activeVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.key === state.routes[state.index]?.key),
  );

  const indicatorX = useSharedValue(0);

  useEffect(() => {
    const target = activeVisibleIndex * tabWidth;
    if (reducedMotion) {
      indicatorX.value = target;
    } else {
      indicatorX.value = withSpring(target, motion.spring);
    }
  }, [activeVisibleIndex, indicatorX, motion.spring, reducedMotion, tabWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, spacing.xs),
        },
      ]}
    >
      {tabWidth > 0 && (
        <Animated.View
          style={[
            styles.indicatorWrap,
            indicatorStyle,
            { width: tabWidth },
          ]}
        >
          <View
            style={[
              styles.indicatorPill,
              { backgroundColor: colors.primary, borderRadius: radii.pill },
            ]}
          />
        </Animated.View>
      )}

      {visibleRoutes.map((route) => {
        const config = items.find((i) => i.name === route.name)!;
        const isFocused = state.routes[state.index]?.key === route.key;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            void Haptics.selectionAsync();
            navigateToTab(route.key);
          }
        };

        return (
          <TabItemButton
            key={route.key}
            label={config.label}
            icon={isFocused ? config.activeIcon : config.icon}
            focused={isFocused}
            badgeCount={config.badgeCount}
            onPress={onPress}
          />
        );
      })}
    </View>
  );
}

function TabItemButton({
  label,
  icon,
  focused,
  badgeCount,
  onPress,
}: {
  label: string;
  icon: TabIconName;
  focused: boolean;
  badgeCount?: number;
  onPress: () => void;
}) {
  const { colors, motion, reducedMotion } = useTheme();
  const scale = useSharedValue(focused ? 1.08 : 1);

  useEffect(() => {
    scale.value = reducedMotion
      ? 1
      : withSpring(focused ? 1.08 : 1, motion.spring);
  }, [focused, motion.spring, reducedMotion, scale]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.tabButton}
    >
      <Animated.View style={iconStyle}>
        <Ionicons
          name={icon}
          size={22}
          color={focused ? colors.primary : colors.textMuted}
        />
        {badgeCount && badgeCount > 0 ? (
          <View
            style={[
              styles.badgeDot,
              { backgroundColor: colors.accent },
            ]}
          >
            <AppText
              variant="caption"
              style={{ color: colors.onAccent, fontSize: 10, lineHeight: 12, fontWeight: '700' }}
            >
              {badgeCount > 99 ? '99+' : badgeCount}
            </AppText>
          </View>
        ) : null}
      </Animated.View>
      <AppText
        variant="caption"
        numberOfLines={1}
        style={{
          color: focused ? colors.primary : colors.textMuted,
          fontWeight: focused ? '600' : '400',
          marginTop: 2,
        }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 6,
    position: 'relative',
  },
  indicatorWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
  },
  indicatorPill: {
    width: 32,
    height: 3,
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
