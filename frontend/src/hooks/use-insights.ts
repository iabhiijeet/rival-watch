'use client';
import { useQuery } from '@tanstack/react-query';

import { useWorkspace } from '@/components/layout/workspace-provider';
import { dataKey } from '@/hooks/use-intelligence';
import { apiClient } from '@/lib/api-client';

export function useInsights(days: number) {
  const { companyId } = useWorkspace();
  return useQuery({
    queryKey: [...dataKey, 'insights', companyId, days],
    queryFn: () => apiClient.insights(companyId, days),
    enabled: Boolean(companyId),
  });
}
