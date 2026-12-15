import { describeStatus, isBlocking, type LineStatus } from '../lib/cart-refresh';

/** What re-checking a cart line found: a price change, or why it must be removed. */
export function LineStatusNote({
  status,
  currency,
}: {
  status: LineStatus | undefined;
  currency: string;
}) {
  const text = describeStatus(status, currency);
  if (!text) return null;
  return (
    <p className={`mt-1 text-sm ${isBlocking(status) ? 'text-red-700' : 'text-amber-800'}`}>
      {text}
    </p>
  );
}
