import { Link, useLocation, useParams } from 'react-router';
import { formatPrice } from '../../lib/qrew-storefront';
import { useDocumentTitle } from '../../lib/use-document-title';

interface OrderState {
  totalMinor: number;
  currency: string;
}

function isOrderState(value: unknown): value is OrderState {
  const state = value as Partial<OrderState> | null;
  return (
    typeof state === 'object' &&
    state !== null &&
    Number.isInteger(state.totalMinor) &&
    typeof state.currency === 'string'
  );
}

/** The API has no order lookup, so the total only shows right after placing the order. */
export function OrderPage() {
  const { orderNumber } = useParams();
  useDocumentTitle(orderNumber ? `Order #${orderNumber}` : 'Order');
  const { state } = useLocation();
  const total = isOrderState(state) ? state : null;

  return (
    <div className="mx-auto max-w-md py-8 text-center">
      <h1 className="text-2xl font-bold">Thank you for your order</h1>
      <p className="mt-4 text-lg">
        Order number <strong>#{orderNumber}</strong>
      </p>
      {total && (
        <p className="mt-1 text-lg">Total {formatPrice(total.totalMinor, total.currency)}</p>
      )}
      <p className="mt-4 rounded-md bg-stone-100 p-3">Pay cash on delivery.</p>
      <p className="mt-2 text-sm text-stone-600">
        The shop will call you to confirm. Delivery fee is charged on delivery.
      </p>
      <Link to="/" className="btn mt-6">
        Continue shopping
      </Link>
    </div>
  );
}
