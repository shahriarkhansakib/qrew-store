import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { Empty } from './components/States';
import { CartPage } from './features/cart/CartPage';
import { CatalogPage } from './features/catalog/CatalogPage';
import { CheckoutPage } from './features/checkout/CheckoutPage';
import { PrivacyPage } from './features/legal/PrivacyPage';
import { TermsPage } from './features/legal/TermsPage';
import { OrderPage } from './features/order/OrderPage';
import { ProductPage } from './features/product/ProductPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CatalogPage />} />
        <Route path="products/:id" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="order/:orderNumber" element={<OrderPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="*" element={<Empty title="Page not found" />} />
      </Route>
    </Routes>
  );
}
