import { useQuery } from '@tanstack/react-query';
import { referralsApi, type MyReferrals } from '@api/referralsApi';
import { useAuthStore } from '@store/authStore';

export const referralKeys = {
  me: ['referrals', 'me'] as const,
};

/** The signed-in account's own referral code and who has used it. */
export function useMyReferrals(enabled = true) {
  const signedIn = useAuthStore(state => Boolean(state.user));
  return useQuery<MyReferrals>({
    queryKey: referralKeys.me,
    queryFn: () => referralsApi.me(),
    enabled: signedIn && enabled,
    staleTime: 60_000,
  });
}
