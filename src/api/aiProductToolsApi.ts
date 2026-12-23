import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

const productDescriptionInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().max(120).optional(),
  subcategory: z.string().max(120).optional(),
  brand: z.string().max(120).optional(),
  features: z.string().max(500).optional(),
  condition: z.string().max(80).optional(),
  existingDescription: z.string().max(4000).optional(),
});

const productDescriptionResponseSchema = z.object({
  description: z.string().trim().min(1).max(4000),
});

const importExtractionRowSchema = z.object({
  rowId: z.string().max(80),
  name: z.string().max(300).optional(),
  description: z.string().max(1000).optional(),
  extra: z.record(z.string(), z.string()).optional(),
});

const importExtractionInputSchema = z.object({
  rows: z.array(importExtractionRowSchema).min(1).max(25),
});

const importExtractionResponseSchema = z.object({
  available: z.boolean(),
  reason: z.string(),
  items: z.array(
    z.object({
      rowId: z.string().max(80),
      name: z.string(),
      description: z.string(),
    }),
  ),
  creditsUsed: z.number(),
});

export type ProductDescriptionInput = z.infer<typeof productDescriptionInputSchema>;
export type ImportExtractionRow = z.infer<typeof importExtractionRowSchema>;
export type ImportExtractionSuggestion = z.infer<
  typeof importExtractionResponseSchema
>['items'][number];

export const aiProductToolsApi = {
  async generateProductDescription(
    input: ProductDescriptionInput,
    options: ApiRequestOptions = {},
  ): Promise<{ description: string }> {
    const validatedInput = productDescriptionInputSchema.parse(input);
    return requestValidated(
      {
        method: 'POST',
        url: '/marketing-ai-prompts/product-description',
        data: validatedInput,
        ...options,
      },
      productDescriptionResponseSchema,
    );
  },

  async extractImportDetails(
    rows: ImportExtractionRow[],
    options: ApiRequestOptions = {},
  ): Promise<z.infer<typeof importExtractionResponseSchema>> {
    const validatedInput = importExtractionInputSchema.parse({ rows });
    return requestValidated(
      {
        method: 'POST',
        url: '/ai/import/extract',
        data: validatedInput,
        ...options,
      },
      importExtractionResponseSchema,
    );
  },
};
