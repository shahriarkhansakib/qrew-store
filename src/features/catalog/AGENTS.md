# catalog

## What
The home page `/`: store name, search box, category buttons, active filter summary with "Clear filters", product grid and "Load more".

## How
- `CatalogPage.tsx` reads `?category=` and `?q=` from the URL, reads shared `useCatalog()` state (`src/lib/catalog-store.ts`), loads paginated `products()` (limit 24) through `useAsync`, and appends later pages with `nextCursor`.
- When `?q=` or `?category=` is active, it shows the active filter summary and a "Clear filters" reset button.
- `ProductCard.tsx` shows the first safe image, the lowest price ("From" when prices differ) and
  "Sold out". Price and image logic is in `src/lib/product.ts` (tested there).
- Loading, empty and error states come from `src/components/States.tsx`.

## Why
Search and category live in the URL so a filtered view can be shared and the back button works. Only
the API wrapper in `src/lib/api.ts` is used, never `fetch`. Product text is rendered by React and
image URLs pass `safeImageUrl`, because shop staff write that data.
