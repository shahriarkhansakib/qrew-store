import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { DemoApiNotice } from '../../components/DemoApiNotice';
import { Empty, ErrorState } from '../../components/States';
import { useApp, useCatalog } from '../../lib/app-context';
import { isDemoPreviewEnabled, type ProductSort, sortLoadedProducts } from '../../lib/demo-preview';
import type { Product } from '../../lib/qrew-storefront';
import { useAsync } from '../../lib/use-async';
import { resolveStoreTitle, useDocumentTitle } from '../../lib/use-document-title';
import { ProductCard } from './ProductCard';

const PAGE_SIZE = 24;
const SKELETON_SLOTS = ['s1', 's2', 's3', 's4'] as const;

function ProductGridSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading products…</span>
      <ul aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {SKELETON_SLOTS.map((slot) => (
          <li
            key={slot}
            className="flex flex-col gap-4 overflow-hidden rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <div className="aspect-square w-full shrink-0 animate-pulse rounded-lg bg-stone-200/70 sm:w-36 md:w-40" />
            <div className="flex-1 space-y-3">
              <div className="h-5 w-3/4 animate-pulse rounded bg-stone-200/70" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200/70" />
              <div className="flex gap-2 pt-2">
                <div className="h-11 flex-1 animate-pulse rounded-md bg-stone-200/70" />
                <div className="h-11 flex-1 animate-pulse rounded-md bg-stone-200/70" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CatalogPage() {
  const { api, config } = useApp();
  const demoEnabled = isDemoPreviewEnabled(config);
  const catalog = useCatalog();
  useDocumentTitle();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const q = params.get('q') ?? '';
  const [sort, setSort] = useState<ProductSort>('newest');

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

  function clearFilters() {
    setParams(new URLSearchParams());
  }

  function onRetry() {
    if (catalog.state.status === 'error') catalog.retry();
    first.retry();
  }

  const storeTitle = resolveStoreTitle(
    catalog.state.status === 'ready' ? catalog.state.data.storeName : undefined,
  );
  const items = first.state.status === 'ready' ? [...first.state.data.items, ...more] : [];
  const displayedItems = demoEnabled ? sortLoadedProducts(items, sort) : items;
  const hasFilters = category !== '' || q !== '';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-stone-900">{storeTitle}</h1>
        {demoEnabled && items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="product-sort" className="font-medium text-stone-700">
              Sort by
            </label>
            <select
              id="product-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as ProductSort)}
              className="input min-h-10 w-auto min-w-44 py-1.5 text-sm"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High (Demo)</option>
              <option value="price_desc">Price: High to Low (Demo)</option>
            </select>
          </div>
        )}
      </div>

      {hasFilters && (
        <div
          aria-live="polite"
          className="mt-3 flex flex-wrap items-center gap-2 text-sm text-stone-700"
        >
          <span>Showing results</span>
          {category && (
            <span className="rounded bg-stone-200/70 px-2 py-0.5 text-stone-900">
              Category: {category}
            </span>
          )}
          {q && (
            <span className="rounded bg-stone-200/70 px-2 py-0.5 text-stone-900">
              Search: &ldquo;{q}&rdquo;
            </span>
          )}
          <button type="button" onClick={clearFilters} className="underline">
            Clear filters
          </button>
        </div>
      )}

      <section className="mt-4" aria-live="polite">
        {first.state.status === 'loading' && <ProductGridSkeleton />}
        {first.state.status === 'error' && (
          <ErrorState error={first.state.error} onRetry={onRetry} />
        )}
        {first.state.status === 'ready' && items.length === 0 && (
          <Empty title="No products found">
            <p>Try a different search or category.</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="btn mt-4">
                Clear filters
              </button>
            )}
          </Empty>
        )}
        {items.length > 0 && (
          <>
            {demoEnabled && (
              <div className="mb-4">
                <DemoApiNotice>
                  Discount badges, compare-at prices, and &ldquo;Best Selling&rdquo; labels on
                  product cards are sample demo data awaiting backend promotion fields and never
                  alter cart or checkout prices.
                  {sort !== 'newest' && (
                    <>
                      {' '}
                      Price sorting reorders only currently loaded items in memory until{' '}
                      <code className="font-mono">GET /catalog/products</code> supports server-side{' '}
                      <code className="font-mono">sort</code>.
                    </>
                  )}
                </DemoApiNotice>
              </div>
            )}
            <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {displayedItems.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ul>
            <p className="mt-4 text-center text-sm text-stone-600">
              Showing {displayedItems.length} {displayedItems.length === 1 ? 'product' : 'products'}
              {!nextCursor && ' · End of catalogue'}
            </p>
          </>
        )}
        {moreError !== null && <ErrorState error={moreError} onRetry={loadMore} />}
        {nextCursor && !moreError && (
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
