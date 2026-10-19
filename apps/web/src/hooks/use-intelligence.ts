'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useWorkspace } from '@/components/layout/workspace-provider';
import { apiClient } from '@/lib/api-client';

export const dataKey = ['intelligence'];
export function useCompetitors() {
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: [...dataKey, 'competitors'],
    queryFn: apiClient.competitors,
    select: (items) => items.filter((item) => item.companyId === companyId),
  });
}
export function usePages() {
  const competitors = useCompetitors();
  return useQuery({
    queryKey: [...dataKey, 'pages'],
    queryFn: apiClient.pages,
    enabled: Boolean(competitors.data),
    select: (items) =>
      items.filter((item) =>
        competitors.data?.some((competitor) => competitor.id === item.competitorId),
      ),
  });
}
export function useChanges() {
  const competitors = useCompetitors();
  return useQuery({
    queryKey: [...dataKey, 'changes'],
    queryFn: apiClient.changes,
    enabled: Boolean(competitors.data),
    select: (items) =>
      items.filter((item) =>
        competitors.data?.some((competitor) => competitor.id === item.competitorId),
      ),
  });
}
export function useBattlecards() {
  const competitors = useCompetitors();
  return useQuery({
    queryKey: [...dataKey, 'battlecards'],
    queryFn: apiClient.battlecards,
    enabled: Boolean(competitors.data),
    select: (items) =>
      items.filter((item) =>
        competitors.data?.some((competitor) => competitor.id === item.competitorId),
      ),
  });
}
export function useUsage() {
  return useQuery({ queryKey: [...dataKey, 'usage'], queryFn: apiClient.usage });
}
export function useSnapshots(pageId: string) {
  return useQuery({
    queryKey: [...dataKey, 'snapshots', pageId],
    queryFn: () => apiClient.snapshots(pageId),
  });
}
export function useRun(id: string | undefined) {
  return useQuery({
    queryKey: [...dataKey, 'run', id],
    queryFn: () => {
      if (!id) throw new Error('Run ID required');
      return apiClient.run(id);
    },
    enabled: Boolean(id),
    refetchInterval: (query) =>
      ['completed', 'failed'].includes(query.state.data?.status ?? '') ? false : 750,
  });
}
export function useCheckNow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: apiClient.check,
    onSuccess: () => client.invalidateQueries({ queryKey: dataKey }),
  });
}
