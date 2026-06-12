import ExcelJS from 'exceljs';
import type { CategoryItem } from '../config/api/category.api';
import type { SupplierItem } from '../config/api/supplier.api';
import { UNIT_MEASUREMENT_OPTIONS } from '../config/product.config';

export const PRODUCT_IMPORT_HEADERS = [
  'Product Name',
  'Category',
  'Specific Category',
  'Supplier',
  'Unit',
  'Unit Cost',
  'Retail Price',
  'Initial Stock',
  'Status',
] as const;

const TEMPLATE_MAX_ROW = 100;
const CURRENCY_FORMAT = '₱#,##0.00';

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF18181B' },
};

const WHITE_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFFFF' },
};

const NUMERIC_COL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF8FAFC' },
};

const ROW_BOTTOM_BORDER: Partial<ExcelJS.Borders> = {
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};

/**
 * Downloads a styled 2-sheet Excel (.xlsx) template:
 * - Sheet 1 ("Products"): styled headers, frozen row 1 & col A, hidden gridlines,
 *   filter, currency formats, conditional formatting for Status, and data validations (rows 2..100).
 * - Sheet 2 ("Guide"): column instructions + live valid Categories, Suppliers, and Units.
 */
export async function downloadProductExcelTemplate(
  categories: CategoryItem[],
  suppliers: SupplierItem[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'JONBRIX Inventory System';
  workbook.created = new Date();

  const firstCategory = categories[0];
  const sampleCategory = firstCategory?.categoryName ?? 'Battery';
  const sampleSpecific = firstCategory?.specificCategories[0]?.name ?? '';
  const sampleSupplier = suppliers[0]?.supplierName ?? 'Sample Supplier';

  // ── Sheet 1: Products ───────────────────────────────────────────────────────
  const productsSheet = workbook.addWorksheet('Products', {
    views: [
      {
        showGridLines: false,
        state: 'frozen',
        xSplit: 1,
        ySplit: 1,
      },
    ],
  });

  productsSheet.columns = [
    { header: PRODUCT_IMPORT_HEADERS[0], key: 'productName', width: 32 },
    { header: PRODUCT_IMPORT_HEADERS[1], key: 'category', width: 22 },
    { header: PRODUCT_IMPORT_HEADERS[2], key: 'specificCategory', width: 24 },
    { header: PRODUCT_IMPORT_HEADERS[3], key: 'supplier', width: 24 },
    { header: PRODUCT_IMPORT_HEADERS[4], key: 'unit', width: 14 },
    { header: PRODUCT_IMPORT_HEADERS[5], key: 'unitCost', width: 16 },
    { header: PRODUCT_IMPORT_HEADERS[6], key: 'retailPrice', width: 16 },
    { header: PRODUCT_IMPORT_HEADERS[7], key: 'initialStock', width: 15 },
    { header: PRODUCT_IMPORT_HEADERS[8], key: 'status', width: 14 },
  ];

  // Style Header Row (Row 1)
  const headerRow = productsSheet.getRow(1);
  headerRow.height = 32;
  headerRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = {
      horizontal: 'center',
      vertical: 'middle',
      wrapText: false,
    };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF27272A' } },
    };
  });

  // AutoFilter on header row
  productsSheet.autoFilter = 'A1:I1';

  // Sample Row (Row 2)
  productsSheet.getRow(2).values = [
    'Sample Brake Pad Set',
    sampleCategory,
    sampleSpecific,
    sampleSupplier,
    'Piece',
    250,
    350,
    20,
    'Active',
  ];

  // Style and add Excel data validations for rows 2 to 100
  for (let rowNum = 2; rowNum <= TEMPLATE_MAX_ROW; rowNum++) {
    const row = productsSheet.getRow(rowNum);
    row.height = 24;

    for (let colNum = 1; colNum <= 9; colNum++) {
      const cell = row.getCell(colNum);
      const isNumericHighlightCol = colNum >= 6 && colNum <= 8;

      cell.fill = isNumericHighlightCol ? NUMERIC_COL_FILL : WHITE_FILL;
      cell.font = {
        name: 'Calibri',
        size: 10,
        color: { argb: 'FF18181B' },
      };
      cell.border = ROW_BOTTOM_BORDER;

      if (colNum <= 4) {
        cell.alignment = {
          horizontal: 'left',
          vertical: 'middle',
          indent: 1,
        };
      } else if (colNum === 5 || colNum === 8 || colNum === 9) {
        cell.alignment = {
          horizontal: 'center',
          vertical: 'middle',
        };
      } else {
        cell.alignment = {
          horizontal: 'right',
          vertical: 'middle',
          indent: 1,
        };
      }

      if (colNum === 6 || colNum === 7) {
        cell.numFmt = CURRENCY_FORMAT;
        cell.dataValidation = {
          type: 'decimal',
          operator: 'greaterThanOrEqual',
          allowBlank: false,
          formulae: [0],
          showErrorMessage: true,
          errorStyle: 'stop',
          errorTitle: 'Invalid Price',
          error: 'Enter a valid number that is 0 or higher.',
        };
      } else if (colNum === 8) {
        cell.numFmt = '#,##0';
        cell.dataValidation = {
          type: 'whole',
          operator: 'greaterThanOrEqual',
          allowBlank: false,
          formulae: [0],
          showErrorMessage: true,
          errorStyle: 'stop',
          errorTitle: 'Invalid Stock Quantity',
          error: 'Enter a whole number that is 0 or higher.',
        };
      } else if (colNum === 9) {
        cell.dataValidation = {
          type: 'list',
          allowBlank: false,
          formulae: ['"Active,Inactive"'],
          showErrorMessage: true,
          errorStyle: 'stop',
          errorTitle: 'Invalid Status',
          error: 'Select either Active or Inactive from the dropdown.',
        };
      }
    }
  }

  // Conditional Formatting for Status column (I2:I100): green for Active, gray for Inactive
  productsSheet.addConditionalFormatting({
    ref: `I2:I${TEMPLATE_MAX_ROW}`,
    rules: [
      {
        type: 'cellIs',
        operator: 'equal',
        formulae: ['"Active"'],
        priority: 1,
        style: {
          fill: {
            type: 'pattern',
            pattern: 'solid',
            bgColor: { argb: 'FFECFDF5' },
          },
          font: {
            bold: true,
            color: { argb: 'FF047857' },
          },
        },
      },
      {
        type: 'cellIs',
        operator: 'equal',
        formulae: ['"Inactive"'],
        priority: 2,
        style: {
          fill: {
            type: 'pattern',
            pattern: 'solid',
            bgColor: { argb: 'FFF4F4F5' },
          },
          font: {
            bold: true,
            color: { argb: 'FF52525B' },
          },
        },
      },
    ],
  });

  // ── Sheet 2: Guide ──────────────────────────────────────────────────────────
  const guideSheet = workbook.addWorksheet('Guide', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 1 }],
  });

  guideSheet.columns = [
    { header: 'Column', key: 'column', width: 24 },
    { header: 'Required', key: 'required', width: 14 },
    { header: 'Description & Rules', key: 'description', width: 58 },
  ];

  const guideHeader = guideSheet.getRow(1);
  guideHeader.height = 30;
  guideHeader.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const guideEntries: [string, string, string][] = [
    ['Product Name', 'Yes', 'Name of the product (max 120 characters).'],
    [
      'Category',
      'Yes',
      'Must match an existing Category name in the system (see Valid Categories below).',
    ],
    [
      'Specific Category',
      'Optional',
      'Leave blank if none. If provided, it must belong to the chosen Category.',
    ],
    [
      'Supplier',
      'Yes',
      'Must match an existing Supplier name in the system (see Valid Suppliers below).',
    ],
    [
      'Unit',
      'Yes',
      `Unit of measurement (e.g. ${UNIT_MEASUREMENT_OPTIONS.slice(0, 8).join(', ')}).`,
    ],
    [
      'Unit Cost',
      'Yes',
      'Supplier purchase cost per unit. Numbers only, 0 or higher (e.g. 250.00).',
    ],
    [
      'Retail Price',
      'Yes',
      'Selling / POS price per unit. Numbers only, 0 or higher (e.g. 350.00).',
    ],
    [
      'Initial Stock',
      'Yes',
      'Starting stock quantity. Whole numbers only, 0 or higher (e.g. 20).',
    ],
    ['Status', 'Yes', 'Must be Active or Inactive (use the dropdown).'],
  ];

  for (const entry of guideEntries) {
    const row = guideSheet.addRow(entry);
    row.height = 24;
    row.eachCell((cell, colNum) => {
      cell.fill = WHITE_FILL;
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: colNum === 1,
        color: { argb: 'FF18181B' },
      };
      cell.border = ROW_BOTTOM_BORDER;
      cell.alignment = {
        horizontal: colNum === 2 ? 'center' : 'left',
        vertical: 'middle',
        indent: colNum === 2 ? 0 : 1,
      };
    });
  }

  // Reference Sections (Live Categories, Suppliers, Units)
  guideSheet.addRow([]);
  const catHeaderRow = guideSheet.addRow([
    'Valid Categories',
    'Sub-Categories',
    '',
  ]);
  catHeaderRow.height = 26;
  catHeaderRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  });

  if (categories.length === 0) {
    const emptyRow = guideSheet.addRow([
      '(No categories yet — create categories first)',
      '—',
      '',
    ]);
    emptyRow.height = 22;
  } else {
    for (const c of categories) {
      const row = guideSheet.addRow([
        c.categoryName,
        c.specificCategories.map((sc) => sc.name).join(', ') || '—',
        '',
      ]);
      row.height = 22;
      row.eachCell((cell) => {
        cell.fill = WHITE_FILL;
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF18181B' } };
        cell.border = ROW_BOTTOM_BORDER;
        cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
      });
    }
  }

  guideSheet.addRow([]);
  const supHeaderRow = guideSheet.addRow(['Valid Suppliers', '', '']);
  supHeaderRow.height = 26;
  supHeaderRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  });

  if (suppliers.length === 0) {
    const emptyRow = guideSheet.addRow([
      '(No active suppliers yet — create suppliers first)',
      '',
      '',
    ]);
    emptyRow.height = 22;
  } else {
    for (const s of suppliers) {
      const row = guideSheet.addRow([s.supplierName, '', '']);
      row.height = 22;
      row.eachCell((cell) => {
        cell.fill = WHITE_FILL;
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF18181B' } };
        cell.border = ROW_BOTTOM_BORDER;
        cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
      });
    }
  }

  guideSheet.addRow([]);
  const unitHeaderRow = guideSheet.addRow(['Valid Units', '', '']);
  unitHeaderRow.height = 26;
  unitHeaderRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  });
  const unitValRow = guideSheet.addRow([
    UNIT_MEASUREMENT_OPTIONS.join(', '),
    '',
    '',
  ]);
  unitValRow.height = 24;
  unitValRow.getCell(1).alignment = {
    horizontal: 'left',
    vertical: 'middle',
    indent: 1,
  };

  // Trigger browser download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'jonbrix-products-template.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object') {
    if ('result' in value && value.result !== undefined) {
      return cellValueToString(value.result as ExcelJS.CellValue);
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('').trim();
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
  }
  return String(value).trim();
}

function escapeCsvCell(raw: string): string {
  if (raw.includes(',') || raw.includes('"') || raw.includes('\n')) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Converts an uploaded .xlsx file's "Products" (or first) sheet into a UTF-8 CSV File
 * preserving exact row numbers for backend validation, or passes .csv through directly.
 */
export async function normalizeImportFileToCsv(file: File): Promise<File> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv')) {
    return file;
  }

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheet =
    workbook.getWorksheet('Products') ?? workbook.worksheets[0];
  if (!sheet) {
    throw new Error('The uploaded Excel file has no sheets.');
  }

  const lines: string[] = [];
  const maxRow = sheet.rowCount;
  const colCount = PRODUCT_IMPORT_HEADERS.length;

  for (let rowNum = 1; rowNum <= maxRow; rowNum++) {
    const row = sheet.getRow(rowNum);
    const cells: string[] = [];
    for (let colNum = 1; colNum <= colCount; colNum++) {
      cells.push(escapeCsvCell(cellValueToString(row.getCell(colNum).value)));
    }
    lines.push(cells.join(','));
  }

  const csvText = lines.join('\r\n');
  const csvName = file.name.replace(/\.xlsx$/i, '.csv');
  return new File([`\uFEFF${csvText}`], csvName, {
    type: 'text/csv;charset=utf-8',
  });
}
