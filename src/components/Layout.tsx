import { Link, Outlet } from 'react-router';
import { useApp, useCartLines } from '../lib/app-context';
import { itemCount } from '../lib/cart-store';

export function Layout() {
  const { config } = useApp();
  const count = itemCount(useCartLines());
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">
      <header className="flex items-center justify-between border-b border-stone-200 py-4">
        <Link to="/" className="text-lg font-bold">
          Qrew Store
        </Link>
        <Link to="/cart" className="btn">
          Cart ({count})
        </Link>
      </header>
      <main className="flex-1 py-6">
        <Outlet />
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 py-4 text-sm text-stone-600">
        <span>Cash on delivery. Delivery fee is charged on delivery.</span>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
          <Link to="/privacy" className="underline">
            Privacy policy
          </Link>
          <Link to="/terms" className="underline">
            Terms of sale
          </Link>
          <a href={config.staffLoginUrl} className="underline">
            Staff login
          </a>
        </nav>
      </footer>
    </div>
  );
}
