import { AgentFeed } from '@/components/agent-feed/agent-feed';
export default function AgentsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Your agent, at work.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Follow every tool call, decision, and recommendation in real time.
        </p>
      </div>
      <AgentFeed />
    </div>
  );
}
