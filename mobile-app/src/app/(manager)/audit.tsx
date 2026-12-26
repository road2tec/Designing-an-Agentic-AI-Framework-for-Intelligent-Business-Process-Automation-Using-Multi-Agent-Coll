import React from 'react';
import { PlaceholderTabScreen } from '@/features/shared/PlaceholderTabScreen';

export default function ManagerAuditScreen() {
  return (
    <PlaceholderTabScreen
      title="Audit Log"
      stepLabel="Step 3"
      icon="document-text-outline"
      description="Inspect the append-only audit trail of every AI agent decision, tool call, and human approval."
    />
  );
}
