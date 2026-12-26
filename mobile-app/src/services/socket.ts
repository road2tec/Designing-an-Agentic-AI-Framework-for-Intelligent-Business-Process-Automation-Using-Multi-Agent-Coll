import { io, Socket } from 'socket.io-client';
import { store } from '@/store';
import { receiveApprovalCreated, receiveApprovalUpdated } from '@/store/approvalsSlice';
import {
  receiveTaskEvent,
  receiveTaskUpdated,
  syncTaskAndMissedEvents,
} from '@/store/tasksSlice';
import { ApprovalItem, TaskEventItem, TaskStatus } from '@/types';
import { getApiUrlStatus } from '@/utils/envCheck';
import { getAuthToken } from './storage';

let socketInstance: Socket | null = null;

export async function connectSocket(): Promise<void> {
  const apiStatus = getApiUrlStatus();
  if (!apiStatus.isValid) return;

  const token = await getAuthToken();
  if (!token) return;

  if (socketInstance?.connected) return;
  if (socketInstance) {
    socketInstance.disconnect();
  }

  const socket = io(apiStatus.url, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionAttempts: 10,
  });

  socket.on('connect', () => {
    const state = store.getState();
    const activeId = state.tasks.activeTaskId;
    if (activeId) {
      const events = state.tasks.eventsByTaskId[activeId] ?? [];
      const lastSeq = events.length > 0 ? events[events.length - 1]!.sequence : 0;
      void store.dispatch(syncTaskAndMissedEvents({ taskId: activeId, afterSequence: lastSeq }));
    }
  });

  socket.on('task:event', (payload: TaskEventItem) => {
    store.dispatch(receiveTaskEvent(payload));
  });

  socket.on(
    'task:updated',
    (payload: {
      taskId: string;
      status: TaskStatus;
      agent?: string;
      routingMethod?: string;
      routingScore?: number;
      errorCode?: string;
      errorMessage?: string;
    }) => {
      store.dispatch(receiveTaskUpdated(payload));
    },
  );

  socket.on('approval:created', (payload: ApprovalItem) => {
    store.dispatch(receiveApprovalCreated(payload));
  });

  socket.on(
    'approval:updated',
    (payload: { id: string; status: ApprovalItem['status']; reason?: string }) => {
      store.dispatch(receiveApprovalUpdated(payload));
    },
  );

  socketInstance = socket;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
