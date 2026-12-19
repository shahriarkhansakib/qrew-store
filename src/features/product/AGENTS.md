# product

## What
The product page `/products/:id`: breadcrumbs, interactive image gallery, option pickers with
unavailable-combination hints, price, availability, "In cart: N" indicator, quantity (1 to 20),
Add to cart with cap feedback, extra public specification fields, and a "Related products" strip.
An unknown id shows a "Product not found" state.

## How
- `ProductPage.tsx` loads the product via `useAsync`, publishes `Shop / <category> / <product>`
  breadcrumbs to Layer 2 via `useSetLayer2Breadcrumbs` (`src/components/Layer2Context.tsx`), and
  tracks `selection` and `selectedImageUrl` in `ProductDetail`.
- Thumbnail buttons use `safeImages` (`src/lib/product.ts`), and the main image, thumbnails, and
  related product cards render through `ProductImage` (`src/components/ProductImage.tsx`), which
  validates `http(s)` URLs and falls back to a gray mountain-and-sun SVG placeholder when missing or
  broken (`onError`). Switching to a variant with its own `variantId` image resets `selectedImageUrl`
  so that variant's image takes over.
- Option buttons use `isOptionAvailable` (`src/lib/product.ts`): unavailable combinations remain
  clickable (so shoppers can switch options freely) with `aria-disabled="true"` and a `(sold out)`
  text hint.
- Add to cart checks `canAddLine` (`src/lib/cart-store.ts`) before calling `cart.add`, showing a clear
  limit message when hitting 20 units of a variant or 50 distinct cart lines, and displays `"In cart: N"`
  when the selected variant is already in the cart.
- Extra public fields (beyond `description` and `category`) are formatted by `extraFields`
  (`src/lib/product.ts`) and rendered as plain React text in a `<dl>` (no `dangerouslySetInnerHTML`).
- When `fields.category` is set, `RelatedProducts` fetches `api.products({ category, limit: 5 })`,
  excludes the current product, shows up to 4 items, and hides silently on error or empty results.

## Why
The cart line stores a snapshot of name, label and price so the cart renders without the API. The API
still computes the real total at checkout, so a stale price can only be shown, never charged. All
staff-authored product fields and image URLs are untrusted and rendered safely as text or `http(s)` URLs.
