'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useActivity(params?: { limit?: number; connectionId?: string }) {
  return useQuery({
    queryKey: ['activity', params],
    queryFn: () => api.activity.list(params),
    refetchInterval: 5000,
  });
}
