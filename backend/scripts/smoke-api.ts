import 'dotenv/config';

import assert from 'node:assert/strict';

import {
  agentEventSchema,
  agentRunResponseSchema,
  chatResponseSchema,
  healthResponseSchema,
  usageResponseSchema,
} from '../src/shared/index.js';

const base = (process.env.API_PUBLIC_URL ?? 'http://localhost:4000').replace(/\/$/, '');
async function json(path: string, body?: unknown) {
  const response = await fetch(
    `${base}${path}`,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  assert(response.ok, `${path} returned ${response.status}`);
  const value: unknown = await response.json();
  return value;
}
async function waitForRun(id: string) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const run = agentRunResponseSchema.parse(await json(`/agent-runs/${id}`)).data;
    if (run.status === 'completed') return run;
    assert.notEqual(run.status, 'failed', run.error ?? 'Run failed');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Run ${id} did not finish in ten seconds`);
}

healthResponseSchema.parse(await json('/health'));
const controller = new AbortController();
const response = await fetch(`${base}/events`, { signal: controller.signal });
assert(response.ok && response.headers.get('content-type')?.includes('text/event-stream'));
assert(response.body);
const reader = response.body.getReader();
const decoder = new TextDecoder();
const events: { runId: string; type: string; node: string }[] = [];
const collect = (async () => {
  let buffer = '';
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) return;
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines)
      if (line.startsWith('data: ')) events.push(agentEventSchema.parse(JSON.parse(line.slice(6))));
  }
})();
// Attach a rejection handler immediately; cancellation can happen between awaits below.
const collected = collect.catch((error: unknown) => {
  if (!controller.signal.aborted) throw error;
});
try {
  // Live instances reject this route before any research call is attempted.
  const demo = agentRunResponseSchema.parse(await json('/demo/simulate-change', {})).data;
  await waitForRun(demo.id);
  const onboard = agentRunResponseSchema.parse(
    await json('/onboarding/start', { websiteUrl: 'https://acme.example' }),
  ).data;
  await waitForRun(onboard.id);
  const chat = chatResponseSchema.parse(
    await json('/chat', { message: 'What has Orbitly changed this month?' }),
  );
  assert(chat.answer.includes('Orbitly'));
  const usage = usageResponseSchema.parse(await json('/usage')).data;
  assert.equal(usage.creditsUsed, 0);
  assert.equal(usage.unknownCreditCalls, 0);
  for (
    let attempt = 0;
    attempt < 20 &&
    !events.some((event) => event.runId === demo.id && event.type === 'run.completed');
    attempt += 1
  ) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert(
    events.some((event) => event.runId === demo.id && event.node === 'strategize'),
    'Expected a live strategy event',
  );
  assert(
    events.some((event) => event.runId === demo.id && event.type === 'run.completed'),
    'Expected a completed event',
  );
  console.info('Mock API smoke passed: health, demo, onboarding, history chat, usage, and SSE.');
} finally {
  controller.abort();
  await collected;
}
