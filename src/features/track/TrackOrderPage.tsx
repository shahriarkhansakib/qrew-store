import { type FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DemoApiNotice } from '../../components/DemoApiNotice';
import { NotFoundPage } from '../../components/NotFoundPage';
import { useApp } from '../../lib/app-context';
import { isDemoPreviewEnabled } from '../../lib/demo-preview';
import { normalizePhone } from '../../lib/phone';
import { formatPrice } from '../../lib/qrew-storefront';
import { isOrderReceipt, type OrderReceipt, RECEIPT_STORAGE_KEY } from '../../lib/receipt-store';
import { useDocumentTitle } from '../../lib/use-document-title';

interface TimelineStep {
  id: string;
  label: string;
  badge: string;
  description: string;
  state: 'done' | 'current' | 'upcoming';
}

const DEMO_TIMELINE_STEPS: readonly TimelineStep[] = [
  {
    id: 'pending',
    label: 'Pending',
    badge: 'Completed (demo)',
    description: 'Order received and queued for shop verification.',
    state: 'done',
  },
  {
    id: 'confirmed',
    label: 'Confirmed',
    badge: 'Completed (demo)',
    description: 'Cash-on-delivery order confirmed by shop staff.',
    state: 'done',
  },
  {
    id: 'shipped',
    label: 'Shipped',
    badge: 'In transit (demo)',
    description: 'Handed over to courier partner for local delivery.',
    state: 'current',
  },
  {
    id: 'delivered',
    label: 'Delivered',
    badge: 'Upcoming (demo)',
    description: 'Order delivered and cash collected on delivery.',
    state: 'upcoming',
  },
];

export function TrackOrderPage() {
  const { config } = useApp();
  if (!isDemoPreviewEnabled(config)) {
    return <NotFoundPage />;
  }
  return <TrackOrderView />;
}

function readRecentSessionReceipt(): OrderReceipt | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isOrderReceipt(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function TrackOrderView() {
  useDocumentTitle('Track order');
  const [searchParams] = useSearchParams();
  const activeView = searchParams.get('view') === 'recent' ? 'recent' : 'lookup';
  const orderParam = (searchParams.get('order') ?? '').trim();

  const [orderInput, setOrderInput] = useState(orderParam);
  const [phoneInput, setPhoneInput] = useState('');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<string | null>(null);
  const recentReceipt = activeView === 'recent' ? readRecentSessionReceipt() : null;

  useEffect(() => {
    if (orderParam !== '') {
      setOrderInput(orderParam);
    }
  }, [orderParam]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedOrder = orderInput.trim().replace(/^#/, '');
    const trimmedPhone = phoneInput.trim();

    let nextOrderError: string | null = null;
    let nextPhoneError: string | null = null;

    if (!/^\d+$/.test(cleanedOrder)) {
      nextOrderError = 'Enter a valid numeric order number, like 1001.';
    }
    if (trimmedPhone !== '' && normalizePhone(trimmedPhone) === null) {
      nextPhoneError = 'Enter a valid Bangladesh mobile number, or leave it blank for demo.';
    }

    setOrderError(nextOrderError);
    setPhoneError(nextPhoneError);

    if (nextOrderError || nextPhoneError) {
      setTrackedOrder(null);
      return;
    }

    setTrackedOrder(cleanedOrder);
  }

  return (
    <section className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">
        {activeView === 'recent' ? 'Recent orders' : 'Track order'}
      </h1>
      <p className="mt-1 text-sm text-stone-600">
        {activeView === 'recent'
          ? 'Orders placed in this browser session appear here for quick lookup.'
          : 'Preview how guests check live order progress after placing a cash-on-delivery order.'}
      </p>

      <div className="mt-4">
        <DemoApiNotice>
          Qrew&apos;s Storefront API does not expose a public guest order-status lookup endpoint yet
          (for example, <code>GET /orders/lookup</code> verified by order number and phone). Every
          status step shown on this page is fictional demo data.
        </DemoApiNotice>
      </div>

      {activeView === 'recent' ? (
        recentReceipt ? (
          <div className="mt-6 rounded-lg border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-stone-900">
                Order #{recentReceipt.orderNumber}
              </h2>
              <span className="text-sm font-medium text-stone-900">
                {formatPrice(recentReceipt.totalMinor, recentReceipt.currency)}
              </span>
            </div>
            <p className="mt-1 text-xs text-stone-600">
              {recentReceipt.lines.length} {recentReceipt.lines.length === 1 ? 'item' : 'items'} ·
              Cash on delivery
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to={`/track?order=${encodeURIComponent(String(recentReceipt.orderNumber))}`}
                className="btn btn-primary"
              >
                Track this order
              </Link>
              <Link
                to={`/order/${encodeURIComponent(String(recentReceipt.orderNumber))}`}
                className="btn"
              >
                View receipt
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-stone-200 bg-white px-4 py-10 text-center">
            <p className="font-semibold text-stone-900">No recent orders yet</p>
            <p className="mt-1 text-sm text-stone-600">
              Orders placed in this browser session will appear here, or you can look up an order by
              number.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link to="/track" className="btn btn-primary">
                Track by number
              </Link>
              <Link to="/" className="btn">
                Continue shopping
              </Link>
            </div>
          </div>
        )
      ) : (
        <>
          <form
            onSubmit={onSubmit}
            noValidate
            className="mt-6 rounded-lg border border-stone-200 bg-white p-4"
          >
            <div>
              <label htmlFor="track-order-number" className="block text-sm font-medium">
                Order number
              </label>
              <input
                id="track-order-number"
                name="orderNumber"
                type="text"
                inputMode="numeric"
                placeholder="e.g. 1001"
                value={orderInput}
                onChange={(event) => {
                  setOrderInput(event.target.value);
                  if (orderError) setOrderError(null);
                }}
                aria-invalid={orderError ? true : undefined}
                aria-describedby={orderError ? 'track-order-number-error' : undefined}
                className="input mt-1"
              />
              {orderError && (
                <p id="track-order-number-error" className="mt-1 text-sm text-red-700">
                  {orderError}
                </p>
              )}
            </div>

            <div className="mt-4">
              <label htmlFor="track-phone" className="block text-sm font-medium">
                Mobile number{' '}
                <span className="font-normal text-stone-500">(optional for demo)</span>
              </label>
              <input
                id="track-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phoneInput}
                onChange={(event) => {
                  setPhoneInput(event.target.value);
                  if (phoneError) setPhoneError(null);
                }}
                aria-invalid={phoneError ? true : undefined}
                aria-describedby={phoneError ? 'track-phone-error' : undefined}
                className="input mt-1"
              />
              {phoneError && (
                <p id="track-phone-error" className="mt-1 text-sm text-red-700">
                  {phoneError}
                </p>
              )}
            </div>

            <div className="mt-4">
              <button type="submit" className="btn btn-primary">
                Track order
              </button>
            </div>
          </form>

          {trackedOrder && (
            <div
              aria-live="polite"
              className="mt-6 rounded-lg border border-dashed border-stone-300 bg-stone-50 p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">Sample status for order #{trackedOrder}</h2>
                <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                  Demo data
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-600">
                Fictional walkthrough timeline — no network request was sent and no real customer
                data is displayed.
              </p>

              <ol className="mt-4 space-y-3">
                {DEMO_TIMELINE_STEPS.map((step) => (
                  <li
                    key={step.id}
                    aria-current={step.state === 'current' ? 'step' : undefined}
                    className={`rounded-md border p-3 text-sm ${
                      step.state === 'current'
                        ? 'border-stone-900 bg-white'
                        : step.state === 'done'
                          ? 'border-stone-200 bg-white'
                          : 'border-stone-200 bg-stone-100 text-stone-600'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">{step.label}</span>
                      <span className="text-xs font-medium text-stone-600">{step.badge}</span>
                    </div>
                    <p className="mt-1 text-xs text-stone-600">{step.description}</p>
                  </li>
                ))}
              </ol>

              <p className="mt-4 text-xs text-stone-600">
                For real order questions today, please{' '}
                <Link to="/contact" className="underline">
                  contact the shop directly
                </Link>
                .
              </p>

              <div className="mt-4">
                <Link to="/" className="btn">
                  Continue shopping
                </Link>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
