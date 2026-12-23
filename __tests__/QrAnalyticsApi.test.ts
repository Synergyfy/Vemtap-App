import { qrAnalyticsApi } from '@api/qrAnalyticsApi';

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
  };

beforeEach(() => {
  mockRequest.mockReset();
  mockRequest.mockResolvedValue(undefined);
});

describe('qrAnalyticsApi', () => {
  it('fetches all-time stats using the authenticated summary identity', async () => {
    await qrAnalyticsApi.summary('branch', 'WUSE01');

    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/qr-analytics/summary',
      params: { qrType: 'branch', qrId: 'WUSE01' },
    });
  });

  it('rejects empty identities before making a request', async () => {
    expect(() => qrAnalyticsApi.summary('business', '  ')).toThrow();
    expect(mockRequest).not.toHaveBeenCalled();
  });
});
