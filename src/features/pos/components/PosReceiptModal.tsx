import { useEffect, useRef } from 'react';
import { CheckCircle2, Printer } from 'lucide-react';
import { BaseModal } from '../../../components/ui';
import type { PosCheckoutReceipt } from '../../../config/api/pos.api';
import type { SystemSettings } from '../../../config/api/settings.api';

interface PosReceiptModalProps {
  receipt: PosCheckoutReceipt | null;
  storeSettings?: SystemSettings | null;
  onClose: () => void;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatReceiptAmount(amount: number): string {
  return Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBarcodeSvg(code: string): string {
  const clean = (code || 'INV-000000').toUpperCase();
  const bars: string[] = [];
  let x = 4;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charCodeAt(i);
    const pattern = [
      (ch % 3) + 1,
      ((ch >> 1) % 2) + 1,
      ((ch >> 2) % 3) + 1,
      ((ch >> 3) % 2) + 1,
    ];
    for (let j = 0; j < pattern.length; j += 1) {
      const w = pattern[j];
      if (j % 2 === 0) {
        bars.push(`<rect x="${x}" y="0" width="${w}" height="34" fill="#000"/>`);
      }
      x += w + 1;
    }
  }
  const totalWidth = x + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} 34" width="210" height="34" preserveAspectRatio="none">${bars.join('')}</svg>`;
}

function printThermalReceipt(
  receipt: PosCheckoutReceipt,
  storeSettings?: SystemSettings | null
) {
  const storeName =
    storeSettings?.storeName?.trim() ||
    'JONBRIX Motorcycle Parts & Accessories';
  const storeAddress =
    storeSettings?.storeAddress?.trim() ||
    'Blk 77 Lot 68 Ascencion Ave., Greater Lagro, Quezon City';
  const storePhone = storeSettings?.storePhone?.trim() || '';
  const receiptFooter =
    storeSettings?.receiptFooter?.trim() || 'Thank you for shopping with us!';
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-PH', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const totalQty = receipt.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  const pageHeightMm = Math.max(144, 118 + receipt.items.length * 11);

  const itemsHtml = receipt.items
    .map((item) => {
      const mechLine = item.mechanicName
        ? ` • ${escapeHtml(item.mechanicName)}`
        : '';
      return `
        <div class="item">
          <div class="item-top">
            <span class="item-name">${escapeHtml(item.productName)}</span>
            <span class="item-total">${formatReceiptAmount(item.lineTotal)}</span>
          </div>
          <div class="item-sub">
            ${item.quantity} x ${formatReceiptAmount(item.unitPrice)}${mechLine}
          </div>
        </div>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    @page {
      size: 80mm ${pageHeightMm}mm;
      margin: 0mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 80mm;
      height: ${pageHeightMm}mm;
      overflow: hidden;
      background: #ffffff;
      color: #000000;
      font-family: 'Courier New', Courier, monospace;
      font-size: 11px;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt {
      width: 72mm;
      margin: 0 auto;
      padding: 5mm 0 4mm;
    }
    .center {
      text-align: center;
    }
    .store-name {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.08em;
    }
    .store-sub {
      font-size: 10px;
      margin-top: 2px;
      letter-spacing: 0.02em;
    }
    .divider {
      border-top: 1px dashed #000;
      margin: 7px 0;
    }
    .meta-row, .tot-row {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
    }
    .meta-row + .meta-row {
      margin-top: 2px;
    }
    .item {
      margin-bottom: 5px;
    }
    .item-top {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      font-weight: 700;
    }
    .item-name {
      word-break: break-word;
    }
    .item-total {
      white-space: nowrap;
    }
    .item-sub {
      font-size: 10px;
      padding-left: 4px;
    }
    .tot-row + .tot-row {
      margin-top: 2px;
    }
    .tot-grand {
      font-size: 13px;
      font-weight: 700;
      margin: 4px 0;
      padding: 4px 0;
      border-top: 1px dashed #000;
      border-bottom: 1px dashed #000;
    }
    .items-sold {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.05em;
      margin: 8px 0 5px;
    }
    .barcode-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin: 5px 0 8px;
    }
    .barcode-code {
      font-size: 10px;
      letter-spacing: 0.1em;
      margin-top: 3px;
    }
    .footer {
      font-size: 10px;
      margin-top: 5px;
    }
    .footer p + p {
      margin-top: 2px;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="store-name">${escapeHtml(storeName.toUpperCase())}</div>
      <div class="store-sub">${escapeHtml(storeAddress)}</div>
      ${storePhone ? `<div class="store-sub">Tel: ${escapeHtml(storePhone)}</div>` : ''}
      <div class="store-sub" style="margin-top: 4px; font-weight: 700;">OFFICIAL SALES RECEIPT</div>
    </div>

    <div class="divider"></div>

    <div class="meta-row"><span>INV#:</span><span>${escapeHtml(receipt.invoiceCode)}</span></div>
    <div class="meta-row"><span>DATE:</span><span>${dateStr} ${timeStr}</span></div>
    <div class="meta-row"><span>CUSTOMER:</span><span>${escapeHtml(receipt.customerName || 'Walk-in')}</span></div>
    <div class="meta-row"><span>PAYMENT:</span><span>${escapeHtml(receipt.paymentMethod.toUpperCase())}</span></div>

    <div class="divider"></div>

    ${itemsHtml}

    <div class="divider"></div>

    <div class="tot-row"><span>SUBTOTAL</span><span>${formatReceiptAmount(receipt.subtotal)}</span></div>
    <div class="tot-row"><span>TAX</span><span>${formatReceiptAmount(receipt.taxAmount)}</span></div>
    <div class="tot-row tot-grand"><span>TOTAL (PHP)</span><span>${formatReceiptAmount(receipt.totalAmount)}</span></div>
    <div class="tot-row"><span>${escapeHtml(receipt.paymentMethod.toUpperCase())} TEND</span><span>${formatReceiptAmount(receipt.amountTendered)}</span></div>
    <div class="tot-row"><span>CHANGE DUE</span><span>${formatReceiptAmount(receipt.changeAmount)}</span></div>

    <div class="center items-sold"># ITEMS SOLD ${totalQty}</div>

    <div class="barcode-wrap">
      ${buildBarcodeSvg(receipt.invoiceCode)}
      <div class="barcode-code">${escapeHtml(receipt.invoiceCode)}</div>
    </div>

    <div class="center footer">
      <p>${escapeHtml(receiptFooter)}</p>
      <p>${dateStr} &nbsp;&nbsp; ${timeStr}</p>
      <p>*** CUSTOMER COPY ***</p>
    </div>
  </div>
</body>
</html>`;

  const winWidth = 920;
  const winHeight = 700;
  const left = Math.max(0, Math.round((window.screen.width - winWidth) / 2));
  const top = Math.max(0, Math.round((window.screen.height - winHeight) / 2));

  const printWindow = window.open(
    '',
    '_blank',
    `width=${winWidth},height=${winHeight},left=${left},top=${top},noopener=no`
  );

  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => {
      printWindow.print();
      printWindow.onafterprint = () => {
        printWindow.close();
      };
    }, 150);
    return;
  }

  // Fallback if popups are blocked
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };
}

function PosReceiptModal({
  receipt,
  storeSettings,
  onClose,
}: PosReceiptModalProps) {
  const lastAutoPrintedRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      receipt &&
      storeSettings?.autoPrintReceipt &&
      lastAutoPrintedRef.current !== receipt.invoiceCode
    ) {
      lastAutoPrintedRef.current = receipt.invoiceCode;
      printThermalReceipt(receipt, storeSettings);
    }
  }, [receipt, storeSettings]);

  const displayStoreName =
    storeSettings?.storeName?.trim() ||
    'JONBRIX Motorcycle Parts & Accessories';

  return (
    <BaseModal
      isOpen={Boolean(receipt)}
      onClose={onClose}
      title="Sale Completed"
      maxWidth="md"
    >
      {receipt && (
        <div className="space-y-4">
          <div className="flex flex-col items-center text-center pb-3 border-b border-border">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-base font-bold text-foreground">
              {displayStoreName}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {receipt.invoiceCode} • {receipt.paymentMethod}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">Customer:</span>{' '}
              <span className="font-medium text-foreground">
                {receipt.customerName}
              </span>
            </div>
            <div className="text-right">
              <span className="text-muted-foreground">Cashier:</span>{' '}
              <span className="font-medium text-foreground">
                {receipt.cashierName}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border divide-y divide-border text-xs">
            {receipt.items.map((item, idx) => (
              <div
                key={`${item.sku}-${idx}`}
                className="flex items-start justify-between gap-2 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">
                    {item.productName}
                  </p>
                  <p className="text-muted-foreground tabular-nums">
                    {item.quantity} × {formatCurrency(item.unitPrice)}
                    {item.mechanicName ? ` • ${item.mechanicName}` : ''}
                  </p>
                </div>
                <span className="font-semibold tabular-nums text-foreground shrink-0">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(receipt.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Tax</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(receipt.taxAmount)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 mt-1 border-t border-border text-sm font-bold text-foreground">
              <span>Grand Total</span>
              <span className="tabular-nums">
                {formatCurrency(receipt.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground pt-1">
              <span>Amount Tendered</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(receipt.amountTendered)}
              </span>
            </div>
            <div className="flex justify-between font-semibold text-emerald-600 dark:text-emerald-400">
              <span>Change</span>
              <span className="tabular-nums">
                {formatCurrency(receipt.changeAmount)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => printThermalReceipt(receipt, storeSettings)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              New Sale
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
}

export default PosReceiptModal;
