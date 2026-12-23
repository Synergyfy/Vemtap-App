import { z } from 'zod';
import { requestValidated } from '@api/client';
import type { ApiRequestOptions } from '@app-types/api';

const nullableNumber = z
  .union([z.number(), z.string(), z.null()])
  .transform(value =>
    value == null ? 0 : typeof value === 'number' ? value : Number(value) || 0,
  );

export const storeOrderStatusSchema = z.enum([
  'new',
  'accepted',
  'preparing',
  'partially-fulfilled',
  'ready',
  'awaiting-payment',
  'paid',
  'completed',
  'rejected',
  'cancelled',
]);

const storeOrderItemSchema = z.object({
  id: z.string(),
  productId: z.string().nullish(),
  name: z.string(),
  qty: z.number(),
  unitPrice: z.number(),
  totalPrice: z.number(),
  image: z.string().nullable().optional(),
  type: z.string(),
  available: z.boolean(),
  removed: z.boolean(),
  substituted: z
    .object({
      originalName: z.string(),
      replacementName: z.string(),
      priceDiff: z.number(),
    })
    .optional(),
});

export const storeOrderSchema = z.object({
  id: z.string(),
  orderRef: z.string(),
  customerName: z.string(),
  customerPhone: z.string().optional(),
  customerEmail: z.string().optional(),
  createdAt: z.string(),
  branchId: z.string(),
  branchName: z.string(),
  origin: z.string().nullable().optional(),
  sourceRef: z.string().optional(),
  placementDetails: z.string().optional(),
  items: z.array(storeOrderItemSchema),
  estimatedTotal: z.number(),
  confirmedTotal: z.number(),
  isTotalConfirmed: z.boolean(),
  status: storeOrderStatusSchema,
  assignedStaff: z.string().optional(),
  assignedStaffId: z.string().optional(),
  customerNotes: z.string().optional(),
  statusHistory: z.array(
    z.object({
      status: z.string(),
      timestamp: z.string(),
      note: z.string(),
      staffName: z.string().optional(),
      staffRole: z.string().optional(),
    }),
  ),
  payment: z.object({
    status: z.string(),
    method: z.string().optional(),
    amountDue: z.number().optional(),
    amountReceived: z.number().optional(),
    change: z.number().optional(),
    balance: z.number().optional(),
    reference: z.string().optional(),
    recordedBy: z.string().optional(),
    recordedAt: z.string().optional(),
    posTransactionId: z.string().optional(),
    notes: z.string().optional(),
  }),
});

export const storeOrderingSummarySchema = z.object({
  newOrders: z.number(),
  preparing: z.number(),
  readyForPickup: z.number(),
  awaitingCollection: z.number(),
  completedToday: z.number(),
  totalRevenueToday: nullableNumber,
});

export const storeQrSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.enum(['store', 'section', 'table', 'product']),
  branchId: z.string(),
  branchName: z.string(),
  destinationUrl: z.string(),
  targetLabel: z.string(),
  targetId: z.string().nullable().optional(),
  active: z.boolean(),
  createdAt: z.string(),
  scansCount: z.number(),
  ordersCount: z.number(),
  revenueGenerated: nullableNumber,
});

export const storeOrderingSettingsSchema = z.object({
  enabled: z.boolean(),
  usePosForCompletion: z.boolean(),
  paymentMethods: z.array(
    z.object({ id: z.string(), label: z.string(), enabled: z.boolean() }),
  ),
  activeBranches: z.record(z.string(), z.boolean()),
  immediatePickup: z.boolean(),
  scheduledPreOrder: z.boolean(),
  defaultPrepMinutes: z.number(),
  pickupInstructions: z.string(),
  guestOrderingAllowed: z.boolean(),
  acceptOrdersOutsideHours: z.boolean(),
  allowSubstitutions: z.boolean(),
  autoNotifyCustomerSms: z.boolean(),
  autoNotifyCustomerWhatsApp: z.boolean(),
  notifiedStaff: z.array(z.string()),
});

export type StoreOrder = z.infer<typeof storeOrderSchema>;
export type StoreOrderingSummary = z.infer<typeof storeOrderingSummarySchema>;
export type StoreQr = z.infer<typeof storeQrSchema>;
export type StoreOrderingSettings = z.infer<typeof storeOrderingSettingsSchema>;
export type StoreOrderStatus = z.infer<typeof storeOrderStatusSchema>;

export interface StoreOrderQuery {
  branchId?: string;
  status?: StoreOrderStatus;
  source?: string;
  page?: number;
  limit?: number;
}

export const storeOrderingApi = {
  summary(branchId?: string, options: ApiRequestOptions = {}) {
    return requestValidated(
      {
        method: 'GET',
        url: '/store-ordering/summary',
        params: branchId ? { branchId } : undefined,
        ...options,
      },
      storeOrderingSummarySchema,
    );
  },
  listOrders(query: StoreOrderQuery = {}, options: ApiRequestOptions = {}) {
    return requestValidated(
      { method: 'GET', url: '/store-ordering/orders', params: query, ...options },
      z.object({
        data: z.array(storeOrderSchema),
        total: z.number(),
        page: z.number(),
        limit: z.number(),
      }),
    );
  },
  getOrder(id: string, options: ApiRequestOptions = {}) {
    return requestValidated(
      { method: 'GET', url: `/store-ordering/orders/${id}`, ...options },
      storeOrderSchema,
    );
  },
  updateStatus(
    id: string,
    status: StoreOrderStatus,
    note?: string,
    options: ApiRequestOptions = {},
  ) {
    return requestValidated(
      {
        method: 'PATCH',
        url: `/store-ordering/orders/${id}/status`,
        data: { status, ...(note ? { note } : {}) },
        ...options,
      },
      storeOrderSchema,
    );
  },
  assign(id: string, staffUserId: string, options: ApiRequestOptions = {}) {
    return requestValidated(
      {
        method: 'POST',
        url: `/store-ordering/orders/${id}/assign`,
        data: { staffUserId },
        ...options,
      },
      storeOrderSchema,
    );
  },
  recordPayment(
    id: string,
    input: {
      method: string;
      amountReceived?: number;
      reference?: string;
      notes?: string;
      markCompleted?: boolean;
    },
    options: ApiRequestOptions = {},
  ) {
    return requestValidated(
      {
        method: 'POST',
        url: `/store-ordering/orders/${id}/payment`,
        data: input,
        ...options,
      },
      storeOrderSchema,
    );
  },
  collect(id: string, options: ApiRequestOptions = {}) {
    return requestValidated(
      {
        method: 'POST',
        url: `/store-ordering/orders/${id}/collect`,
        ...options,
      },
      storeOrderSchema,
    );
  },
  qrCodes(options: ApiRequestOptions = {}) {
    return requestValidated(
      { method: 'GET', url: '/store-ordering/qr-codes', ...options },
      z.array(storeQrSchema),
    );
  },
  createQr(
    input: {
      branchId: string;
      name: string;
      type: 'store' | 'section' | 'table' | 'product';
      targetLabel?: string;
      targetId?: string;
    },
    options: ApiRequestOptions = {},
  ) {
    return requestValidated(
      {
        method: 'POST',
        url: '/store-ordering/qr-codes',
        data: input,
        ...options,
      },
      storeQrSchema,
    );
  },
  updateQr(
    id: string,
    input: { name?: string; targetLabel?: string; isActive?: boolean },
    options: ApiRequestOptions = {},
  ) {
    return requestValidated(
      {
        method: 'PATCH',
        url: `/store-ordering/qr-codes/${id}`,
        data: input,
        ...options,
      },
      storeQrSchema,
    );
  },
  settings(options: ApiRequestOptions = {}) {
    return requestValidated(
      { method: 'GET', url: '/store-ordering/settings', ...options },
      storeOrderingSettingsSchema,
    );
  },
  updateSettings(input: Partial<StoreOrderingSettings>, options: ApiRequestOptions = {}) {
    return requestValidated(
      {
        method: 'PATCH',
        url: '/store-ordering/settings',
        data: input,
        ...options,
      },
      storeOrderingSettingsSchema,
    );
  },
};
