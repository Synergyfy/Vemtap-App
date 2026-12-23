import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

const publicFieldSchema = z.object({
  key: z.enum([
    'fullName',
    'businessName',
    'phone',
    'email',
    'description',
    'preferredDate',
  ]),
  label: z.string(),
  type: z.enum(['text', 'tel', 'email', 'textarea', 'datetime']),
  required: z.boolean(),
  hint: z.string().optional(),
});

export const enterprisePublicSettingsSchema = z.object({
  enabled: z.boolean(),
  headline: z.string(),
  subtext: z.string(),
  ctaLabel: z.string(),
  formTitle: z.string(),
  formDescription: z.string(),
  successMessage: z.string(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  fields: z.array(publicFieldSchema),
  calendar: z.object({
    enabled: z.boolean(),
    required: z.boolean(),
    timezone: z.string(),
    bookingWindowDays: z.number().int().positive(),
    slotStartHour: z.number().int().min(0).max(23),
    slotEndHour: z.number().int().min(1).max(24),
    slotMinutes: z.number().int().positive(),
    allowedWeekdays: z.array(z.number().int().min(0).max(6)),
  }),
});

const submitEnquiryInputSchema = z.object({
  fullName: z.string().max(120).optional(),
  businessName: z.string().max(160).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().email().max(160).optional(),
  description: z.string().max(2000).optional(),
  preferredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  preferredTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  timezone: z.string().min(3).max(64).optional(),
  source: z.string().max(60).optional(),
});

const submitEnquiryResponseSchema = z.object({
  id: z.string(),
  successMessage: z.string(),
  settings: enterprisePublicSettingsSchema,
});

export type EnterprisePublicSettings = z.infer<typeof enterprisePublicSettingsSchema>;
export type EnterpriseEnquiryInput = z.infer<typeof submitEnquiryInputSchema>;
export type EnterpriseEnquiryResponse = z.infer<typeof submitEnquiryResponseSchema>;

export const enterpriseApi = {
  publicSettings(options: ApiRequestOptions = {}): Promise<EnterprisePublicSettings> {
    return requestValidated(
      { method: 'GET', url: '/enterprise/settings', ...options },
      enterprisePublicSettingsSchema,
    );
  },

  submitEnquiry(
    input: EnterpriseEnquiryInput,
    options: ApiRequestOptions = {},
  ): Promise<z.infer<typeof submitEnquiryResponseSchema>> {
    const validatedInput = submitEnquiryInputSchema.parse(input);
    return requestValidated(
      {
        method: 'POST',
        url: '/enterprise/enquiries',
        data: validatedInput,
        ...options,
      },
      submitEnquiryResponseSchema,
    );
  },
};
