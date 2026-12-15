import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../lib/app-context';
import { useAsync } from '../../lib/use-async';

export const BUSINESS_NAME_PLACEHOLDER = '[Business Name]';

/** Resolves the shop's public name from the catalogue, falling back to a clear placeholder. */
export function useStoreIdentity(): { storeName: string; currency: string | null } {
  const { api } = useApp();
  const catalog = useAsync(() => api.catalog(), [api]);

  if (catalog.state.status === 'ready') {
    const trimmed = catalog.state.data.storeName.trim();
    return {
      storeName: trimmed || BUSINESS_NAME_PLACEHOLDER,
      currency: catalog.state.data.currency || null,
    };
  }

  return { storeName: BUSINESS_NAME_PLACEHOLDER, currency: null };
}

/** Highlights template placeholders so store operators can spot fields to customize. */
export function Placeholder({ children }: { children: string }) {
  return (
    <span className="rounded bg-stone-200/70 px-1 font-medium text-stone-900">{children}</span>
  );
}

/** Renders the store name directly or as a highlighted template placeholder when unavailable. */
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
          Last updated: <Placeholder>[Effective Date]</Placeholder>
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
