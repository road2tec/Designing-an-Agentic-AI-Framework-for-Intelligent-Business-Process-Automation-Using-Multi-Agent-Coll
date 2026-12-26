/* eslint-disable react-hooks/immutability -- Reanimated SharedValue.value is mutated on the UI thread */
import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function BottomSheet({ visible, onClose, title, children }: BottomSheetProps) {
  const { colors, radii, spacing, motion, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(400);

  useEffect(() => {
    if (visible) {
      translateY.value = reducedMotion ? 0 : withSpring(0, motion.spring);
    } else {
      translateY.value = 400;
    }
  }, [motion.spring, reducedMotion, translateY, visible]);

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = e.translationY;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 600) {
        translateY.value = withTiming(500, { duration: motion.fast }, (finished) => {
          if (finished) {
            runOnJS(onClose)();
          }
        });
      } else {
        translateY.value = withSpring(0, motion.spring);
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <Pressable
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        >
          <GestureDetector gesture={panGesture}>
            <Animated.View
              onStartShouldSetResponder={() => true}
              style={[
                styles.sheet,
                sheetStyle,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderTopLeftRadius: radii.lg,
                  borderTopRightRadius: radii.lg,
                  paddingHorizontal: spacing.lg,
                  paddingTop: spacing.md,
                  paddingBottom: Math.max(insets.bottom, spacing.lg),
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.handle,
                  { backgroundColor: colors.border, borderRadius: radii.pill },
                ]}
              />
              {title ? (
                <AppText
                  variant="title"
                  style={{ marginTop: spacing.sm, marginBottom: spacing.md }}
                >
                  {title}
                </AppText>
              ) : null}
              {children}
            </Animated.View>
          </GestureDetector>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopWidth: 1,
    maxHeight: '85%',
  },
  handle: {
    width: 40,
    height: 4,
    alignSelf: 'center',
    marginBottom: 4,
  },
});
