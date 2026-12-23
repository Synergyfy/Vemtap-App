import { enterpriseApi } from '@api/enterpriseApi';

const mockRequest = jest.fn();

jest.mock('@api/client', () => ({
  ...jest.requireActual('@api/client'),
  requestValidated: (...args: unknown[]) => mockRequest(...args),
}));

const lastRequest = () =>
  mockRequest.mock.calls[mockRequest.mock.calls.length - 1][0] as {
    method: string;
    url: string;
    data?: Record<string, unknown>;
  };

beforeEach(() => {
  mockRequest.mockReset();
  mockRequest.mockResolvedValue(undefined);
});

describe('enterpriseApi', () => {
  it('loads live public form settings', async () => {
    await enterpriseApi.publicSettings();

    expect(lastRequest()).toMatchObject({
      method: 'GET',
      url: '/enterprise/settings',
    });
  });

  it('submits the dynamic form values and attribution', async () => {
    await enterpriseApi.submitEnquiry({
      fullName: 'Ada Obi',
      phone: '+2348012345678',
      preferredDate: '2026-12-04',
      preferredTime: '10:30',
      timezone: 'Africa/Lagos',
      source: 'mobile-business-billing',
    });

    expect(lastRequest()).toMatchObject({
      method: 'POST',
      url: '/enterprise/enquiries',
      data: {
        fullName: 'Ada Obi',
        phone: '+2348012345678',
        preferredDate: '2026-12-04',
        preferredTime: '10:30',
        timezone: 'Africa/Lagos',
        source: 'mobile-business-billing',
      },
    });
  });

  it('rejects malformed dates and emails before sending', async () => {
    expect(() => enterpriseApi.submitEnquiry({ preferredDate: '04/12/2026' })).toThrow();
    expect(() => enterpriseApi.submitEnquiry({ email: 'not-an-email' })).toThrow();
    expect(mockRequest).not.toHaveBeenCalled();
  });
});
