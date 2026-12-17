/** Limits from the Storefront API: 1 to 50 lines, at most 20 of one variant. */
export const MAX_QUANTITY = 20;
export const MAX_LINES = 50;

const STORAGE_KEY = 'qrew-store.cart';

export interface CartLine {
  variantId: string;
  productId: string;
  productName: string;
  /** For example "Size: M, Colour: Red". Empty for a product without options. */
  variantLabel: string;
  /** Unit price in minor units. */
  priceMinor: number;
  currency: string;
  quantity: number;
  imageUrl: string | null;
}

export type Cart = readonly CartLine[];

export type AddLineCheck = 'ok' | 'max_lines' | 'max_quantity';

const clamp = (quantity: number) => Math.min(MAX_QUANTITY, Math.max(0, Math.floor(quantity)));

/** Checks whether `quantity` of `variantId` can be added without hitting the 50-line or 20-unit cap. */
export function canAddLine(cart: Cart, variantId: string, quantity = 1): AddLineCheck {
  const addQty = Number.isFinite(quantity) ? Math.floor(quantity) : 0;
  if (addQty < 1) return 'ok';
  const existing = cart.find((item) => item.variantId === variantId);
  if (existing) {
    return existing.quantity + addQty > MAX_QUANTITY ? 'max_quantity' : 'ok';
  }
  if (cart.length >= MAX_LINES) return 'max_lines';
  if (addQty > MAX_QUANTITY) return 'max_quantity';
  return 'ok';
}

/** Adds `quantity` of a variant, merging with an existing line. Unchanged when the cart is full. */
export function addLine(cart: Cart, line: Omit<CartLine, 'quantity'>, quantity = 1): Cart {
  if (!Number.isFinite(quantity) || quantity < 1) return cart;
  const existing = cart.find((item) => item.variantId === line.variantId);
  if (existing) {
    return cart.map((item) =>
      item === existing ? { ...item, quantity: clamp(item.quantity + quantity) } : item,
    );
  }
  if (cart.length >= MAX_LINES) return cart;
  return [...cart, { ...line, quantity: clamp(quantity) }];
}

/** Sets a line's quantity (capped at 20). Zero or less, or not a number, removes the line. */
export function setQuantity(cart: Cart, variantId: string, quantity: number): Cart {
  const next = Number.isFinite(quantity) ? clamp(quantity) : 0;
  if (next === 0) return removeLine(cart, variantId);
  if (!cart.some((item) => item.variantId === variantId)) return cart;
  return cart.map((item) => (item.variantId === variantId ? { ...item, quantity: next } : item));
}

/** Sets new unit prices (minor units) by variant id. Returns the same cart when nothing changes. */
export function applyPrices(cart: Cart, prices: Readonly<Record<string, number>>): Cart {
  const changed = cart.some(
    (item) => item.variantId in prices && prices[item.variantId] !== item.priceMinor,
  );
  if (!changed) return cart;
  return cart.map((item) => {
    const price = prices[item.variantId];
    return price !== undefined && Number.isInteger(price) && price >= 0
      ? { ...item, priceMinor: price }
      : item;
  });
}

export function removeLine(cart: Cart, variantId: string): Cart {
  return cart.some((item) => item.variantId === variantId)
    ? cart.filter((item) => item.variantId !== variantId)
    : cart;
}

/** Sum of price times quantity in minor units. Integer arithmetic only. */
export function totalMinor(cart: Cart): number {
  return cart.reduce((sum, item) => sum + item.priceMinor * item.quantity, 0);
}

export function itemCount(cart: Cart): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

/** The `lines` of a checkout request. */
export function toCheckoutLines(cart: Cart): { variantId: string; quantity: number }[] {
  return cart.map(({ variantId, quantity }) => ({ variantId, quantity }));
}

function isLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.variantId === 'string' &&
    line.variantId !== '' &&
    typeof line.productId === 'string' &&
    typeof line.productName === 'string' &&
    typeof line.variantLabel === 'string' &&
    typeof line.currency === 'string' &&
    Number.isInteger(line.priceMinor) &&
    (line.priceMinor as number) >= 0 &&
    Number.isInteger(line.quantity) &&
    (line.quantity as number) >= 1 &&
    (line.quantity as number) <= MAX_QUANTITY &&
    (line.imageUrl === null || typeof line.imageUrl === 'string')
  );
}

/** Reads the saved cart. Missing, corrupt or tampered data gives an empty cart (bad lines are dropped). */
export function loadCart(storage: Storage | null): Cart {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const cart: CartLine[] = [];
    for (const item of parsed) {
      if (!isLine(item) || seen.has(item.variantId) || cart.length >= MAX_LINES) continue;
      seen.add(item.variantId);
      cart.push(item);
    }
    return cart;
  } catch {
    return [];
  }
}

function saveCart(storage: Storage | null, cart: Cart): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Storage full or blocked: the cart still works for this page load.
  }
}

/** A cart kept in `localStorage`, shaped for React's `useSyncExternalStore`. */
export function createCartStore(storage: Storage | null) {
  let cart = loadCart(storage);
  const listeners = new Set<() => void>();

  function update(next: Cart) {
    if (next === cart) return;
    cart = next;
    saveCart(storage, cart);
    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: (): Cart => cart,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    add: (line: Omit<CartLine, 'quantity'>, quantity = 1) => update(addLine(cart, line, quantity)),
    setQuantity: (variantId: string, quantity: number) =>
      update(setQuantity(cart, variantId, quantity)),
    remove: (variantId: string) => update(removeLine(cart, variantId)),
    updatePrices: (prices: Readonly<Record<string, number>>) => update(applyPrices(cart, prices)),
    clear: () => update([]),
  };
}

export type CartStore = ReturnType<typeof createCartStore>;

export function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
