import { env } from '../config/env';

export interface AgentRegistryItem {
  id: string;
  name: string;
  description: string;
  colourKey: string;
  capabilities: string[];
  allowedRoles: string[];
  status: 'active' | 'planned';
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = 5000, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY,
        ...(rest.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkAgentHealth(): Promise<{ status: 'up' | 'down'; latencyMs?: number }> {
  const start = Date.now();
  try {
    const res = await fetchWithTimeout(`${env.AGENT_SERVICE_URL}/internal/health`, {
      method: 'GET',
      timeoutMs: 2500,
    });
    if (res.ok) {
      return { status: 'up', latencyMs: Date.now() - start };
    }
    return { status: 'down' };
  } catch {
    return { status: 'down' };
  }
}

export async function enqueueTaskInAgentService(taskId: string): Promise<void> {
  const res = await fetchWithTimeout(`${env.AGENT_SERVICE_URL}/internal/tasks`, {
    method: 'POST',
    body: JSON.stringify({ taskId }),
    timeoutMs: 5000,
  });
  if (!res.ok) {
    throw new Error(`Agent service rejected task (${res.status})`);
  }
}

export async function fetchAgentsFromAgentService(): Promise<AgentRegistryItem[]> {
  const res = await fetchWithTimeout(`${env.AGENT_SERVICE_URL}/internal/agents`, {
    method: 'GET',
    timeoutMs: 5000,
  });
  if (!res.ok) {
    throw new Error(`Agent service returned ${res.status}`);
  }
  const json = (await res.json()) as { agents: AgentRegistryItem[] };
  return json.agents;
}

export async function triggerApprovalResume(approvalId: string): Promise<void> {
  const res = await fetchWithTimeout(
    `${env.AGENT_SERVICE_URL}/internal/approvals/${approvalId}/resume`,
    {
      method: 'POST',
      timeoutMs: 8000,
    },
  );
  if (!res.ok) {
    throw new Error(`Agent service resume failed (${res.status})`);
  }
}
