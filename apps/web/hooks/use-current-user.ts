'use client';

import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { useAuthStore, type AuthUser } from '@/store/auth.store';

interface MeResponse {
  data: AuthUser & { avatarUrl?: string | null };
}

export function useCurrentUser() {
  const { accessToken } = useAuthStore();

  const query = useQuery({
    queryKey: ['users', 'me'],
    queryFn: async () => {
      const response = await apiClient.get<MeResponse>('/api/v1/users/me');
      return response.data.data;
    },
    enabled: !!accessToken,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });

  return {
    user: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
