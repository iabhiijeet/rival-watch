'use client';
import { MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/view-state';
import { useChat } from '@/hooks/use-chat';
import { useCompetitors } from '@/hooks/use-intelligence';
export function ChatPanel() {
  const { messages, pending, error, send, cancel } = useChat();
  const [message, setMessage] = useState('');
  const [competitorId, setCompetitorId] = useState('');
  const competitors = useCompetitors();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="size-4 text-primary" />
          Ask your intelligence
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Answers grounded in stored competitor history.
        </p>
      </CardHeader>
      <CardContent>
        <label className="text-xs text-muted-foreground" htmlFor="chat-competitor">
          Scope
        </label>
        <select
          id="chat-competitor"
          className="mb-4 mt-1 w-full rounded-lg border bg-background p-2 text-xs"
          value={competitorId}
          onChange={(event) => setCompetitorId(event.target.value)}
        >
          <option value="">All competitors</option>
          {competitors.data?.map((competitor) => (
            <option key={competitor.id} value={competitor.id}>
              {competitor.name}
            </option>
          ))}
        </select>
        {!messages.length && (
          <p className="mb-4 rounded-lg bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">
            Try “What has Orbitly changed this month?”
          </p>
        )}
        <div
          role="log"
          aria-label="Chat messages"
          aria-live="polite"
          aria-busy={pending}
          className="max-h-96 space-y-3 overflow-auto"
        >
          {messages.map((item) => (
            <div
              key={item.id}
              className={
                item.role === 'user'
                  ? 'rounded-lg bg-primary/10 p-3 text-sm'
                  : 'rounded-lg bg-muted/50 p-3 text-sm'
              }
            >
              <p className="mb-1 text-[10px] font-semibold text-muted-foreground uppercase">
                {item.role === 'user' ? 'You' : 'RivalWatch'}
              </p>
              <p className="whitespace-pre-wrap break-words text-xs leading-6">
                {item.content || (pending ? 'Thinking…' : 'No answer received.')}
              </p>
            </div>
          ))}
        </div>
        {error && <ErrorState message={error} />}
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const question = message.trim();
            if (!question || pending) return;
            setMessage('');
            void send(question, competitorId || undefined);
          }}
        >
          <label className="sr-only" htmlFor="chat-message">
            Ask a question
          </label>
          <Input
            id="chat-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Ask about a competitor…"
            disabled={pending}
            required
            maxLength={4000}
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send question"
            disabled={pending || !message.trim()}
          >
            <Send />
          </Button>
        </form>
        {pending && (
          <Button className="mt-2" variant="ghost" size="sm" onClick={cancel}>
            Stop answer
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
