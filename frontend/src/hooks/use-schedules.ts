'use client';
import type { ScheduleInterval } from '@rivalwatch/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useWorkspace } from '@/components/layout/workspace-provider';
import { dataKey } from '@/hooks/use-intelligence';
import { apiClient } from '@/lib/api-client';

export const schedulesKey = [...dataKey, 'schedules'];

export function useSchedules() {
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: [...schedulesKey, companyId],
    queryFn: () => apiClient.schedules(companyId),
    enabled: Boolean(companyId),
  });
}

export function useUpsertSchedule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { pageId: string; intervalMinutes: ScheduleInterval; enabled?: boolean }) =>
      apiClient.upsertSchedule(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: schedulesKey });
      void client.invalidateQueries({ queryKey: dataKey });
    },
  });
}

export function useDeleteSchedule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.deleteSchedule(id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: schedulesKey });
    },
  });
}
