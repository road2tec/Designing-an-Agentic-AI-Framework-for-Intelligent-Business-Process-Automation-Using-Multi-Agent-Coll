import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Button,
  Card,
  ErrorState,
  PasswordField,
  Screen,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { clearAuthError, registerCustomer } from '@/store/authSlice';
import { useTheme } from '@/theme/ThemeProvider';
import {
  getPasswordRuleChecks,
  RegisterFormValues,
  registerSchema,
} from './validation';

export function RegisterScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const { isSubmitting, errorMessage } = useAppSelector((s) => s.auth);
  const [shakeKey, setShakeKey] = useState(0);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordVal = watch('password');
  const checks = getPasswordRuleChecks(passwordVal);

  const onSubmit = async (values: RegisterFormValues) => {
    dispatch(clearAuthError());
    const result = await dispatch(
      registerCustomer({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
      }),
    );

    if (registerCustomer.fulfilled.match(result)) {
      showToast({
        message: 'Account created! Please sign in with your password.',
        tone: 'success',
      });
      router.replace('/(auth)/login');
    } else {
      setShakeKey((k) => k + 1);
    }
  };

  const onInvalid = () => {
    setShakeKey((k) => k + 1);
  };

  return (
    <Screen scroll>
      <View style={[styles.container, { gap: spacing.lg }]}>
        <View style={{ gap: spacing.xs }}>
          <Badge label="Customer Account" tone="primary" />
          <AppText variant="title">Create your account</AppText>
          <AppText variant="body" tone="secondary">
            Public registration always creates a customer account. Staff and manager
            accounts are created by the store owner.
          </AppText>
        </View>

        {errorMessage ? (
          <ErrorState title="Registration Failed" message={errorMessage} />
        ) : null}

        <View style={{ gap: spacing.md }}>
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                testID="register-name"
                label="Full Name"
                placeholder="Ananya Iyer"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.name?.message}
                shakeKey={shakeKey}
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                testID="register-email"
                label="Email"
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
                shakeKey={shakeKey}
              />
            )}
          />

          <Controller
            control={control}
            name="phone"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                testID="register-phone"
                label="Phone Number"
                placeholder="+91-9810012345"
                keyboardType="phone-pad"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.phone?.message}
                shakeKey={shakeKey}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <PasswordField
                testID="register-password"
                label="Password"
                placeholder="At least 8 characters"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
                shakeKey={shakeKey}
              />
            )}
          />

          <Card elevated={false} style={{ backgroundColor: colors.surfaceMuted }}>
            <View style={{ gap: spacing.xs }}>
              <RuleRow met={checks.minLength} label="At least 8 characters" />
              <RuleRow met={checks.hasLetter} label="Contains a letter (A-Z)" />
              <RuleRow met={checks.hasNumber} label="Contains a number (0-9)" />
              <RuleRow met={checks.withinMaxBytes} label="Maximum 72 bytes" />
            </View>
          </Card>

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <PasswordField
                testID="register-confirm-password"
                label="Confirm Password"
                placeholder="Re-enter your password"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.confirmPassword?.message}
                shakeKey={shakeKey}
              />
            )}
          />
        </View>

        <Button
          testID="register-submit"
          title="Create Customer Account"
          loading={isSubmitting}
          onPress={handleSubmit(onSubmit, onInvalid)}
        />

        <Button
          title="Back to Sign In"
          variant="ghost"
          onPress={() => router.back()}
        />
      </View>
    </Screen>
  );
}

function RuleRow({ met, label }: { met: boolean; label: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.ruleRow, { gap: spacing.xs }]}>
      <Ionicons
        name={met ? 'checkmark-circle' : 'ellipse-outline'}
        size={16}
        color={met ? colors.success : colors.textMuted}
      />
      <AppText variant="caption" tone={met ? 'success' : 'muted'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
