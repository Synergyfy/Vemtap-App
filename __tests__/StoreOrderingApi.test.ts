import { storeOrderingApi } from '@api/storeOrderingApi';

const mockRequest = jest.fn();

jest.mock('@api/client', () => ({
  ...jest.requireActual('@api/client'),
  requestValidated: (...args: unknown[]) => mockRequest(...args),
}));

const lastRequest = () =>
  mockRequest.mock.calls[mockRequest.mock.calls.length - 1][0] as {
    method: string;
    url: string;
    params?: Record<string, unknown>;
    data?: Record<string, unknown>;
  };

beforeEach(() => {
  mockRequest.mockReset();
  mockRequest.mockResolvedValue(undefined);
});

describe('storeOrderingApi', () => {
  it('fetches the branch summary and paginated orders', async () => {
    await storeOrderingApi.summary('8f14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f');
    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/store-ordering/summary',
      params: { branchId: '8f14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f' },
    });

    await storeOrderingApi.listOrders({ status: 'preparing', limit: 100 });
    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/store-ordering/orders',
      params: { status: 'preparing', limit: 100 },
    });
  });

  it('moves an order through store stages', async () => {
    await storeOrderingApi.updateStatus(
      '4c14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f',
      'preparing',
      'Kitchen started',
    );
    expect(lastRequest()).toMatchObject({
      method: 'PATCH',
      url: '/store-ordering/orders/4c14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f/status',
      data: { status: 'preparing', note: 'Kitchen started' },
    });
  });

  it('creates and pauses store QR codes', async () => {
    await storeOrderingApi.createQr({
      branchId: '8f14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f',
      name: 'Table 04',
      type: 'table',
    });
    expect(lastRequest()).toMatchObject({
      method: 'POST',
      url: '/store-ordering/qr-codes',
      data: {
        branchId: '8f14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f',
        name: 'Table 04',
        type: 'table',
      },
    });

    await storeOrderingApi.updateQr('qr-1', { isActive: false });
    expect(lastRequest()).toMatchObject({
      method: 'PATCH',
      url: '/store-ordering/qr-codes/qr-1',
      data: { isActive: false },
    });
  });

  it('updates live store ordering settings', async () => {
    await storeOrderingApi.updateSettings({
      enabled: true,
      guestOrderingAllowed: false,
      defaultPrepMinutes: 25,
    });
    expect(lastRequest()).toMatchObject({
      method: 'PATCH',
      url: '/store-ordering/settings',
      data: {
        enabled: true,
        guestOrderingAllowed: false,
        defaultPrepMinutes: 25,
      },
    });
  });
});
