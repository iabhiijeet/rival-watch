// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { changeSchema } from '@rivalwatch/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ChangeCard } from '@/components/changes/change-card';
const change = changeSchema.parse({
  id: '1c8e9e1a-96ef-4320-8fc5-4db821121001',
  competitorId: '1c8e9e1a-96ef-4320-8fc5-4db821121002',
  pageId: '1c8e9e1a-96ef-4320-8fc5-4db821121003',
  agentRunId: '1c8e9e1a-96ef-4320-8fc5-4db821121004',
  previousSnapshotId: null,
  currentSnapshotId: '1c8e9e1a-96ef-4320-8fc5-4db821121005',
  summary: 'Orbitly cut its price',
  diff: '--- before\n+++ after\n-Pro: $49/month\n+Pro: $39/month',
  classification: 'significant',
  reasoning: 'The published price dropped by $10.',
  impact: 'Buyers may compare entry costs.',
  recommendation: 'Refresh the sales comparison.',
  detectedAt: '2026-10-19T12:00:00.000Z',
});
afterEach(cleanup);
describe('ChangeCard', () => {
  it('renders severity, reasoning, recommendation, and both sides of the diff', () => {
    render(<ChangeCard change={change} competitorName="Orbitly" />);
    expect(screen.getByText('significant')).toBeInTheDocument();
    expect(screen.getByText(change.reasoning)).toBeInTheDocument();
    expect(screen.getByText(change.recommendation!)).toBeInTheDocument();
    expect(screen.getByLabelText('before diff')).toHaveTextContent('Pro: $49/month');
    expect(screen.getByLabelText('before diff')).not.toHaveTextContent('Pro: $39/month');
    expect(screen.getByLabelText('after diff')).toHaveTextContent('Pro: $39/month');
  });
  it('escapes captured content and handles a change without strategy or screenshot', () => {
    const { container } = render(
      <ChangeCard
        change={{
          ...change,
          diff: '+<script>alert(1)</script>',
          recommendation: null,
          impact: null,
          classification: 'noise',
        }}
        competitorName="Orbitly"
      />,
    );
    expect(container.querySelector('script')).toBeNull();
    expect(screen.queryByText('Recommended response')).not.toBeInTheDocument();
    expect(screen.queryByText('Captured screenshot')).not.toBeInTheDocument();
    expect(screen.getByLabelText('after diff')).toHaveTextContent('<script>alert(1)</script>');
  });
});
