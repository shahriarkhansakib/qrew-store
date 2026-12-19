# catalog

## What
The home page `/`: contextual page heading (`All products`, active category name, or `Search results`), active filter summary with "Clear filters", an optional demo "Sort by" selector, 2-column horizontal loading skeleton grid, 2-column horizontal product cards with **Add To Cart** and **Buy now** actions, loaded count / end-of-catalogue indicator, and "Load more". Search, store name brand, and the dark category navigation bar live in the shared header (`Layout.tsx`).

## How
- `CatalogPage.tsx` reads `?category=` and `?q=` from the URL, reads shared `useCatalog()` state (`src/lib/catalog-store.ts`), loads paginated `products()` (limit 24) through `useAsync`, and appends later pages with `nextCursor`.
- While the first page loads, `CatalogPage.tsx` renders a skeleton card grid with `role="status"` and screen-reader text; below the grid it shows the loaded product count and `"End of catalogue"` when `nextCursor` is null.
- When `?q=` or `?category=` is active, it shows the active filter summary and a "Clear filters" reset button.
- When `isDemoPreviewEnabled(config)` (`src/lib/demo-preview.ts`) is true, `CatalogPage.tsx` renders a "Sort by" `<select>` (`Newest`, `Price: Low to High (Demo)`, `Price: High to Low (Demo)`) using `sortLoadedProducts` over the currently loaded page(s) and displays a consolidated `DemoApiNotice` (`src/components/DemoApiNotice.tsx`) covering sample card promotional badges and active price sorting.
- `ProductCard.tsx` renders a horizontal card with `ProductImage` (`src/components/ProductImage.tsx`, falling back to a gray mountain-and-sun SVG placeholder when no image exists or loading fails), `CartIcon` (`src/components/CartIcon.tsx`), the lowest price ("From" when prices differ), optional deterministic demo discount/`Best Selling` badges (`demoProductPromo`), an option count for products with variants/options, "Sold out", and side-by-side **Add To Cart** and **Buy now** buttons. For available single-variant products with no `optionNames`, **Add To Cart** checks `canAddLine` (`src/lib/cart-store.ts`) before adding 1 unit, and **Buy now** adds 1 unit (or proceeds straight to `/checkout` when already at `MAX_QUANTITY`, while blocking at `MAX_LINES`). Multi-variant products navigate to `/products/:id` to select options first.
- Empty and error states come from `src/components/States.tsx`.

## Why
Search and category live in the URL so a filtered view can be shared and the back button works. Only
the API wrapper in `src/lib/api.ts` is used, never `fetch`. Product text is rendered by React and
image URLs pass `safeImageUrl`, because shop staff write that data.
