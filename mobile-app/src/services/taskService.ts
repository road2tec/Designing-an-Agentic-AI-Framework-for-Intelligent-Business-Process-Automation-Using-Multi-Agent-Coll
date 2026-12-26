import {
  AgentRegistryItem,
  AgentTaskItem,
  ApiSuccessResponse,
  ApprovalItem,
  TaskEventItem,
} from '@/types';
import { apiClient } from './api';

export async function submitTaskRequest(input: {
  text: string;
  idempotencyKey: string;
}): Promise<AgentTaskItem> {
  const res = await apiClient.post<ApiSuccessResponse<{ task: AgentTaskItem }>>(
    '/api/v1/tasks',
    input,
  );
  return res.data.data.task;
}

export async function fetchTasksRequest(): Promise<AgentTaskItem[]> {
  const res = await apiClient.get<ApiSuccessResponse<{ tasks: AgentTaskItem[] }>>(
    '/api/v1/tasks?page=1&limit=30',
  );
  return res.data.data.tasks;
}

export async function fetchTaskByIdRequest(taskId: string): Promise<AgentTaskItem> {
  const res = await apiClient.get<ApiSuccessResponse<{ task: AgentTaskItem }>>(
    `/api/v1/tasks/${taskId}`,
  );
  return res.data.data.task;
}

export async function fetchTaskEventsRequest(
  taskId: string,
  afterSequence = 0,
): Promise<TaskEventItem[]> {
  const res = await apiClient.get<ApiSuccessResponse<{ events: TaskEventItem[] }>>(
    `/api/v1/tasks/${taskId}/events?after=${afterSequence}`,
  );
  return res.data.data.events;
}

export async function fetchAgentsRequest(): Promise<AgentRegistryItem[]> {
  const res = await apiClient.get<ApiSuccessResponse<{ agents: AgentRegistryItem[] }>>(
    '/api/v1/agents',
  );
  return res.data.data.agents;
}

export async function fetchApprovalsRequest(
  status?: 'pending' | 'approved' | 'rejected' | 'expired',
): Promise<{ approvals: ApprovalItem[]; pendingCount: number }> {
  const query = status ? `?status=${status}&limit=50` : '?limit=50';
  const res = await apiClient.get<ApiSuccessResponse<{ approvals: ApprovalItem[] }>>(
    `/api/v1/approvals${query}`,
  );
  const pendingCount = Number(res.data.meta?.pendingCount ?? 0);
  return { approvals: res.data.data.approvals, pendingCount };
}

export async function fetchApprovalByIdRequest(approvalId: string): Promise<ApprovalItem> {
  const res = await apiClient.get<ApiSuccessResponse<{ approval: ApprovalItem }>>(
    `/api/v1/approvals/${approvalId}`,
  );
  return res.data.data.approval;
}

export async function approveApprovalRequest(approvalId: string): Promise<ApprovalItem> {
  const res = await apiClient.post<ApiSuccessResponse<{ approval: ApprovalItem }>>(
    `/api/v1/approvals/${approvalId}/approve`,
  );
  return res.data.data.approval;
}

export async function rejectApprovalRequest(
  approvalId: string,
  reason: string,
): Promise<ApprovalItem> {
  const res = await apiClient.post<ApiSuccessResponse<{ approval: ApprovalItem }>>(
    `/api/v1/approvals/${approvalId}/reject`,
    { reason },
  );
  return res.data.data.approval;
}
