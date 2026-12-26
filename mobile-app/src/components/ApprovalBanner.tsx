/* eslint-disable react-hooks/immutability */
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable, AppText, IconButton } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { dismissApprovalBanner } from '@/store/approvalsSlice';
import { useTheme } from '@/theme/ThemeProvider';

export function ApprovalBanner() {
  const { colors, radii, spacing, shadows, motion, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const banner = useAppSelector((s) => s.approvals.bannerApproval);

  const translateY = useSharedValue(-120);

  useEffect(() => {
    if (banner && user?.role === 'manager') {
      translateY.value = reducedMotion ? 0 : withSpring(0, motion.spring);
    } else {
      translateY.value = reducedMotion ? -120 : withTiming(-120, { duration: motion.fast });
    }
  }, [banner, motion.fast, motion.spring, reducedMotion, translateY, user?.role]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!banner || user?.role !== 'manager') {
    return null;
  }

  const approvalId = banner._id || banner.id || '';

  return (
    <Animated.View
      style={[
        styles.wrap,
        animStyle,
        {
          top: insets.top + spacing.sm,
          left: spacing.lg,
          right: spacing.lg,
        },
      ]}
    >
      <AnimatedPressable
        onPress={() => {
          dispatch(dismissApprovalBanner());
          router.push(`/(manager)/approvals/${approvalId}` as never);
        }}
        accessibilityLabel="Open pending approval"
        style={[
          styles.banner,
          shadows.floating,
          {
            backgroundColor: colors.accentSoft,
            borderColor: colors.accent,
            borderRadius: radii.md,
            padding: spacing.md,
            gap: spacing.sm,
          },
        ]}
      >
        <Ionicons name="shield-checkmark-outline" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <AppText variant="label" style={{ color: colors.text }}>
            Approval Needed • Rs. {(banner.valuePaise / 100).toFixed(2)}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {banner.reason || banner.actionType}
          </AppText>
        </View>
        <IconButton
          accessibilityLabel="Dismiss approval banner"
          onPress={() => dispatch(dismissApprovalBanner())}
          icon={<Ionicons name="close" size={18} color={colors.textSecondary} />}
        />
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    zIndex: 950,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
  },
});
