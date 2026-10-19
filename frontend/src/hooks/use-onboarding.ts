'use client';
import { onboardingResultSchema } from '@rivalwatch/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { dataKey, useRun } from '@/hooks/use-intelligence';
import { apiClient } from '@/lib/api-client';
export function useOnboarding() {
  const [removed, setRemoved] = useState<string[]>([]);
  const client = useQueryClient();
  const discovery = useMutation({
    mutationFn: apiClient.onboard,
    onSuccess: () => {
      setRemoved([]);
      tracking.reset();
    },
  });
  const run = useRun(discovery.data?.id);
  const result = onboardingResultSchema.safeParse(run.data?.result);
  const tracking = useMutation({
    mutationFn: (urls: string[]) => {
      if (!discovery.data) throw new Error('Discover competitors first');
      return apiClient.confirm(discovery.data.id, urls);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: dataKey }),
  });
  const trackingRun = useRun(tracking.data?.id);
  const suggestions = result.success ? result.data.suggestions : [];
  const selected = suggestions.filter((item) => !removed.includes(item.websiteUrl));
  const toggle = (url: string) =>
    setRemoved((current) =>
      current.includes(url) ? current.filter((item) => item !== url) : [...current, url],
    );
  return {
    discovery,
    run,
    suggestions,
    selected,
    toggle,
    removed,
    tracking,
    trackingRun,
    invalidResult: run.data?.status === 'completed' && !result.success,
    companyId: result.success ? result.data.company.id : undefined,
  };
}
