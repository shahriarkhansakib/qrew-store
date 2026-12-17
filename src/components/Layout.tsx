import { type FormEvent, type MouseEvent, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useCartLines, useCatalog } from '../lib/app-context';
import { itemCount } from '../lib/cart-store';
import { STORE_DETAILS } from '../lib/store-details';
import { resolveStoreTitle } from '../lib/use-document-title';
import { CartDrawer } from './CartDrawer';

export function Layout() {
  const catalog = useCatalog();
  const count = itemCount(useCartLines());
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close the mini-cart drawer whenever navigation changes the route.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname triggers drawer close
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const storeName = resolveStoreTitle(
    catalog.state.status === 'ready' ? catalog.state.data.storeName : undefined,
  );
  const categories = catalog.state.status === 'ready' ? catalog.state.data.categories : [];
  const activeCategory = pathname === '/' ? (params.get('category') ?? '') : null;
  const activeQuery = pathname === '/' ? (params.get('q') ?? '') : '';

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
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/');
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">
      <header className="border-b border-stone-200 py-4 print:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="min-w-0 truncate text-lg font-bold">
            {storeName}
          </Link>
          <Link to="/cart" onClick={onCartClick} className="btn shrink-0">
            Cart ({count})
          </Link>
        </div>

        {/* Home already has its own search form; show header search only on other routes. */}
        {pathname !== '/' && (
          <search className="mt-3 block">
            <form onSubmit={onSearch} className="flex gap-2">
              <label className="sr-only" htmlFor="header-search">
                Search products
              </label>
              <input
                id="header-search"
                name="q"
                type="search"
                placeholder="Search products"
                className="input min-w-0 flex-1"
              />
              <button type="submit" className="btn btn-primary shrink-0">
                Search
              </button>
            </form>
          </search>
        )}

        {categories.length > 0 && (
          <nav aria-label="Categories" className="mt-3 flex flex-wrap gap-2 text-sm">
            <Link
              to="/"
              className={`rounded-md border px-2.5 py-1 ${
                activeCategory === '' && !activeQuery
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              All
            </Link>
            {categories.map((name) => (
              <Link
                key={name}
                to={`/?category=${encodeURIComponent(name)}`}
                className={`rounded-md border px-2.5 py-1 wrap-break-word ${
                  activeCategory === name
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                {name}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="flex-1 py-6">
        <Outlet />
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 py-4 text-sm text-stone-600 print:hidden">
        <span>{STORE_DETAILS.deliveryFeeNote}</span>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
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
      </footer>
      <CartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
