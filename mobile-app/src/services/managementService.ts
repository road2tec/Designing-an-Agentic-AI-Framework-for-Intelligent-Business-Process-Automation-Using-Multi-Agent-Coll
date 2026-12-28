import { ApiSuccessResponse, User, UserRole } from '@/types';
import { apiClient } from './api';

export interface AnalyticsOverview {
  totalRevenuePaise: number;
  totalRevenueRupees: number;
  totalExpensesPaise: number;
  totalExpensesRupees: number;
  netMarginPaise: number;
  netMarginRupees: number;
  anomaly: { zScore: number; isAnomaly: boolean };
  topCategories: { category: string; revenuePaise: number; revenueRupees: number }[];
  expensesByCategory: { category: string; amountPaise: number; amountRupees: number }[];
}

export interface AuditLogItem {
  _id: string;
  taskId?: string;
  agent: string;
  action: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  timestamp: string;
}

export interface PolicyRecord {
  _id: string;
  key: string;
  value: number | boolean;
  updatedAt: string;
}

export interface NotificationRecord {
  _id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export async function fetchAnalyticsOverviewRequest(): Promise<AnalyticsOverview> {
  const res = await apiClient.get<ApiSuccessResponse<{ overview: AnalyticsOverview }>>(
    '/api/v1/analytics/overview',
  );
  return res.data.data.overview;
}

export async function fetchAuditLogsRequest(agent?: string): Promise<AuditLogItem[]> {
  const params = new URLSearchParams({ page: '1', limit: '40' });
  if (agent && agent !== 'all') params.set('agent', agent);
  const res = await apiClient.get<ApiSuccessResponse<{ auditLogs: AuditLogItem[] }>>(
    `/api/v1/audit-logs?${params.toString()}`,
  );
  return res.data.data.auditLogs;
}

export async function fetchPoliciesRequest(): Promise<PolicyRecord[]> {
  const res = await apiClient.get<ApiSuccessResponse<{ policies: PolicyRecord[] }>>(
    '/api/v1/policies',
  );
  return res.data.data.policies;
}

export async function updatePolicyRequest(
  key: string,
  value: number | boolean,
): Promise<PolicyRecord> {
  const res = await apiClient.patch<ApiSuccessResponse<{ policy: PolicyRecord }>>(
    `/api/v1/policies/${key}`,
    { value },
  );
  return res.data.data.policy;
}

export async function fetchUsersRequest(role?: UserRole): Promise<User[]> {
  const params = new URLSearchParams({ page: '1', limit: '50' });
  if (role) params.set('role', role);
  const res = await apiClient.get<ApiSuccessResponse<{ users: User[] }>>(
    `/api/v1/users?${params.toString()}`,
  );
  return res.data.data.users;
}

export async function createUserRequest(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
}): Promise<User> {
  const res = await apiClient.post<ApiSuccessResponse<{ user: User }>>(
    '/api/v1/users',
    input,
  );
  return res.data.data.user;
}

export async function updateUserRequest(
  id: string,
  updates: { role?: UserRole; isActive?: boolean },
): Promise<User> {
  const res = await apiClient.patch<ApiSuccessResponse<{ user: User }>>(
    `/api/v1/users/${id}`,
    updates,
  );
  return res.data.data.user;
}

export async function fetchNotificationsRequest(): Promise<{
  notifications: NotificationRecord[];
  unreadCount: number;
}> {
  const res = await apiClient.get<ApiSuccessResponse<{ notifications: NotificationRecord[] }>>(
    '/api/v1/notifications',
  );
  return {
    notifications: res.data.data.notifications,
    unreadCount: Number(res.data.meta?.unreadCount ?? 0),
  };
}

export async function markNotificationReadRequest(id: string): Promise<void> {
  await apiClient.patch(`/api/v1/notifications/${id}/read`);
}
