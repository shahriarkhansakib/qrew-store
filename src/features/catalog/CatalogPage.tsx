import { type FormEvent, useEffect, useRef, useState } from 'react';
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
const SKELETON_SLOTS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'] as const;

function ProductGridSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading products…</span>
      <ul aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {SKELETON_SLOTS.map((slot) => (
          <li key={slot} className="overflow-hidden rounded-lg border border-stone-200 bg-white">
            <div className="aspect-square animate-pulse bg-stone-200/70" />
            <div className="space-y-2 p-3">
              <div className="h-4 w-3/4 animate-pulse rounded bg-stone-200/70" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200/70" />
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

  function update(next: { category?: string; q?: string }) {
    const merged = { category, q, ...next };
    const search = new URLSearchParams();
    if (merged.category) search.set('category', merged.category);
    if (merged.q) search.set('q', merged.q);
    setParams(search);
  }

  function clearFilters() {
    setParams(new URLSearchParams());
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q');
    update({ q: typeof value === 'string' ? value.trim() : '' });
  }

  function onRetry() {
    if (catalog.state.status === 'error') catalog.retry();
    first.retry();
  }

  const storeTitle = resolveStoreTitle(
    catalog.state.status === 'ready' ? catalog.state.data.storeName : undefined,
  );
  const categories = catalog.state.status === 'ready' ? catalog.state.data.categories : [];
  const items = first.state.status === 'ready' ? [...first.state.data.items, ...more] : [];
  const displayedItems = demoEnabled ? sortLoadedProducts(items, sort) : items;
  const hasFilters = category !== '' || q !== '';

  return (
    <>
      <h1 className="text-2xl font-bold">{storeTitle}</h1>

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
            className="input min-w-0 flex-1"
          />
          <button type="submit" className="btn btn-primary shrink-0">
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

      <section className="mt-6" aria-live="polite">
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
              <div className="mb-3 space-y-2">
                <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
                  <label htmlFor="product-sort" className="font-medium text-stone-700">
                    Sort by
                  </label>
                  <select
                    id="product-sort"
                    value={sort}
                    onChange={(event) => setSort(event.target.value as ProductSort)}
                    className="input w-auto min-w-44 py-1.5 text-sm"
                  >
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: Low to High (Demo)</option>
                    <option value="price_desc">Price: High to Low (Demo)</option>
                  </select>
                </div>
                {sort !== 'newest' && (
                  <DemoApiNotice>
                    Price sorting currently reorders only the {items.length} loaded items in memory.
                    Sorting across all pages requires a backend{' '}
                    <code className="font-mono">sort</code> parameter on{' '}
                    <code className="font-mono">GET /catalog/products</code>.
                  </DemoApiNotice>
                )}
              </div>
            )}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {displayedItems.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ul>
            <p className="mt-4 text-center text-xs text-stone-600">
              Showing {items.length} {items.length === 1 ? 'product' : 'products'}
              {first.state.status === 'ready' && !nextCursor ? ' · End of catalogue' : ''}
            </p>
          </>
        )}
        {moreError !== null && <ErrorState error={moreError} />}
        {first.state.status === 'ready' && nextCursor && (
          <div className="mt-4 text-center">
            <button type="button" onClick={loadMore} disabled={loadingMore} className="btn">
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
