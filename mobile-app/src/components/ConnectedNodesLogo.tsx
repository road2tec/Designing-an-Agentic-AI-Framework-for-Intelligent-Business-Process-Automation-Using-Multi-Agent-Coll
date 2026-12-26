import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

export function ConnectedNodesLogo({ size = 88 }: { size?: number }) {
  const { colors, reducedMotion } = useTheme();
  const scale = useSharedValue(reducedMotion ? 1 : 0.85);
  const opacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withTiming(1, { duration: 300 });
    scale.value = withSpring(1, { damping: 14, stiffness: 180 });
  }, [opacity, reducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle} accessibilityLabel="RetailMind AI Logo">
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {/* Connections between center orchestrator and 4 agent nodes */}
          <Line x1="50" y1="50" x2="22" y2="24" stroke={colors.primary} strokeWidth="3" strokeOpacity="0.45" />
          <Line x1="50" y1="50" x2="78" y2="24" stroke={colors.primary} strokeWidth="3" strokeOpacity="0.45" />
          <Line x1="50" y1="50" x2="22" y2="76" stroke={colors.primary} strokeWidth="3" strokeOpacity="0.45" />
          <Line x1="50" y1="50" x2="78" y2="76" stroke={colors.primary} strokeWidth="3" strokeOpacity="0.45" />

          {/* 4 Agent nodes */}
          <Circle cx="22" cy="24" r="10" fill={colors.agents.procurement} />
          <Circle cx="78" cy="24" r="10" fill={colors.agents.fulfilment} />
          <Circle cx="22" cy="76" r="10" fill={colors.agents.customer} />
          <Circle cx="78" cy="76" r="10" fill={colors.agents.insight} />

          {/* Center Orchestrator node */}
          <Circle cx="50" cy="50" r="15" fill={colors.primary} stroke={colors.surface} strokeWidth="3" />
        </Svg>
      </View>
    </Animated.View>
  );
}
