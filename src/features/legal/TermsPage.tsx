import { BusinessName, LegalLayout, Placeholder, useStoreIdentity } from './LegalLayout';

export function TermsPage() {
  const { storeName, currency } = useStoreIdentity();

  return (
    <LegalLayout title="Terms of sale" otherLink={{ to: '/privacy', label: 'Privacy policy' }}>
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">1. Seller details</h2>
        <p>
          These terms apply to orders placed with <BusinessName storeName={storeName} /> (
          <Placeholder>[Business Address]</Placeholder>, contact:{' '}
          <Placeholder>[Contact Email or Phone]</Placeholder>). By placing an order on this site,
          you agree to these terms.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">2. Orders and confirmation</h2>
        <p>
          Orders placed through this site are guest orders. After you submit checkout, we may call
          your mobile number to confirm item availability and delivery details before dispatch. We
          reserve the right to cancel an order if an item is out of stock or we cannot reach you at{' '}
          <Placeholder>[Confirmation Attempt Policy]</Placeholder>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">3. Pricing and cash on delivery</h2>
        <p>
          All product prices are shown in {currency ?? <Placeholder>[Store Currency]</Placeholder>}.
          No payment is taken online. You pay in cash when your order is delivered.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">4. Delivery terms</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Delivery area and fee:</strong>{' '}
            <Placeholder>[Delivery Area and Fee Terms]</Placeholder> (any delivery fee is charged on
            delivery).
          </li>
          <li>
            <strong>Estimated delivery time:</strong>{' '}
            <Placeholder>[Estimated Delivery Timeframe]</Placeholder>.
          </li>
          <li>
            <strong>Missed deliveries:</strong> <Placeholder>[Missed Delivery Policy]</Placeholder>.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">5. Cancellations and returns</h2>
        <p>
          <strong>Cancellations:</strong>{' '}
          <Placeholder>[Cancellation Window and Process]</Placeholder>.
        </p>
        <p>
          <strong>Returns and exchanges:</strong>{' '}
          <Placeholder>[Return and Exchange Policy]</Placeholder>.
        </p>
        <p>
          To request a cancellation or return, contact{' '}
          <Placeholder>[Contact Email or Phone]</Placeholder> with your order number.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">6. Governing terms</h2>
        <p>
          These terms are governed by <Placeholder>[Governing Law / Jurisdiction]</Placeholder>.
        </p>
      </section>
    </LegalLayout>
  );
}
