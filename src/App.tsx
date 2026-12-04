import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { initNativeCapacitorShell, registerAndroidBackHandler } from './lib/capacitor';
import { StoreLayout } from './components/layout/StoreLayout';
import { HomePage } from './pages/HomePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage, CheckoutPage } from './pages/CartAndCheckoutPages';
import {
  AccountDashboardPage,
  ForgotPasswordPage,
  LoginPage,
  OrderDetailPage,
  OrdersHistoryPage,
  RegisterPage,
  TrackOrderPage,
  WishlistPage,
} from './pages/AccountPages';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  NotFoundPage,
  PolicyPage,
  ReviewsPage,
} from './pages/EditorialPages';

const AdminCockpitPage = lazy(() =>
  import('./pages/AdminCockpitPage').then((m) => ({ default: m.AdminCockpitPage }))
);

const CapacitorNativeBridge: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isCartOpen,
    setCartOpen,
    isCommandOpen,
    setCommandOpen,
    isConciergeOpen,
    setConciergeOpen,
  } = useStore();

  useEffect(() => {
    void initNativeCapacitorShell();
  }, []);

  useEffect(() => {
    return registerAndroidBackHandler((canGoBack) => {
      if (isCartOpen) {
        setCartOpen(false);
        return true;
      }
      if (isCommandOpen) {
        setCommandOpen(false);
        return true;
      }
      if (isConciergeOpen) {
        setConciergeOpen(false);
        return true;
      }
      if (canGoBack && location.pathname !== '/') {
        navigate(-1);
        return true;
      }
      if (location.pathname !== '/') {
        navigate('/');
        return true;
      }
      return false;
    });
  }, [
    isCartOpen,
    isCommandOpen,
    isConciergeOpen,
    location.pathname,
    navigate,
    setCartOpen,
    setCommandOpen,
    setConciergeOpen,
  ]);

  return null;
};

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <CapacitorNativeBridge />
        <StoreLayout>
          <Suspense
            fallback={
              <div className="mx-auto max-w-[1440px] px-6 py-20 text-xs uppercase tracking-[0.2em] text-[#77736D]">
                AL-MADAR · Loading…
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage mode="shop" />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/categories/:slug" element={<ShopPage mode="category" />} />
              <Route path="/products/:slug" element={<ProductDetailPage />} />
              <Route path="/search" element={<ShopPage mode="search" />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/account/login" element={<LoginPage />} />
              <Route path="/account/register" element={<RegisterPage />} />
              <Route path="/account/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/account" element={<AccountDashboardPage />} />
              <Route path="/account/orders" element={<OrdersHistoryPage />} />
              <Route path="/account/orders/:id" element={<OrderDetailPage />} />
              <Route path="/track-order" element={<TrackOrderPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/policies/shipping" element={<PolicyPage kind="shipping" />} />
              <Route path="/policies/returns" element={<PolicyPage kind="returns" />} />
              <Route path="/policies/privacy" element={<PolicyPage kind="privacy" />} />
              <Route path="/policies/terms" element={<PolicyPage kind="terms" />} />
              <Route path="/admin/*" element={<AdminCockpitPage />} />
              <Route path="/admin" element={<AdminCockpitPage />} />
              <Route path="/not-found" element={<NotFoundPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </StoreLayout>
      </StoreProvider>
    </BrowserRouter>
  );
}
