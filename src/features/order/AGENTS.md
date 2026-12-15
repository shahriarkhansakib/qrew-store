# order

## What
The confirmation page `/order/:orderNumber`: order number, total, "Pay cash on delivery".

## How
- `OrderPage.tsx` reads the number from the URL and the total from the router `state` set by checkout.
- The cart was already cleared by checkout.

## Why
The API has no order lookup for shoppers, so after a reload only the order number is known and the
total is left out rather than guessed.
