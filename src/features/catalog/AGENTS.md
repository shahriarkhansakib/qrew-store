# catalog

## What
The home page `/`: store name, search box, category buttons, active filter summary with "Clear filters", an optional demo "Sort by" selector, loading skeleton grid, product grid with single-variant quick-add cards, loaded count / end-of-catalogue indicator, and "Load more".

## How
- `CatalogPage.tsx` reads `?category=` and `?q=` from the URL, reads shared `useCatalog()` state (`src/lib/catalog-store.ts`), loads paginated `products()` (limit 24) through `useAsync`, and appends later pages with `nextCursor`.
- While the first page loads, `CatalogPage.tsx` renders a skeleton card grid with `role="status"` and screen-reader text; below the grid it shows the loaded product count and `"End of catalogue"` when `nextCursor` is null.
- When `?q=` or `?category=` is active, it shows the active filter summary and a "Clear filters" reset button.
- When `isDemoPreviewEnabled(config)` (`src/lib/demo-preview.ts`) is true, `CatalogPage.tsx` renders a "Sort by" `<select>` (`Newest`, `Price: Low to High (Demo)`, `Price: High to Low (Demo)`) using `sortLoadedProducts` over the currently loaded page(s) and displays `DemoApiNotice` (`src/components/DemoApiNotice.tsx`) whenever a price sort is active.
- `ProductCard.tsx` shows the first safe image, the lowest price ("From" when prices differ), an option count for products with variants/options, and "Sold out". For available single-variant products with no `optionNames`, it renders a "Quick add" button outside `<Link>` that checks `canAddLine` (`src/lib/cart-store.ts`) before calling `cart.add` so 20-unit and 50-line limits show visible feedback instead of failing silently.
- Empty and error states come from `src/components/States.tsx`.

## Why
Search and category live in the URL so a filtered view can be shared and the back button works. Only
the API wrapper in `src/lib/api.ts` is used, never `fetch`. Product text is rendered by React and
image URLs pass `safeImageUrl`, because shop staff write that data.
