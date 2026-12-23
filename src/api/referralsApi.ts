import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

/**
 * Referrals — the signed-in account's own code and who used it
 * (`GET /referrals/me`).
 *
 * The backend resolves personal codes for customers and business codes for
 * owners/managers; the response shape is the same for both.
 */

export const referralAudienceSchema = z.enum(['customer', 'business']);
export type ReferralAudience = z.infer<typeof referralAudienceSchema>;

export const referralEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  type: referralAudienceSchema,
  joinedAt: z.string(),
});
export type ReferralEntry = z.infer<typeof referralEntrySchema>;

export const myReferralsSchema = z.object({
  code: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  audience: referralAudienceSchema.nullish().transform(value => value ?? 'customer'),
  totalReferrals: z
    .number()
    .nullish()
    .transform(value => value ?? 0),
  referrals: z
    .array(referralEntrySchema)
    .nullish()
    .transform(value => value ?? []),
});
export type MyReferrals = z.infer<typeof myReferralsSchema>;

export const referrerInfoSchema = z.object({
  code: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  firstName: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  lastName: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  fullName: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  name: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  avatarUrl: z
    .string()
    .nullish()
    .transform(value => value ?? null),
});
export type ReferrerInfo = z.infer<typeof referrerInfoSchema>;

export const referralsApi = {
  async me(options: ApiRequestOptions = {}): Promise<MyReferrals> {
    return requestValidated<MyReferrals>(
      { method: 'GET', url: '/referrals/me', ...options },
      myReferralsSchema,
    );
  },

  async lookup(code: string, options: ApiRequestOptions = {}): Promise<ReferrerInfo> {
    return requestValidated<ReferrerInfo>(
      { method: 'GET', url: `/referrals/lookup/${encodeURIComponent(code)}`, ...options },
      referrerInfoSchema,
    );
  },

  async claim(
    code: string,
    options: ApiRequestOptions = {},
  ): Promise<{ message: string }> {
    return requestValidated<{ message: string }>(
      { method: 'POST', url: '/referrals/claim', data: { code }, ...options },
      z.object({
        message: z
          .string()
          .nullish()
          .transform(value => value ?? ''),
      }),
    );
  },
};
