import { type FormEvent, type MouseEvent, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useApp, useCartLines, useCatalog } from '../lib/app-context';
import { itemCount } from '../lib/cart-store';
import { type HeaderPreviewKind, isDemoPreviewEnabled } from '../lib/demo-preview';
import { STORE_DETAILS } from '../lib/store-details';
import { resolveStoreTitle } from '../lib/use-document-title';
import { CartDrawer } from './CartDrawer';
import { HeaderPreviewModal } from './HeaderPreviewModal';

const ACTION_BTN =
  'inline-flex min-h-10 min-w-10 flex-col items-center justify-center gap-0.5 rounded-md px-1.5 py-1 text-stone-700 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 sm:px-2';

export function Layout() {
  const { config } = useApp();
  const demoEnabled = isDemoPreviewEnabled(config);
  const catalog = useCatalog();
  const count = itemCount(useCartLines());
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [headerPreview, setHeaderPreview] = useState<HeaderPreviewKind | null>(null);

  // Close overlays whenever navigation changes the route.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname triggers overlay close
  useEffect(() => {
    setDrawerOpen(false);
    setHeaderPreview(null);
  }, [pathname]);

  const storeName = resolveStoreTitle(
    catalog.state.status === 'ready' ? catalog.state.data.storeName : undefined,
  );
  const categories = catalog.state.status === 'ready' ? catalog.state.data.categories : [];
  const currentQ = pathname === '/' ? (searchParams.get('q') ?? '') : '';
  const activeCategory = pathname === '/' ? (searchParams.get('category') ?? '') : '';
  const showCategoryBar =
    (pathname === '/' || pathname.startsWith('/products/')) && categories.length > 0;

  function onCartClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0 ||
      pathname === '/cart' ||
      pathname === '/checkout'
    ) {
      return;
    }
    event.preventDefault();
    setDrawerOpen(true);
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = new FormData(event.currentTarget).get('q');
    const q = typeof raw === 'string' ? raw.trim() : '';
    const next = new URLSearchParams();
    if (pathname === '/' && activeCategory) {
      next.set('category', activeCategory);
    }
    if (q) {
      next.set('q', q);
    }
    const query = next.toString();
    navigate(query ? `/?${query}` : '/');
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-stone-200 bg-white print:hidden">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-3">
          <Link
            to="/"
            className="min-w-0 truncate text-lg font-bold tracking-tight text-stone-900 hover:text-stone-700"
          >
            {storeName}
          </Link>

          <search className="order-3 block w-full md:order-2 md:max-w-md md:flex-1">
            <form onSubmit={onSearch} className="relative flex items-center">
              <label className="sr-only" htmlFor="header-search">
                Search products
              </label>
              <input
                id="header-search"
                name="q"
                type="search"
                defaultValue={currentQ}
                key={`${pathname}:${currentQ}`}
                placeholder="Search products"
                className="input min-h-10 rounded-full border-stone-300 bg-stone-100/80 py-1.5 pl-4 pr-11 text-sm focus:bg-white"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/80 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-900"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </button>
            </form>
          </search>

          <div className="order-2 flex shrink-0 items-center gap-0.5 sm:gap-2 md:order-3">
            {demoEnabled && (
              <>
                <Link to="/track" className={ACTION_BTN}>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
                    <circle cx="12" cy="11" r="2.2" />
                  </svg>
                  <span className="sr-only sm:not-sr-only sm:text-[11px] sm:font-medium">
                    Track Order
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setHeaderPreview('signin')}
                  className={ACTION_BTN}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20c1.6-3.6 4.8-5 8-5s6.4 1.4 8 5" />
                  </svg>
                  <span className="sr-only sm:not-sr-only sm:text-[11px] sm:font-medium">
                    Sign In
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setHeaderPreview('wishlist')}
                  className={ACTION_BTN}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    <path d="M19.5 12.6 12 20l-7.5-7.4a5 5 0 0 1 7.1-7.1l.4.4.4-.4a5 5 0 0 1 7.1 7.1Z" />
                  </svg>
                  <span className="sr-only sm:not-sr-only sm:text-[11px] sm:font-medium">
                    Wishlist
                  </span>
                </button>
              </>
            )}

            <Link
              to="/cart"
              onClick={onCartClick}
              aria-label={`Cart (${count})`}
              className={ACTION_BTN}
            >
              <span className="relative inline-flex">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="17" cy="20" r="1.5" />
                  <path d="M3 4h2.2l2.2 10.5a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 7H6.2" />
                </svg>
                <span
                  aria-hidden="true"
                  className="absolute -right-2 -top-1.5 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-stone-900 px-1 text-[10px] font-bold leading-none text-white"
                >
                  {count}
                </span>
              </span>
              <span aria-hidden="true" className="hidden sm:inline sm:text-[11px] sm:font-medium">
                Cart
              </span>
            </Link>

            <Link to="/contact" className={ACTION_BTN}>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <span className="sr-only sm:not-sr-only sm:text-[11px] sm:font-medium">Contact</span>
            </Link>
          </div>
        </div>

        {/* Dark category navigation strip appears only on product-browsing routes. */}
        {showCategoryBar && (
          <nav aria-label="Categories" className="bg-stone-900 text-sm text-stone-100">
            <div className="mx-auto flex w-full max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2">
              <Link
                to="/"
                aria-current={pathname === '/' && activeCategory === '' ? 'page' : undefined}
                className={`shrink-0 rounded-md px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  pathname === '/' && activeCategory === ''
                    ? 'bg-white/15 font-semibold text-white'
                    : 'text-stone-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                All
              </Link>
              {categories.map((name) => {
                const isActive = pathname === '/' && activeCategory === name;
                return (
                  <Link
                    key={name}
                    to={`/?category=${encodeURIComponent(name)}`}
                    aria-current={isActive ? 'page' : undefined}
                    className={`shrink-0 rounded-md px-3 py-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      isActive
                        ? 'bg-white/15 font-semibold text-white'
                        : 'text-stone-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {name}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 print:hidden">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-stone-600">
          <span>{STORE_DETAILS.deliveryFeeNote}</span>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
            {demoEnabled && (
              <Link to="/track" className="underline">
                Track order
              </Link>
            )}
            <Link to="/contact" className="underline">
              Contact &amp; delivery
            </Link>
            <Link to="/privacy" className="underline">
              Privacy policy
            </Link>
            <Link to="/terms" className="underline">
              Terms of sale
            </Link>
          </nav>
        </div>
      </footer>

      <CartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      {demoEnabled && (
        <HeaderPreviewModal kind={headerPreview} onClose={() => setHeaderPreview(null)} />
      )}
    </div>
  );
}
