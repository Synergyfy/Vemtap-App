import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addressesApi, type AddressInput, type SavedAddress } from '@api/addressesApi';
import { useAuthStore } from '@store/authStore';

export const addressKeys = {
  all: ['me', 'addresses'] as const,
};

/** Saved delivery addresses. Default first, then oldest. */
export function useAddresses(enabled = true) {
  const signedIn = useAuthStore(state => Boolean(state.user));
  return useQuery<SavedAddress[]>({
    queryKey: addressKeys.all,
    queryFn: () => addressesApi.list(),
    enabled: signedIn && enabled,
    staleTime: 60_000,
  });
}

export function useCreateAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddressInput) => addressesApi.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressKeys.all }),
  });
}

export function useUpdateAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { id: string; input: Partial<AddressInput> }) =>
      addressesApi.update(variables.id, variables.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressKeys.all }),
  });
}

export function useSetDefaultAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => addressesApi.setDefault(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressKeys.all }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => addressesApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressKeys.all }),
  });
}
