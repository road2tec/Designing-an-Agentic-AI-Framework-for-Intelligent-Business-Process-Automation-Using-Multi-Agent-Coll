import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  fetchMeRequest,
  loginRequest,
  logoutSession,
  registerRequest,
  updateMeRequest,
} from '@/services/authService';
import { getAuthToken } from '@/services/storage';
import { NormalizedApiError, User } from '@/types';

export type AuthStatus =
  | 'idle'
  | 'checking'
  | 'authenticated'
  | 'unauthenticated'
  | 'connection_error';

export interface AuthState {
  user: User | null;
  status: AuthStatus;
  isSubmitting: boolean;
  errorMessage: string | null;
  sessionExpiredMessage: string | null;
  connectionError: string | null;
  prefilledEmail: string | null;
}

const initialState: AuthState = {
  user: null,
  status: 'idle',
  isSubmitting: false,
  errorMessage: null,
  sessionExpiredMessage: null,
  connectionError: null,
  prefilledEmail: null,
};

export const bootstrapSession = createAsyncThunk<
  { status: 'authenticated'; user: User } | { status: 'unauthenticated' },
  void,
  { rejectValue: { type: 'connection_error' | 'unauthorized'; message: string } }
>('auth/bootstrapSession', async (_, { rejectWithValue }) => {
  const token = await getAuthToken();
  if (!token) {
    return { status: 'unauthenticated' };
  }

  try {
    const user = await fetchMeRequest();
    return { status: 'authenticated', user };
  } catch (err) {
    const apiErr = err as NormalizedApiError;
    if (apiErr.isNetworkError || apiErr.isTimeout || apiErr.status === 503) {
      return rejectWithValue({
        type: 'connection_error',
        message: apiErr.message,
      });
    }
    return rejectWithValue({
      type: 'unauthorized',
      message: 'Session expired. Please log in again.',
    });
  }
});

export const loginUser = createAsyncThunk<
  User,
  { email: string; password: string },
  { rejectValue: NormalizedApiError }
>('auth/loginUser', async (credentials, { rejectWithValue }) => {
  try {
    const payload = await loginRequest(credentials);
    return payload.user;
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const registerCustomer = createAsyncThunk<
  string,
  { name: string; email: string; phone: string; password: string },
  { rejectValue: NormalizedApiError }
>('auth/registerCustomer', async (input, { rejectWithValue }) => {
  try {
    await registerRequest({
      name: input.name,
      email: input.email,
      phone: input.phone,
      password: input.password,
    });
    return input.email;
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const updateProfile = createAsyncThunk<
  User,
  { name: string; phone: string },
  { rejectValue: NormalizedApiError }
>('auth/updateProfile', async (input, { rejectWithValue }) => {
  try {
    return await updateMeRequest(input);
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  await logoutSession();
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuthError(state) {
      state.errorMessage = null;
    },
    clearSessionExpiredMessage(state) {
      state.sessionExpiredMessage = null;
    },
    setPrefilledEmail(state, action: PayloadAction<string | null>) {
      state.prefilledEmail = action.payload;
    },
    expireSession(state) {
      state.user = null;
      state.status = 'unauthenticated';
      state.isSubmitting = false;
      state.errorMessage = null;
      state.sessionExpiredMessage = 'Session expired. Please log in again.';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.pending, (state) => {
        state.status = 'checking';
        state.connectionError = null;
      })
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        if (action.payload.status === 'authenticated') {
          state.user = action.payload.user;
          state.status = 'authenticated';
          state.sessionExpiredMessage = null;
        } else {
          state.user = null;
          state.status = 'unauthenticated';
        }
        state.connectionError = null;
      })
      .addCase(bootstrapSession.rejected, (state, action) => {
        if (action.payload?.type === 'connection_error') {
          state.status = 'connection_error';
          state.connectionError = action.payload.message;
        } else {
          state.user = null;
          state.status = 'unauthenticated';
          state.sessionExpiredMessage =
            action.payload?.message ?? 'Session expired. Please log in again.';
        }
      })
      .addCase(loginUser.pending, (state) => {
        state.isSubmitting = true;
        state.errorMessage = null;
        state.sessionExpiredMessage = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.user = action.payload;
        state.status = 'authenticated';
        state.errorMessage = null;
        state.connectionError = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isSubmitting = false;
        state.errorMessage = action.payload?.message ?? 'Unable to sign in.';
      })
      .addCase(registerCustomer.pending, (state) => {
        state.isSubmitting = true;
        state.errorMessage = null;
      })
      .addCase(registerCustomer.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.prefilledEmail = action.payload;
        state.errorMessage = null;
      })
      .addCase(registerCustomer.rejected, (state, action) => {
        state.isSubmitting = false;
        state.errorMessage = action.payload?.message ?? 'Unable to create account.';
      })
      .addCase(updateProfile.pending, (state) => {
        state.isSubmitting = true;
        state.errorMessage = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.isSubmitting = false;
        state.user = action.payload;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.isSubmitting = false;
        state.errorMessage = action.payload?.message ?? 'Failed to update profile.';
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.status = 'unauthenticated';
        state.isSubmitting = false;
        state.errorMessage = null;
        state.sessionExpiredMessage = null;
        state.connectionError = null;
      });
  },
});

export const {
  clearAuthError,
  clearSessionExpiredMessage,
  setPrefilledEmail,
  expireSession,
} = authSlice.actions;

export default authSlice.reducer;
