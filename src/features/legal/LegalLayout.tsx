import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { DetailValue } from '../../components/TemplateText';
import { STORE_DETAILS } from '../../lib/store-details';

interface LegalLayoutProps {
  title: string;
  currentPath: string;
  otherLink: { to: string; label: string };
  children: ReactNode;
}

/** Shared single-column layout for template legal pages (`/privacy` and `/terms`). */
export function LegalLayout({ title, currentPath, otherLink, children }: LegalLayoutProps) {
  return (
    <article className="mx-auto max-w-2xl space-y-6 wrap-break-word text-sm leading-relaxed text-stone-700">
      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/' },
          { label: title, to: currentPath },
        ]}
      />
      <header className="space-y-2 border-b border-stone-200 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
        <p className="text-xs text-stone-500">
          Last updated: <DetailValue value={STORE_DETAILS.effectiveDate} />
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
        <Link to="/contact" className="underline">
          Contact &amp; delivery
        </Link>
        <Link to="/" className="underline">
          Back to shop
        </Link>
      </nav>
    </article>
  );
}
