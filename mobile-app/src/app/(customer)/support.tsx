import React from 'react';
import { AskAgentScreen } from '@/features/agents/AskAgentScreen';

const CUSTOMER_SUGGESTIONS = [
  'What is your return policy?',
  'Check status of ORD-2026-0001',
  'Request return and refund for ORD-2026-0001',
  'Recommend grocery products',
];

export default function CustomerSupportRoute() {
  return (
    <AskAgentScreen
      title="Customer Support AI"
      subtitle="Ask about store policies, order tracking, returns, or recommendations."
      suggestions={CUSTOMER_SUGGESTIONS}
    />
  );
}
