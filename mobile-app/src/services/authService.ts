import { ApiSuccessResponse, HealthData, User } from '@/types';
import { apiClient, resetSessionExpiryFlag } from './api';
import { clearUserSessionStorage, setAuthToken } from './storage';

export interface AuthPayload {
  token: string;
  user: User;
}

export async function loginRequest(input: {
  email: string;
  password: string;
}): Promise<AuthPayload> {
  const res = await apiClient.post<ApiSuccessResponse<AuthPayload>>(
    '/api/v1/auth/login',
    input,
  );
  await setAuthToken(res.data.data.token);
  resetSessionExpiryFlag();
  return res.data.data;
}

export async function registerRequest(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthPayload> {
  const res = await apiClient.post<ApiSuccessResponse<AuthPayload>>(
    '/api/v1/auth/register',
    input,
  );
  // Registration succeeds and redirects to login with email pre-filled (do not keep logged in)
  return res.data.data;
}

export async function fetchMeRequest(): Promise<User> {
  const res = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/api/v1/auth/me');
  return res.data.data.user;
}

export async function updateMeRequest(input: {
  name?: string;
  phone?: string;
}): Promise<User> {
  const res = await apiClient.patch<ApiSuccessResponse<{ user: User }>>(
    '/api/v1/auth/me',
    input,
  );
  return res.data.data.user;
}

export async function fetchHealthRequest(): Promise<HealthData> {
  const res = await apiClient.get<ApiSuccessResponse<HealthData>>('/health');
  return res.data.data;
}

export async function logoutSession(): Promise<void> {
  await clearUserSessionStorage();
}
