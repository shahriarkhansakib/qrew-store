/**
 * One `Idempotency-Key` per order attempt. The key and a fingerprint of the cart and details are
 * kept in `sessionStorage`, so a reload after a network error retries with the same key and cannot
 * create a second order. Anything that changes the order gets a new key; success clears it.
 */
const STORAGE_KEY = 'qrew-store.checkout-attempt';

interface Attempt {
  key: string;
  fingerprint: string;
}

export interface OrderDetails {
  name: string;
  phone: string;
  address: string;
  district: string;
  note: string;
  lines: { variantId: string; quantity: number }[];
}

/** cyrb53: a fast 53-bit string hash. The fingerprint only needs to notice changes, not resist attacks. */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * Hash the values exactly as they will be sent (callers pass the normalised phone and trimmed text),
 * so two different request bodies never share a key.
 * Same order, same fingerprint: line order and surrounding spaces do not matter. */
export function fingerprint(order: OrderDetails): string {
  const lines = order.lines
    .map(({ variantId, quantity }) => [variantId, quantity] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return hash(
    JSON.stringify([
      order.name.trim(),
      order.phone.trim(),
      order.address.trim(),
      order.district.trim(),
      order.note.trim(),
      lines,
    ]),
  );
}

// Used when sessionStorage is blocked, so a retry in the same page load still reuses the key.
let memory: Attempt | null = null;

function read(storage: Storage | null): Attempt | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        typeof (parsed as Attempt).key === 'string' &&
        typeof (parsed as Attempt).fingerprint === 'string'
      ) {
        return parsed as Attempt;
      }
      return null;
    }
  } catch {
    // Corrupt JSON or blocked storage: fall through to memory.
  }
  return storage ? null : memory;
}

function write(storage: Storage | null, attempt: Attempt | null): void {
  memory = attempt;
  try {
    if (!storage) return;
    if (attempt) storage.setItem(STORAGE_KEY, JSON.stringify(attempt));
    else storage.removeItem(STORAGE_KEY);
  } catch {
    // Storage full or blocked: the in-memory copy still covers this page load.
  }
}

function defaultStorage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** The key to send for this order: the saved one when nothing changed, otherwise a new one. */
export function keyForOrder(
  order: OrderDetails,
  storage: Storage | null = defaultStorage(),
): string {
  const print = fingerprint(order);
  const saved = read(storage) ?? memory;
  if (saved && saved.fingerprint === print) return saved.key;
  const attempt = { key: crypto.randomUUID(), fingerprint: print };
  write(storage, attempt);
  return attempt.key;
}

/** Forget the attempt: after a successful order, or when the API says the key is unusable. */
export function clearAttempt(storage: Storage | null = defaultStorage()): void {
  write(storage, null);
}
