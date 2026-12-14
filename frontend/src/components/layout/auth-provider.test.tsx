// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider, useAuth } from '@/components/layout/auth-provider';
import { apiClient } from '@/lib/api-client';

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    authMe: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    signup: vi.fn(),
  },
}));

const user = {
  id: '1c8e9e1a-96ef-4320-8fc5-4db821121001',
  email: 'founder@example.com',
  name: 'Test Founder',
  createdAt: '2026-12-15T00:00:00.000Z',
};

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.mocked(apiClient.authMe).mockResolvedValue(null);
    vi.mocked(apiClient.logout).mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('starts as a guest when no session is stored', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('guest'));
    expect(result.current.user).toBeNull();
  });

  it('tracks sign-in and sign-out', async () => {
    vi.mocked(apiClient.login).mockResolvedValue(user);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('guest'));
    await act(async () => {
      await result.current.signIn(user.email, 'password123');
    });
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(user);
    await act(async () => {
      await result.current.signOut();
    });
    expect(result.current.status).toBe('guest');
    expect(apiClient.logout).toHaveBeenCalledOnce();
  });
});
