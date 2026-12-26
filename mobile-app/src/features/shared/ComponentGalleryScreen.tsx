import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import {
  AppText,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  OfflineBanner,
  PasswordField,
  Screen,
  SegmentedControl,
  Skeleton,
  TextField,
  useToast,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export function ComponentGalleryScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();

  const [segValue, setSegValue] = useState<'a' | 'b'>('a');
  const [chipSelected, setChipSelected] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [textVal, setTextVal] = useState('');

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg, paddingBottom: spacing['2xl'] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <IconButton
            accessibilityLabel="Back"
            icon={<Ionicons name="arrow-back" size={22} color={colors.text} />}
            onPress={() => router.back()}
          />
          <AppText variant="title">Component Gallery</AppText>
        </View>

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Buttons
          </AppText>
          <View style={{ gap: spacing.sm }}>
            <Button title="Primary Button" onPress={() => showToast({ message: 'Primary pressed', tone: 'info' })} />
            <Button title="Secondary Button" variant="secondary" onPress={() => {}} />
            <Button title="Ghost Button" variant="ghost" onPress={() => {}} />
            <Button title="Danger Button" variant="danger" onPress={() => setDialogOpen(true)} />
            <Button title="Loading" loading onPress={() => {}} />
            <Button title="Disabled" disabled onPress={() => {}} />
          </View>
        </Card>

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Inputs
          </AppText>
          <View style={{ gap: spacing.md }}>
            <TextField
              label="Standard Input"
              placeholder="Type something..."
              value={textVal}
              onChangeText={setTextVal}
              helperText="Helper text appears below"
            />
            <TextField
              label="Error Input"
              value="bad"
              error="Validation error message"
            />
            <PasswordField label="Password Field" value="Secret123" />
          </View>
        </Card>

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Badges, Chips & Avatars
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
            <Avatar name="Aarav Sharma" />
            <Badge label="Owner" tone="primary" />
            <Badge label="Pending" tone="accent" />
            <Badge label="Procurement" tone="procurement" />
            <Badge label="Fulfilment" tone="fulfilment" />
            <Badge label="Customer" tone="customer" />
            <Badge label="Insight" tone="insight" />
            <Chip
              label="Selectable Chip"
              selected={chipSelected}
              onPress={() => setChipSelected((v) => !v)}
            />
          </View>
        </Card>

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Segmented Control & List Rows
          </AppText>
          <SegmentedControl
            value={segValue}
            onChange={setSegValue}
            options={[
              { label: 'Option A', value: 'a' },
              { label: 'Option B', value: 'b' },
            ]}
          />
          <Divider style={{ marginVertical: spacing.md }} />
          <ListRow
            title="Open Bottom Sheet"
            subtitle="Drag down to dismiss"
            right={<Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
            onPress={() => setSheetOpen(true)}
          />
          <ListRow
            title="Trigger Success Toast"
            subtitle="Swipe up to dismiss"
            onPress={() => showToast({ message: 'Saved successfully!', tone: 'success' })}
          />
        </Card>

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Loading, Error & Offline States
          </AppText>
          <View style={{ gap: spacing.md }}>
            <Skeleton height={18} width="80%" />
            <Skeleton height={18} width="55%" />
            <OfflineBanner onRetry={() => showToast({ message: 'Retrying...', tone: 'warning' })} />
            <ErrorState message="Sample error state message." onRetry={() => {}} />
            <EmptyState
              title="No items yet"
              description="Empty states clearly guide the user."
            />
          </View>
        </Card>
      </View>

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Bottom Sheet">
        <AppText variant="body" tone="secondary" style={{ marginBottom: spacing.lg }}>
          Drag this sheet downward or tap the backdrop to close.
        </AppText>
        <Button title="Close Sheet" onPress={() => setSheetOpen(false)} />
      </BottomSheet>

      <ConfirmDialog
        visible={dialogOpen}
        title="Confirm Action"
        message="This is a reusable confirmation dialog."
        destructive
        confirmLabel="Proceed"
        onConfirm={() => setDialogOpen(false)}
        onCancel={() => setDialogOpen(false)}
      />
    </Screen>
  );
}
