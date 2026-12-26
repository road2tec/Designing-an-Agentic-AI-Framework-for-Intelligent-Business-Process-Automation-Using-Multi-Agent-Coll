import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  ListRow,
  Screen,
  SegmentedControl,
  TextField,
  useToast,
} from '@/components/ui';
import { ProfileFormValues, profileSchema } from '@/features/auth/validation';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { logoutUser, updateProfile } from '@/store/authSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { ThemePreference } from '@/types';
import { getRoleLabel } from '@/utils/roleRoutes';

export function ProfileScreen() {
  const { colors, spacing, preference, setPreference } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const { user, isSubmitting, errorMessage } = useAppSelector((s) => s.auth);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({ name: user.name, phone: user.phone });
    }
  }, [reset, user]);

  const onSave = async (values: ProfileFormValues) => {
    const result = await dispatch(
      updateProfile({ name: values.name.trim(), phone: values.phone.trim() }),
    );
    if (updateProfile.fulfilled.match(result)) {
      showToast({ message: 'Profile updated', tone: 'success' });
    }
  };

  const handleLogout = async () => {
    setConfirmLogout(false);
    await dispatch(logoutUser());
    router.replace('/(auth)/login');
  };

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={[styles.profileHeader, { gap: spacing.md }]}>
          <Avatar name={user?.name ?? 'User'} size={60} />
          <View style={styles.headerText}>
            <AppText variant="title" numberOfLines={1}>
              {user?.name ?? 'User'}
            </AppText>
            <AppText variant="body" tone="secondary" numberOfLines={1}>
              {user?.email ?? ''}
            </AppText>
          </View>
          {user ? <Badge label={getRoleLabel(user.role)} tone="primary" /> : null}
        </View>

        {errorMessage ? <ErrorState message={errorMessage} /> : null}

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.md }}>
            Account Details
          </AppText>
          <View style={{ gap: spacing.md }}>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField
                  label="Full Name"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField
                  label="Phone Number"
                  keyboardType="phone-pad"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.phone?.message}
                />
              )}
            />
            <Button
              title="Save Changes"
              onPress={handleSubmit(onSave)}
              loading={isSubmitting}
              disabled={!isDirty}
              testID="profile-save"
            />
          </View>
        </Card>

        <Card>
          <AppText variant="heading" style={{ marginBottom: spacing.sm }}>
            Appearance
          </AppText>
          <AppText variant="caption" tone="secondary" style={{ marginBottom: spacing.md }}>
            Choose how RetailMind AI looks on this device.
          </AppText>
          <SegmentedControl<ThemePreference>
            value={preference}
            onChange={(val) => void setPreference(val)}
            options={[
              { label: 'System', value: 'system' },
              { label: 'Light', value: 'light' },
              { label: 'Dark', value: 'dark' },
            ]}
          />
        </Card>

        <Card padded={false}>
          <View style={{ paddingHorizontal: spacing.lg }}>
            {__DEV__ ? (
              <>
                <ListRow
                  title="Component Gallery"
                  subtitle="Inspect all UI components and states (dev only)"
                  left={<Ionicons name="color-palette-outline" size={20} color={colors.primary} />}
                  right={<Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
                  onPress={() => router.push('/component-gallery')}
                />
                <Divider />
              </>
            ) : null}
            <ListRow
              title="App Version"
              subtitle={`RetailMind AI v${appVersion}`}
              left={<Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />}
            />
          </View>
        </Card>

        <Button
          title="Sign Out"
          variant="danger"
          onPress={() => setConfirmLogout(true)}
          testID="profile-logout"
        />
      </View>

      <ConfirmDialog
        visible={confirmLogout}
        title="Sign Out?"
        message="You will need to enter your password again to access your account."
        confirmLabel="Sign Out"
        destructive
        onConfirm={() => void handleLogout()}
        onCancel={() => setConfirmLogout(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
});
