import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useApp } from '../../lib/app-context';
import { isDemoPreviewEnabled } from '../../lib/demo-preview';
import { formatPrice } from '../../lib/qrew-storefront';
import { resolveReceipt } from '../../lib/receipt-store';
import { useDocumentTitle } from '../../lib/use-document-title';

/**
 * Order confirmation page (`/order/:orderNumber`).
 * The API has no order lookup, so the receipt is read from router state or `sessionStorage`
 * (matched strictly by order number). Unknown order numbers show only the number.
 */
export function OrderPage() {
  const { config } = useApp();
  const { orderNumber } = useParams();
  useDocumentTitle(orderNumber ? `Order #${orderNumber}` : 'Order');
  const { state } = useLocation();
  const receipt = resolveReceipt(orderNumber, state);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  async function copyOrderNumber() {
    if (!orderNumber) return;
    const text = `#${orderNumber}`;
    if (!navigator.clipboard?.writeText) {
      setCopyStatus(`Could not copy automatically. Select ${text} above.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(`Copied order number ${text}.`);
    } catch {
      setCopyStatus(`Could not copy automatically. Select ${text} above.`);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8 text-center">
      <h1 className="text-2xl font-bold">Thank you for your order</h1>
      <p className="mt-4 text-lg">
        Order number <strong>#{orderNumber}</strong>
      </p>

      {receipt && (
        <div className="mt-4 rounded-lg border border-stone-200 bg-white text-left text-sm">
          {receipt.lines.length > 0 && (
            <ul className="divide-y divide-stone-200">
              {receipt.lines.map((line) => (
                <li
                  key={`${line.productName}\0${line.variantLabel}\0${line.priceMinor}\0${line.quantity}`}
                  className="flex justify-between gap-2 p-3"
                >
                  <span className="wrap-break-word">
                    {line.productName}
                    {line.variantLabel && ` (${line.variantLabel})`} × {line.quantity}
                  </span>
                  <span className="shrink-0">
                    {formatPrice(line.priceMinor * line.quantity, line.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="flex justify-between border-t border-stone-200 p-3 font-bold">
            <span>Total</span>
            <span>{formatPrice(receipt.totalMinor, receipt.currency)}</span>
          </p>
        </div>
      )}

      <p className="mt-4 rounded-md bg-stone-100 p-3">Pay cash on delivery.</p>
      <p className="mt-2 text-sm text-stone-600">
        The shop will call you to confirm. Delivery fee is charged on delivery.
      </p>
      <p className="mt-2 text-sm text-stone-600 print:hidden">
        Need help with your order?{' '}
        <Link to="/contact" className="underline">
          Contact us
        </Link>
        .
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-2 print:hidden">
        {orderNumber && (
          <button type="button" onClick={copyOrderNumber} className="btn">
            Copy order number
          </button>
        )}
        <button type="button" onClick={() => window.print()} className="btn">
          Print receipt
        </button>
        {isDemoPreviewEnabled(config) && (
          <Link
            to={orderNumber ? `/track?order=${encodeURIComponent(orderNumber)}` : '/track'}
            className="btn"
          >
            Track order (Demo)
          </Link>
        )}
        <Link to="/" className="btn btn-primary">
          Continue shopping
        </Link>
      </div>

      {copyStatus && (
        <p role="status" className="mt-3 text-sm text-stone-700 print:hidden">
          {copyStatus}
        </p>
      )}
    </div>
  );
}
