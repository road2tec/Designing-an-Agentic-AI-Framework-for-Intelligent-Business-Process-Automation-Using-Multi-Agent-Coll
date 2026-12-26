import { FilterQuery, Types } from 'mongoose';
import { AgentTask, IAgentTask } from '../models/AgentTask';
import { TaskEvent } from '../models/TaskEvent';
import { UserRole } from '../models/User';
import { AppError } from '../utils/errors';
import { enqueueTaskInAgentService } from './agentClient.service';

export async function createAndEnqueueTask(input: {
  userId: string;
  userRole: UserRole;
  text: string;
  idempotencyKey: string;
}): Promise<{ task: IAgentTask; deduplicated: boolean }> {
  const existing = await AgentTask.findOne({
    userId: new Types.ObjectId(input.userId),
    idempotencyKey: input.idempotencyKey,
  });

  if (existing) {
    return { task: existing, deduplicated: true };
  }

  const demoMode = process.env.DEMO_MODE === 'true';

  const task = await AgentTask.create({
    userId: new Types.ObjectId(input.userId),
    userRole: input.userRole,
    idempotencyKey: input.idempotencyKey,
    text: input.text,
    intent: 'pending',
    agent: 'unassigned',
    demoMode,
    riskLevel: 'low',
    status: 'RECEIVED',
    stepsUsed: 0,
    lastEventSequence: 0,
  });

  try {
    await enqueueTaskInAgentService(task._id.toString());
  } catch {
    task.status = 'FAILED';
    task.errorCode = 'AGENT_SERVICE_UNAVAILABLE';
    task.errorMessage =
      'Agent service is unavailable right now. Please start agent-service and try again.';
    await task.save();

    throw new AppError(
      503,
      'AGENT_SERVICE_UNAVAILABLE',
      task.errorMessage,
    );
  }

  return { task, deduplicated: false };
}

export async function listTasks(query: {
  requesterId: string;
  requesterRole: UserRole;
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IAgentTask> = {};
  if (query.requesterRole !== 'manager' && query.requesterRole !== 'owner') {
    filter.userId = new Types.ObjectId(query.requesterId);
  }

  const skip = (query.page - 1) * query.limit;
  const [tasks, total] = await Promise.all([
    AgentTask.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    AgentTask.countDocuments(filter),
  ]);

  return {
    items: tasks,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function getTaskById(input: {
  taskId: string;
  requesterId: string;
  requesterRole: UserRole;
}): Promise<IAgentTask> {
  const task = await AgentTask.findById(input.taskId);
  if (!task) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }

  const isPrivileged =
    input.requesterRole === 'manager' || input.requesterRole === 'owner';
  if (!isPrivileged && task.userId.toString() !== input.requesterId) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot access another user’s task');
  }

  return task;
}

export async function getTaskEventsAfter(input: {
  taskId: string;
  requesterId: string;
  requesterRole: UserRole;
  after: number;
}) {
  await getTaskById({
    taskId: input.taskId,
    requesterId: input.requesterId,
    requesterRole: input.requesterRole,
  });

  return TaskEvent.find({
    taskId: new Types.ObjectId(input.taskId),
    sequence: { $gt: input.after },
  }).sort({ sequence: 1 });
}
