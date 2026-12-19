import { BusinessName, DetailValue, useStoreIdentity } from '../../components/TemplateText';
import { STORE_DETAILS } from '../../lib/store-details';
import { useDocumentTitle } from '../../lib/use-document-title';
import { LegalLayout } from './LegalLayout';

export function TermsPage() {
  useDocumentTitle('Terms of sale');
  const { storeName, currency } = useStoreIdentity();

  return (
    <LegalLayout
      title="Terms of sale"
      currentPath="/terms"
      otherLink={{ to: '/privacy', label: 'Privacy policy' }}
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">1. Seller details</h2>
        <p>
          These terms apply to orders placed with <BusinessName storeName={storeName} /> (
          <DetailValue value={STORE_DETAILS.businessAddress} />, contact:{' '}
          <DetailValue value={STORE_DETAILS.contact} />
          ). By placing an order on this site, you agree to these terms.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">2. Orders and confirmation</h2>
        <p>
          Orders placed through this site are guest orders. After you submit checkout, we may call
          your mobile number to confirm item availability and delivery details before dispatch. We
          reserve the right to cancel an order if an item is out of stock or we cannot reach you at{' '}
          <DetailValue value={STORE_DETAILS.confirmationAttemptPolicy} />.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">3. Pricing and cash on delivery</h2>
        <p>
          All product prices are shown in <DetailValue value={currency} />. No payment is taken
          online. You pay in cash when your order is delivered.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">4. Delivery terms</h2>
        <p>{STORE_DETAILS.deliveryFeeNote}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Delivery area and fee:</strong>{' '}
            <DetailValue value={STORE_DETAILS.deliveryAreaAndFee} />.
          </li>
          <li>
            <strong>Estimated delivery time:</strong>{' '}
            <DetailValue value={STORE_DETAILS.estimatedDeliveryTimeframe} />.
          </li>
          <li>
            <strong>Missed deliveries:</strong>{' '}
            <DetailValue value={STORE_DETAILS.missedDeliveryPolicy} />.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">5. Cancellations and returns</h2>
        <p>
          <strong>Cancellations:</strong> <DetailValue value={STORE_DETAILS.cancellationPolicy} />.
        </p>
        <p>
          <strong>Returns and exchanges:</strong>{' '}
          <DetailValue value={STORE_DETAILS.returnAndExchangePolicy} />.
        </p>
        <p>
          To request a cancellation or return, contact <DetailValue value={STORE_DETAILS.contact} />{' '}
          with your order number.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">6. Governing terms</h2>
        <p>
          These terms are governed by <DetailValue value={STORE_DETAILS.governingLaw} />.
        </p>
      </section>
    </LegalLayout>
  );
}
