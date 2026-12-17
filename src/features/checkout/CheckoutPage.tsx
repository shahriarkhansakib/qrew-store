import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { DemoApiNotice } from '../../components/DemoApiNotice';
import { DemoCouponBox } from '../../components/DemoCouponBox';
import { LineStatusNote } from '../../components/LineStatusNote';
import { Empty } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { isBlocking } from '../../lib/cart-refresh';
import { itemCount, toCheckoutLines, totalMinor } from '../../lib/cart-store';
import {
  applyDemoCoupon,
  DEMO_DHAKA_FEE_MINOR,
  DEMO_OUTSIDE_DHAKA_FEE_MINOR,
  demoDeliveryFeeMinor,
  isDemoPreviewEnabled,
  type OnlinePaymentMethod,
} from '../../lib/demo-preview';
import { describeError, type FormField, lineErrorsByVariant } from '../../lib/errors';
import { clearAttempt, keyForOrder } from '../../lib/idempotency';
import { formatPrice } from '../../lib/qrew-storefront';
import { type OrderReceipt, saveReceipt } from '../../lib/receipt-store';
import { useCartRefresh } from '../../lib/use-cart-refresh';
import { useDocumentTitle } from '../../lib/use-document-title';
import { DISTRICTS } from './districts';
import { PaymentPreviewModal } from './PaymentPreviewModal';
import { clearSavedDetails, loadSavedDetails, saveDetails } from './saved-details';
import { Turnstile } from './Turnstile';
import { type CheckoutForm, emptyForm, NOTE_MAX, validateCheckout } from './validate';

type FieldErrors = Partial<Record<FormField, string>>;

interface FieldProps {
  type?: string;
  autoComplete?: string;
  inputMode?: 'tel' | 'text';
  list?: string;
}

function defaultSummaryOpen(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(min-width: 640px)').matches;
}

export function CheckoutPage() {
  useDocumentTitle('Checkout');
  const { api, cart, config } = useApp();
  const demoEnabled = isDemoPreviewEnabled(config);
  const lines = useCartLines();
  const navigate = useNavigate();
  // Prices and availability are re-checked against the API when checkout opens.
  const refresh = useCartRefresh();

  const [initialSaved] = useState(() => loadSavedDetails());
  const [hasSavedDetails, setHasSavedDetails] = useState(() => initialSaved !== null);
  const [remember, setRemember] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(defaultSummaryOpen);
  const [form, setForm] = useState<CheckoutForm>(() =>
    initialSaved ? { ...emptyForm, ...initialSaved } : emptyForm,
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [demoCouponCode, setDemoCouponCode] = useState<string | null>(null);
  const [previewMethod, setPreviewMethod] = useState<OnlinePaymentMethod | null>(null);

  const hasLineError = Object.keys(lineErrors).length > 0;
  useEffect(() => {
    if (refresh.blocked || hasLineError) setSummaryOpen(true);
  }, [refresh.blocked, hasLineError]);

  if (lines.length === 0) {
    return (
      <Empty title="Your cart is empty">
        <Link to="/" className="underline">
          Browse the shop
        </Link>
      </Empty>
    );
  }

  const currency = lines[0]?.currency ?? 'BDT';
  const count = itemCount(lines);
  const subtotal = totalMinor(lines);
  const formattedTotal = formatPrice(subtotal, currency);
  const demoCoupon = demoCouponCode ? applyDemoCoupon(demoCouponCode, subtotal) : null;
  const demoDiscountMinor = demoCoupon?.ok ? demoCoupon.discountMinor : 0;
  const demoFeeMinor = demoDeliveryFeeMinor(form.district);
  const demoGrandTotalMinor = subtotal - demoDiscountMinor + (demoFeeMinor ?? 0);

  function set(field: keyof CheckoutForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function forgetSaved() {
    clearSavedDetails();
    setHasSavedDetails(false);
    setRemember(false);
    setForm((current) => ({ ...emptyForm, note: current.note }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || refresh.blocked || refresh.checking) return;

    const { values, errors } = validateCheckout(form);
    setFieldErrors(errors);
    setLineErrors({});
    if (!values) {
      setBanner('Please check the highlighted fields.');
      return;
    }
    if (!token) {
      setBanner('Please complete the human check first.');
      return;
    }

    setBanner(null);
    setSubmitting(true);
    const checkoutLines = toCheckoutLines(lines);
    // One key per order attempt: the same cart and details reuse it, a change gets a new one.
    const key = keyForOrder({ ...values, lines: checkoutLines });
    try {
      const order = await api.checkout(
        {
          customer: { name: values.name, phone: values.phone },
          address: values.address,
          district: values.district,
          ...(values.note ? { note: values.note } : {}),
          lines: checkoutLines,
          turnstileToken: token,
        },
        key,
      );
      if (remember) {
        saveDetails({
          name: values.name,
          phone: values.phone,
          district: values.district,
          address: values.address,
        });
      }
      const receipt: OrderReceipt = {
        orderNumber: order.orderNumber,
        totalMinor: order.totalMinor,
        currency: order.currency,
        lines: lines.map((line) => ({
          productName: line.productName,
          variantLabel: line.variantLabel,
          quantity: line.quantity,
          priceMinor: line.priceMinor,
          currency: line.currency,
        })),
      };
      saveReceipt(receipt);
      clearAttempt();
      cart.clear();
      navigate(`/order/${order.orderNumber}`, {
        replace: true,
        state: receipt,
      });
    } catch (error) {
      const info = describeError(error);
      if (info.discardKey) clearAttempt();
      setBanner(info.message);
      setFieldErrors(info.fieldErrors);
      setLineErrors(lineErrorsByVariant(info, checkoutLines));
      // A token works once: after any failure, reset the widget and wait for a new one.
      setToken(null);
      setResetCount((count) => count + 1);
      setSubmitting(false);
    }
  }

  const field = (
    name: Exclude<keyof CheckoutForm, 'note'>,
    label: string,
    props: FieldProps = {},
  ) => (
    <div className="mt-4">
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        value={form[name]}
        onChange={(event) => set(name, event.target.value)}
        aria-invalid={fieldErrors[name] ? true : undefined}
        aria-describedby={fieldErrors[name] ? `${name}-error` : undefined}
        required
        className="input mt-1"
        {...props}
      />
      {fieldErrors[name] && (
        <p id={`${name}-error`} className="mt-1 text-sm text-red-700">
          {fieldErrors[name]}
        </p>
      )}
    </div>
  );

  return (
    <>
      <h1 className="text-2xl font-bold">Checkout</h1>
      <p className="mt-1 text-sm text-stone-600">Cash on delivery. No payment is taken online.</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Your order</h2>
        <Link to="/cart" className="text-sm underline">
          Edit cart
        </Link>
      </div>

      <div aria-live="polite" className="text-sm text-stone-600">
        {refresh.checking && <p>Checking prices and availability…</p>}
        {!refresh.checking && refresh.unchecked && (
          <p>
            We could not check some items.{' '}
            <button type="button" onClick={refresh.recheck} className="underline">
              Try again
            </button>
          </p>
        )}
      </div>

      <details
        open={summaryOpen}
        onToggle={(event) => setSummaryOpen(event.currentTarget.open)}
        className="mt-2 rounded-lg border border-stone-200 bg-white text-sm"
      >
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900">
          <span>
            {count} {count === 1 ? 'item' : 'items'}
          </span>
          <span className="font-bold">Total {formattedTotal}</span>
        </summary>
        <ul className="divide-y divide-stone-200 border-t border-stone-200">
          {lines.map((line) => (
            <li key={line.variantId} className="p-3">
              <div className="flex justify-between gap-2">
                <span>
                  {line.productName}
                  {line.variantLabel && ` (${line.variantLabel})`} × {line.quantity}
                </span>
                <span>{formatPrice(line.priceMinor * line.quantity, line.currency)}</span>
              </div>
              <LineStatusNote status={refresh.statuses[line.variantId]} currency={line.currency} />
              {isBlocking(refresh.statuses[line.variantId]) && (
                <button
                  type="button"
                  onClick={() => cart.remove(line.variantId)}
                  className="btn btn-primary mt-2"
                >
                  Remove {line.productName}
                </button>
              )}
              {lineErrors[line.variantId] && (
                <p className="mt-1 text-red-700">
                  {lineErrors[line.variantId]}{' '}
                  <Link to="/cart" state={{ lineErrors }} className="underline">
                    Change in cart
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-stone-200 p-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-stone-600">Subtotal</dt>
            <dd>{formattedTotal}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-stone-600">Delivery fee</dt>
            <dd className="text-stone-600">Charged on delivery</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-2 font-bold">
            <dt>Total (items)</dt>
            <dd>{formattedTotal}</dd>
          </div>
        </dl>
      </details>

      {demoEnabled && (
        <section
          aria-label="Demo coupon and delivery estimate"
          className="mt-3 space-y-3 rounded-lg border border-dashed border-stone-300 bg-stone-50 p-3 text-sm"
        >
          <DemoCouponBox
            idPrefix="checkout"
            subtotalMinor={subtotal}
            appliedCode={demoCouponCode}
            onChangeCode={setDemoCouponCode}
          />
          <dl className="space-y-1 border-t border-stone-200 pt-2 text-xs">
            {demoCoupon?.ok && (
              <div className="flex flex-wrap justify-between gap-2 text-stone-700">
                <dt>Demo coupon ({demoCoupon.code}, 10%)</dt>
                <dd>−{formatPrice(demoDiscountMinor, currency)}</dd>
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2 text-stone-700">
              <dt>
                Demo delivery estimate
                {form.district.trim() ? ` (${form.district.trim()})` : ''}
              </dt>
              <dd>
                {demoFeeMinor !== null
                  ? formatPrice(demoFeeMinor, currency)
                  : `Dhaka ${formatPrice(DEMO_DHAKA_FEE_MINOR, currency)} / Outside ${formatPrice(DEMO_OUTSIDE_DHAKA_FEE_MINOR, currency)}`}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 font-semibold text-stone-900">
              <dt>Demo estimated grand total</dt>
              <dd>{formatPrice(demoGrandTotalMinor, currency)}</dd>
            </div>
          </dl>
          <DemoApiNotice>
            Demo estimate only. Placing the order submits full catalogue item prices as Cash on
            Delivery until Qrew adds coupon and shipping-fee APIs.
          </DemoApiNotice>
        </section>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-2">
        {field('name', 'Name', { autoComplete: 'name' })}
        {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
        {field('district', 'District', {
          autoComplete: 'address-level1',
          list: 'district-list',
        })}
        <datalist id="district-list">
          {DISTRICTS.map((district) => (
            <option key={district} value={district} />
          ))}
        </datalist>
        {field('address', 'Delivery address', { autoComplete: 'street-address' })}

        <div className="mt-4">
          <label htmlFor="note" className="block text-sm font-medium">
            Note (optional)
          </label>
          <textarea
            id="note"
            name="note"
            rows={3}
            maxLength={NOTE_MAX}
            value={form.note}
            onChange={(event) => set('note', event.target.value)}
            aria-invalid={fieldErrors.note ? true : undefined}
            aria-describedby={fieldErrors.note ? 'note-error note-count' : 'note-count'}
            className="input mt-1"
          />
          <p id="note-count" className="mt-1 text-right text-xs text-stone-600">
            {form.note.length} / {NOTE_MAX}
          </p>
          {fieldErrors.note && (
            <p id="note-error" className="mt-1 text-sm text-red-700">
              {fieldErrors.note}
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-start gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="mt-1 h-4 w-4 shrink-0"
            />
            <span>Remember my delivery details in this browser (stored on this device only)</span>
          </label>
          {hasSavedDetails && (
            <button type="button" onClick={forgetSaved} className="text-sm underline">
              Forget saved details
            </button>
          )}
        </div>

        <section aria-labelledby="payment-method-heading" className="mt-4">
          <h2 id="payment-method-heading" className="text-sm font-medium">
            Payment method
          </h2>
          <div className="mt-1 rounded-lg border border-stone-300 bg-white p-3 text-sm">
            <p className="font-semibold text-stone-900">Cash on delivery (COD)</p>
            <p className="mt-0.5 text-stone-600">
              Pay in cash when your order is delivered. No online payment is taken.
            </p>
          </div>
          {demoEnabled && (
            <div className="mt-2">
              <p className="text-xs text-stone-600">
                Preview upcoming online payment options (demo only):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <button type="button" onClick={() => setPreviewMethod('bkash')} className="btn">
                  bKash (Demo)
                </button>
                <button type="button" onClick={() => setPreviewMethod('nagad')} className="btn">
                  Nagad (Demo)
                </button>
                <button type="button" onClick={() => setPreviewMethod('card')} className="btn">
                  Card (Demo)
                </button>
              </div>
            </div>
          )}
        </section>

        <div className="mt-4">
          <Turnstile siteKey={config.turnstileSiteKey} onToken={setToken} resetCount={resetCount} />
        </div>

        {banner && (
          <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
            {banner}
          </p>
        )}

        {refresh.blocked && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            Remove the items marked above to place your order.
          </p>
        )}

        <p className="mt-4 text-xs text-stone-600">
          By placing the order you agree to the{' '}
          <Link to="/terms" className="underline">
            terms
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="underline">
            privacy policy
          </Link>
          .
        </p>

        <button
          type="submit"
          disabled={submitting || !token || refresh.blocked || refresh.checking}
          className="btn btn-primary mt-3 w-full"
        >
          {submitting ? 'Placing order…' : 'Place order'}
        </button>
      </form>
      {demoEnabled && (
        <PaymentPreviewModal method={previewMethod} onClose={() => setPreviewMethod(null)} />
      )}
    </>
  );
}
