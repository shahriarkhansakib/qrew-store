import { BusinessName, LegalLayout, Placeholder, useStoreIdentity } from './LegalLayout';

export function PrivacyPage() {
  const { storeName } = useStoreIdentity();

  return (
    <LegalLayout title="Privacy policy" otherLink={{ to: '/terms', label: 'Terms of sale' }}>
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">1. Who we are</h2>
        <p>
          This store is operated by <BusinessName storeName={storeName} />, located at{' '}
          <Placeholder>[Business Address]</Placeholder>. If you have questions about this policy,
          contact us at <Placeholder>[Contact Email or Phone]</Placeholder>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">2. Information we collect</h2>
        <p>When you place a guest cash-on-delivery order, we collect only what you enter:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Name</strong>
          </li>
          <li>
            <strong>Mobile phone number</strong>
          </li>
          <li>
            <strong>Delivery address</strong> and <strong>district</strong>
          </li>
          <li>
            <strong>Order note</strong> (optional delivery or order instructions)
          </li>
        </ul>
        <p>
          We do not require accounts or collect online payment card details. Your browser stores
          your cart in local storage and temporary retry data in session storage so reloads do not
          lose your cart or create duplicate orders. Checkout also runs a human-verification check
          to block automated spam.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">3. Why we use your information</h2>
        <p>We use your details solely to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Call or message your phone number to confirm your order and delivery timing</li>
          <li>Deliver your order to your address and collect cash on delivery</li>
          <li>Respond to order questions, cancellations, or support requests</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">4. Who processes your data</h2>
        <p>Your order information is handled by:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>
              <BusinessName storeName={storeName} />
            </strong>{' '}
            and any delivery courier assigned to fulfill your order
          </li>
          <li>
            <strong>Qrew</strong>, the storefront and order-management platform used to receive and
            manage shop orders
          </li>
          <li>
            <strong>Our hosting and security providers</strong> (such as Cloudflare Pages, API
            hosting, and Cloudflare Turnstile for bot protection)
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">
          5. Retention and deletion requests
        </h2>
        <p>
          We keep order records for <Placeholder>[Retention Period]</Placeholder> to complete
          deliveries and meet business or legal obligations. You may ask to review, correct, or
          delete your personal details at any time by contacting{' '}
          <Placeholder>[Contact Email or Phone]</Placeholder> with your order number or phone
          number.
        </p>
      </section>
    </LegalLayout>
  );
}
