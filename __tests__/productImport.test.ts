import * as XLSX from 'xlsx';
import {
  applyProductImportAiSuggestion,
  createInitialProductImportMapping,
  parseProductImportFile,
  prepareProductImportRows,
  PRODUCT_IMPORT_LIMITS,
} from '../src/features/business/utils/productImport';

function csvBytes(value: string): Uint8Array {
  return Uint8Array.from([...value].map(character => character.charCodeAt(0)));
}

describe('product import helpers', () => {
  it('parses CSV headers and preserves original spreadsheet row numbers', () => {
    const bytes = csvBytes('Product Name,Price\nTea,12\nCoffee,18\n');

    expect(parseProductImportFile(bytes, 'products.csv')).toEqual({
      headers: ['Product Name', 'Price'],
      rows: [
        { rowNumber: 2, values: ['Tea', '12'] },
        { rowNumber: 3, values: ['Coffee', '18'] },
      ],
    });
  });

  it('parses XLSX workbooks from the first sheet', () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([
        ['Name', 'Price'],
        ['Tea', 12],
      ]),
      'Products',
    );
    const bytes = new Uint8Array(
      XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }),
    );

    expect(parseProductImportFile(bytes, 'products.xlsx')).toEqual({
      headers: ['Name', 'Price'],
      rows: [{ rowNumber: 2, values: ['Tea', '12'] }],
    });
  });

  it('enforces the documented file, row, and column limits', () => {
    expect(() =>
      parseProductImportFile(
        new Uint8Array(PRODUCT_IMPORT_LIMITS.fileBytes + 1),
        'products.csv',
      ),
    ).toThrow('file-too-large');

    const rowLimitCsv = [
      'Product Name',
      ...Array.from(
        { length: PRODUCT_IMPORT_LIMITS.rows + 1 },
        (_, index) => `Item ${index}`,
      ),
    ].join('\n');
    expect(() => parseProductImportFile(csvBytes(rowLimitCsv), 'products.csv')).toThrow(
      'too-many-rows',
    );

    const columnLimitCsv = [
      Array.from(
        { length: PRODUCT_IMPORT_LIMITS.columns + 1 },
        (_, index) => `Column ${index}`,
      ),
      Array.from({ length: PRODUCT_IMPORT_LIMITS.columns + 1 }, () => 'value'),
    ]
      .map(row => row.join(','))
      .join('\n');
    expect(() =>
      parseProductImportFile(csvBytes(columnLimitCsv), 'products.csv'),
    ).toThrow('too-many-columns');
  });

  it('reuses saved custom mappings and validates mapped product rows', () => {
    const mapping = createInitialProductImportMapping(
      ['Product Name', 'Sale Price', 'SKU', 'Finish'],
      [{ header: 'Finish', headerKey: 'finish', target: 'custom:finish' }],
    );
    const rows = prepareProductImportRows(
      {
        headers: ['Product Name', 'Sale Price', 'SKU', 'Finish'],
        rows: [
          { rowNumber: 2, values: ['Tea', '12.50', 'TEA-1', 'Green'] },
          { rowNumber: 3, values: ['Coffee', 'not-a-price', 'TEA-1', 'Dark'] },
        ],
      },
      mapping,
    );

    expect(mapping).toEqual(['name', 'salePrice', 'sku', 'custom:finish']);
    expect(rows[0]).toMatchObject({
      rowNumber: 2,
      item: {
        name: 'Tea',
        price: 12.5,
        sku: 'TEA-1',
        customAttributes: { finish: 'Green' },
      },
      issues: [],
    });
    expect(rows[1].issues).toEqual(['invalidPrice', 'duplicateSku']);
  });

  it('applies reviewed AI details without changing unrelated product data', () => {
    const [row] = prepareProductImportRows(
      {
        headers: ['Price', 'Category'],
        rows: [{ rowNumber: 2, values: ['12.50', 'Tea'] }],
      },
      ['price', 'category'],
    );
    const updated = applyProductImportAiSuggestion(row, {
      rowNumber: 2,
      name: 'Mint tea',
      description: 'A mint tea blend.',
    });

    expect(updated).toMatchObject({
      rowNumber: 2,
      item: {
        name: 'Mint tea',
        price: 12.5,
        category: 'Tea',
        description: 'A mint tea blend.',
      },
      issues: [],
    });
    expect(
      applyProductImportAiSuggestion(row, {
        rowNumber: 3,
        name: 'Unrelated',
        description: '',
      }),
    ).toBe(row);
  });
});
