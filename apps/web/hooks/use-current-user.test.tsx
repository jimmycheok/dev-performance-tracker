import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockGet = vi.fn();

vi.mock('@/lib/api-client', () => ({
  default: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

let mockAccessToken: string | null = 'test-token';

vi.mock('@/store/auth.store', () => ({
  useAuthStore: () => ({
    accessToken: mockAccessToken,
  }),
}));

import { useCurrentUser } from './use-current-user';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };
}

describe('useCurrentUser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAccessToken = 'test-token';
  });

  it('fetches and returns the current user', async () => {
    const mockUser = {
      id: 'u1',
      name: 'Alice',
      email: 'alice@test.com',
      role: 'DEVELOPER',
      avatarUrl: null,
    };

    mockGet.mockResolvedValueOnce({ data: { data: mockUser } });

    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isError).toBe(false);
    expect(mockGet).toHaveBeenCalledWith('/api/v1/users/me');
  });

  it('does not fetch when accessToken is null', async () => {
    mockAccessToken = null;

    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockGet).not.toHaveBeenCalled();
    expect(result.current.user).toBeNull();
  });

  it('returns null user on API failure', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: createWrapper(),
    });

    await waitFor(
      () => {
        expect(result.current.isLoading).toBe(false);
      },
      { timeout: 10000 },
    );

    expect(result.current.user).toBeNull();
  });
});
