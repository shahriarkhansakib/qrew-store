import { Link } from 'react-router';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { BusinessName, DetailValue, useStoreIdentity } from '../../components/TemplateText';
import { STORE_DETAILS } from '../../lib/store-details';
import { useDocumentTitle } from '../../lib/use-document-title';

export function ContactPage() {
  useDocumentTitle('Contact & delivery');
  const { storeName } = useStoreIdentity();

  return (
    <article className="mx-auto max-w-2xl space-y-6 wrap-break-word text-sm leading-relaxed text-stone-700">
      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/' },
          { label: 'Contact & delivery', to: '/contact' },
        ]}
      />
      <header className="space-y-2 border-b border-stone-200 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">Contact &amp; delivery</h1>
        <p className="rounded-md border border-stone-200 bg-stone-100 p-3 text-xs text-stone-700">
          Template notice: replace every bracketed placeholder in{' '}
          <code className="font-mono">src/lib/store-details.ts</code> with your business details
          before going live.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">1. Contact us</h2>
        <p>
          Orders on this site are fulfilled by <BusinessName storeName={storeName} />.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Address:</strong> <DetailValue value={STORE_DETAILS.businessAddress} />
          </li>
          <li>
            <strong>Contact:</strong> <DetailValue value={STORE_DETAILS.contact} />
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">2. Delivery information</h2>
        <p>{STORE_DETAILS.deliveryFeeNote}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Delivery area and fee:</strong>{' '}
            <DetailValue value={STORE_DETAILS.deliveryAreaAndFee} />
          </li>
          <li>
            <strong>Estimated delivery time:</strong>{' '}
            <DetailValue value={STORE_DETAILS.estimatedDeliveryTimeframe} />
          </li>
          <li>
            <strong>Missed deliveries:</strong>{' '}
            <DetailValue value={STORE_DETAILS.missedDeliveryPolicy} />
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">3. Cancellations and returns</h2>
        <p>
          <strong>Cancellations:</strong> <DetailValue value={STORE_DETAILS.cancellationPolicy} />.
        </p>
        <p>
          <strong>Returns and exchanges:</strong>{' '}
          <DetailValue value={STORE_DETAILS.returnAndExchangePolicy} />.
        </p>
        <p>
          For help with an order, cancellation, or return, contact{' '}
          <DetailValue value={STORE_DETAILS.contact} /> and include your order number.
        </p>
      </section>

      <nav
        aria-label="Contact navigation"
        className="flex flex-wrap gap-4 border-t border-stone-200 pt-4 text-sm"
      >
        <Link to="/terms" className="underline">
          Terms of sale
        </Link>
        <Link to="/privacy" className="underline">
          Privacy policy
        </Link>
        <Link to="/" className="underline">
          Back to shop
        </Link>
      </nav>
    </article>
  );
}
