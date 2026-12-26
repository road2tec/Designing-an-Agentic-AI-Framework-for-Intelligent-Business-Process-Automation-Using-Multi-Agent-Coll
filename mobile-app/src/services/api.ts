import { AxiosError, create, InternalAxiosRequestConfig, isAxiosError } from 'axios';
import { ApiErrorResponse, NormalizedApiError } from '@/types';
import { getApiUrlStatus } from '@/utils/envCheck';
import { clearAuthToken, getAuthToken } from './storage';

type SessionExpiredHandler = () => void;

let onSessionExpired: SessionExpiredHandler | null = null;
let isHandlingSessionExpiry = false;

export function registerSessionExpiredHandler(handler: SessionExpiredHandler): void {
  onSessionExpired = handler;
}

export function resetSessionExpiryFlag(): void {
  isHandlingSessionExpiry = false;
}

const apiStatus = getApiUrlStatus();

export const apiClient = create({
  baseURL: apiStatus.url || 'http://invalid-api-url.local',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const currentUrl = getApiUrlStatus().url;
  if (currentUrl) {
    config.baseURL = currentUrl;
  }
  const token = await getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function isPublicAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return url.includes('/api/v1/auth/login') || url.includes('/api/v1/auth/register');
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorResponse>;
    const status = axiosErr.response?.status ?? 0;
    const isTimeout =
      axiosErr.code === 'ECONNABORTED' ||
      axiosErr.message.toLowerCase().includes('timeout');
    const isNetworkError = !axiosErr.response;

    if (isTimeout) {
      return {
        status: 0,
        code: 'TIMEOUT',
        message: 'Request timed out. Please check your Wi-Fi and try again.',
        details: [],
        isNetworkError: true,
        isTimeout: true,
      };
    }

    if (isNetworkError) {
      return {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Cannot reach the RetailMind server. Check your Wi-Fi and server status.',
        details: [],
        isNetworkError: true,
        isTimeout: false,
      };
    }

    const serverError = axiosErr.response?.data?.error;
    const code = serverError?.code ?? `HTTP_${status}`;
    const details = serverError?.details ?? [];

    let friendlyMessage = serverError?.message ?? 'Something went wrong. Please try again.';
    if (status === 403) {
      friendlyMessage = serverError?.message ?? 'You do not have permission to access this.';
    } else if (status === 429) {
      friendlyMessage = 'Too many attempts. Please wait a moment and try again.';
    } else if (status === 503) {
      friendlyMessage = 'Server is temporarily unavailable. Please try again shortly.';
    } else if (status >= 500) {
      friendlyMessage = 'Server error occurred. Please try again.';
    }

    return {
      status,
      code,
      message: friendlyMessage,
      details,
      isNetworkError: false,
      isTimeout: false,
    };
  }

  return {
    status: 0,
    code: 'UNKNOWN_ERROR',
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    details: [],
    isNetworkError: false,
    isTimeout: false,
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const axiosErr = isAxiosError(error) ? error : null;
    const status = axiosErr?.response?.status ?? 0;
    const url = axiosErr?.config?.url;

    // Only clear session once for 401 on protected endpoints (never on failed login/register,
    // and never on 503 or network failures).
    if (status === 401 && !isPublicAuthEndpoint(url)) {
      if (!isHandlingSessionExpiry) {
        isHandlingSessionExpiry = true;
        await clearAuthToken();
        if (onSessionExpired) {
          onSessionExpired();
        }
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);
