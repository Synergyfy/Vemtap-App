import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, type TwoFactorStatus } from '@api/authApi';
import { accountPrivacyApi, type AccountPrivacy } from '@api/accountPrivacyApi';
import { useAuthStore } from '@store/authStore';

export const securityKeys = {
  twoFactor: ['account', 'two-factor'] as const,
  privacy: ['account', 'privacy'] as const,
  dataRequests: ['account', 'privacy', 'requests'] as const,
};

export function useTwoFactorStatus(enabled = true) {
  const signedIn = useAuthStore(state => Boolean(state.user));
  return useQuery<TwoFactorStatus>({
    queryKey: securityKeys.twoFactor,
    queryFn: () => authApi.twoFactorStatus(),
    enabled: signedIn && enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useSetupTwoFactor() {
  return useMutation({
    mutationFn: (input: { currentPassword?: string } = {}) =>
      authApi.setupTwoFactor(input),
  });
}

export function useConfirmTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => authApi.confirmTwoFactor(code),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: securityKeys.twoFactor });
    },
  });
}

export function useReplaceTwoFactor() {
  return useMutation({
    mutationFn: (input: {
      currentPassword?: string;
      existingCode?: string;
      existingRecoveryCode?: string;
    }) => authApi.replaceTwoFactor(input),
  });
}

export function useDisableTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      currentPassword?: string;
      code?: string;
      recoveryCode?: string;
    }) => authApi.disableTwoFactor(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: securityKeys.twoFactor });
    },
  });
}

export function useRegenerateRecoveryCodes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      currentPassword?: string;
      code?: string;
      recoveryCode?: string;
    }) => authApi.regenerateRecoveryCodes(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: securityKeys.twoFactor });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      authApi.changePassword(input),
  });
}

export function useAccountPrivacy(enabled = true) {
  const signedIn = useAuthStore(state => Boolean(state.user));
  return useQuery<AccountPrivacy>({
    queryKey: securityKeys.privacy,
    queryFn: () => accountPrivacyApi.get(),
    enabled: signedIn && enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function useUpdateAccountPrivacy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Omit<AccountPrivacy, 'canManageBusiness'>>) =>
      accountPrivacyApi.update(patch),
    onSuccess: data => {
      queryClient.setQueryData(securityKeys.privacy, data);
    },
  });
}

export function useDataRequests(enabled = true) {
  const signedIn = useAuthStore(state => Boolean(state.user));
  return useQuery({
    queryKey: securityKeys.dataRequests,
    queryFn: () => accountPrivacyApi.requests(),
    enabled: signedIn && enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useRequestRectification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (details: string) => accountPrivacyApi.requestRectification(details),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: securityKeys.dataRequests });
    },
  });
}

export function useUpdateNotificationPrefs() {
  return useMutation({
    mutationFn: (patch: Record<string, boolean>) =>
      accountPrivacyApi.updateNotificationPreferences(patch),
  });
}

export function useExportAccountData() {
  return useMutation({
    mutationFn: () => accountPrivacyApi.exportData(),
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: (payload: { reasonId?: string; feedback?: string } = {}) =>
      accountPrivacyApi.deleteAccount(payload),
  });
}
