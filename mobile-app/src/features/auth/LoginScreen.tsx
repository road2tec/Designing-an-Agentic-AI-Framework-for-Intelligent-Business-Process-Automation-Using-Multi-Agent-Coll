import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ConnectedNodesLogo } from '@/components/ConnectedNodesLogo';
import {
  AppText,
  Button,
  Card,
  Chip,
  ErrorState,
  PasswordField,
  Screen,
  TextField,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { clearAuthError, loginUser, setPrefilledEmail } from '@/store/authSlice';
import { useTheme } from '@/theme/ThemeProvider';
import { getApiUrlStatus } from '@/utils/envCheck';
import { getHomeRouteForRole } from '@/utils/roleRoutes';
import { LoginFormValues, loginSchema } from './validation';

const DEMO_EMAILS = [
  { label: 'Owner', email: 'owner@retailmind.test' },
  { label: 'Manager', email: 'manager@retailmind.test' },
  { label: 'Staff', email: 'staff@retailmind.test' },
  { label: 'Customer', email: 'customer@retailmind.test' },
];

export function LoginScreen() {
  const { spacing, colors } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isSubmitting, errorMessage, sessionExpiredMessage, prefilledEmail } =
    useAppSelector((s) => s.auth);
  const [shakeKey, setShakeKey] = useState(0);

  const apiStatus = getApiUrlStatus();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: prefilledEmail ?? '',
      password: '',
    },
  });

  useEffect(() => {
    if (prefilledEmail) {
      setValue('email', prefilledEmail);
    }
  }, [prefilledEmail, setValue]);

  const onSubmit = async (values: LoginFormValues) => {
    dispatch(clearAuthError());
    const result = await dispatch(
      loginUser({ email: values.email.trim(), password: values.password }),
    );
    if (loginUser.fulfilled.match(result)) {
      dispatch(setPrefilledEmail(null));
      router.replace(getHomeRouteForRole(result.payload.role) as never);
    } else {
      setShakeKey((k) => k + 1);
    }
  };

  const onInvalid = () => {
    setShakeKey((k) => k + 1);
  };

  return (
    <Screen scroll contentContainerStyle={styles.scrollCenter}>
      <View style={[styles.container, { gap: spacing.lg }]}>
        <View style={[styles.header, { gap: spacing.sm }]}>
          <ConnectedNodesLogo size={72} />
          <AppText variant="display" align="center">
            RetailMind AI
          </AppText>
          <AppText variant="body" tone="secondary" align="center">
            Sign in to manage store operations
          </AppText>
        </View>

        {!apiStatus.isValid && apiStatus.message ? (
          <Card style={{ backgroundColor: colors.accentSoft, borderColor: colors.accent }}>
            <AppText variant="label" style={{ color: colors.text }}>
              API Setup Required
            </AppText>
            <AppText variant="caption" style={{ color: colors.text, marginTop: 4 }}>
              {apiStatus.message}
            </AppText>
          </Card>
        ) : null}

        {sessionExpiredMessage ? (
          <ErrorState title="Session Expired" message={sessionExpiredMessage} />
        ) : null}

        {errorMessage ? (
          <ErrorState title="Sign-in Failed" message={errorMessage} />
        ) : null}

        <View style={{ gap: spacing.md }}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                testID="login-email"
                label="Email"
                placeholder="you@retailmind.test"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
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
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <PasswordField
                testID="login-password"
                label="Password"
                placeholder="Enter your password"
                autoComplete="password"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
                shakeKey={shakeKey}
              />
            )}
          />
        </View>

        {__DEV__ ? (
          <View style={{ gap: spacing.xs }}>
            <AppText variant="caption" tone="muted">
              Demo emails (dev only — enter your own password):
            </AppText>
            <View style={[styles.chipsRow, { gap: spacing.xs }]}>
              {DEMO_EMAILS.map((demo) => (
                <Chip
                  key={demo.label}
                  label={demo.label}
                  onPress={() => setValue('email', demo.email, { shouldValidate: true })}
                />
              ))}
            </View>
          </View>
        ) : null}

        <Button
          testID="login-submit"
          title="Sign In"
          loading={isSubmitting}
          onPress={handleSubmit(onSubmit, onInvalid)}
        />

        <View style={[styles.footerRow, { gap: spacing.xs }]}>
          <AppText variant="body" tone="secondary">
            New customer?
          </AppText>
          <Button
            testID="go-to-register"
            title="Create account"
            variant="ghost"
            fullWidth={false}
            onPress={() => {
              dispatch(clearAuthError());
              router.push('/(auth)/register');
            }}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollCenter: {
    justifyContent: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  header: {
    alignItems: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
