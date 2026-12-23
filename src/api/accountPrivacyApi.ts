import { z } from 'zod';
import { createIdempotencyKey, requestValidated } from '@api/client';
import { nullableFlag, nullableText } from '@api/schemaHelpers';
import type { ApiRequestOptions } from '@app-types/api';

export const accountPrivacySchema = z.object({
  restrictProcessing: nullableFlag(false),
  analytics: nullableFlag(true),
  marketing: nullableFlag(true),
  deviceAlerts: nullableFlag(true),
  canManageBusiness: nullableFlag(false),
});
export type AccountPrivacy = z.infer<typeof accountPrivacySchema>;

export const dataExportSchema = z.object({
  fileName: nullableText().transform(value => value ?? 'vemtap-data-export.json'),
  mimeType: nullableText().transform(value => value ?? 'application/json'),
  content: z
    .string()
    .nullish()
    .transform(value => value ?? ''),
  reference: nullableText().transform(value => value ?? ''),
});
export type DataExport = z.infer<typeof dataExportSchema>;

export const dataRequestSchema = z.object({
  id: z.string(),
  reference: nullableText(),
  type: z.enum(['export', 'rectification']),
  status: z.enum(['open', 'completed']),
  details: nullableText(),
  createdAt: z.string(),
  dueAt: z.string(),
  completedAt: nullableText(),
});
export type DataRequest = z.infer<typeof dataRequestSchema>;

export const dataRequestsSchema = z.object({
  data: z
    .array(dataRequestSchema)
    .nullish()
    .transform(value => value ?? []),
  total: z
    .number()
    .nullish()
    .transform(value => value ?? 0),
});
export type DataRequests = z.infer<typeof dataRequestsSchema>;

export const accountDeletionSchema = z.object({
  id: z.string(),
  status: z.string().default('completed'),
  submittedAt: nullableText(),
  completedAt: nullableText(),
  retainedNote: nullableText(),
});
export type AccountDeletionResult = z.infer<typeof accountDeletionSchema>;

export const accountPrivacyApi = {
  async get(options: ApiRequestOptions = {}): Promise<AccountPrivacy> {
    return requestValidated<AccountPrivacy>(
      { method: 'GET', url: '/account/privacy', ...options },
      accountPrivacySchema,
    );
  },

  async update(
    patch: Partial<Omit<AccountPrivacy, 'canManageBusiness'>>,
    options: ApiRequestOptions = {},
  ): Promise<AccountPrivacy> {
    return requestValidated<AccountPrivacy>(
      { method: 'PATCH', url: '/account/privacy', data: patch, ...options },
      accountPrivacySchema,
    );
  },

  async exportData(options: ApiRequestOptions = {}): Promise<DataExport> {
    return requestValidated<DataExport>(
      {
        method: 'POST',
        url: '/account/privacy/export',
        idempotencyKey: createIdempotencyKey(),
        ...options,
      },
      dataExportSchema,
    );
  },

  async requests(options: ApiRequestOptions = {}): Promise<DataRequests> {
    return requestValidated<DataRequests>(
      { method: 'GET', url: '/account/privacy/requests', ...options },
      dataRequestsSchema,
    );
  },

  async requestRectification(
    details: string,
    options: ApiRequestOptions = {},
  ): Promise<DataRequest> {
    return requestValidated<DataRequest>(
      {
        method: 'POST',
        url: '/account/privacy/requests',
        data: { type: 'rectification', details },
        idempotencyKey: createIdempotencyKey(),
        ...options,
      },
      dataRequestSchema,
    );
  },

  async updateNotificationPreferences(
    patch: Record<string, boolean>,
    options: ApiRequestOptions = {},
  ): Promise<Record<string, unknown>> {
    return requestValidated<Record<string, unknown>>(
      { method: 'PATCH', url: '/notifications/preferences', data: patch, ...options },
      z.record(z.string(), z.unknown()),
    );
  },

  async deleteAccount(
    payload: { reasonId?: string; feedback?: string } = {},
    options: ApiRequestOptions = {},
  ): Promise<AccountDeletionResult> {
    return requestValidated<AccountDeletionResult>(
      {
        method: 'POST',
        url: '/users/me/deletion-request',
        data: payload,
        idempotencyKey: createIdempotencyKey(),
        ...options,
      },
      accountDeletionSchema,
    );
  },
};
