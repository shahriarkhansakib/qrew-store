# product

## What
The product page `/products/:id`: images, option pickers, price, availability, quantity (1 to 20) and
Add to cart. An unknown id shows a "Product not found" state.

## How
- `ProductPage.tsx` loads the product, then `ProductDetail` keeps the chosen options in state and finds
  the variant with `findVariant` (`src/lib/product.ts`). The variant's own image is shown when it has one.
- Add to cart checks `canAddLine` (`src/lib/cart-store.ts`) before calling `cart.add`, showing a clear
  limit message when hitting 20 units of a variant or 50 distinct cart lines.
- A combination with no variant says "This combination is not sold"; a sold-out variant disables the button.

## Why
The cart line stores a snapshot of name, label and price so the cart renders without the API. The API
still computes the real total at checkout, so a stale price can only be shown, never charged.
