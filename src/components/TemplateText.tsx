import { useCatalog } from '../lib/app-context';

export const BUSINESS_NAME_PLACEHOLDER = '[Business Name]';
export const NEUTRAL_STORE_NAME = 'this store';
export const CURRENCY_PLACEHOLDER = '[Store Currency]';
export const NEUTRAL_CURRENCY = "the store's currency";

/**
 * Resolves the shop's public name and currency from the shared catalogue cache.
 * Uses neutral wording while loading or on error so live shoppers never see template markers,
 * and shows a bracketed placeholder only when the API responds with a blank value.
 */
export function useStoreIdentity(): { storeName: string; currency: string } {
  const catalog = useCatalog();

  if (catalog.state.status === 'ready') {
    const trimmedName = catalog.state.data.storeName.trim();
    const trimmedCurrency = catalog.state.data.currency.trim();
    return {
      storeName: trimmedName || BUSINESS_NAME_PLACEHOLDER,
      currency: trimmedCurrency || CURRENCY_PLACEHOLDER,
    };
  }

  return { storeName: NEUTRAL_STORE_NAME, currency: NEUTRAL_CURRENCY };
}

/** Highlights template placeholders so store operators can spot fields to customize. */
export function Placeholder({ children }: { children: string }) {
  return (
    <span className="rounded bg-stone-200/70 px-1 font-medium text-stone-900">{children}</span>
  );
}

/** Renders a configured value as plain text, or highlights it when still a `[Placeholder]`. */
export function DetailValue({ value }: { value: string }) {
  return /^\[.+\]$/.test(value.trim()) ? <Placeholder>{value}</Placeholder> : <span>{value}</span>;
}

/** Renders the store name directly or as a highlighted template placeholder when blank. */
export function BusinessName({ storeName }: { storeName: string }) {
  return storeName === BUSINESS_NAME_PLACEHOLDER ? (
    <Placeholder>{storeName}</Placeholder>
  ) : (
    <span>{storeName}</span>
  );
}
