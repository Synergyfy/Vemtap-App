import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

export const clusterKinds = [
  'mall',
  'plaza',
  'market',
  'commercial-axis',
  'strip',
] as const;
export type BusinessClusterKind = (typeof clusterKinds)[number];

const clusterCardSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  kind: z.string(),
  type: z.string().optional(),
  bannerImageUrl: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),
  radiusMeters: z.number().optional(),
  status: z.string().optional(),
  description: z.string().nullable().optional(),
  createdAt: z.string().optional(),
});

const businessClusterSchema = clusterCardSchema.extend({
  canEditBanner: z.boolean().optional(),
  proposedByBusinessId: z.string().nullable().optional(),
  qrCode: z.object({
    url: z.string(),
    displayCode: z.string(),
    scansTotal: z.number(),
    isActive: z.boolean(),
  }),
  stats: z.object({
    totalBusinesses: z.number(),
    activeBusinesses: z.number(),
    totalDealsInPool: z.number(),
    totalScans: z.number(),
  }),
  membership: z.object({
    branchId: z.string(),
    joinedAt: z.string().nullable(),
    showcase: z.enum(['all', 'deals', 'products', 'services', 'profile']),
  }),
});

const detectionSchema = z.object({
  scenario: z.enum(['detected', 'not_found', 'already_joined']),
  cluster: clusterCardSchema.nullable(),
  reason: z.string().optional(),
});

const clusterMemberSchema = z.looseObject({
  id: z.string(),
  branchId: z.string(),
  businessName: z.string(),
  branchName: z.string().optional(),
  category: z.string().nullable().optional(),
  unitOrSuite: z.string().optional(),
  status: z.enum(['active', 'suspended']).optional(),
  isVerified: z.boolean().optional(),
  logoUrl: z.string().nullable().optional(),
  dealsCount: z.number().optional(),
  isSelf: z.boolean().optional(),
});

const clusterMembersResponseSchema = z.object({
  data: z.array(clusterMemberSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const branchIdSchema = z.string().uuid().optional();
const secureBannerUrlSchema = z
  .string()
  .url()
  .max(1000)
  .refine(value => value.startsWith('https://'));

const proposeClusterInputSchema = z.object({
  branchId: branchIdSchema,
  name: z.string().trim().min(1).max(120),
  kind: z.enum(clusterKinds),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(50).max(15000).optional(),
  address: z.string().max(255).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  description: z.string().max(500).optional(),
  bannerImageUrl: secureBannerUrlSchema.nullable().optional(),
});

const updateClusterInputSchema = z.object({
  branchId: branchIdSchema,
  name: z.string().trim().min(1).max(120).optional(),
  kind: z.enum(clusterKinds).optional(),
  radiusMeters: z.number().int().min(50).max(15000).optional(),
  bannerImageUrl: secureBannerUrlSchema.nullable().optional(),
});

export type BusinessCluster = z.infer<typeof businessClusterSchema>;
export type BusinessClusterCard = z.infer<typeof clusterCardSchema>;
export type BusinessClusterMember = z.infer<typeof clusterMemberSchema>;
export type ProposeBusinessClusterInput = z.input<typeof proposeClusterInputSchema>;
export type UpdateBusinessClusterInput = z.input<typeof updateClusterInputSchema>;

export const businessClustersApi = {
  async mine(
    branchId: string,
    options: ApiRequestOptions = {},
  ): Promise<BusinessCluster> {
    return requestValidated(
      { method: 'GET', url: '/business/clusters/mine', params: { branchId }, ...options },
      businessClusterSchema,
    );
  },

  async detect(
    branchId: string,
    options: ApiRequestOptions = {},
  ): Promise<z.infer<typeof detectionSchema>> {
    return requestValidated(
      {
        method: 'GET',
        url: '/business/clusters/detect',
        params: { branchId },
        ...options,
      },
      detectionSchema,
    );
  },

  async propose(
    input: ProposeBusinessClusterInput,
    options: ApiRequestOptions = {},
  ): Promise<BusinessCluster> {
    return requestValidated(
      {
        method: 'POST',
        url: '/business/clusters',
        data: proposeClusterInputSchema.parse(input),
        ...options,
      },
      businessClusterSchema,
    );
  },

  async join(
    clusterId: string,
    branchId: string,
    options: ApiRequestOptions = {},
  ): Promise<BusinessCluster> {
    return requestValidated(
      {
        method: 'POST',
        url: `/business/clusters/${encodeURIComponent(clusterId)}/join`,
        data: { branchId },
        ...options,
      },
      businessClusterSchema,
    );
  },

  async leave(
    branchId: string,
    options: ApiRequestOptions = {},
  ): Promise<{ success: boolean }> {
    return requestValidated(
      {
        method: 'POST',
        url: '/business/clusters/leave',
        data: { branchId },
        ...options,
      },
      z.object({ success: z.boolean() }),
    );
  },

  async members(
    clusterId: string,
    input: { branchId: string; page: number; limit: number; q?: string },
    options: ApiRequestOptions = {},
  ): Promise<z.infer<typeof clusterMembersResponseSchema>> {
    return requestValidated(
      {
        method: 'GET',
        url: `/business/clusters/${encodeURIComponent(clusterId)}/members`,
        params: input,
        ...options,
      },
      clusterMembersResponseSchema,
    );
  },

  async updateSettings(
    clusterId: string,
    input: UpdateBusinessClusterInput,
    options: ApiRequestOptions = {},
  ): Promise<BusinessClusterCard> {
    return requestValidated(
      {
        method: 'PATCH',
        url: `/business/clusters/${encodeURIComponent(clusterId)}/settings`,
        data: updateClusterInputSchema.parse(input),
        ...options,
      },
      clusterCardSchema,
    );
  },
};
