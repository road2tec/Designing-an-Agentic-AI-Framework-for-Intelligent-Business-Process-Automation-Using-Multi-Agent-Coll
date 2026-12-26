import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  fetchAgentsRequest,
  fetchTaskByIdRequest,
  fetchTaskEventsRequest,
  fetchTasksRequest,
  submitTaskRequest,
} from '@/services/taskService';
import {
  AgentRegistryItem,
  AgentTaskItem,
  NormalizedApiError,
  TaskEventItem,
  TaskStatus,
} from '@/types';
import { logoutUser } from './authSlice';

export interface TasksState {
  tasks: AgentTaskItem[];
  activeTaskId: string | null;
  eventsByTaskId: Record<string, TaskEventItem[]>;
  agents: AgentRegistryItem[];
  loadingTasks: boolean;
  loadingAgents: boolean;
  submitting: boolean;
  error: string | null;
}

const initialState: TasksState = {
  tasks: [],
  activeTaskId: null,
  eventsByTaskId: {},
  agents: [],
  loadingTasks: false,
  loadingAgents: false,
  submitting: false,
  error: null,
};

export function mergeTaskEvents(
  existing: TaskEventItem[],
  incoming: TaskEventItem[],
): TaskEventItem[] {
  const map = new Map<number, TaskEventItem>();
  for (const ev of existing) {
    map.set(ev.sequence, ev);
  }
  for (const ev of incoming) {
    map.set(ev.sequence, ev);
  }
  return Array.from(map.values()).sort((a, b) => a.sequence - b.sequence);
}

export const submitTask = createAsyncThunk<
  AgentTaskItem,
  { text: string; idempotencyKey: string },
  { rejectValue: NormalizedApiError }
>('tasks/submit', async (input, { rejectWithValue }) => {
  try {
    return await submitTaskRequest(input);
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const loadTasks = createAsyncThunk<
  AgentTaskItem[],
  void,
  { rejectValue: NormalizedApiError }
>('tasks/loadAll', async (_, { rejectWithValue }) => {
  try {
    return await fetchTasksRequest();
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const loadAgents = createAsyncThunk<
  AgentRegistryItem[],
  void,
  { rejectValue: NormalizedApiError }
>('tasks/loadAgents', async (_, { rejectWithValue }) => {
  try {
    return await fetchAgentsRequest();
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const syncTaskAndMissedEvents = createAsyncThunk<
  { task: AgentTaskItem; events: TaskEventItem[] },
  { taskId: string; afterSequence: number },
  { rejectValue: NormalizedApiError }
>('tasks/syncMissed', async ({ taskId, afterSequence }, { rejectWithValue }) => {
  try {
    const [task, events] = await Promise.all([
      fetchTaskByIdRequest(taskId),
      fetchTaskEventsRequest(taskId, afterSequence),
    ]);
    return { task, events };
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setActiveTaskId(state, action: PayloadAction<string | null>) {
      state.activeTaskId = action.payload;
    },
    receiveTaskEvent(state, action: PayloadAction<TaskEventItem>) {
      const ev = action.payload;
      const prev = state.eventsByTaskId[ev.taskId] ?? [];
      state.eventsByTaskId[ev.taskId] = mergeTaskEvents(prev, [ev]);
      const task = state.tasks.find((t) => t._id === ev.taskId);
      if (task) {
        task.status = ev.status;
        if (ev.agentId) task.agent = ev.agentId;
        task.lastEventSequence = Math.max(task.lastEventSequence, ev.sequence);
      }
    },
    receiveTaskUpdated(
      state,
      action: PayloadAction<{
        taskId: string;
        status: TaskStatus;
        agent?: string;
        routingMethod?: string;
        routingScore?: number;
        errorCode?: string;
        errorMessage?: string;
      }>,
    ) {
      const u = action.payload;
      const task = state.tasks.find((t) => t._id === u.taskId);
      if (task) {
        task.status = u.status;
        if (u.agent) task.agent = u.agent;
        if (u.routingMethod) task.routingMethod = u.routingMethod;
        if (u.routingScore !== undefined) task.routingScore = u.routingScore;
        if (u.errorCode) task.errorCode = u.errorCode;
        if (u.errorMessage) task.errorMessage = u.errorMessage;
      }
    },
    clearTaskError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitTask.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(submitTask.fulfilled, (state, action) => {
        state.submitting = false;
        const exists = state.tasks.some((t) => t._id === action.payload._id);
        if (!exists) {
          state.tasks.unshift(action.payload);
        }
        state.activeTaskId = action.payload._id;
      })
      .addCase(submitTask.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message ?? 'Failed to submit task.';
      })
      .addCase(loadTasks.pending, (state) => {
        state.loadingTasks = true;
        state.error = null;
      })
      .addCase(loadTasks.fulfilled, (state, action) => {
        state.loadingTasks = false;
        state.tasks = action.payload;
      })
      .addCase(loadTasks.rejected, (state, action) => {
        state.loadingTasks = false;
        state.error = action.payload?.message ?? 'Failed to load tasks.';
      })
      .addCase(loadAgents.pending, (state) => {
        state.loadingAgents = true;
      })
      .addCase(loadAgents.fulfilled, (state, action) => {
        state.loadingAgents = false;
        state.agents = action.payload;
      })
      .addCase(loadAgents.rejected, (state, action) => {
        state.loadingAgents = false;
        state.error = action.payload?.message ?? 'Failed to load agents.';
      })
      .addCase(syncTaskAndMissedEvents.fulfilled, (state, action) => {
        const { task, events } = action.payload;
        const idx = state.tasks.findIndex((t) => t._id === task._id);
        if (idx >= 0) {
          state.tasks[idx] = task;
        } else {
          state.tasks.unshift(task);
        }
        const prev = state.eventsByTaskId[task._id] ?? [];
        state.eventsByTaskId[task._id] = mergeTaskEvents(prev, events);
      })
      .addCase(logoutUser.fulfilled, () => initialState);
  },
});

export const {
  setActiveTaskId,
  receiveTaskEvent,
  receiveTaskUpdated,
  clearTaskError,
} = tasksSlice.actions;

export default tasksSlice.reducer;
