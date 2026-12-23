import { z } from 'zod';
import { requestValidated } from '@api/client';
import { nullableFlag } from '@api/schemaHelpers';
import type { ApiRequestOptions } from '@app-types/api';

/**
 * Customer saved addresses — `GET/POST/PATCH/DELETE /me/addresses`.
 *
 * Backend contract (`modules/addresses`):
 *  - `GET /me/addresses` answers `{ data, total }`, default first then oldest.
 *  - `POST` returns the created `CustomerAddress`; the first address is always
 *    made default by the server.
 *  - `POST /:id/default` is idempotent and returns the promoted address.
 *  - `DELETE /:id` answers `204 No Content`.
 */

const coordinate = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform(value => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });

export const savedAddressSchema = z.object({
  id: z.string(),
  label: z.string(),
  line: z.string(),
  area: z
    .string()
    .nullish()
    .transform(value => value ?? null),
  notes: z
    .string()
    .nullish()
    .transform(value => value ?? null),
  latitude: coordinate,
  longitude: coordinate,
  isDefault: nullableFlag(false),
});
export type SavedAddress = z.infer<typeof savedAddressSchema>;

export const addressListSchema = z.object({
  data: z
    .array(savedAddressSchema)
    .nullish()
    .transform(value => value ?? []),
  total: z
    .number()
    .nullish()
    .transform(value => value ?? 0),
});
export type AddressList = z.infer<typeof addressListSchema>;

export interface AddressInput {
  label: string;
  line: string;
  area?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

export const addressesApi = {
  async list(options: ApiRequestOptions = {}): Promise<SavedAddress[]> {
    const page = await requestValidated<AddressList>(
      { method: 'GET', url: '/me/addresses', ...options },
      addressListSchema,
    );
    return page.data;
  },

  async create(
    input: AddressInput,
    options: ApiRequestOptions = {},
  ): Promise<SavedAddress> {
    return requestValidated<SavedAddress>(
      { method: 'POST', url: '/me/addresses', data: input, ...options },
      savedAddressSchema,
    );
  },

  async update(
    id: string,
    input: Partial<AddressInput>,
    options: ApiRequestOptions = {},
  ): Promise<SavedAddress> {
    return requestValidated<SavedAddress>(
      { method: 'PATCH', url: `/me/addresses/${id}`, data: input, ...options },
      savedAddressSchema,
    );
  },

  async setDefault(id: string, options: ApiRequestOptions = {}): Promise<SavedAddress> {
    return requestValidated<SavedAddress>(
      { method: 'POST', url: `/me/addresses/${id}/default`, ...options },
      savedAddressSchema,
    );
  },

  async remove(id: string, options: ApiRequestOptions = {}): Promise<void> {
    await requestValidated<unknown>(
      { method: 'DELETE', url: `/me/addresses/${id}`, ...options },
      z.unknown(),
    );
  },
};
