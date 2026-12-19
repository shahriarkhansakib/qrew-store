import { BusinessName, DetailValue, useStoreIdentity } from '../../components/TemplateText';
import { STORE_DETAILS } from '../../lib/store-details';
import { useDocumentTitle } from '../../lib/use-document-title';
import { LegalLayout } from './LegalLayout';

export function PrivacyPage() {
  useDocumentTitle('Privacy policy');
  const { storeName } = useStoreIdentity();

  return (
    <LegalLayout
      title="Privacy policy"
      currentPath="/privacy"
      otherLink={{ to: '/terms', label: 'Terms of sale' }}
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">1. Who we are</h2>
        <p>
          You are shopping with <BusinessName storeName={storeName} />, located at{' '}
          <DetailValue value={STORE_DETAILS.businessAddress} />. If you have questions about this
          policy, contact us at <DetailValue value={STORE_DETAILS.contact} />.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">2. Information we collect</h2>
        <p>When you place a guest cash-on-delivery order, we collect the details you enter:</p>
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
          lose your cart or create duplicate orders.
        </p>
        <p>
          When you browse or check out, <strong>IP addresses and basic browser/device data</strong>{' '}
          are also processed for security: <strong>Cloudflare Turnstile</strong> checks your browser
          to block automated bots, and the <strong>Qrew API</strong> uses your IP address for rate
          limiting and abuse protection.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">3. Why we use your information</h2>
        <p>We use your details to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Call or message your phone number to confirm your order and delivery timing</li>
          <li>Deliver your order to your address and collect cash on delivery</li>
          <li>Respond to order questions, cancellations, or support requests</li>
          <li>Protect the storefront and checkout from automated spam and abuse</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">4. Who processes your data</h2>
        <p>Your order and security information is handled by:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>
              <BusinessName storeName={storeName} />
            </strong>{' '}
            and any delivery courier assigned to fulfill your order
          </li>
          <li>
            <strong>Qrew</strong>, which receives, stores, and manages your order on the shop&apos;s
            behalf and uses IP addresses for rate limiting and abuse protection
          </li>
          <li>
            <strong>Our hosting and security providers</strong> (such as Cloudflare Pages, API
            hosting, and Cloudflare Turnstile, which checks basic browser/device data to block bots)
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-stone-900">
          5. Retention and deletion requests
        </h2>
        <p>
          We keep order records for <DetailValue value={STORE_DETAILS.retentionPeriod} /> to
          complete deliveries and meet business or legal obligations. You may ask to review,
          correct, or delete your personal details at any time by contacting{' '}
          <DetailValue value={STORE_DETAILS.contact} /> with your order number or phone number.
        </p>
      </section>
    </LegalLayout>
  );
}
