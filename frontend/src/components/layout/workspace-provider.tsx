'use client';
import type { Company } from '@rivalwatch/shared';
import { useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useSyncExternalStore } from 'react';

import { apiClient } from '@/lib/api-client';

const WorkspaceContext = createContext<{
  companyId: string | undefined;
  companies: Company[];
  selectCompany: (id: string) => void;
}>({ companyId: undefined, companies: [], selectCompany: () => undefined });
function subscribe(listener: () => void) {
  window.addEventListener('storage', listener);
  window.addEventListener('rivalwatch-workspace', listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('rivalwatch-workspace', listener);
  };
}
function snapshot() {
  try {
    return localStorage.getItem('rivalwatch-company') ?? undefined;
  } catch {
    return undefined;
  }
}
function selectCompany(id: string) {
  try {
    localStorage.setItem('rivalwatch-company', id);
  } catch {
    /* Storage may be disabled; the query still loads the default workspace. */
  }
  window.dispatchEvent(new Event('rivalwatch-workspace'));
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const companies = useQuery({
    queryKey: ['intelligence', 'companies'],
    queryFn: apiClient.companies,
  });
  const selected = useSyncExternalStore(subscribe, snapshot, () => undefined);
  const companyId = selected ?? companies.data?.[0]?.id;
  return (
    <WorkspaceContext.Provider
      value={{ companyId, companies: companies.data ?? [], selectCompany }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
export const useWorkspace = () => useContext(WorkspaceContext);
