import { Link, useLocation, useSearchParams } from 'react-router';
import { type BreadcrumbItem, Breadcrumbs } from './Breadcrumbs';
import { useLayer2Breadcrumbs } from './Layer2Context';

interface SecondaryNavBarProps {
  categories: readonly string[];
  demoEnabled: boolean;
  cartCount: number;
}

const TAB_BASE =
  'shrink-0 border-b-2 px-1 py-2 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900';

const TAB_ACTIVE = 'border-stone-900 font-semibold text-stone-950';
const TAB_INACTIVE =
  'border-transparent text-stone-600 hover:border-stone-300 hover:text-stone-950';

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Route-aware Layer 2 navigation bar rendered directly beneath the primary top bar.
 * Shows the horizontal category bar on `/` and swaps to contextual breadcrumbs/sub-navs
 * on product, track, cart, checkout, order, and info pages.
 */
export function SecondaryNavBar({ categories, demoEnabled, cartCount }: SecondaryNavBarProps) {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const dynamicBreadcrumbs = useLayer2Breadcrumbs();

  // 1. Catalogue home (/): horizontal category bar (only when categories exist).
  if (pathname === '/') {
    if (categories.length === 0) return null;
    const activeCategory = searchParams.get('category') ?? '';
    return (
      <nav
        aria-label="Categories"
        className="border-t border-stone-200 bg-stone-50/90 text-sm text-stone-700"
      >
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 overflow-x-auto px-4">
          <Link
            to="/"
            aria-current={activeCategory === '' ? 'page' : undefined}
            className={`${TAB_BASE} ${activeCategory === '' ? TAB_ACTIVE : TAB_INACTIVE}`}
          >
            All
          </Link>
          {categories.map((name) => {
            const isActive = activeCategory === name;
            return (
              <Link
                key={name}
                to={`/?category=${encodeURIComponent(name)}`}
                aria-current={isActive ? 'page' : undefined}
                className={`${TAB_BASE} ${isActive ? TAB_ACTIVE : TAB_INACTIVE}`}
              >
                {name}
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  // 2. Product detail (/products/:id): dynamic product breadcrumb trail.
  if (pathname.startsWith('/products/')) {
    const items: readonly BreadcrumbItem[] = dynamicBreadcrumbs ?? [
      { label: 'Shop', to: '/' },
      { label: 'Product', to: pathname },
    ];
    return (
      <div className="border-t border-stone-200 bg-stone-50/90">
        <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-2">
          <Breadcrumbs items={items} className="mb-0" />
        </div>
      </div>
    );
  }

  // 3. Track order (/track, demo preview only): breadcrumb + contextual sub-nav tabs.
  if (pathname === '/track' && demoEnabled) {
    const activeView = searchParams.get('view') === 'recent' ? 'recent' : 'lookup';
    const orderParam = searchParams.get('order');
    const lookupTo = orderParam ? `/track?order=${encodeURIComponent(orderParam)}` : '/track';
    const recentTo = orderParam
      ? `/track?order=${encodeURIComponent(orderParam)}&view=recent`
      : '/track?view=recent';

    return (
      <div className="border-t border-stone-200 bg-stone-50/90">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4">
          <div className="py-2">
            <Breadcrumbs
              items={[
                { label: 'Shop', to: '/' },
                { label: 'Track order', to: '/track' },
              ]}
              className="mb-0"
            />
          </div>
          <nav aria-label="Track order views" className="flex items-center gap-4 overflow-x-auto">
            <Link
              to={lookupTo}
              aria-current={activeView === 'lookup' ? 'page' : undefined}
              className={`${TAB_BASE} ${activeView === 'lookup' ? TAB_ACTIVE : TAB_INACTIVE}`}
            >
              Track by number
            </Link>
            <Link
              to={recentTo}
              aria-current={activeView === 'recent' ? 'page' : undefined}
              className={`${TAB_BASE} ${activeView === 'recent' ? TAB_ACTIVE : TAB_INACTIVE}`}
            >
              Recent orders
            </Link>
          </nav>
        </div>
      </div>
    );
  }

  // 4. Cart (/cart): breadcrumb + item count & continue shopping quick action.
  if (pathname === '/cart') {
    return (
      <div className="border-t border-stone-200 bg-stone-50/90">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-sm">
          <Breadcrumbs
            items={[
              { label: 'Shop', to: '/' },
              { label: 'Cart', to: '/cart' },
            ]}
            className="mb-0"
          />
          <div className="flex items-center gap-3 text-xs text-stone-600">
            <span>
              {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </span>
            <Link to="/" className="font-medium text-stone-900 underline hover:text-stone-700">
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 5. Checkout (/checkout): focused checkout funnel progress stepper.
  if (pathname === '/checkout') {
    return (
      <div className="border-t border-stone-200 bg-stone-50/90">
        <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-2">
          <nav aria-label="Checkout steps" className="breadcrumb text-sm text-stone-600">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li className="inline-flex items-center gap-1.5">
                <Link to="/cart" className="underline hover:text-stone-900">
                  Cart
                </Link>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span aria-current="step" className="font-semibold text-stone-950">
                  Checkout
                </span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="text-stone-400">Confirmation</span>
              </li>
            </ol>
          </nav>
        </div>
      </div>
    );
  }

  // 6. Order confirmation (/order/:orderNumber): order breadcrumb.
  if (pathname.startsWith('/order/')) {
    const rawNumber = pathname.slice('/order/'.length);
    const decoded = decodeSegment(rawNumber);
    const label = decoded ? `Order #${decoded}` : 'Order';
    return (
      <div className="border-t border-stone-200 bg-stone-50/90">
        <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-2">
          <Breadcrumbs
            items={[
              { label: 'Shop', to: '/' },
              { label, to: pathname },
            ]}
            className="mb-0"
          />
        </div>
      </div>
    );
  }

  // 7. Info & legal pages (/contact, /privacy, /terms): simple breadcrumb strip.
  const staticPages: Record<string, string> = {
    '/contact': 'Contact & delivery',
    '/privacy': 'Privacy policy',
    '/terms': 'Terms of sale',
  };
  const staticLabel = staticPages[pathname];
  if (staticLabel) {
    return (
      <div className="border-t border-stone-200 bg-stone-50/90">
        <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-2">
          <Breadcrumbs
            items={[
              { label: 'Shop', to: '/' },
              { label: staticLabel, to: pathname },
            ]}
            className="mb-0"
          />
        </div>
      </div>
    );
  }

  // 8. Unknown routes (404) or disabled demo routes: omit Layer 2.
  return null;
}
