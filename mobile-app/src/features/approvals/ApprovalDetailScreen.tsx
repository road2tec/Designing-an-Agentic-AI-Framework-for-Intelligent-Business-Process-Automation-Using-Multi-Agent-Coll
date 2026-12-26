import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  BottomSheet,
  Button,
  Card,
  ErrorState,
  IconButton,
  ListRow,
  Screen,
  Skeleton,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/hooks';
import {
  approveAction,
  clearApprovalError,
  loadApprovalDetail,
  rejectAction,
} from '@/store/approvalsSlice';
import { useTheme } from '@/theme/ThemeProvider';

function formatTimeLeft(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${mins}m remaining`;
}

export function ApprovalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();

  const { selectedApproval, loading, deciding, error } = useAppSelector(
    (s) => s.approvals,
  );

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();

  useEffect(() => {
    if (id) {
      dispatch(clearApprovalError());
      void dispatch(loadApprovalDetail(id));
    }
  }, [dispatch, id]);

  const handleApprove = async () => {
    if (!selectedApproval) return;
    const res = await dispatch(approveAction(selectedApproval._id));
    if (approveAction.fulfilled.match(res)) {
      showToast({ message: 'Action approved and resumed.', tone: 'success' });
    }
  };

  const handleRejectSubmit = async () => {
    if (!selectedApproval) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5 || trimmed.length > 300) {
      setReasonError('Reason must be between 5 and 300 characters.');
      return;
    }
    setReasonError(undefined);
    const res = await dispatch(
      rejectAction({ id: selectedApproval._id, reason: trimmed }),
    );
    if (rejectAction.fulfilled.match(res)) {
      setRejectOpen(false);
      setRejectReason('');
      showToast({ message: 'Action rejected.', tone: 'info' });
    }
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <View style={[styles.topBar, { gap: spacing.sm }]}>
          <IconButton
            accessibilityLabel="Back to approvals"
            onPress={() => router.back()}
            icon={<Ionicons name="arrow-back" size={22} color={colors.text} />}
          />
          <AppText variant="title" style={{ flex: 1 }}>
            Approval Detail
          </AppText>
        </View>

        {error ? <ErrorState message={error} /> : null}

        {loading || !selectedApproval ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={160} />
          </View>
        ) : (
          <>
            <Card>
              <View style={[styles.statusRow, { marginBottom: spacing.md }]}>
                <AppText variant="heading">{selectedApproval.actionType}</AppText>
                <Badge
                  label={selectedApproval.status}
                  tone={
                    selectedApproval.status === 'approved'
                      ? 'success'
                      : selectedApproval.status === 'pending'
                        ? 'accent'
                        : 'danger'
                  }
                />
              </View>

              <AppText variant="display" tone="primary" style={{ marginBottom: spacing.md }}>
                Rs. {(selectedApproval.valuePaise / 100).toFixed(2)}
              </AppText>

              <ListRow
                title="Agent"
                subtitle={selectedApproval.agent ?? 'system'}
              />
              <ListRow
                title="Reason"
                subtitle={selectedApproval.reason || 'Policy threshold exceeded'}
              />
              <ListRow
                title="Expiry"
                subtitle={formatTimeLeft(selectedApproval.expiresAt)}
              />
              {selectedApproval.actionPayload ? (
                <View style={{ marginTop: spacing.sm }}>
                  <AppText variant="label" tone="secondary">
                    Data Used
                  </AppText>
                  <AppText variant="caption" tone="muted" style={{ marginTop: 4 }}>
                    {JSON.stringify(selectedApproval.actionPayload, null, 2)}
                  </AppText>
                </View>
              ) : null}
            </Card>

            {selectedApproval.status === 'pending' ? (
              <View style={[styles.actions, { gap: spacing.md }]}>
                <Button
                  testID="reject-btn"
                  title="Reject"
                  variant="danger"
                  disabled={deciding}
                  onPress={() => setRejectOpen(true)}
                  style={{ flex: 1 }}
                />
                <Button
                  testID="approve-btn"
                  title="Approve"
                  loading={deciding}
                  onPress={() => void handleApprove()}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </>
        )}
      </View>

      <BottomSheet
        visible={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject Action"
      >
        <View style={{ gap: spacing.md }}>
          <TextField
            testID="reject-reason-input"
            label="Reason (5–300 characters)"
            placeholder="Explain why this action is rejected"
            value={rejectReason}
            onChangeText={setRejectReason}
            error={reasonError}
            multiline
          />
          <Button
            testID="confirm-reject-btn"
            title="Confirm Rejection"
            variant="danger"
            loading={deciding}
            onPress={() => void handleRejectSubmit()}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actions: {
    flexDirection: 'row',
  },
});
