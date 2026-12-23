import { aiProductToolsApi } from '@api/aiProductToolsApi';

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

describe('aiProductToolsApi', () => {
  it('sends product facts to the description endpoint', async () => {
    await aiProductToolsApi.generateProductDescription({
      name: 'Ribeye steak',
      brand: 'Urban Grill',
      features: 'Halal certified',
      existingDescription: 'Fresh beef.',
    });

    expect(lastRequest()).toMatchObject({
      method: 'POST',
      url: '/marketing-ai-prompts/product-description',
      data: {
        name: 'Ribeye steak',
        brand: 'Urban Grill',
        features: 'Halal certified',
        existingDescription: 'Fresh beef.',
      },
    });
  });

  it('sends import rows as an opt-in batch of no more than 25', async () => {
    await aiProductToolsApi.extractImportDetails([
      { rowId: '2', name: 'Tea', extra: { flavour: 'Mint' } },
    ]);

    expect(lastRequest()).toMatchObject({
      method: 'POST',
      url: '/ai/import/extract',
      data: {
        rows: [{ rowId: '2', name: 'Tea', extra: { flavour: 'Mint' } }],
      },
    });
  });

  it('rejects invalid input without sending a request', async () => {
    await expect(
      aiProductToolsApi.generateProductDescription({ name: '   ' }),
    ).rejects.toThrow();
    await expect(
      aiProductToolsApi.extractImportDetails(
        Array.from({ length: 26 }, (_, index) => ({ rowId: String(index) })),
      ),
    ).rejects.toThrow();

    expect(mockRequest).not.toHaveBeenCalled();
  });
});
