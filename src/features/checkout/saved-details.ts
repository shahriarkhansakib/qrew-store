/**
 * Opt-in delivery details stored on the shopper's own device (`localStorage`).
 * Only name, phone, district and address are ever saved; per-order notes are never stored.
 */
export const SAVED_DETAILS_KEY = 'qrew-store.delivery-details';

export interface SavedDeliveryDetails {
  name: string;
  phone: string;
  district: string;
  address: string;
}

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isSavedDetails(value: unknown): value is SavedDeliveryDetails {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Record<string, unknown>;
  return (
    typeof data.name === 'string' &&
    typeof data.phone === 'string' &&
    typeof data.district === 'string' &&
    typeof data.address === 'string'
  );
}

/** Reads saved delivery details. Missing, corrupt or blocked storage returns `null`. */
export function loadSavedDetails(
  storage: Storage | null = defaultStorage(),
): SavedDeliveryDetails | null {
  try {
    const raw = storage?.getItem(SAVED_DETAILS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isSavedDetails(parsed)) return null;
    return {
      name: parsed.name,
      phone: parsed.phone,
      district: parsed.district,
      address: parsed.address,
    };
  } catch {
    return null;
  }
}

/** Saves only the four delivery fields to `localStorage`. Fails silently if storage is blocked. */
export function saveDetails(
  details: SavedDeliveryDetails,
  storage: Storage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(
      SAVED_DETAILS_KEY,
      JSON.stringify({
        name: details.name,
        phone: details.phone,
        district: details.district,
        address: details.address,
      }),
    );
  } catch {
    // Storage full or blocked: checkout still succeeds without remembering details.
  }
}

/** Removes saved delivery details from `localStorage`. */
export function clearSavedDetails(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(SAVED_DETAILS_KEY);
  } catch {
    // Storage blocked: nothing to remove.
  }
}
