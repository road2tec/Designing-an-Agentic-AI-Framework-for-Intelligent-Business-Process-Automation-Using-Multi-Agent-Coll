import React from 'react';
import { PlaceholderTabScreen } from '@/features/shared/PlaceholderTabScreen';

export default function OwnerPoliciesScreen() {
  return (
    <PlaceholderTabScreen
      title="Governance Policies"
      stepLabel="Step 3"
      icon="shield-checkmark-outline"
      description="Configure refund limits, purchase order approval rules, and approval expiry timeouts."
    />
  );
}
