'use client';
import type { Classification } from '@rivalwatch/shared';
import { BellRing, Check, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';

import { useWorkspace } from '@/components/layout/workspace-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import {
  useAlertRules,
  useCreateAlertRule,
  useDeleteAlertRule,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUpdateAlertRule,
} from '@/hooks/use-alerts';
import { useCompetitors } from '@/hooks/use-intelligence';
import { errorMessage, formatTime } from '@/lib/utils';

const classifications: Classification[] = ['significant', 'minor', 'noise'];

function RuleForm() {
  const { companyId } = useWorkspace();
  const competitors = useCompetitors();
  const create = useCreateAlertRule();
  const [name, setName] = useState('');
  const [classification, setClassification] = useState<Classification>('significant');
  const [competitorId, setCompetitorId] = useState('');
  const [keyword, setKeyword] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!companyId || !name.trim()) return;
    create.mutate(
      {
        name: name.trim(),
        classification,
        ...(competitorId ? { competitorId } : {}),
        ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
      },
      { onSuccess: () => setName('') },
    );
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_150px_1fr_1fr_auto]">
      <label className="text-xs">
        Rule name
        <Input
          className="mt-1"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Pricing moves"
          maxLength={120}
          required
        />
      </label>
      <label className="text-xs">
        Severity
        <select
          className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-sm"
          value={classification}
          onChange={(event) => setClassification(event.target.value as Classification)}
        >
          {classifications.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs">
        Competitor
        <select
          className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-sm"
          value={competitorId}
          onChange={(event) => setCompetitorId(event.target.value)}
        >
          <option value="">Anyone</option>
          {competitors.data?.map((competitor) => (
            <option key={competitor.id} value={competitor.id}>
              {competitor.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs">
        Keyword (optional)
        <Input
          className="mt-1"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="e.g. price"
          maxLength={120}
        />
      </label>
      <Button type="submit" className="sm:self-end" disabled={create.isPending || !companyId}>
        <Plus />
        Add rule
      </Button>
      {create.error && (
        <p role="alert" className="text-xs text-destructive sm:col-span-5">
          {errorMessage(create.error)}
        </p>
      )}
    </form>
  );
}

function Rules() {
  const rules = useAlertRules();
  const update = useUpdateAlertRule();
  const remove = useDeleteAlertRule();
  if (rules.isPending) return <LoadingState label="Loading alert rules…" />;
  if (rules.isError)
    return (
      <ErrorState
        message={errorMessage(rules.error)}
        retry={() => {
          void rules.refetch();
        }}
      />
    );
  if (!rules.data.length)
    return (
      <EmptyState
        title="No alert rules yet"
        detail="Add a rule to get in-app notifications when a matching change is detected."
      />
    );
  return (
    <ul className="divide-y">
      {rules.data.map((rule) => (
        <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{rule.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {rule.classification}
              {rule.keyword ? ` · contains “${rule.keyword}”` : ''}
              {rule.competitorId ? ' · one competitor' : ' · all competitors'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              aria-pressed={rule.enabled}
              onClick={() => update.mutate({ id: rule.id, enabled: !rule.enabled })}
            >
              {rule.enabled ? 'Enabled' : 'Paused'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Delete ${rule.name}`}
              disabled={remove.isPending}
              onClick={() => remove.mutate(rule.id)}
            >
              <Trash2 />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Inbox() {
  const { companyId } = useWorkspace();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const notifications = useNotifications(unreadOnly);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant={unreadOnly ? 'default' : 'outline'}
          onClick={() => setUnreadOnly((value) => !value)}
        >
          {unreadOnly ? 'Showing unread' : 'Show unread only'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={markAll.isPending || !companyId}
          onClick={() => markAll.mutate()}
        >
          <Check />
          Mark all read
        </Button>
      </div>
      {notifications.isPending ? (
        <LoadingState label="Loading notifications…" />
      ) : notifications.isError ? (
        <ErrorState
          message={errorMessage(notifications.error)}
          retry={() => {
            void notifications.refetch();
          }}
        />
      ) : !notifications.data.length ? (
        <EmptyState
          title="Your inbox is clear"
          detail="Alerts appear here as soon as a tracked page changes in a way your rules care about."
        />
      ) : (
        <ul className="divide-y">
          {notifications.data.map((notification) => (
            <li
              key={notification.id}
              className="flex flex-wrap items-start justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {notification.title}
                  {!notification.readAt && (
                    <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">
                      New
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatTime(notification.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {notification.changeId && (
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/changes">Review</Link>
                  </Button>
                )}
                {!notification.readAt && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => markRead.mutate(notification.id)}
                    aria-label={`Mark ${notification.title} as read`}
                  >
                    <Check />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {markRead.error && <ErrorState message={errorMessage(markRead.error)} />}
      {markAll.error && <ErrorState message={errorMessage(markAll.error)} />}
    </div>
  );
}

export function AlertsWorkspace() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-primary uppercase">
          Never miss a move
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Alerts</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose which changes deserve your attention. Notifications are stored in your workspace.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Alert rules</CardTitle>
          <p className="text-xs text-muted-foreground">
            A default rule notifies you about significant changes. Add keyword or competitor rules
            for tighter focus.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <RuleForm />
          <Rules />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing aria-hidden="true" className="size-4" />
            Notification inbox
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Inbox />
        </CardContent>
      </Card>
    </div>
  );
}
