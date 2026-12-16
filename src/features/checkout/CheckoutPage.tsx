import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { LineStatusNote } from '../../components/LineStatusNote';
import { Empty } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { isBlocking } from '../../lib/cart-refresh';
import { toCheckoutLines, totalMinor } from '../../lib/cart-store';
import { describeError, type FormField, lineErrorsByVariant } from '../../lib/errors';
import { clearAttempt, keyForOrder } from '../../lib/idempotency';
import { formatPrice } from '../../lib/qrew-storefront';
import { useCartRefresh } from '../../lib/use-cart-refresh';
import { useDocumentTitle } from '../../lib/use-document-title';
import { Turnstile } from './Turnstile';
import { type CheckoutForm, emptyForm, NOTE_MAX, validateCheckout } from './validate';

type FieldErrors = Partial<Record<FormField, string>>;

interface FieldProps {
  type?: string;
  autoComplete?: string;
  inputMode?: 'tel' | 'text';
}

export function CheckoutPage() {
  useDocumentTitle('Checkout');
  const { api, cart, config } = useApp();
  const lines = useCartLines();
  const navigate = useNavigate();
  // Prices and availability are re-checked against the API when checkout opens.
  const refresh = useCartRefresh();

  const [form, setForm] = useState<CheckoutForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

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

  function set(field: keyof CheckoutForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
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
      clearAttempt();
      cart.clear();
      navigate(`/order/${order.orderNumber}`, {
        replace: true,
        state: { totalMinor: order.totalMinor, currency: order.currency },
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

      <h2 className="mt-4 font-semibold">Your order</h2>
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
      <ul className="mt-2 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white text-sm">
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
      <p className="mt-2 flex justify-between font-bold">
        <span>Total</span>
        <span>{formatPrice(totalMinor(lines), currency)}</span>
      </p>
      <p className="text-sm text-stone-600">Delivery fee is charged on delivery.</p>

      <form onSubmit={onSubmit} noValidate className="mt-2">
        {field('name', 'Name', { autoComplete: 'name' })}
        {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
        {field('district', 'District', { autoComplete: 'address-level1' })}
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
            aria-describedby={fieldErrors.note ? 'note-error' : undefined}
            className="input mt-1"
          />
          {fieldErrors.note && (
            <p id="note-error" className="mt-1 text-sm text-red-700">
              {fieldErrors.note}
            </p>
          )}
        </div>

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
    </>
  );
}
