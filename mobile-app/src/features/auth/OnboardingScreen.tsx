import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { AppText, Button, Screen } from '@/components/ui';
import { setOnboardingSeen } from '@/services/storage';
import { useTheme } from '@/theme/ThemeProvider';

interface Slide {
  id: string;
  title: string;
  subtitle: string;
}

const SLIDES: Slide[] = [
  {
    id: '1',
    title: 'One team of AI agents',
    subtitle: 'Stock, orders, support and insights working together for your store.',
  },
  {
    id: '2',
    title: 'You stay in control',
    subtitle: 'Risky actions like large refunds or purchase orders need manager approval.',
  },
  {
    id: '3',
    title: 'See work happen live',
    subtitle: 'Follow each task step by step with complete transparency and audit logs.',
  },
];

export function OnboardingScreen() {
  const { colors, spacing, radii } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Slide>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const finishOnboarding = async () => {
    await setOnboardingSeen(true);
    router.replace('/(auth)/login');
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      void finishOnboarding();
    }
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    setActiveIndex(idx);
  };

  const renderIllustration = (id: string) => {
    if (id === '1') {
      return (
        <Svg width={200} height={180} viewBox="0 0 200 180">
          <Circle cx="100" cy="90" r="70" fill={colors.primarySoft} />
          <Line x1="100" y1="90" x2="55" y2="55" stroke={colors.primary} strokeWidth="3" />
          <Line x1="100" y1="90" x2="145" y2="55" stroke={colors.primary} strokeWidth="3" />
          <Line x1="100" y1="90" x2="55" y2="125" stroke={colors.primary} strokeWidth="3" />
          <Line x1="100" y1="90" x2="145" y2="125" stroke={colors.primary} strokeWidth="3" />
          <Circle cx="55" cy="55" r="14" fill={colors.agents.procurement} />
          <Circle cx="145" cy="55" r="14" fill={colors.agents.fulfilment} />
          <Circle cx="55" cy="125" r="14" fill={colors.agents.customer} />
          <Circle cx="145" cy="125" r="14" fill={colors.agents.insight} />
          <Circle cx="100" cy="90" r="20" fill={colors.primary} />
        </Svg>
      );
    }
    if (id === '2') {
      return (
        <Svg width={200} height={180} viewBox="0 0 200 180">
          <Circle cx="100" cy="90" r="70" fill={colors.accentSoft} />
          <Path
            d="M100 38 L142 56 V92 C142 118 122 136 100 144 C78 136 58 118 58 92 V56 Z"
            fill={colors.surface}
            stroke={colors.primary}
            strokeWidth="4"
          />
          <Path
            d="M84 92 L96 104 L118 80"
            stroke={colors.primary}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      );
    }
    return (
      <Svg width={200} height={180} viewBox="0 0 200 180">
        <Circle cx="100" cy="90" r="70" fill={colors.primarySoft} />
        <Rect x="44" y="54" width="112" height="20" rx="10" fill={colors.primary} />
        <Rect x="44" y="84" width="88" height="20" rx="10" fill={colors.agents.fulfilment} />
        <Rect x="44" y="114" width="64" height="20" rx="10" fill={colors.accent} />
      </Svg>
    );
  };

  return (
    <Screen padded={false}>
      <View style={[styles.topBar, { paddingHorizontal: spacing.lg, paddingTop: spacing.sm }]}>
        <Button
          title="Skip"
          variant="ghost"
          fullWidth={false}
          onPress={() => void finishOnboarding()}
          testID="onboarding-skip"
        />
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width, paddingHorizontal: spacing.xl, gap: spacing.lg }]}>
            {renderIllustration(item.id)}
            <AppText variant="display" align="center">
              {item.title}
            </AppText>
            <AppText variant="body" tone="secondary" align="center">
              {item.subtitle}
            </AppText>
          </View>
        )}
      />

      <View style={[styles.footer, { padding: spacing.xl, gap: spacing.lg }]}>
        <View style={[styles.dots, { gap: spacing.sm }]}>
          {SLIDES.map((s, idx) => {
            const active = idx === activeIndex;
            return (
              <View
                key={s.id}
                style={{
                  width: active ? 24 : 8,
                  height: 8,
                  borderRadius: radii.pill,
                  backgroundColor: active ? colors.primary : colors.border,
                }}
              />
            );
          })}
        </View>

        <Button
          title={activeIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          onPress={handleNext}
          testID="onboarding-next"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    width: '100%',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
