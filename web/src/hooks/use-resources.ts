'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useResources(params?: { connectionId?: string; category?: string }) {
  return useQuery({
    queryKey: ['resources', params?.connectionId, params?.category],
    queryFn: () => api.resources.list(params),
  });
}

export function useResource(id: string) {
  return useQuery({
    queryKey: ['resources', 'detail', id],
    queryFn: () => api.resources.get(id),
    enabled: !!id,
  });
}

export function useCreateResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.resources.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}

export function useResourceAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      api.resources.action(id, action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}

export function useDeleteResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.resources.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}

export function useSyncResources() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.resources.sync,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}
