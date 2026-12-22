import { Workbook } from 'exceljs';
import type { Worksheet } from 'exceljs';
import type { ReportsOverviewResponse } from '../config/api/reports.api';

/** Values written into a worksheet cell by the report writer. */
type ReportCellValue = string | number | Date | null;

/** Number-format keys mapped to the Excel format strings used by the report. */
type CellFormat = 'peso' | 'int' | 'pct' | 'date' | 'text';

const FONT_NAME = 'Arial';
const SHEET_TITLE = 'JONBRIX Parts & Accessories';
const HEADER_FILL_ARGB = 'FF18181B'; // zinc-900, matches the PDF table header
const HEADER_TEXT_ARGB = 'FFFFFFFF';

const FIRST_COLUMN_WIDTH = 44;
const WIDE_TABLE_FIRST_COLUMN_WIDTH = 28;
const DATA_COLUMN_WIDTH = 19;

const NUMBER_FORMATS: Record<CellFormat, string | undefined> = {
  peso: '₱#,##0.00',
  int: '#,##0',
  pct: '0.0%',
  date: 'mmm d, yyyy',
  text: undefined,
};

interface ExcelColumn {
  header: string;
  format?: CellFormat;
}

interface TableOptions {
  /** Row emphasised in bold — used for total rows. */
  boldLastRow?: boolean;
  /** Shown in place of the table body when there are no rows. */
  emptyText?: string;
}

/** Turns ISO dates inside a label ("2026-08-22 to 2026-12-22") into "Aug 22, 2026 – Dec 22, 2026". */
function humanizePeriod(label: string): string {
  return label
    .replace(/(\d{4})-(\d{2})-(\d{2})/g, (_match, y, m, d) =>
      new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('en-PH', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
    )
    .replace(/ to /, ' – ');
}

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Parses a backend "MMM d, yyyy" label into a date anchored at UTC midnight.
 * exceljs stores dates from their raw UTC milliseconds, so anchoring at UTC
 * midnight keeps the exported day correct regardless of the browser timezone.
 */
function parseReportDate(label: string): Date | null {
  const match = /^([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})$/.exec(label.trim());
  if (!match) return null;
  const month = MONTH_LABELS.indexOf(match[1]);
  if (month < 0) return null;
  return new Date(Date.UTC(Number(match[3]), month, Number(match[2])));
}

/** Fixed column widths: wide first column for names, uniform data columns after. */
function setColumnWidths(
  sheet: Worksheet,
  firstColumnWidth: number,
  columnCount: number,
): void {
  sheet.getColumn(1).width = firstColumnWidth;
  for (let index = 2; index <= columnCount; index += 1) {
    sheet.getColumn(index).width = DATA_COLUMN_WIDTH;
  }
}

/** Brand title (row 1) + period subtitle (row 2), matching the export sample. */
function writeSheetHeading(sheet: Worksheet, period: string): void {
  const title = sheet.getCell('A1');
  title.value = SHEET_TITLE;
  title.font = { name: FONT_NAME, size: 16, bold: true };

  const subtitle = sheet.getCell('A2');
  subtitle.value = `${period} | JONBRIX Operational Export`;
  subtitle.font = { name: FONT_NAME, size: 9 };
}

function writeSectionTitle(sheet: Worksheet, row: number, title: string): void {
  const cell = sheet.getCell(row, 1);
  cell.value = title;
  cell.font = { name: FONT_NAME, size: 12, bold: true };
}

function writeTableHeader(sheet: Worksheet, row: number, headers: string[]): void {
  headers.forEach((header, index) => {
    const cell = sheet.getCell(row, index + 1);
    cell.value = header;
    cell.font = {
      name: FONT_NAME,
      size: 10,
      bold: true,
      color: { argb: HEADER_TEXT_ARGB },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: HEADER_FILL_ARGB },
    };
  });
}

function writeRow(
  sheet: Worksheet,
  row: number,
  values: ReportCellValue[],
  formats: (CellFormat | undefined)[],
  bold = false,
): void {
  values.forEach((value, index) => {
    const cell = sheet.getCell(row, index + 1);
    cell.value = value;
    cell.font = { name: FONT_NAME, size: 10, bold };
    const format = formats[index];
    const numberFormat = format ? NUMBER_FORMATS[format] : undefined;
    if (numberFormat) cell.numFmt = numberFormat;
  });
}

/** Writes a titled table and returns the row index that follows it. */
function writeTable(
  sheet: Worksheet,
  startRow: number,
  title: string,
  columns: ExcelColumn[],
  rows: ReportCellValue[][],
  options: TableOptions = {},
): number {
  writeSectionTitle(sheet, startRow, title);
  writeTableHeader(sheet, startRow + 1, columns.map((column) => column.header));

  if (rows.length === 0) {
    writeRow(sheet, startRow + 2, [options.emptyText ?? 'No records for this period.'], [
      'text',
    ]);
    return startRow + 3;
  }

  const formats = columns.map((column) => column.format);
  let row = startRow + 2;
  rows.forEach((values, index) => {
    const bold = Boolean(options.boldLastRow && index === rows.length - 1);
    writeRow(sheet, row, values, formats, bold);
    row += 1;
  });
  return row;
}

function buildSummarySheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Summary');
  setColumnWidths(sheet, FIRST_COLUMN_WIDTH, 4);
  writeSheetHeading(sheet, period);

  const { kpis } = overview;

  writeSectionTitle(sheet, 4, 'Summary');
  writeTableHeader(sheet, 5, ['Metric', 'Value']);

  const metrics: [string, number, CellFormat][] = [
    ['Gross Revenue', kpis.grossRevenue, 'peso'],
    ['Estimated Profit', kpis.estimatedProfit, 'peso'],
    ['Service Revenue', kpis.serviceRevenue, 'peso'],
    ['Inventory Retail Value', kpis.inventoryRetailValue, 'peso'],
    ['Completed Invoices', kpis.completedInvoices, 'int'],
    ['Completed Repair Jobs', kpis.serviceJobsCount, 'int'],
    ['Active Products', kpis.activeProductsCount, 'int'],
  ];
  let row = 6;
  metrics.forEach(([label, value, format]) => {
    writeRow(sheet, row, [label, value], ['text', format]);
    row += 1;
  });
  row += 1;

  row =
    writeTable(
      sheet,
      row,
      'Category Revenue Share (top 6)',
      [
        { header: 'Category' },
        { header: 'Revenue', format: 'peso' },
        { header: 'Share', format: 'pct' },
      ],
      overview.categoryRevenueShare.slice(0, 6).map((item) => [
        item.label,
        item.amount,
        item.sharePct / 100,
      ]),
      { emptyText: 'No category revenue recorded for this period.' },
    ) + 1;

  const paymentRows: ReportCellValue[][] = overview.paymentMethodBreakdown.map((item) => [
    item.method,
    item.transactions,
    item.amount,
    item.sharePct / 100,
  ]);
  if (paymentRows.length > 0) {
    paymentRows.push([
      'Total',
      overview.paymentMethodBreakdown.reduce((sum, item) => sum + item.transactions, 0),
      overview.paymentMethodBreakdown.reduce((sum, item) => sum + item.amount, 0),
      1,
    ]);
  }

  row =
    writeTable(
      sheet,
      row,
      'Payment Method Breakdown',
      [
        { header: 'Method' },
        { header: 'Transactions', format: 'int' },
        { header: 'Amount', format: 'peso' },
        { header: 'Share', format: 'pct' },
      ],
      paymentRows,
      {
        boldLastRow: paymentRows.length > 0,
        emptyText: 'No payment collections recorded yet.',
      },
    ) + 1;

  writeTable(
    sheet,
    row,
    'Top Selling Products',
    [
      { header: 'Product' },
      { header: 'Qty Sold' },
      { header: 'Revenue', format: 'peso' },
    ],
    overview.topSellingProducts.map((item) => [item.name, item.subtitle, item.revenue]),
    { emptyText: 'No product sales recorded yet.' },
  );
}

function buildServicesSheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Services & Mechanics');
  setColumnWidths(sheet, FIRST_COLUMN_WIDTH, 5);
  writeSheetHeading(sheet, period);

  const row =
    writeTable(
      sheet,
      4,
      `Mechanic Commission Split (${overview.mechanicSharePercent}% / ${overview.storeSharePercent}%)`,
      [
        { header: 'Mechanic' },
        { header: 'Jobs', format: 'int' },
        { header: 'Service Revenue', format: 'peso' },
        { header: 'Mechanic Share', format: 'peso' },
        { header: 'Store Share', format: 'peso' },
      ],
      overview.mechanicCommissions.map((item) => [
        item.mechanicName,
        item.jobs,
        item.grossFee,
        item.mechanicShare,
        item.storeShare,
      ]),
      { emptyText: 'No active mechanics recorded.' },
    ) + 1;

  writeTable(
    sheet,
    row,
    'Top Requested Services',
    [
      { header: 'Service' },
      { header: 'Jobs', format: 'int' },
      { header: 'Revenue', format: 'peso' },
    ],
    overview.topRequestedServices.map((item) => [item.name, item.count, item.revenue]),
    { emptyText: 'No service jobs recorded yet.' },
  );
}

function buildSalesSheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Sales Report');
  setColumnWidths(sheet, WIDE_TABLE_FIRST_COLUMN_WIDTH, 7);
  writeSheetHeading(sheet, period);

  writeTable(
    sheet,
    4,
    'Sales Report',
    [
      { header: 'Invoice #' },
      { header: 'Date', format: 'date' },
      { header: 'Cashier' },
      { header: 'Payment' },
      { header: 'Items', format: 'int' },
      { header: 'Total', format: 'peso' },
      { header: 'Status' },
    ],
    overview.tables.sales.map((row) => [
      row.invoice,
      parseReportDate(row.date),
      row.cashier,
      row.payment,
      row.items,
      row.total,
      row.status,
    ]),
    { emptyText: 'No sales recorded for this period.' },
  );
}

function buildInventorySheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Inventory');
  setColumnWidths(sheet, FIRST_COLUMN_WIDTH, 5);
  writeSheetHeading(sheet, period);

  const { stockHealth, tables } = overview;

  let row =
    writeTable(
      sheet,
      4,
      'Stock Health Breakdown',
      [
        { header: 'Status' },
        { header: 'Products', format: 'int' },
        { header: 'Share', format: 'pct' },
      ],
      [
        ['Normal Stock', stockHealth.normalCount, stockHealth.normalPct / 100],
        ['Low Stock', stockHealth.lowCount, stockHealth.lowPct / 100],
        ['Out of Stock', stockHealth.outCount, stockHealth.outPct / 100],
      ],
    ) + 1;

  const stockAlerts = tables.inventory.filter((row) => {
    const status = row.status.toLowerCase();
    return status.includes('low') || status.includes('out');
  });

  row =
    writeTable(
      sheet,
      row,
      'Stock Alerts',
      [
        { header: 'Product' },
        { header: 'Category' },
        { header: 'Units Left' },
        { header: 'Status' },
      ],
      stockAlerts.map((row) => [row.product, row.category, row.onHand, row.status]),
      { emptyText: 'No stock alerts — every product is above its reorder level.' },
    ) + 1;

  writeTable(
    sheet,
    row,
    'Inventory Report',
    [
      { header: 'Product' },
      { header: 'Category' },
      { header: 'On Hand' },
      { header: 'Reorder Level', format: 'int' },
      { header: 'Status' },
    ],
    tables.inventory.map((row) => [
      row.product,
      row.category,
      row.onHand,
      row.reorder,
      row.status,
    ]),
    { emptyText: 'No inventory records for this period.' },
  );
}

function buildProductCategorySheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Product & Category');
  setColumnWidths(sheet, WIDE_TABLE_FIRST_COLUMN_WIDTH, 6);
  writeSheetHeading(sheet, period);

  writeTable(
    sheet,
    4,
    'Product & Category',
    [
      { header: 'Category' },
      { header: 'Products', format: 'int' },
      { header: 'Units', format: 'int' },
      { header: 'Cost Value', format: 'peso' },
      { header: 'Retail Value', format: 'peso' },
      { header: 'Est. Margin', format: 'pct' },
    ],
    overview.tables.productCategory.map((row) => [
      row.category,
      row.products,
      row.units,
      row.costValue,
      row.retailValue,
      row.marginPct / 100,
    ]),
    { emptyText: 'No category records for this period.' },
  );
}

function buildSuppliersSheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Suppliers');
  setColumnWidths(sheet, FIRST_COLUMN_WIDTH, 6);
  writeSheetHeading(sheet, period);

  writeTable(
    sheet,
    4,
    'Supplier Performance',
    [
      { header: 'Supplier' },
      { header: 'Total Orders', format: 'int' },
      { header: 'Received', format: 'int' },
      { header: 'Units Delivered', format: 'int' },
      { header: 'Returns', format: 'int' },
      { header: 'Fulfillment', format: 'pct' },
    ],
    overview.tables.suppliers.map((row) => [
      row.supplier,
      row.orders,
      row.received,
      row.units,
      row.returns,
      row.fulfillmentPct / 100,
    ]),
    { emptyText: 'No supplier records for this period.' },
  );
}

function buildOrdersReturnsSheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Orders & Returns');
  setColumnWidths(sheet, WIDE_TABLE_FIRST_COLUMN_WIDTH, 6);
  writeSheetHeading(sheet, period);

  writeTable(
    sheet,
    4,
    'Orders & Returns',
    [
      { header: 'Reference #' },
      { header: 'Type' },
      { header: 'Supplier / Invoice' },
      { header: 'Date', format: 'date' },
      { header: 'Items', format: 'int' },
      { header: 'Status' },
    ],
    overview.tables.ordersReturns.map((row) => [
      row.code,
      row.type,
      row.party,
      parseReportDate(row.date),
      row.qty,
      row.status,
    ]),
    { emptyText: 'No orders or returns recorded for this period.' },
  );
}

function buildCashierSheet(
  workbook: Workbook,
  period: string,
  overview: ReportsOverviewResponse,
): void {
  const sheet = workbook.addWorksheet('Cashier Shift');
  setColumnWidths(sheet, WIDE_TABLE_FIRST_COLUMN_WIDTH, 8);
  writeSheetHeading(sheet, period);

  writeTable(
    sheet,
    4,
    'Cashier Shift Report',
    [
      { header: 'Cashier' },
      { header: 'Shift Date', format: 'date' },
      { header: 'Starting Cash', format: 'peso' },
      { header: 'Cash Sales', format: 'peso' },
      { header: 'Expected', format: 'peso' },
      { header: 'Actual', format: 'peso' },
      { header: 'Variance', format: 'peso' },
      { header: 'Status' },
    ],
    overview.tables.cashierShifts.map((row) => [
      row.cashier,
      parseReportDate(row.opened),
      row.starting,
      row.sales,
      row.expected,
      row.actual,
      row.actual !== null ? row.actual - row.expected : '—',
      row.status,
    ]),
    { emptyText: 'No cashier shifts recorded for this period.' },
  );
}

/** Renders the full operational report as an 8-sheet workbook and downloads it. */
export async function downloadReportsExcel(
  overview: ReportsOverviewResponse,
  periodLabel: string,
): Promise<void> {
  const workbook = new Workbook();
  workbook.creator = 'JONBRIX';
  const period = humanizePeriod(periodLabel);

  buildSummarySheet(workbook, period, overview);
  buildServicesSheet(workbook, period, overview);
  buildSalesSheet(workbook, period, overview);
  buildInventorySheet(workbook, period, overview);
  buildProductCategorySheet(workbook, period, overview);
  buildSuppliersSheet(workbook, period, overview);
  buildOrdersReturnsSheet(workbook, period, overview);
  buildCashierSheet(workbook, period, overview);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const suffix = periodLabel.replace(/[^\w]+/g, '-').toLowerCase();

  const link = document.createElement('a');
  link.href = url;
  link.download = `jonbrix-report-${suffix}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}
