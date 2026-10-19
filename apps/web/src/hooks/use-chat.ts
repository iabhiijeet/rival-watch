'use client';
import { useEffect, useRef, useState } from 'react';

import { streamChat } from '@/lib/api-client';
import { errorMessage } from '@/lib/utils';
export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string };
export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  const send = async (message: string, competitorId?: string) => {
    if (active.current || !message.trim()) return;
    const controller = new AbortController();
    active.current = controller;
    const id = crypto.randomUUID();
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: 'user', content: message },
      { id, role: 'assistant', content: '' },
    ]);
    setPending(true);
    setError(null);
    try {
      await streamChat(
        { message, ...(competitorId ? { competitorId } : {}) },
        (event) => {
          setMessages((current) =>
            current.map((item) =>
              item.id !== id
                ? item
                : {
                    ...item,
                    content:
                      event.type === 'reset'
                        ? ''
                        : event.type === 'delta'
                          ? item.content + event.text
                          : event.type === 'done'
                            ? event.answer
                            : item.content,
                  },
            ),
          );
        },
        controller.signal,
      );
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(false);
      }
    }
  };
  const cancel = () => {
    active.current?.abort();
    active.current = null;
    setPending(false);
    setError('Answer stopped. Any partial answer above may be incomplete.');
  };
  return { messages, pending, error, send, cancel };
}
