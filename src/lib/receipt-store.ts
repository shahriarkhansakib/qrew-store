/**
 * Stores the just-placed order receipt in `sessionStorage` so reloading `/order/:orderNumber`
 * in the same tab keeps showing the total and ordered items. Only non-personal receipt fields
 * are saved, and reads verify the stored order number matches the route.
 */
export const RECEIPT_STORAGE_KEY = 'qrew-store.last-order';

export interface ReceiptLine {
  productName: string;
  variantLabel: string;
  quantity: number;
  priceMinor: number;
  currency: string;
}

export interface OrderReceipt {
  orderNumber: number;
  totalMinor: number;
  currency: string;
  lines: ReceiptLine[];
}

function defaultStorage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function isReceiptLine(value: unknown): value is ReceiptLine {
  if (typeof value !== 'object' || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.productName === 'string' &&
    typeof line.variantLabel === 'string' &&
    Number.isInteger(line.quantity) &&
    (line.quantity as number) >= 1 &&
    Number.isInteger(line.priceMinor) &&
    (line.priceMinor as number) >= 0 &&
    typeof line.currency === 'string'
  );
}

export function isOrderReceipt(value: unknown): value is OrderReceipt {
  if (typeof value !== 'object' || value === null) return false;
  const receipt = value as Record<string, unknown>;
  return (
    Number.isInteger(receipt.orderNumber) &&
    Number.isInteger(receipt.totalMinor) &&
    (receipt.totalMinor as number) >= 0 &&
    typeof receipt.currency === 'string' &&
    Array.isArray(receipt.lines) &&
    receipt.lines.every(isReceiptLine)
  );
}

function parseOrderNumber(value: string | number | undefined): number | null {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return null;
}

/** Saves the placed order receipt into `sessionStorage`. Fails silently if storage is blocked. */
export function saveReceipt(
  receipt: OrderReceipt,
  storage: Storage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(
      RECEIPT_STORAGE_KEY,
      JSON.stringify({
        orderNumber: receipt.orderNumber,
        totalMinor: receipt.totalMinor,
        currency: receipt.currency,
        lines: receipt.lines.map((line) => ({
          productName: line.productName,
          variantLabel: line.variantLabel,
          quantity: line.quantity,
          priceMinor: line.priceMinor,
          currency: line.currency,
        })),
      }),
    );
  } catch {
    // Storage blocked or full: router state still covers the immediate navigation.
  }
}

/** Loads the saved receipt only when its stored order number matches `orderNumber`. */
export function loadReceipt(
  orderNumber: string | number | undefined,
  storage: Storage | null = defaultStorage(),
): OrderReceipt | null {
  const expected = parseOrderNumber(orderNumber);
  if (expected === null) return null;
  try {
    const raw = storage?.getItem(RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isOrderReceipt(parsed) || parsed.orderNumber !== expected) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Resolves a receipt from router state first, then `sessionStorage`, verifying the order number. */
export function resolveReceipt(
  orderNumber: string | number | undefined,
  routerState: unknown,
  storage: Storage | null = defaultStorage(),
): OrderReceipt | null {
  const expected = parseOrderNumber(orderNumber);
  if (expected === null) return null;
  if (isOrderReceipt(routerState) && routerState.orderNumber === expected) return routerState;
  return loadReceipt(expected, storage);
}
