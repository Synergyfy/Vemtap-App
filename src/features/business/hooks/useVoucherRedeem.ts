import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { claimApi, type ScannedVoucher } from '@api/claimApi';

export const voucherKeys = {
  lookup: (idOrCode: string) => ['business', 'voucher', idOrCode] as const,
};

/** Looks up a customer voucher for the signed-in merchant (`GET /catalogue/offers/claim/lookup/:id`). */
export function useLookupVoucher(idOrCode: string | null) {
  const trimmed = idOrCode?.trim() ?? '';
  return useQuery<ScannedVoucher>({
    queryKey: voucherKeys.lookup(trimmed),
    queryFn: () => claimApi.lookupVoucher(trimmed),
    enabled: Boolean(trimmed),
    retry: false,
  });
}

/** Redeems an active voucher (`POST /catalogue/offers/claim/redeem/:code`). */
export function useRedeemVoucher() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (claimCode: string) => claimApi.redeemVoucher(claimCode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', 'voucher'] });
      queryClient.invalidateQueries({ queryKey: ['business'] });
    },
  });
}
