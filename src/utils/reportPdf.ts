import { jsPDF } from 'jspdf';
import type { ReportsOverviewResponse } from '../config/api/reports.api';
import {
  NOTO_SANS_BOLD_BASE64,
  NOTO_SANS_ITALIC_BASE64,
  NOTO_SANS_REGULAR_BASE64,
} from './reportFonts';

/** RGB colour tuples used across the generated report. */
type Rgb = [number, number, number];

/** Embedded family name; registered per document so the peso sign renders. */
const FONT_FAMILY = 'NotoSans';

/**
 * Registers the embedded font on a document. jsPDF's built-in Helvetica can
 * only encode WinAnsi, which turns the peso sign (U+20B1) into a stray glyph.
 */
function registerFonts(doc: jsPDF): void {
  doc.addFileToVFS('NotoSans-Regular.ttf', NOTO_SANS_REGULAR_BASE64);
  doc.addFont('NotoSans-Regular.ttf', FONT_FAMILY, 'normal');
  doc.addFileToVFS('NotoSans-Bold.ttf', NOTO_SANS_BOLD_BASE64);
  doc.addFont('NotoSans-Bold.ttf', FONT_FAMILY, 'bold');
  doc.addFileToVFS('NotoSans-Italic.ttf', NOTO_SANS_ITALIC_BASE64);
  doc.addFont('NotoSans-Italic.ttf', FONT_FAMILY, 'italic');
}

const PAGE_MARGIN = 14;
const CONTENT_WIDTH = 182; // A4 width (210mm) minus both margins

const BRAND_FILL: Rgb = [24, 24, 27]; // zinc-900
const HEADER_FILL: Rgb = [39, 39, 42]; // zinc-800
const HEADER_TEXT: Rgb = [255, 255, 255];
const TEXT_COLOR: Rgb = [24, 24, 27];
const MUTED_COLOR: Rgb = [113, 113, 122]; // zinc-500
const BORDER_COLOR: Rgb = [228, 228, 231]; // zinc-200
const ZEBRA_FILL: Rgb = [250, 250, 250]; // zinc-50
const CELL_FONT_SIZE = 7.8;
const HEADER_FONT_SIZE = 7.8;
const CELL_PAD_X = 1.8;
const CELL_PAD_Y = 2;
const LINE_HEIGHT = 3.4;
const TABLE_HEADER_HEIGHT = 7.5;

interface PdfColumn {
  header: string;
  width: number;
  align?: 'left' | 'right' | 'center';
}

interface TableOptions {
  title?: string;
  emphasizeLastRow?: boolean;
  emptyText?: string;
}

function formatPeso(value: number | null | undefined): string {
  return `₱${Number(value ?? 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatSignedPeso(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${formatPeso(Math.abs(value))}`;
}

function formatGeneratedAt(date: Date): string {
  return date.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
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

/**
 * Composes the full operational report onto an A4 PDF. Sections flow down the
 * page and break naturally, repeating the table headers on overflow. Mirrors the
 * JONBRIX report sample: summary, breakdowns, ranking cards, then every detail
 * table.
 */
class ReportBuilder {
  private readonly doc: jsPDF;
  private y = 0;
  private readonly periodLabel: string;

  constructor(periodLabel: string) {
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    registerFonts(this.doc);
    this.doc.setFont(FONT_FAMILY, 'normal');
    this.periodLabel = humanizePeriod(periodLabel);
    this.y = this.drawCoverHeader();
  }

  private get pageWidth(): number {
    return this.doc.internal.pageSize.getWidth();
  }

  private get pageHeight(): number {
    return this.doc.internal.pageSize.getHeight();
  }

  private get contentBottom(): number {
    return this.pageHeight - PAGE_MARGIN - 10;
  }

  /** Dark brand band + report meta line, only on the first page. */
  private drawCoverHeader(): number {
    const bandHeight = 26;

    this.doc.setFillColor(...BRAND_FILL);
    this.doc.rect(0, 0, this.pageWidth, bandHeight, 'F');

    this.doc.setTextColor(...HEADER_TEXT);
    this.doc.setFont(FONT_FAMILY, 'bold');
    this.doc.setFontSize(15);
    this.doc.text('JONBRIX', PAGE_MARGIN, bandHeight / 2 - 2.5, {
      baseline: 'middle',
    });

    this.doc.setFont(FONT_FAMILY, 'normal');
    this.doc.setFontSize(9.5);
    this.doc.text(
      'Parts & Accessories Inventory System',
      PAGE_MARGIN,
      bandHeight / 2 + 4.5,
      { baseline: 'middle' },
    );

    this.doc.setFont(FONT_FAMILY, 'bold');
    this.doc.setFontSize(10);
    this.doc.text('Operational Report', this.pageWidth - PAGE_MARGIN, bandHeight / 2, {
      align: 'right',
      baseline: 'middle',
    });

    const y = bandHeight + 8;
    this.doc.setFont(FONT_FAMILY, 'normal');
    this.doc.setFontSize(9);
    this.doc.setTextColor(...MUTED_COLOR);
    this.doc.text(this.periodLabel, PAGE_MARGIN, y, { baseline: 'top' });
    this.doc.text(
      `Generated ${formatGeneratedAt(new Date())}`,
      this.pageWidth - PAGE_MARGIN,
      y,
      { align: 'right', baseline: 'top' },
    );

    this.doc.setDrawColor(...BORDER_COLOR);
    this.doc.line(PAGE_MARGIN, y + 4.5, this.pageWidth - PAGE_MARGIN, y + 4.5);
    return y + 11;
  }

  /** Slim running header used on every page after the first. */
  private drawContinuationHeader(): number {
    this.doc.setFont(FONT_FAMILY, 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(...TEXT_COLOR);
    this.doc.text('JONBRIX Reports', PAGE_MARGIN, 12, { baseline: 'middle' });

    this.doc.setFont(FONT_FAMILY, 'normal');
    this.doc.setFontSize(8);
    this.doc.setTextColor(...MUTED_COLOR);
    this.doc.text(this.periodLabel, this.pageWidth - PAGE_MARGIN, 12, {
      align: 'right',
      baseline: 'middle',
    });

    this.doc.setDrawColor(...BORDER_COLOR);
    this.doc.line(PAGE_MARGIN, 16, this.pageWidth - PAGE_MARGIN, 16);
    return 22;
  }

  /** Adds a page and redraws the running header if `height` would overflow. */
  private ensureSpace(height: number): void {
    if (this.y + height <= this.contentBottom) return;
    this.doc.addPage();
    this.y = this.drawContinuationHeader();
  }

  private sectionHeading(title: string): void {
    this.ensureSpace(12);
    this.doc.setFont(FONT_FAMILY, 'bold');
    this.doc.setFontSize(11.5);
    this.doc.setTextColor(...TEXT_COLOR);
    this.doc.text(title, PAGE_MARGIN, this.y, { baseline: 'top' });
    this.y += 7.5;
  }

  /** The four KPI cards in a single row. */
  addSummary(kpis: ReportsOverviewResponse['kpis']): void {
    this.sectionHeading('Summary');

    const gap = 4;
    const cardWidth = (CONTENT_WIDTH - gap * 3) / 4;
    const cardHeight = 24;

    const cards = [
      {
        label: 'Gross Revenue',
        value: formatPeso(kpis.grossRevenue),
        subtitle: `${kpis.completedInvoices} completed ${
          kpis.completedInvoices === 1 ? 'invoice' : 'invoices'
        }`,
      },
      {
        label: 'Estimated Profit',
        value: formatPeso(kpis.estimatedProfit),
        subtitle: 'Product margin and store share',
      },
      {
        label: 'Service Revenue',
        value: formatPeso(kpis.serviceRevenue),
        subtitle: `${kpis.serviceJobsCount} completed repair ${
          kpis.serviceJobsCount === 1 ? 'job' : 'jobs'
        }`,
      },
      {
        label: 'Inventory Retail Value',
        value: formatPeso(kpis.inventoryRetailValue),
        subtitle: `${kpis.activeProductsCount} active ${
          kpis.activeProductsCount === 1 ? 'product' : 'products'
        } on hand`,
      },
    ];

    this.ensureSpace(cardHeight + 4);

    cards.forEach((card, index) => {
      const x = PAGE_MARGIN + index * (cardWidth + gap);

      this.doc.setDrawColor(...BORDER_COLOR);
      this.doc.setFillColor(255, 255, 255);
      this.doc.roundedRect(x, this.y, cardWidth, cardHeight, 1.5, 1.5, 'FD');

      this.doc.setTextColor(...MUTED_COLOR);
      this.doc.setFont(FONT_FAMILY, 'normal');
      this.doc.setFontSize(7.5);
      this.doc.text(card.label, x + 4, this.y + 5.5, { baseline: 'top' });

      this.doc.setTextColor(...TEXT_COLOR);
      this.doc.setFont(FONT_FAMILY, 'bold');
      this.doc.setFontSize(12);
      this.doc.text(card.value, x + 4, this.y + 10.5, { baseline: 'top' });

      this.doc.setFont(FONT_FAMILY, 'normal');
      this.doc.setFontSize(7);
      this.doc.setTextColor(...MUTED_COLOR);
      this.doc.text(
        this.doc.splitTextToSize(card.subtitle, cardWidth - 8),
        x + 4,
        this.y + 17,
        { baseline: 'top' },
      );
    });

    this.y += cardHeight + 8;
  }

  /** Renders a bordered table with a repeating header on overflow. */
  addTable(columns: PdfColumn[], rows: string[][], options: TableOptions = {}): void {
    if (options.title) {
      this.sectionHeading(options.title);
    }

    const tableWidth = columns.reduce((sum, col) => sum + col.width, 0);
    const startX = (this.pageWidth - tableWidth) / 2;

    this.ensureSpace(TABLE_HEADER_HEIGHT + 8);

    if (rows.length === 0) {
      this.addEmptyNote(options.emptyText ?? 'No records for this period.');
      return;
    }

    const renderHeader = (): void => {
      this.doc.setFillColor(...HEADER_FILL);
      this.doc.rect(startX, this.y, tableWidth, TABLE_HEADER_HEIGHT, 'F');
      this.doc.setFont(FONT_FAMILY, 'bold');
      this.doc.setFontSize(HEADER_FONT_SIZE);
      this.doc.setTextColor(...HEADER_TEXT);

      let x = startX;
      columns.forEach((col) => {
        const align = col.align ?? 'left';
        const tx =
          align === 'right'
            ? x + col.width - CELL_PAD_X
            : align === 'center'
              ? x + col.width / 2
              : x + CELL_PAD_X;
        this.doc.text(col.header, tx, this.y + TABLE_HEADER_HEIGHT / 2, {
          align,
          baseline: 'middle',
        });
        x += col.width;
      });
      this.y += TABLE_HEADER_HEIGHT;
    };

    renderHeader();

    this.doc.setFont(FONT_FAMILY, 'normal');
    this.doc.setFontSize(CELL_FONT_SIZE);

    rows.forEach((row, rowIndex) => {
      const cellLines: string[][] = row.map((cell, colIndex) =>
        this.doc.splitTextToSize(cell, columns[colIndex].width - CELL_PAD_X * 2),
      );
      const lineCount = Math.max(1, ...cellLines.map((lines) => lines.length));
      const rowHeight = lineCount * LINE_HEIGHT + CELL_PAD_Y * 2;

      if (this.y + rowHeight > this.contentBottom) {
        this.doc.addPage();
        this.y = this.drawContinuationHeader();
        renderHeader();
      }

      const isEmphasized = options.emphasizeLastRow && rowIndex === rows.length - 1;
      if (isEmphasized) {
        this.doc.setFillColor(245, 245, 245);
        this.doc.rect(startX, this.y, tableWidth, rowHeight, 'F');
      } else if (rowIndex % 2 === 1) {
        this.doc.setFillColor(...ZEBRA_FILL);
        this.doc.rect(startX, this.y, tableWidth, rowHeight, 'F');
      }

      this.doc.setDrawColor(...BORDER_COLOR);
      this.doc.line(startX, this.y + rowHeight, startX + tableWidth, this.y + rowHeight);

      this.doc.setFont(FONT_FAMILY, isEmphasized ? 'bold' : 'normal');
      this.doc.setFontSize(CELL_FONT_SIZE);
      this.doc.setTextColor(...TEXT_COLOR);

      let x = startX;
      cellLines.forEach((lines, colIndex) => {
        const col = columns[colIndex];
        const align = col.align ?? 'left';
        const tx =
          align === 'right'
            ? x + col.width - CELL_PAD_X
            : align === 'center'
              ? x + col.width / 2
              : x + CELL_PAD_X;
        lines.forEach((line, lineIndex) => {
          this.doc.text(line, tx, this.y + CELL_PAD_Y + lineIndex * LINE_HEIGHT, {
            align,
            baseline: 'top',
          });
        });
        x += col.width;
      });

      this.y += rowHeight;
    });

    this.y += 8;
  }

  private addEmptyNote(text: string): void {
    this.ensureSpace(8);
    this.doc.setFont(FONT_FAMILY, 'italic');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...MUTED_COLOR);
    this.doc.text(text, PAGE_MARGIN, this.y, { baseline: 'top' });
    this.y += 8;
  }

  /** Footer with the report title and page number on every page. */
  private drawFooters(): void {
    const totalPages = this.doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page++) {
      this.doc.setPage(page);
      this.doc.setDrawColor(...BORDER_COLOR);
      this.doc.line(
        PAGE_MARGIN,
        this.pageHeight - 12,
        this.pageWidth - PAGE_MARGIN,
        this.pageHeight - 12,
      );

      this.doc.setFont(FONT_FAMILY, 'normal');
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(...MUTED_COLOR);
      this.doc.text(
        `JONBRIX Reports · ${this.periodLabel}`,
        PAGE_MARGIN,
        this.pageHeight - 8,
        { baseline: 'middle' },
      );
      this.doc.text(
        `Page ${page} of ${totalPages}`,
        this.pageWidth - PAGE_MARGIN,
        this.pageHeight - 8,
        { align: 'right', baseline: 'middle' },
      );
    }
  }

  finish(fileLabel: string): void {
    this.drawFooters();
    const suffix = fileLabel.replace(/[^\w]+/g, '-').toLowerCase();
    this.doc.save(`jonbrix-report-${suffix}.pdf`);
  }
}

/** Renders the full operational report and triggers a browser download. */
export function downloadReportsPdf(
  overview: ReportsOverviewResponse,
  periodLabel: string,
): void {
  const doc = new ReportBuilder(periodLabel);
  const { kpis, tables, stockHealth } = overview;

  // Page 1 + breakdowns.
  doc.addSummary(kpis);
  doc.addTable(
    [
      { header: 'Category', width: 60.7 },
      { header: 'Revenue', width: 60.7, align: 'right' },
      { header: 'Share', width: 60.6, align: 'right' },
    ],
    overview.categoryRevenueShare
      .slice(0, 6)
      .map((item) => [item.label, formatPeso(item.amount), `${item.sharePct.toFixed(1)}%`]),
    {
      title: 'Category Revenue Share (top 6)',
      emptyText: 'No category revenue recorded for this period.',
    },
  );

  const paymentTotal = overview.paymentMethodBreakdown.reduce(
    (sum, item) => sum + item.amount,
    0,
  );
  const paymentTransactions = overview.paymentMethodBreakdown.reduce(
    (sum, item) => sum + item.transactions,
    0,
  );
  doc.addTable(
    [
      { header: 'Method', width: 60 },
      { header: 'Transactions', width: 34, align: 'right' },
      { header: 'Amount', width: 48, align: 'right' },
      { header: 'Share', width: 40, align: 'right' },
    ],
    [
      ...overview.paymentMethodBreakdown.map((item) => [
        item.method,
        String(item.transactions),
        formatPeso(item.amount),
        `${item.sharePct.toFixed(1)}%`,
      ]),
      ...(overview.paymentMethodBreakdown.length > 0
        ? [
            [
              'Total',
              String(paymentTransactions),
              formatPeso(paymentTotal),
              '100%',
            ],
          ]
        : []),
    ],
    {
      title: 'Payment Method Breakdown',
      emphasizeLastRow: overview.paymentMethodBreakdown.length > 0,
      emptyText: 'No payment collections recorded yet.',
    },
  );

  // Ranking cards.
  doc.addTable(
    [
      { header: 'Product', width: 92 },
      { header: 'Qty Sold', width: 40, align: 'right' },
      { header: 'Revenue', width: 50, align: 'right' },
    ],
    overview.topSellingProducts.map((item) => [
      item.name,
      item.subtitle,
      formatPeso(item.revenue),
    ]),
    { title: 'Top Selling Products', emptyText: 'No product sales recorded yet.' },
  );

  doc.addTable(
    [
      { header: 'Mechanic', width: 52 },
      { header: 'Jobs', width: 24, align: 'right' },
      { header: 'Service Revenue', width: 40, align: 'right' },
      { header: 'Mechanic Share', width: 33, align: 'right' },
      { header: 'Store Share', width: 33, align: 'right' },
    ],
    overview.mechanicCommissions.map((item) => [
      item.mechanicName,
      String(item.jobs),
      formatPeso(item.grossFee),
      formatPeso(item.mechanicShare),
      formatPeso(item.storeShare),
    ]),
    {
      title: `Mechanic Commission Split (${overview.mechanicSharePercent}% / ${overview.storeSharePercent}%)`,
      emptyText: 'No active mechanics recorded.',
    },
  );

  doc.addTable(
    [
      { header: 'Service', width: 92 },
      { header: 'Jobs', width: 40, align: 'right' },
      { header: 'Revenue', width: 50, align: 'right' },
    ],
    overview.topRequestedServices.map((item) => [
      item.name,
      String(item.count),
      formatPeso(item.revenue),
    ]),
    { title: 'Top Requested Services', emptyText: 'No service jobs recorded yet.' },
  );

  // Stock health + alerts.
  doc.addTable(
    [
      { header: 'Status', width: 72 },
      { header: 'Products', width: 60, align: 'right' },
      { header: 'Share', width: 50, align: 'right' },
    ],
    [
      ['Normal Stock', String(stockHealth.normalCount), `${stockHealth.normalPct.toFixed(1)}%`],
      ['Low Stock', String(stockHealth.lowCount), `${stockHealth.lowPct.toFixed(1)}%`],
      ['Out of Stock', String(stockHealth.outCount), `${stockHealth.outPct.toFixed(1)}%`],
    ],
    { title: 'Stock Health Breakdown', emphasizeLastRow: false },
  );

  const stockAlerts = tables.inventory.filter((row) => {
    const status = row.status.toLowerCase();
    return status.includes('low') || status.includes('out');
  });
  doc.addTable(
    [
      { header: 'Product', width: 78 },
      { header: 'Category', width: 52 },
      { header: 'Units Left', width: 26, align: 'right' },
      { header: 'Status', width: 26, align: 'center' },
    ],
    stockAlerts.map((row) => [row.product, row.category, row.onHand, row.status]),
    {
      title: 'Stock Alerts',
      emptyText: 'No stock alerts — every product is above its reorder level.',
    },
  );

  // Detail tables. The long, record-heavy tables (Sales, Inventory) are pushed
  // to the very end so the lighter summaries stay grouped near the top.
  doc.addTable(
    [
      { header: 'Category', width: 44 },
      { header: 'Products', width: 24, align: 'right' },
      { header: 'Units', width: 24, align: 'right' },
      { header: 'Cost Value', width: 30, align: 'right' },
      { header: 'Retail Value', width: 30, align: 'right' },
      { header: 'Est. Margin', width: 30, align: 'right' },
    ],
    tables.productCategory.map((row) => [
      row.category,
      String(row.products),
      String(row.units),
      formatPeso(row.costValue),
      formatPeso(row.retailValue),
      `${row.marginPct.toFixed(1)}%`,
    ]),
    { title: 'Product & Category' },
  );

  doc.addTable(
    [
      { header: 'Supplier', width: 52 },
      { header: 'Total Orders', width: 26, align: 'right' },
      { header: 'Received', width: 24, align: 'right' },
      { header: 'Units Delivered', width: 30, align: 'right' },
      { header: 'Returns', width: 22, align: 'right' },
      { header: 'Fulfillment', width: 28, align: 'right' },
    ],
    tables.suppliers.map((row) => [
      row.supplier,
      String(row.orders),
      String(row.received),
      String(row.units),
      String(row.returns),
      `${row.fulfillmentPct.toFixed(1)}%`,
    ]),
    { title: 'Supplier Performance' },
  );

  doc.addTable(
    [
      { header: 'Reference #', width: 34 },
      { header: 'Type', width: 30 },
      { header: 'Supplier / Invoice', width: 48 },
      { header: 'Date', width: 24 },
      { header: 'Items', width: 18, align: 'right' },
      { header: 'Status', width: 28, align: 'center' },
    ],
    tables.ordersReturns.map((row) => [
      row.code,
      row.type,
      row.party,
      row.date,
      String(row.qty),
      row.status,
    ]),
    { title: 'Orders & Returns' },
  );

  doc.addTable(
    [
      { header: 'Cashier', width: 28 },
      { header: 'Shift Date', width: 24 },
      { header: 'Starting Cash', width: 24, align: 'right' },
      { header: 'Cash Sales', width: 22, align: 'right' },
      { header: 'Expected', width: 22, align: 'right' },
      { header: 'Actual', width: 22, align: 'right' },
      { header: 'Variance', width: 20, align: 'right' },
      { header: 'Status', width: 20, align: 'center' },
    ],
    tables.cashierShifts.map((row) => [
      row.cashier,
      row.opened,
      formatPeso(row.starting),
      formatPeso(row.sales),
      formatPeso(row.expected),
      row.actual !== null ? formatPeso(row.actual) : '—',
      row.actual !== null ? formatSignedPeso(row.actual - row.expected) : '—',
      row.status,
    ]),
    { title: 'Cashier Shift Report' },
  );

  // Long detail tables last — Sales Report then Inventory Report — since these
  // carry the most rows and span the most pages.
  doc.addTable(
    [
      { header: 'Invoice #', width: 26 },
      { header: 'Date', width: 24 },
      { header: 'Cashier', width: 30 },
      { header: 'Payment', width: 22 },
      { header: 'Items', width: 16, align: 'right' },
      { header: 'Total', width: 30, align: 'right' },
      { header: 'Status', width: 34, align: 'center' },
    ],
    tables.sales.map((row) => [
      row.invoice,
      row.date,
      row.cashier,
      row.payment,
      String(row.items),
      formatPeso(row.total),
      row.status,
    ]),
    { title: 'Sales Report' },
  );

  doc.addTable(
    [
      { header: 'Product', width: 62 },
      { header: 'Category', width: 40 },
      { header: 'On Hand', width: 28, align: 'right' },
      { header: 'Reorder Level', width: 26, align: 'right' },
      { header: 'Status', width: 26, align: 'center' },
    ],
    tables.inventory.map((row) => [
      row.product,
      row.category,
      row.onHand,
      String(row.reorder),
      row.status,
    ]),
    { title: 'Inventory Report' },
  );

  doc.finish(periodLabel);
}
