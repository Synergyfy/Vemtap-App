import * as XLSX from 'xlsx';

export const PRODUCT_IMPORT_LIMITS = {
  fileBytes: 15 * 1024 * 1024,
  rows: 5000,
  columns: 80,
} as const;

export type ProductImportTarget =
  | 'name'
  | 'price'
  | 'salePrice'
  | 'description'
  | 'shortDescription'
  | 'sku'
  | 'barcode'
  | 'category'
  | 'stock'
  | 'suppliedQuantity'
  | 'ignore'
  | `custom:${string}`;

export type ProductImportIssueCode =
  | 'missingName'
  | 'invalidPrice'
  | 'invalidStock'
  | 'invalidSuppliedQuantity'
  | 'duplicateSku'
  | 'duplicateBarcode';

export interface ProductImportSheet {
  headers: string[];
  rows: Array<{ rowNumber: number; values: string[] }>;
}

export interface SavedProductImportMapping {
  header: string;
  headerKey?: string;
  target: string;
}

export interface ProductImportItemInput {
  name: string;
  price?: number;
  shortDescription?: string;
  description?: string;
  category?: string;
  stockQuantity?: number;
  suppliedQuantity?: number;
  sku?: string;
  barcode?: string;
  customAttributes?: Record<string, string>;
}

export interface PreparedProductImportRow {
  rowNumber: number;
  item: ProductImportItemInput;
  issues: ProductImportIssueCode[];
}

export interface ProductImportAiSuggestion {
  rowNumber: number;
  name: string;
  description: string;
}

export function applyProductImportAiSuggestion(
  row: PreparedProductImportRow,
  suggestion: ProductImportAiSuggestion,
): PreparedProductImportRow {
  if (row.rowNumber !== suggestion.rowNumber) return row;

  const name = suggestion.name.trim();
  const description = suggestion.description.trim();
  return {
    ...row,
    item: {
      ...row.item,
      ...(name ? { name } : {}),
      ...(description ? { description } : {}),
    },
    issues:
      name && row.issues.includes('missingName')
        ? row.issues.filter(issue => issue !== 'missingName')
        : row.issues,
  };
}

const HEADER_TARGETS: Record<string, ProductImportTarget> = {
  name: 'name',
  product: 'name',
  'product name': 'name',
  title: 'name',
  'product title': 'name',
  price: 'price',
  'selling price': 'price',
  amount: 'price',
  'sale price': 'salePrice',
  saleprice: 'salePrice',
  description: 'description',
  details: 'description',
  'product description': 'description',
  'short description': 'shortDescription',
  summary: 'shortDescription',
  sku: 'sku',
  'product code': 'sku',
  barcode: 'barcode',
  ean: 'barcode',
  upc: 'barcode',
  category: 'category',
  'category name': 'category',
  stock: 'stock',
  quantity: 'stock',
  qty: 'stock',
  'stock quantity': 'stock',
  inventory: 'stock',
  'supplied quantity': 'suppliedQuantity',
};

const SUPPORTED_SAVED_TARGETS = new Set([
  'name',
  'price',
  'salePrice',
  'description',
  'shortDescription',
  'sku',
  'barcode',
  'category',
  'stock',
  'suppliedQuantity',
]);

function isProductImportTarget(value: string): value is ProductImportTarget {
  return (
    value === 'ignore' ||
    SUPPORTED_SAVED_TARGETS.has(value) ||
    value.startsWith('custom:')
  );
}

export function normalizeImportHeader(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cellText(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

export function parseProductImportFile(
  bytes: Uint8Array,
  fileName: string,
): ProductImportSheet {
  if (bytes.byteLength > PRODUCT_IMPORT_LIMITS.fileBytes) {
    throw new Error('file-too-large');
  }

  const extension = fileName.split('.').pop()?.toLowerCase();
  if (!extension || !['csv', 'xls', 'xlsx'].includes(extension)) {
    throw new Error('unsupported-file');
  }

  const workbook = XLSX.read(bytes, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new Error('empty-workbook');

  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[firstSheetName], {
    header: 1,
    raw: false,
    defval: '',
  });
  if (rawRows.length < 2) throw new Error('no-data-rows');
  if (rawRows.length - 1 > PRODUCT_IMPORT_LIMITS.rows) {
    throw new Error('too-many-rows');
  }

  const columnCount = Math.max(0, ...rawRows.map(row => row.length));
  if (columnCount > PRODUCT_IMPORT_LIMITS.columns) {
    throw new Error('too-many-columns');
  }
  if (!columnCount) throw new Error('no-columns');

  const headers = Array.from({ length: columnCount }, (_, index) => {
    const header = cellText(rawRows[0]?.[index]);
    return header || `Column ${index + 1}`;
  });
  const rows = rawRows.slice(1).flatMap((values, index) => {
    const normalized = headers.map((_, column) => cellText(values[column]));
    return normalized.some(Boolean) ? [{ rowNumber: index + 2, values: normalized }] : [];
  });

  if (!rows.length) throw new Error('no-data-rows');
  return { headers, rows };
}

export function createInitialProductImportMapping(
  headers: string[],
  savedMappings: SavedProductImportMapping[],
): ProductImportTarget[] {
  const savedByHeader = new Map(
    savedMappings.map(mapping => [
      mapping.headerKey || normalizeImportHeader(mapping.header),
      mapping.target,
    ]),
  );

  return headers.map(header => {
    const normalized = normalizeImportHeader(header);
    const savedTarget = savedByHeader.get(normalized);
    if (savedTarget && isProductImportTarget(savedTarget)) return savedTarget;
    return HEADER_TARGETS[normalized] ?? 'ignore';
  });
}

export function createCustomFieldKey(header: string, columnIndex: number): string {
  const key = normalizeImportHeader(header).replace(/\s+/g, '-').slice(0, 80);
  return key || `column-${columnIndex + 1}`;
}

function parseNonNegativeNumber(value: string): number | undefined {
  const normalized = value.replace(/[,\s₦$€£]/g, '');
  if (!normalized || !/^\d+(?:\.\d+)?$/.test(normalized)) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function prepareProductImportRows(
  sheet: ProductImportSheet,
  mapping: ProductImportTarget[],
): PreparedProductImportRow[] {
  const prepared = sheet.rows.map(({ rowNumber, values }) => {
    const standard: Record<string, string> = {};
    const customAttributes: Record<string, string> = {};

    mapping.forEach((target, index) => {
      const value = values[index]?.trim() ?? '';
      if (!value || target === 'ignore') return;
      if (target.startsWith('custom:')) {
        customAttributes[target.slice('custom:'.length)] = value;
      } else {
        standard[target] = value;
      }
    });

    const priceValue = standard.salePrice || standard.price;
    const price = priceValue ? parseNonNegativeNumber(priceValue) : undefined;
    const stock = standard.stock ? parseNonNegativeNumber(standard.stock) : undefined;
    const suppliedQuantity = standard.suppliedQuantity
      ? parseNonNegativeNumber(standard.suppliedQuantity)
      : undefined;
    const item: ProductImportItemInput = {
      name: standard.name ?? '',
      ...(price !== undefined ? { price } : {}),
      ...(standard.shortDescription
        ? { shortDescription: standard.shortDescription }
        : {}),
      ...(standard.description ? { description: standard.description } : {}),
      ...(standard.category ? { category: standard.category } : {}),
      ...(stock !== undefined ? { stockQuantity: stock } : {}),
      ...(suppliedQuantity !== undefined ? { suppliedQuantity } : {}),
      ...(standard.sku ? { sku: standard.sku } : {}),
      ...(standard.barcode ? { barcode: standard.barcode } : {}),
      ...(Object.keys(customAttributes).length ? { customAttributes } : {}),
    };
    const issues: ProductImportIssueCode[] = [];

    if (!item.name.trim()) issues.push('missingName');
    if (priceValue && price === undefined) issues.push('invalidPrice');
    if (standard.stock && stock === undefined) issues.push('invalidStock');
    if (standard.suppliedQuantity && suppliedQuantity === undefined) {
      issues.push('invalidSuppliedQuantity');
    }

    return { rowNumber, item, issues };
  });

  const skuRows = new Set<string>();
  const barcodeRows = new Set<string>();
  for (const row of prepared) {
    const sku = row.item.sku?.trim().toLowerCase();
    if (sku && skuRows.has(sku)) row.issues.push('duplicateSku');
    if (sku) skuRows.add(sku);

    const barcode = row.item.barcode?.trim().toLowerCase();
    if (barcode && barcodeRows.has(barcode)) row.issues.push('duplicateBarcode');
    if (barcode) barcodeRows.add(barcode);
  }

  return prepared;
}
