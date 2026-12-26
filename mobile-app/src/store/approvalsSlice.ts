import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  approveApprovalRequest,
  fetchApprovalByIdRequest,
  fetchApprovalsRequest,
  rejectApprovalRequest,
} from '@/services/taskService';
import { ApprovalItem, NormalizedApiError } from '@/types';
import { logoutUser } from './authSlice';

export interface ApprovalsState {
  items: ApprovalItem[];
  pendingCount: number;
  selectedApproval: ApprovalItem | null;
  bannerApproval: ApprovalItem | null;
  loading: boolean;
  deciding: boolean;
  error: string | null;
}

const initialState: ApprovalsState = {
  items: [],
  pendingCount: 0,
  selectedApproval: null,
  bannerApproval: null,
  loading: false,
  deciding: false,
  error: null,
};

export const loadApprovals = createAsyncThunk<
  { approvals: ApprovalItem[]; pendingCount: number },
  void,
  { rejectValue: NormalizedApiError }
>('approvals/loadAll', async (_, { rejectWithValue }) => {
  try {
    return await fetchApprovalsRequest();
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const loadApprovalDetail = createAsyncThunk<
  ApprovalItem,
  string,
  { rejectValue: NormalizedApiError }
>('approvals/loadOne', async (id, { rejectWithValue }) => {
  try {
    return await fetchApprovalByIdRequest(id);
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const approveAction = createAsyncThunk<
  ApprovalItem,
  string,
  { rejectValue: NormalizedApiError }
>('approvals/approve', async (id, { rejectWithValue }) => {
  try {
    return await approveApprovalRequest(id);
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

export const rejectAction = createAsyncThunk<
  ApprovalItem,
  { id: string; reason: string },
  { rejectValue: NormalizedApiError }
>('approvals/reject', async ({ id, reason }, { rejectWithValue }) => {
  try {
    return await rejectApprovalRequest(id, reason);
  } catch (err) {
    return rejectWithValue(err as NormalizedApiError);
  }
});

const approvalsSlice = createSlice({
  name: 'approvals',
  initialState,
  reducers: {
    receiveApprovalCreated(state, action: PayloadAction<ApprovalItem>) {
      const incoming = {
        ...action.payload,
        _id: action.payload._id || action.payload.id || '',
      };
      if (!state.items.some((a) => a._id === incoming._id)) {
        state.items.unshift(incoming);
        state.pendingCount += 1;
      }
      state.bannerApproval = incoming;
    },
    receiveApprovalUpdated(
      state,
      action: PayloadAction<{ id: string; status: ApprovalItem['status']; reason?: string }>,
    ) {
      const u = action.payload;
      const item = state.items.find((a) => a._id === u.id);
      if (item && item.status === 'pending' && u.status !== 'pending') {
        state.pendingCount = Math.max(0, state.pendingCount - 1);
      }
      if (item) {
        item.status = u.status;
        if (u.reason) item.reason = u.reason;
      }
      if (state.selectedApproval?._id === u.id) {
        state.selectedApproval.status = u.status;
        if (u.reason) state.selectedApproval.reason = u.reason;
      }
    },
    dismissApprovalBanner(state) {
      state.bannerApproval = null;
    },
    clearApprovalError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadApprovals.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadApprovals.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.approvals;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(loadApprovals.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message ?? 'Failed to load approvals.';
      })
      .addCase(loadApprovalDetail.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadApprovalDetail.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedApproval = action.payload;
      })
      .addCase(loadApprovalDetail.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message ?? 'Failed to load approval.';
      })
      .addCase(approveAction.pending, (state) => {
        state.deciding = true;
        state.error = null;
      })
      .addCase(approveAction.fulfilled, (state, action) => {
        state.deciding = false;
        state.selectedApproval = action.payload;
        const idx = state.items.findIndex((a) => a._id === action.payload._id);
        if (idx >= 0) {
          if (state.items[idx]!.status === 'pending') {
            state.pendingCount = Math.max(0, state.pendingCount - 1);
          }
          state.items[idx] = action.payload;
        }
      })
      .addCase(approveAction.rejected, (state, action) => {
        state.deciding = false;
        state.error = action.payload?.message ?? 'Failed to approve action.';
      })
      .addCase(rejectAction.pending, (state) => {
        state.deciding = true;
        state.error = null;
      })
      .addCase(rejectAction.fulfilled, (state, action) => {
        state.deciding = false;
        state.selectedApproval = action.payload;
        const idx = state.items.findIndex((a) => a._id === action.payload._id);
        if (idx >= 0) {
          if (state.items[idx]!.status === 'pending') {
            state.pendingCount = Math.max(0, state.pendingCount - 1);
          }
          state.items[idx] = action.payload;
        }
      })
      .addCase(rejectAction.rejected, (state, action) => {
        state.deciding = false;
        state.error = action.payload?.message ?? 'Failed to reject action.';
      })
      .addCase(logoutUser.fulfilled, () => initialState);
  },
});

export const {
  receiveApprovalCreated,
  receiveApprovalUpdated,
  dismissApprovalBanner,
  clearApprovalError,
} = approvalsSlice.actions;

export default approvalsSlice.reducer;
