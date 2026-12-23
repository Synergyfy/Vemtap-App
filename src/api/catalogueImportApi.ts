import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';
import type { ProductImportItemInput } from '@features/business/utils/productImport';

const importMappingSchema = z.looseObject({
  header: z.string(),
  headerKey: z.string().optional(),
  target: z.string(),
});

const bulkImportResultSchema = z.object({
  row: z.number(),
  success: z.boolean(),
  itemId: z.string().optional(),
  error: z.string().optional(),
});

const bulkImportItemInputSchema = z.object({
  name: z.string().trim().min(1),
  price: z.number().min(0).optional(),
  shortDescription: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  stockQuantity: z.number().min(0).optional(),
  suppliedQuantity: z.number().min(0).optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  customAttributes: z.record(z.string(), z.string()).optional(),
});

const customFieldInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  key: z.string().max(80),
});

const bulkImportInputSchema = z.object({
  branchId: z.string().uuid().optional(),
  items: z.array(bulkImportItemInputSchema).min(1).max(1000),
  customFields: z.array(customFieldInputSchema).optional(),
});

const saveMappingsInputSchema = z.array(
  z.object({
    header: z.string().trim().min(1).max(200),
    target: z.string().trim().min(1).max(100),
  }),
);

const bulkImportResponseSchema = z.object({
  created: z.number(),
  failed: z.number(),
  results: z.array(bulkImportResultSchema),
});

export type CatalogueImportMapping = z.infer<typeof importMappingSchema>;
export type CatalogueBulkImportResult = z.infer<typeof bulkImportResultSchema>;
export type CatalogueBulkImportResponse = z.infer<typeof bulkImportResponseSchema>;

export const catalogueImportApi = {
  async listMappings(options: ApiRequestOptions = {}): Promise<CatalogueImportMapping[]> {
    return requestValidated(
      { method: 'GET', url: '/catalogue/import-mappings', ...options },
      z.array(importMappingSchema),
    );
  },

  async saveMappings(
    mappings: Array<{ header: string; target: string }>,
    options: ApiRequestOptions = {},
  ): Promise<CatalogueImportMapping[]> {
    const validatedMappings = saveMappingsInputSchema.parse(mappings);
    return requestValidated(
      {
        method: 'POST',
        url: '/catalogue/import-mappings',
        data: { mappings: validatedMappings },
        ...options,
      },
      z.array(importMappingSchema),
    );
  },

  async bulkImport(
    input: {
      branchId?: string;
      items: ProductImportItemInput[];
      customFields?: Array<{ name: string; key: string }>;
    },
    options: ApiRequestOptions = {},
  ): Promise<CatalogueBulkImportResponse> {
    const validatedInput = bulkImportInputSchema.parse(input);
    return requestValidated(
      {
        method: 'POST',
        url: '/catalogue/items/bulk',
        data: validatedInput,
        ...options,
      },
      bulkImportResponseSchema,
    );
  },
};
