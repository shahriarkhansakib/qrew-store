import { Link, useLocation, useSearchParams } from 'react-router';
import { type BreadcrumbItem, Breadcrumbs } from './Breadcrumbs';
import { useLayer2Breadcrumbs } from './Layer2Context';

interface SecondaryNavBarProps {
  categories: readonly string[];
  demoEnabled: boolean;
  cartCount: number;
}

const DARK_NAV_BAR = 'bg-stone-900 text-sm text-stone-100';
const LIGHT_BREADCRUMB_BAR = 'border-t border-stone-200 bg-stone-50/90';

const TAB_BASE =
  'shrink-0 border-b-2 px-1 py-2 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

const TAB_ACTIVE = 'border-white font-semibold text-white';
const TAB_INACTIVE = 'border-transparent text-stone-300 hover:border-stone-500 hover:text-white';

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Route-aware Layer 2 navigation bar rendered directly beneath the primary top bar.
 * Keeps navigation strips (categories on `/` and view tabs on `/track`) in dark `bg-stone-900`
 * and renders breadcrumb/step trails on a clean light strip below.
 */
export function SecondaryNavBar({ categories, demoEnabled, cartCount }: SecondaryNavBarProps) {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const dynamicBreadcrumbs = useLayer2Breadcrumbs();

  // 1. Catalogue home (/): horizontal dark category bar (only when categories exist).
  if (pathname === '/') {
    if (categories.length === 0) return null;
    const activeCategory = searchParams.get('category') ?? '';
    return (
      <nav aria-label="Categories" className={DARK_NAV_BAR}>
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

  // 2. Product detail (/products/:id): light product breadcrumb trail.
  if (pathname.startsWith('/products/')) {
    const items: readonly BreadcrumbItem[] = dynamicBreadcrumbs ?? [
      { label: 'Shop', to: '/' },
      { label: 'Product', to: pathname },
    ];
    return (
      <div className={LIGHT_BREADCRUMB_BAR}>
        <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-2">
          <Breadcrumbs items={items} className="mb-0" />
        </div>
      </div>
    );
  }

  // 3. Track order (/track, demo preview only): dark sub-nav tabs on top, light breadcrumb below.
  if (pathname === '/track' && demoEnabled) {
    const activeView = searchParams.get('view') === 'recent' ? 'recent' : 'lookup';
    const orderParam = searchParams.get('order');
    const lookupTo = orderParam ? `/track?order=${encodeURIComponent(orderParam)}` : '/track';
    const recentTo = orderParam
      ? `/track?order=${encodeURIComponent(orderParam)}&view=recent`
      : '/track?view=recent';

    return (
      <>
        <nav aria-label="Track order views" className={DARK_NAV_BAR}>
          <div className="mx-auto flex w-full max-w-6xl items-center gap-5 overflow-x-auto px-4">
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
          </div>
        </nav>
        <div className={LIGHT_BREADCRUMB_BAR}>
          <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-2">
            <Breadcrumbs
              items={[
                { label: 'Shop', to: '/' },
                { label: 'Track order', to: '/track' },
              ]}
              className="mb-0"
            />
          </div>
        </div>
      </>
    );
  }

  // 4. Cart (/cart): light breadcrumb + item count & continue shopping quick action.
  if (pathname === '/cart') {
    return (
      <div className={LIGHT_BREADCRUMB_BAR}>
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

  // 5. Checkout (/checkout): light checkout funnel progress stepper.
  if (pathname === '/checkout') {
    return (
      <div className={LIGHT_BREADCRUMB_BAR}>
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

  // 6. Order confirmation (/order/:orderNumber): light order breadcrumb.
  if (pathname.startsWith('/order/')) {
    const rawNumber = pathname.slice('/order/'.length);
    const decoded = decodeSegment(rawNumber);
    const label = decoded ? `Order #${decoded}` : 'Order';
    return (
      <div className={LIGHT_BREADCRUMB_BAR}>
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

  // 7. Info & legal pages (/contact, /privacy, /terms): light breadcrumb strip.
  const staticPages: Record<string, string> = {
    '/contact': 'Contact & delivery',
    '/privacy': 'Privacy policy',
    '/terms': 'Terms of sale',
  };
  const staticLabel = staticPages[pathname];
  if (staticLabel) {
    return (
      <div className={LIGHT_BREADCRUMB_BAR}>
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
