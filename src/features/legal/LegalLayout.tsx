import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../lib/app-context';
import { useAsync } from '../../lib/use-async';
import { LEGAL_DETAILS } from './legal-details';

export const BUSINESS_NAME_PLACEHOLDER = '[Business Name]';
export const NEUTRAL_STORE_NAME = 'this store';
export const CURRENCY_PLACEHOLDER = '[Store Currency]';
export const NEUTRAL_CURRENCY = "the store's currency";

/**
 * Resolves the shop's public name and currency from the catalogue.
 * Uses neutral wording while loading or on error so live shoppers never see template markers,
 * and shows a bracketed placeholder only when the API responds with a blank value.
 */
export function useStoreIdentity(): { storeName: string; currency: string } {
  const { api } = useApp();
  const catalog = useAsync(() => api.catalog(), [api]);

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

interface LegalLayoutProps {
  title: string;
  otherLink: { to: string; label: string };
  children: ReactNode;
}

/** Shared single-column layout for template legal pages (`/privacy` and `/terms`). */
export function LegalLayout({ title, otherLink, children }: LegalLayoutProps) {
  return (
    <article className="mx-auto max-w-2xl space-y-6 wrap-break-word text-sm leading-relaxed text-stone-700">
      <header className="space-y-2 border-b border-stone-200 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
        <p className="text-xs text-stone-500">
          Last updated: <DetailValue value={LEGAL_DETAILS.effectiveDate} />
        </p>
        <p className="rounded-md border border-stone-200 bg-stone-100 p-3 text-xs text-stone-700">
          Template notice: replace every bracketed placeholder with your business details and verify
          this text fits your operations. This template is not legal advice.
        </p>
      </header>

      {children}

      <nav
        aria-label="Legal navigation"
        className="flex flex-wrap gap-4 border-t border-stone-200 pt-4 text-sm"
      >
        <Link to={otherLink.to} className="underline">
          {otherLink.label}
        </Link>
        <Link to="/" className="underline">
          Back to shop
        </Link>
      </nav>
    </article>
  );
}
