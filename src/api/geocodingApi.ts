import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

const placeSchema = z.object({
  district: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  label: z.string().nullable().optional(),
  addressLine: z.string().nullable().optional(),
  street: z.string().nullable().optional(),
  area: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  placeId: z.string().nullable().optional(),
  addressComponents: z.record(z.string(), z.string().nullable()).optional(),
});

export const geocodedPointSchema = placeSchema.extend({
  lat: z.number(),
  lng: z.number(),
});

export const geocodedSuggestionSchema = geocodedPointSchema.extend({
  id: z.string(),
  label: z.string(),
  addressLine: z.string(),
});

export type GeocodedPlace = z.infer<typeof placeSchema>;
export type GeocodedPoint = z.infer<typeof geocodedPointSchema>;
export type GeocodedSuggestion = z.infer<typeof geocodedSuggestionSchema>;

export const geocodingApi = {
  reverse(
    latitude: number,
    longitude: number,
    options: ApiRequestOptions = {},
  ): Promise<GeocodedPlace | null> {
    return requestValidated(
      {
        method: 'GET',
        url: '/public/geocode/reverse',
        params: { lat: latitude, lng: longitude },
        ...options,
      },
      placeSchema.nullable(),
    );
  },

  search(query: string, options: ApiRequestOptions = {}): Promise<GeocodedPoint | null> {
    const text = z.string().trim().min(2).max(100).parse(query);
    return requestValidated(
      {
        method: 'GET',
        url: '/public/geocode/search',
        params: { q: text },
        ...options,
      },
      geocodedPointSchema.nullable(),
    );
  },

  suggestions(
    query: string,
    options: ApiRequestOptions = {},
  ): Promise<GeocodedSuggestion[]> {
    const text = z.string().trim().min(2).max(100).parse(query);
    return requestValidated(
      {
        method: 'GET',
        url: '/public/geocode/suggestions',
        params: { q: text },
        ...options,
      },
      z.array(geocodedSuggestionSchema),
    );
  },
};
