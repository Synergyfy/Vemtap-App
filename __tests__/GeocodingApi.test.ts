import { geocodingApi } from '@api/geocodingApi';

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

describe('geocodingApi', () => {
  it('requests reverse geocoding for GPS coordinates', async () => {
    await geocodingApi.reverse(9.0765, 7.3986);

    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/public/geocode/reverse',
      params: { lat: 9.0765, lng: 7.3986 },
    });
  });

  it('requests provider suggestions for typed locations', async () => {
    await geocodingApi.suggestions('Lekki Lagos');

    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/public/geocode/suggestions',
      params: { q: 'Lekki Lagos' },
    });
  });

  it('rejects short or overlong typed searches', async () => {
    expect(() => geocodingApi.suggestions('A')).toThrow();
    expect(() => geocodingApi.suggestions('x'.repeat(101))).toThrow();
    expect(mockRequest).not.toHaveBeenCalled();
  });
});
