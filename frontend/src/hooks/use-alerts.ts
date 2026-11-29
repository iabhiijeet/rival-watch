'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useWorkspace } from '@/components/layout/workspace-provider';
import { dataKey } from '@/hooks/use-intelligence';
import { apiClient } from '@/lib/api-client';

export const alertsKey = [...dataKey, 'alerts'];

export function useAlertRules() {
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: [...alertsKey, 'rules', companyId],
    queryFn: () => apiClient.alertRules(companyId),
    enabled: Boolean(companyId),
  });
}

export function useNotifications(unreadOnly = false) {
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: [...alertsKey, 'notifications', companyId, unreadOnly],
    queryFn: () => apiClient.notifications(companyId, unreadOnly),
    enabled: Boolean(companyId),
  });
}

export function useUnreadCount() {
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: [...alertsKey, 'unread', companyId],
    queryFn: () => apiClient.unreadCount(companyId),
    enabled: Boolean(companyId),
  });
}

function useAlertMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: alertsKey });
    },
  });
}

export function useCreateAlertRule() {
  const { companyId } = useWorkspace();
  return useAlertMutation(
    (input: {
      name: string;
      classification: 'noise' | 'minor' | 'significant';
      competitorId?: string | null;
      keyword?: string | null;
    }) => apiClient.createAlertRule({ ...input, companyId: companyId ?? '' }),
  );
}

export function useUpdateAlertRule() {
  return useAlertMutation((input: { id: string; enabled?: boolean; name?: string }) =>
    apiClient.updateAlertRule(input.id, {
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
    }),
  );
}

export function useDeleteAlertRule() {
  return useAlertMutation((id: string) => apiClient.deleteAlertRule(id));
}

export function useMarkNotificationRead() {
  return useAlertMutation((id: string) => apiClient.markNotificationRead(id));
}

export function useMarkAllNotificationsRead() {
  const { companyId } = useWorkspace();
  return useAlertMutation(() => apiClient.markAllNotificationsRead(companyId));
}
