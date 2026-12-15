import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Empty, ErrorState, Loading } from '../../components/States';
import { useApp } from '../../lib/app-context';
import type { Product } from '../../lib/qrew-storefront';
import { useAsync } from '../../lib/use-async';
import { ProductCard } from './ProductCard';

const PAGE_SIZE = 24;

export function CatalogPage() {
  const { api } = useApp();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const q = params.get('q') ?? '';

  const catalog = useAsync(() => api.catalog(), [api]);
  const first = useAsync(() => api.products({ category, q, limit: PAGE_SIZE }), [api, category, q]);

  // First page comes from `first`; later pages are appended here and reset on a new search.
  const [more, setMore] = useState<Product[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const filterRef = useRef('');
  filterRef.current = `${category}\n${q}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new search starts again from page one
  useEffect(() => {
    setMore([]);
    setCursor(undefined);
    setMoreError(null);
  }, [category, q]);

  const nextCursor =
    cursor !== undefined
      ? cursor
      : first.state.status === 'ready'
        ? first.state.data.nextCursor
        : null;

  async function loadMore() {
    if (!nextCursor) return;
    setLoadingMore(true);
    setMoreError(null);
    const requested = filterRef.current;
    try {
      const page = await api.products({ category, q, limit: PAGE_SIZE, cursor: nextCursor });
      // The shopper changed the search or category while this page loaded: drop the old answer.
      if (requested !== filterRef.current) return;
      setMore((items) => [...items, ...page.items]);
      setCursor(page.nextCursor);
    } catch (error) {
      if (requested === filterRef.current) setMoreError(error);
    } finally {
      setLoadingMore(false);
    }
  }

  function update(next: { category?: string; q?: string }) {
    const merged = { category, q, ...next };
    const search = new URLSearchParams();
    if (merged.category) search.set('category', merged.category);
    if (merged.q) search.set('q', merged.q);
    setParams(search);
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q');
    update({ q: typeof value === 'string' ? value.trim() : '' });
  }

  const categories = catalog.state.status === 'ready' ? catalog.state.data.categories : [];
  const items = first.state.status === 'ready' ? [...first.state.data.items, ...more] : [];

  return (
    <>
      <h1 className="text-2xl font-bold">
        {catalog.state.status === 'ready' ? catalog.state.data.storeName : 'Shop'}
      </h1>

      <search className="mt-4 block">
        <form onSubmit={onSearch} className="flex gap-2">
          <label className="sr-only" htmlFor="search">
            Search products
          </label>
          <input
            id="search"
            name="q"
            type="search"
            defaultValue={q}
            key={q}
            placeholder="Search products"
            className="input"
          />
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>
      </search>

      {categories.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={category === ''}
            onClick={() => update({ category: '' })}
            className={`btn ${category === '' ? 'btn-primary' : ''}`}
          >
            All
          </button>
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => update({ category: name })}
              className={`btn ${category === name ? 'btn-primary' : ''}`}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <section className="mt-6" aria-live="polite">
        {first.state.status === 'loading' && <Loading label="Loading products…" />}
        {first.state.status === 'error' && (
          <ErrorState error={first.state.error} onRetry={first.retry} />
        )}
        {first.state.status === 'ready' && items.length === 0 && (
          <Empty title="No products found">Try a different search or category.</Empty>
        )}
        {items.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </ul>
        )}
        {moreError !== null && <ErrorState error={moreError} />}
        {first.state.status === 'ready' && nextCursor && (
          <div className="mt-6 text-center">
            <button type="button" onClick={loadMore} disabled={loadingMore} className="btn">
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
