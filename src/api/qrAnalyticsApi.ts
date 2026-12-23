import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

export const qrAnalyticsTypeSchema = z.enum([
  'store',
  'business',
  'branch',
  'device',
  'category',
  'product',
  'cluster',
  'qr-thrive',
  'other',
]);

export const qrAnalyticsCountsSchema = z.object({
  scans: z.number().int().nonnegative(),
  clicks: z.number().int().nonnegative(),
  uniqueVisitors: z.number().int().nonnegative(),
});

export type QrAnalyticsType = z.infer<typeof qrAnalyticsTypeSchema>;
export type QrAnalyticsCounts = z.infer<typeof qrAnalyticsCountsSchema>;

export const qrAnalyticsApi = {
  summary(
    qrType: QrAnalyticsType,
    qrId: string,
    options: ApiRequestOptions = {},
  ): Promise<QrAnalyticsCounts> {
    const validatedId = z.string().trim().min(1).max(160).parse(qrId);
    return requestValidated(
      {
        method: 'GET',
        url: '/qr-analytics/summary',
        params: { qrType, qrId: validatedId },
        ...options,
      },
      qrAnalyticsCountsSchema,
    );
  },
};
