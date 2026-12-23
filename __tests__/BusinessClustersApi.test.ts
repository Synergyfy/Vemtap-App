import { businessClustersApi } from '@api/businessClustersApi';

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

const BRANCH_ID = '8f14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f';
const CLUSTER_ID = '4c14e45f-ceea-4e21-a2f2-6a1b2c3d4e5f';

beforeEach(() => {
  mockRequest.mockReset();
  mockRequest.mockResolvedValue(undefined);
});

describe('businessClustersApi', () => {
  it('fetches the active branch cluster and accepts the backend mine payload', async () => {
    const minePayload = {
      id: CLUSTER_ID,
      name: 'Wuse Market',
      kind: 'market',
      type: 'market',
      bannerImageUrl: null,
      proposedByBusinessId: 'business-1',
      city: 'Abuja',
      state: 'FCT',
      address: 'Wuse',
      coordinates: { lat: 9.0765, lng: 7.3986 },
      radiusMeters: 300,
      status: 'active',
      description: '',
      createdAt: '2026-01-01T00:00:00.000Z',
      canEditBanner: true,
      qrCode: {
        url: 'https://vemtap.com/clusters/WUSE123',
        displayCode: 'WUSE123',
        scansTotal: 7,
        isActive: true,
      },
      stats: {
        totalBusinesses: 4,
        activeBusinesses: 3,
        totalDealsInPool: 8,
        totalScans: 7,
      },
      membership: {
        branchId: BRANCH_ID,
        joinedAt: '2026-01-02T00:00:00.000Z',
        showcase: 'all',
      },
    };
    mockRequest.mockResolvedValue(minePayload);

    await businessClustersApi.mine(BRANCH_ID);

    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/business/clusters/mine',
      params: { branchId: BRANCH_ID },
    });
    expect(mockRequest.mock.calls[0][1].safeParse(minePayload).success).toBe(true);
  });

  it('submits a new proposal using the backend coordinates and branch scope', async () => {
    await businessClustersApi.propose({
      branchId: BRANCH_ID,
      name: 'Wuse Market',
      kind: 'market',
      latitude: 9.0765,
      longitude: 7.3986,
      radiusMeters: 300,
    });

    expect(lastRequest()).toMatchObject({
      method: 'POST',
      url: '/business/clusters',
      data: {
        branchId: BRANCH_ID,
        name: 'Wuse Market',
        kind: 'market',
        latitude: 9.0765,
        longitude: 7.3986,
        radiusMeters: 300,
      },
    });
  });

  it('rejects invalid proposal coordinates before making a request', async () => {
    await expect(
      businessClustersApi.propose({
        branchId: BRANCH_ID,
        name: 'Wuse Market',
        kind: 'market',
        latitude: 100,
        longitude: 7.3986,
      }),
    ).rejects.toThrow();

    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('rejects non-HTTPS banner URLs before making a request', async () => {
    await expect(
      businessClustersApi.propose({
        branchId: BRANCH_ID,
        name: 'Wuse Market',
        kind: 'market',
        latitude: 9.0765,
        longitude: 7.3986,
        bannerImageUrl: 'http://example.com/banner.jpg',
      }),
    ).rejects.toThrow();

    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('sends null when the creator clears a cluster banner', async () => {
    await businessClustersApi.updateSettings(CLUSTER_ID, {
      branchId: BRANCH_ID,
      bannerImageUrl: null,
    });

    expect(lastRequest()).toMatchObject({
      method: 'PATCH',
      url: `/business/clusters/${CLUSTER_ID}/settings`,
      data: { branchId: BRANCH_ID, bannerImageUrl: null },
    });
  });
});
