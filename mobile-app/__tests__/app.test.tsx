import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { RoleGuard } from '@/components/RoleGuard';
import { Button, ErrorState, OfflineBanner, TextField, ToastProvider } from '@/components/ui';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { RegisterScreen } from '@/features/auth/RegisterScreen';
import { getPasswordRuleChecks, passwordSchema } from '@/features/auth/validation';
import { apiClient, registerSessionExpiredHandler } from '@/services/api';
import * as authService from '@/services/authService';
import authReducer, {
  bootstrapSession,
  expireSession,
  loginUser,
  logoutUser,
  registerCustomer,
} from '@/store/authSlice';
import tasksReducer, { mergeTaskEvents, syncTaskAndMissedEvents } from '@/store/tasksSlice';
import * as taskService from '@/services/taskService';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { getHomeRouteForRole } from '@/utils/roleRoutes';

function createTestStore() {
  return configureStore({
    reducer: { auth: authReducer },
  });
}

function TestWrapper({
  children,
  store = createTestStore(),
}: {
  children: React.ReactNode;
  store?: ReturnType<typeof createTestStore>;
}) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <Provider store={store}>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </Provider>
    </SafeAreaProvider>
  );
}

describe('RetailMind Mobile App — Step 2 Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('1. Login validation, success and wrong password', async () => {
    const store = createTestStore();
    const { getByTestId, findByText } = await render(
      <TestWrapper store={store}>
        <LoginScreen />
      </TestWrapper>,
    );

    // Invalid empty submit triggers validation
    await fireEvent.press(getByTestId('login-submit'));
    expect(await findByText('Enter a valid email address')).toBeTruthy();

    // Wrong password shows server error message
    jest.spyOn(authService, 'loginRequest').mockRejectedValueOnce({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
      details: [],
      isNetworkError: false,
      isTimeout: false,
    });

    await fireEvent.changeText(getByTestId('login-email'), 'owner@retailmind.test');
    await fireEvent.changeText(getByTestId('login-password'), 'WrongPass1');
    await fireEvent.press(getByTestId('login-submit'));

    expect(await findByText('Invalid email or password')).toBeTruthy();
    expect(store.getState().auth.status).not.toBe('authenticated');

    // Successful login updates user state
    jest.spyOn(authService, 'loginRequest').mockResolvedValueOnce({
      token: 'jwt-token',
      user: {
        id: 'u1',
        name: 'Aarav Sharma',
        email: 'owner@retailmind.test',
        phone: '+91-98100-00001',
        role: 'owner',
        isActive: true,
      },
    });

    await fireEvent.changeText(getByTestId('login-password'), 'ValidPass123');
    await fireEvent.press(getByTestId('login-submit'));

    await waitFor(() => {
      expect(store.getState().auth.status).toBe('authenticated');
      expect(store.getState().auth.user?.role).toBe('owner');
    });
  });

  it('2. Registration never sends a role', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          token: 't1',
          user: {
            id: 'c1',
            name: 'Ananya',
            email: 'ananya@example.com',
            phone: '+91-9810012345',
            role: 'customer',
            isActive: true,
          },
        },
        meta: {},
      },
    });

    const store = createTestStore();
    const { getByTestId } = await render(
      <TestWrapper store={store}>
        <RegisterScreen />
      </TestWrapper>,
    );

    await fireEvent.changeText(getByTestId('register-name'), 'Ananya');
    await fireEvent.changeText(getByTestId('register-email'), 'ananya@example.com');
    await fireEvent.changeText(getByTestId('register-phone'), '+91-9810012345');
    await fireEvent.changeText(getByTestId('register-password'), 'Password123');
    await fireEvent.changeText(getByTestId('register-confirm-password'), 'Password123');
    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/auth/register', {
        name: 'Ananya',
        email: 'ananya@example.com',
        phone: '+91-9810012345',
        password: 'Password123',
      });
    });

    const payloadSent = postSpy.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(payloadSent.role).toBeUndefined();
    postSpy.mockRestore();
  });

  it('3. Password rules match the backend', () => {
    expect(passwordSchema.safeParse('short1').success).toBe(false);
    expect(passwordSchema.safeParse('onlyletters').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
    expect(passwordSchema.safeParse('a'.repeat(72) + '1').success).toBe(false);
    expect(passwordSchema.safeParse('Password1').success).toBe(true);

    const checks = getPasswordRuleChecks('Password1');
    expect(checks).toEqual({
      minLength: true,
      hasLetter: true,
      hasNumber: true,
      withinMaxBytes: true,
    });
  });

  it('4. Each role opens its correct tabs', () => {
    expect(getHomeRouteForRole('staff')).toBe('/(staff)/home');
    expect(getHomeRouteForRole('manager')).toBe('/(manager)/dashboard');
    expect(getHomeRouteForRole('customer')).toBe('/(customer)/home');
    expect(getHomeRouteForRole('owner')).toBe('/(owner)/insights');
  });

  it('5. A customer cannot open owner or manager routes', async () => {
    const store = createTestStore();
    jest.spyOn(authService, 'loginRequest').mockResolvedValueOnce({
      token: 'cust-token',
      user: {
        id: 'c1',
        name: 'Customer',
        email: 'customer@retailmind.test',
        phone: '+91-9810000004',
        role: 'customer',
        isActive: true,
      },
    });
    await store.dispatch(
      loginUser({ email: 'customer@retailmind.test', password: 'Password1' }),
    );

    const { getByTestId, queryByText } = await render(
      <TestWrapper store={store}>
        <RoleGuard allowedRole="owner">
          <Text>Secret Owner Content</Text>
        </RoleGuard>
      </TestWrapper>,
    );

    expect(queryByText('Secret Owner Content')).toBeNull();
    expect(getByTestId('redirect').props.children).toBe('/(customer)/home');
  });

  it('6. A 401 clears the session once', async () => {
    const store = createTestStore();
    const expiredSpy = jest.fn(() => {
      store.dispatch(expireSession());
    });
    registerSessionExpiredHandler(expiredSpy);

    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('old-token');
    const deleteSpy = SecureStore.deleteItemAsync as jest.Mock;

    // Simulate axios response interceptor handling 401 on protected endpoint
    const rejectedHandler = (
      apiClient.interceptors.response as unknown as {
        handlers: { rejected: (err: unknown) => Promise<never> }[];
      }
    ).handlers[0]!.rejected;

    const fake401 = {
      isAxiosError: true,
      config: { url: '/api/v1/auth/me' },
      response: {
        status: 401,
        data: { success: false, error: { code: 'UNAUTHORIZED', message: 'Expired', details: [] } },
      },
      message: 'Request failed with status code 401',
    };

    await expect(rejectedHandler(fake401)).rejects.toBeDefined();
    await expect(rejectedHandler(fake401)).rejects.toBeDefined();

    expect(expiredSpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.sessionExpiredMessage).toBe(
      'Session expired. Please log in again.',
    );
  });

  it('7. A network failure keeps the token', async () => {
    const store = createTestStore();
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('valid-token');
    const deleteSpy = SecureStore.deleteItemAsync as jest.Mock;

    jest.spyOn(authService, 'fetchMeRequest').mockRejectedValueOnce({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the RetailMind server.',
      details: [],
      isNetworkError: true,
      isTimeout: false,
    });

    await store.dispatch(bootstrapSession());

    expect(deleteSpy).not.toHaveBeenCalled();
    expect(store.getState().auth.status).toBe('connection_error');
  });

  it('8. Logout clears token and user data', async () => {
    const store = createTestStore();
    jest.spyOn(authService, 'loginRequest').mockResolvedValueOnce({
      token: 'tok',
      user: {
        id: 'u1',
        name: 'Staff',
        email: 'staff@retailmind.test',
        phone: '+91-9810000003',
        role: 'staff',
        isActive: true,
      },
    });
    await store.dispatch(loginUser({ email: 'staff@retailmind.test', password: 'Password1' }));

    await store.dispatch(logoutUser());

    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    expect(store.getState().auth.user).toBeNull();
    expect(store.getState().auth.status).toBe('unauthenticated');
  });

  it('9. Theme choice is saved', async () => {
    function ThemeTester() {
      const { preference, setPreference } = useTheme();
      return (
        <>
          <Text testID="theme-pref">{preference}</Text>
          <Button title="Dark" onPress={() => void setPreference('dark')} testID="set-dark" />
        </>
      );
    }

    const { getByTestId } = await render(
      <TestWrapper>
        <ThemeTester />
      </TestWrapper>,
    );

    await fireEvent.press(getByTestId('set-dark'));

    await waitFor(() => {
      expect(getByTestId('theme-pref').props.children).toBe('dark');
      expect(AsyncStorage.setItem).toHaveBeenCalledWith('retailmind_theme_pref', 'dark');
    });
  });

  it('10. Main components show loading, disabled and error states', async () => {
    const { getByTestId, getByText } = await render(
      <TestWrapper>
        <Button title="LoadingBtn" loading onPress={() => {}} testID="btn-loading" />
        <Button title="DisabledBtn" disabled onPress={() => {}} testID="btn-disabled" />
        <TextField label="Email" error="Invalid email" />
        <ErrorState message="Server error occurred" />
        <OfflineBanner message="Offline mode" />
      </TestWrapper>,
    );

    expect(getByTestId('btn-loading-spinner')).toBeTruthy();
    expect(getByTestId('btn-disabled').props.accessibilityState.disabled).toBe(true);
    expect(getByText('Invalid email')).toBeTruthy();
    expect(getByText('Server error occurred')).toBeTruthy();
    expect(getByText('Offline mode')).toBeTruthy();
  });

  it('16. The app restores missed events in order without duplicates', async () => {
    const merged = mergeTaskEvents(
      [
        {
          taskId: 't1',
          sequence: 2,
          type: 'task_routed',
          status: 'ROUTED',
          summary: 'Routed',
          data: {},
          timestamp: '2026-12-24T10:00:02Z',
        },
      ],
      [
        {
          taskId: 't1',
          sequence: 2,
          type: 'task_routed',
          status: 'ROUTED',
          summary: 'Routed duplicate',
          data: {},
          timestamp: '2026-12-24T10:00:02Z',
        },
        {
          taskId: 't1',
          sequence: 1,
          type: 'task_received',
          status: 'RECEIVED',
          summary: 'Received',
          data: {},
          timestamp: '2026-12-24T10:00:01Z',
        },
        {
          taskId: 't1',
          sequence: 3,
          type: 'task_completed',
          status: 'COMPLETED',
          summary: 'Completed',
          data: {},
          timestamp: '2026-12-24T10:00:03Z',
        },
      ],
    );

    expect(merged.map((e) => e.sequence)).toEqual([1, 2, 3]);

    const store = configureStore({
      reducer: { auth: authReducer, tasks: tasksReducer },
    });
    jest.spyOn(taskService, 'fetchTaskByIdRequest').mockResolvedValueOnce({
      _id: 't1',
      userId: 'u1',
      text: 'Run a system check',
      agent: 'system_check',
      demoMode: true,
      status: 'COMPLETED',
      stepsUsed: 1,
      lastEventSequence: 3,
      createdAt: '2026-12-24T10:00:00Z',
      updatedAt: '2026-12-24T10:00:03Z',
    });
    jest.spyOn(taskService, 'fetchTaskEventsRequest').mockResolvedValueOnce(merged);

    await store.dispatch(syncTaskAndMissedEvents({ taskId: 't1', afterSequence: 0 }));
    expect(store.getState().tasks.eventsByTaskId['t1']?.map((e) => e.sequence)).toEqual([1, 2, 3]);
  });
});

// Keep unused import check satisfied for registerCustomer
void registerCustomer;
