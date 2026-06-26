'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useBilling(connectionId: string) {
  return useQuery({
    queryKey: ['billing', connectionId],
    queryFn: () => api.billing.get(connectionId),
    enabled: !!connectionId,
  });
}
