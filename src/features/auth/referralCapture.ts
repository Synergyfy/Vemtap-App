import AsyncStorage from '@react-native-async-storage/async-storage';
import { referralsApi } from '@api/referralsApi';
import { logger } from '@utils/logger';

const KEY = 'vemtap.pendingReferralCode';

export function normalizeReferralCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export async function getPendingReferralCode(): Promise<string | null> {
  try {
    const value = await AsyncStorage.getItem(KEY);
    const normalized = value ? normalizeReferralCode(value) : '';
    return normalized || null;
  } catch {
    return null;
  }
}

export async function setPendingReferralCode(code: string): Promise<void> {
  const normalized = normalizeReferralCode(code);
  if (!normalized) {
    await clearPendingReferralCode();
    return;
  }
  try {
    await AsyncStorage.setItem(KEY, normalized);
  } catch {}
}

export async function clearPendingReferralCode(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
}

export async function claimRegistrationReferral(
  enteredCode?: string | null,
): Promise<void> {
  const code = enteredCode?.trim() || (await getPendingReferralCode());
  if (!code) return;
  try {
    await referralsApi.claim(code);
    await clearPendingReferralCode();
  } catch (error) {
    logger.warn('auth', 'Failed to claim signup referral', {
      code,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
