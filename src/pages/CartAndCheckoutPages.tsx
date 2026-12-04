import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Minus, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney, type OrderRecord } from '../lib/commerce';
import { openCheckoutOrExternal, triggerHaptic } from '../lib/capacitor';
import { getStoredShopifyCredentials, saveStoredPreviewOrder } from '../lib/preferences';
import { createClientShopifyCheckout } from '../lib/shopify-client';
import { DirectionalArrowIcon } from '../components/brand/BrandLogo';

export const CartPage: React.FC = () => {
  const {
    locale,
    currency,
    dict,
    optimisticCartLines,
    cartTotals,
    discountCode,
    applyDiscountCode,
    clearDiscountCode,
    updateCartQuantity,
    removeFromCart,
  } = useStore();
  const navigate = useNavigate();
  const [codeInput, setCodeInput] = useState('');

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (applyDiscountCode(codeInput)) setCodeInput('');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-12 md:py-16">
      <header className="border-b border-[#E8E4DE] pb-6 mb-10 flex items-baseline justify-between">
        <h1 className="font-serif text-4xl text-[#191919]">{dict.cart.title}</h1>
        <span className="text-xs uppercase tracking-[0.16em] text-[#77736D] tabular-nums">
          {cartTotals.itemCount} {locale === 'ar' ? 'قطع' : 'Items'}
        </span>
      </header>

      {optimisticCartLines.length === 0 ? (
        <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-14 text-center">
          <p className="font-serif text-2xl text-[#191919]">{dict.cart.emptyTitle}</p>
          <p className="mt-2 text-sm text-[#77736D]">{dict.cart.emptyDesc}</p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center gap-2 bg-[#191919] px-6 py-3.5 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
          >
            <span>{dict.cart.exploreShop}</span>
            <DirectionalArrowIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 border border-[#E8E4DE] bg-[#FFFFFF] divide-y divide-[#E8E4DE]">
            {optimisticCartLines.map((line) => (
              <div key={line.variantId} className="p-6 flex flex-col sm:flex-row gap-5">
                <Link
                  to={`/products/${line.handle}`}
                  className="h-28 w-24 shrink-0 bg-[#F4F0E8] border border-[#E8E4DE]"
                >
                  <img
                    src={line.image}
                    alt={locale === 'ar' ? line.title.ar : line.title.en}
                    className="h-full w-full object-cover"
                  />
                </Link>
                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex justify-between gap-4">
                    <div>
                      <Link
                        to={`/products/${line.handle}`}
                        className="text-base font-medium text-[#191919] hover:underline"
                      >
                        {locale === 'ar' ? line.title.ar : line.title.en}
                      </Link>
                      <p className="mt-1 text-xs text-[#77736D]">
                        {locale === 'ar' ? line.variantTitle.ar : line.variantTitle.en} · {line.sku}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(line.variantId)}
                      aria-label={dict.cart.remove}
                      className="text-[#77736D] hover:text-[#191919] p-2"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.25} />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#E8E4DE]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(line.variantId, line.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="flex h-10 w-10 items-center justify-center hover:bg-[#F4F0E8]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center text-xs tabular-nums">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(line.variantId, line.quantity + 1)}
                        aria-label="Increase quantity"
                        className="flex h-10 w-10 items-center justify-center hover:bg-[#F4F0E8]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-medium tabular-nums">
                      {formatMoney(line.unitPriceSar * line.quantity, currency, locale)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 border border-[#E8E4DE] bg-[#FFFFFF] p-6 h-fit space-y-5">
            <div>
              <p className="text-xs text-[#191919]">
                {cartTotals.qualifiesFreeShipping
                  ? dict.cart.freeShippingUnlocked
                  : dict.cart.freeShippingRemaining.replace(
                      '{amount}',
                      formatMoney(cartTotals.remainingForFreeShippingSar, currency, locale)
                    )}
              </p>
              <div className="mt-2 h-1 bg-[#E8E4DE]">
                <div
                  className="h-full bg-[#191919]"
                  style={{ width: `${cartTotals.freeShippingProgress}%` }}
                />
              </div>
            </div>

            <form onSubmit={handleApply} className="flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={dict.cart.discountPlaceholder}
                className="flex-1 border border-[#E8E4DE] px-3 py-2 text-xs"
              />
              {discountCode ? (
                <button
                  type="button"
                  onClick={clearDiscountCode}
                  className="border border-[#191919] px-3 py-2 text-xs"
                >
                  {dict.cart.removeCode}
                </button>
              ) : (
                <button
                  type="submit"
                  className="border border-[#191919] px-4 py-2 text-xs uppercase tracking-[0.12em]"
                >
                  {dict.cart.applyCode}
                </button>
              )}
            </form>

            <div className="space-y-2 text-xs text-[#77736D] border-t border-[#E8E4DE] pt-4">
              <div className="flex justify-between">
                <span>{dict.cart.subtotal}</span>
                <span className="tabular-nums text-[#191919]">
                  {formatMoney(cartTotals.subtotalSar, currency, locale)}
                </span>
              </div>
              {cartTotals.discountSar > 0 && (
                <div className="flex justify-between text-[#191919]">
                  <span>{dict.cart.discount}</span>
                  <span className="tabular-nums">-{formatMoney(cartTotals.discountSar, currency, locale)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{dict.cart.shipping}</span>
                <span className="tabular-nums text-[#191919]">
                  {cartTotals.shippingSar === 0
                    ? dict.cart.free
                    : formatMoney(cartTotals.shippingSar, currency, locale)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E8E4DE] text-sm font-medium text-[#191919]">
                <span>{dict.cart.total}</span>
                <span className="tabular-nums">
                  {formatMoney(cartTotals.totalSar, currency, locale)}
                </span>
              </div>
              <p className="text-[11px] text-[#77736D]">{dict.cart.vatIncluded}</p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full flex items-center justify-center gap-2 bg-[#191919] py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-[#191919]/90"
            >
              <span>{dict.cart.proceedCheckout}</span>
              <DirectionalArrowIcon className="w-3.5 h-3.5" />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const {
    locale,
    currency,
    dict,
    cartLines,
    cartTotals,
    discountCode,
    customerProfile,
    clearCart,
    notify,
  } = useStore();
  const [status, setStatus] = useState<'validating' | 'preview' | 'confirmed' | 'error'>('validating');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [guestEmail, setGuestEmail] = useState(customerProfile?.email || '');
  const [guestName, setGuestName] = useState(customerProfile?.name || '');

  useEffect(() => {
    if (cartLines.length === 0) {
      setStatus('preview');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        // 1. Check in-app saved Shopify Storefront credentials first (for standalone APK or direct connect)
        const storedCreds = await getStoredShopifyCredentials();
        if (storedCreds) {
          const live = await createClientShopifyCheckout(
            storedCreds.storeDomain,
            storedCreds.storefrontAccessToken,
            cartLines,
            discountCode || null
          );
          if (cancelled) return;
          if (live.checkoutUrl) {
            await openCheckoutOrExternal(live.checkoutUrl);
            return;
          }
        }

        // 2. Otherwise try backend /api/checkout when Node server is running
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lines: cartLines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
            discountCode: discountCode || null,
            currency,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          // Offline / static APK environment: stay in clean Preview Checkout
          if (!cancelled) setStatus('preview');
          return;
        }
        const data = (await res.json()) as {
          mode?: 'shopify' | 'preview';
          checkoutUrl?: string | null;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setErrorMsg(data.error || 'Checkout verification failed.');
          setStatus('error');
          return;
        }
        if (data.mode === 'shopify' && data.checkoutUrl) {
          await openCheckoutOrExternal(data.checkoutUrl);
          return;
        }
        setStatus('preview');
      } catch {
        // Graceful offline fallback inside standalone APK
        if (!cancelled) {
          setStatus('preview');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cartLines, currency, discountCode]);

  const handlePreviewConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    void triggerHaptic('medium');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: cartLines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
          discountCode: discountCode || null,
          currency,
          customerEmail: guestEmail || undefined,
          customerName: guestName || undefined,
          confirmPreviewOrder: true,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { order?: OrderRecord; error?: string };
        if (data.order) {
          await saveStoredPreviewOrder(data.order);
          setConfirmedOrder(data.order);
          setStatus('confirmed');
          clearCart();
          return;
        }
      }
    } catch {
      // Fallback below for offline standalone APK
    }

    const offlineOrder: OrderRecord = {
      id: `offline-ord-${Date.now()}`,
      orderNumber: `ALM-${Math.floor(1050 + Math.random() * 8900)}`,
      customerEmail: guestEmail || 'guest@almadar.luxury',
      customerPhone: '+966500000000',
      customerName: guestName || 'AL-MADAR Patron',
      createdAt: new Date().toISOString(),
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      fulfillmentStatus: 'UNFULFILLED',
      shippingAddress: {
        city: 'Riyadh',
        country: 'Saudi Arabia',
        street: 'Flagship Courier Dispatch',
      },
      lines: cartLines.map((l) => ({
        title: l.title,
        variantTitle: l.variantTitle,
        sku: l.sku,
        image: l.image,
        quantity: l.quantity,
        unitPriceSar: l.unitPriceSar,
      })),
      subtotalSar: cartTotals.subtotalSar,
      discountSar: cartTotals.discountSar,
      shippingSar: cartTotals.shippingSar,
      vatSar: cartTotals.vatSar,
      totalSar: cartTotals.totalSar,
      currency,
    };
    await saveStoredPreviewOrder(offlineOrder);
    setConfirmedOrder(offlineOrder);
    setStatus('confirmed');
    clearCart();
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 md:p-10 space-y-6">
        <div className="flex items-center gap-3 text-[#191919]">
          <ShieldCheck className="w-5 h-5 text-[#B7A48A]" strokeWidth={1.5} />
          <h1 className="font-serif text-3xl">{dict.checkout.title}</h1>
        </div>
        <p className="text-sm text-[#77736D]">{dict.checkout.subtitle}</p>

        {status === 'validating' && (
          <p className="py-6 text-xs uppercase tracking-[0.18em] text-[#77736D]">
            {dict.checkout.redirecting}
          </p>
        )}

        {status === 'error' && (
          <div className="border border-[#E8E4DE] bg-[#F4F0E8] p-5 space-y-3">
            <p className="text-sm text-[#191919]">{errorMsg}</p>
            <Link
              to="/cart"
              className="inline-block bg-[#191919] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#F4F0E8]"
            >
              {dict.checkout.backToBag}
            </Link>
          </div>
        )}

        {status === 'confirmed' && confirmedOrder && (
          <div className="border border-[#E8E4DE] bg-[#F4F0E8] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#191919]">
              <CheckCircle2 className="w-5 h-5 text-[#B7A48A]" strokeWidth={1.5} />
              <h2 className="font-serif text-2xl">{dict.checkout.orderSuccessTitle}</h2>
            </div>
            <p className="text-sm text-[#77736D]">{dict.checkout.orderSuccessDesc}</p>
            <div className="border-t border-[#E8E4DE] pt-3 text-xs space-y-1 tabular-nums">
              <p>
                <strong>{locale === 'ar' ? 'مرجع الطلب' : 'Order Reference'}:</strong>{' '}
                {confirmedOrder.orderNumber}
              </p>
              <p>
                <strong>{dict.cart.total}:</strong>{' '}
                {formatMoney(confirmedOrder.totalSar, currency, locale)}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/track-order"
                className="bg-[#191919] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#F4F0E8]"
              >
                {dict.nav.track}
              </Link>
              <Link
                to="/shop"
                className="border border-[#191919] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#191919]"
              >
                {dict.cart.exploreShop}
              </Link>
            </div>
          </div>
        )}

        {status === 'preview' && cartLines.length === 0 && (
          <div className="py-4">
            <p className="text-sm text-[#77736D]">{dict.cart.emptyTitle}</p>
            <Link
              to="/shop"
              className="mt-4 inline-block bg-[#191919] px-6 py-3 text-xs uppercase tracking-[0.14em] text-[#F4F0E8]"
            >
              {dict.cart.exploreShop}
            </Link>
          </div>
        )}

        {status === 'preview' && cartLines.length > 0 && (
          <form onSubmit={handlePreviewConfirm} className="space-y-5">
            <div className="border border-[#E8E4DE] bg-[#F4F0E8] p-4 text-xs leading-relaxed text-[#77736D]">
              {dict.checkout.sandboxNotice}
            </div>

            <div className="divide-y divide-[#E8E4DE] border-y border-[#E8E4DE]">
              {cartLines.map((l) => (
                <div key={l.variantId} className="py-3 flex justify-between text-xs">
                  <span>
                    {locale === 'ar' ? l.title.ar : l.title.en} × {l.quantity}
                  </span>
                  <span className="tabular-nums font-medium">
                    {formatMoney(l.unitPriceSar * l.quantity, currency, locale)}
                  </span>
                </div>
              ))}
              <div className="py-3 flex justify-between text-sm font-medium">
                <span>{dict.cart.total}</span>
                <span className="tabular-nums">
                  {formatMoney(cartTotals.totalSar, currency, locale)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder={dict.account.fullName}
                className="border border-[#E8E4DE] px-3 py-2.5 text-xs"
              />
              <input
                type="email"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder={dict.account.email}
                className="border border-[#E8E4DE] px-3 py-2.5 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="flex-1 bg-[#191919] py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#F4F0E8]"
              >
                {dict.checkout.completeDemoOrder}
              </button>
              <Link
                to="/cart"
                className="border border-[#E8E4DE] px-5 py-3.5 text-xs uppercase tracking-[0.14em] text-[#191919]"
              >
                {dict.checkout.backToBag}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
