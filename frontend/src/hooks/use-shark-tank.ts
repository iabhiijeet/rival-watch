'use client';
import { type SharkTankQuery } from '@rivalwatch/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { dataKey } from '@/hooks/use-intelligence';
import { apiClient } from '@/lib/api-client';

export const sharkTankKey = [...dataKey, 'shark-tank'];

const staticQuery = {
  staleTime: 5 * 60_000,
  refetchInterval: false,
  refetchOnWindowFocus: false,
} as const;

export function useSharkTankSummary() {
  return useQuery({
    queryKey: [...sharkTankKey, 'summary'],
    queryFn: () => apiClient.sharkTankSummary(),
    ...staticQuery,
  });
}

export function useSharkTankStartups(input: SharkTankQuery) {
  return useQuery({
    queryKey: [...sharkTankKey, 'startups', input],
    queryFn: () => apiClient.sharkTankStartups(input),
    ...staticQuery,
  });
}

export function useSharkTankStartup(id: string | null) {
  return useQuery({
    queryKey: [...sharkTankKey, 'startup', id],
    queryFn: () => apiClient.sharkTankStartup(id ?? ''),
    enabled: Boolean(id),
    ...staticQuery,
  });
}

export function useDiscoverSharkTankCompetitors() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force = false }: { id: string; force?: boolean }) =>
      apiClient.discoverSharkTankCompetitors(id, force),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startup'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startups'] });
    },
  });
}

export function useSharkTankCompetitorStatus(enabled = true) {
  return useQuery({
    queryKey: [...sharkTankKey, 'competitors', 'status'],
    queryFn: () => apiClient.sharkTankCompetitorStatus(),
    enabled,
    ...staticQuery,
  });
}

export function useRunSharkTankCompetitorBatch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ limit = 10, force = false }: { limit?: number; force?: boolean } = {}) =>
      apiClient.runSharkTankCompetitorBatch(limit, force),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startup'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startups'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'competitors', 'status'] });
    },
  });
}

export function useResearchSharkTankScenario() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force = false }: { id: string; force?: boolean }) =>
      apiClient.researchSharkTankScenario(id, force),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startup'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startups'] });
    },
  });
}

export function useSharkTankEnrichmentStatus(enabled = true) {
  return useQuery({
    queryKey: [...sharkTankKey, 'enrichment', 'status'],
    queryFn: () => apiClient.sharkTankEnrichmentStatus(),
    enabled,
    ...staticQuery,
  });
}

export function useEnrichSharkTankStartup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force = false }: { id: string; force?: boolean }) =>
      apiClient.enrichSharkTankStartup(id, force),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startup'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startups'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'enrichment', 'status'] });
    },
  });
}

export function useRunSharkTankEnrichmentBatch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ limit = 10, force = false }: { limit?: number; force?: boolean } = {}) =>
      apiClient.runSharkTankEnrichmentBatch(limit, force),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startup'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'startups'] });
      void client.invalidateQueries({ queryKey: [...sharkTankKey, 'enrichment', 'status'] });
    },
  });
}
