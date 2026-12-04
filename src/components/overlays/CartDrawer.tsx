import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatMoney } from '../../lib/commerce';
import { DirectionalArrowIcon } from '../brand/BrandLogo';

export const CartDrawer: React.FC = () => {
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
    isCartOpen,
    setCartOpen,
  } = useStore();
  const navigate = useNavigate();
  const [codeInput, setCodeInput] = useState('');

  if (!isCartOpen) return null;

  const handleApplyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    if (applyDiscountCode(codeInput)) {
      setCodeInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191919]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={dict.cart.title}
      onClick={() => setCartOpen(false)}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col bg-[#F4F0E8] border-s border-[#E8E4DE]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E4DE] bg-[#FFFFFF]">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-medium tracking-[0.18em] uppercase text-[#191919]">
              {dict.cart.title}
            </h2>
            <span className="text-xs text-[#77736D] tabular-nums">
              ({cartTotals.itemCount})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label={dict.common.close}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[#191919] hover:text-[#77736D]"
          >
            <X className="w-4 h-4" strokeWidth={1.25} />
          </button>
        </div>

        {/* Free shipping progress */}
        {optimisticCartLines.length > 0 && (
          <div className="px-6 py-3 bg-[#E5DED2]/60 border-b border-[#E8E4DE]">
            <p className="text-xs text-[#191919]">
              {cartTotals.qualifiesFreeShipping
                ? dict.cart.freeShippingUnlocked
                : dict.cart.freeShippingRemaining.replace(
                    '{amount}',
                    formatMoney(cartTotals.remainingForFreeShippingSar, currency, locale)
                  )}
            </p>
            <div className="mt-2 h-1 w-full bg-[#E8E4DE] overflow-hidden">
              <div
                className="h-full bg-[#191919] transition-all duration-300"
                style={{ width: `${cartTotals.freeShippingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {optimisticCartLines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <p className="font-serif text-2xl text-[#191919]">{dict.cart.emptyTitle}</p>
              <p className="mt-2 max-w-xs text-sm text-[#77736D]">{dict.cart.emptyDesc}</p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 inline-flex items-center gap-2 bg-[#191919] px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-[#191919]/90"
              >
                <span>{dict.cart.exploreShop}</span>
                <DirectionalArrowIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8E4DE]">
              {optimisticCartLines.map((line) => (
                <li key={line.variantId} className="py-4 flex gap-4">
                  <Link
                    to={`/products/${line.handle}`}
                    onClick={() => setCartOpen(false)}
                    className="h-24 w-20 shrink-0 overflow-hidden bg-[#FFFFFF] border border-[#E8E4DE]"
                  >
                    <img
                      src={line.image}
                      alt={locale === 'ar' ? line.title.ar : line.title.en}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/products/${line.handle}`}
                          onClick={() => setCartOpen(false)}
                          className="block truncate text-sm font-medium text-[#191919] hover:underline"
                        >
                          {locale === 'ar' ? line.title.ar : line.title.en}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#77736D]">
                          {locale === 'ar' ? line.variantTitle.ar : line.variantTitle.en} · {line.sku}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(line.variantId)}
                        aria-label={`${dict.cart.remove} ${locale === 'ar' ? line.title.ar : line.title.en}`}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center text-[#77736D] hover:text-[#191919]"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.25} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center border border-[#E8E4DE] bg-[#FFFFFF]">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(line.variantId, line.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center text-[#191919] hover:bg-[#F4F0E8]"
                        >
                          <Minus className="w-3 h-3" strokeWidth={1.5} />
                        </button>
                        <span className="w-8 text-center text-xs font-medium tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(line.variantId, line.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center text-[#191919] hover:bg-[#F4F0E8]"
                        >
                          <Plus className="w-3 h-3" strokeWidth={1.5} />
                        </button>
                      </div>

                      <span className="text-sm font-medium tabular-nums text-[#191919]">
                        {formatMoney(line.unitPriceSar * line.quantity, currency, locale)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer Totals & Checkout */}
        {optimisticCartLines.length > 0 && (
          <div className="border-t border-[#E8E4DE] bg-[#FFFFFF] px-6 py-5 pb-safe">
            <form onSubmit={handleApplyCode} className="flex gap-2 mb-4">
              <label htmlFor="drawer-discount" className="sr-only">
                {dict.cart.discountLabel}
              </label>
              <input
                id="drawer-discount"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={dict.cart.discountPlaceholder}
                className="flex-1 border border-[#E8E4DE] bg-[#F4F0E8]/60 px-3 py-2 text-xs text-[#191919] placeholder:text-[#77736D] focus:border-[#191919] focus:outline-none"
              />
              {discountCode ? (
                <button
                  type="button"
                  onClick={clearDiscountCode}
                  className="border border-[#191919] px-3 py-2 text-xs uppercase tracking-[0.12em] text-[#191919]"
                >
                  {dict.cart.removeCode} ({discountCode})
                </button>
              ) : (
                <button
                  type="submit"
                  className="border border-[#191919] px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#191919] hover:bg-[#191919] hover:text-[#F4F0E8] transition-colors"
                >
                  {dict.cart.applyCode}
                </button>
              )}
            </form>

            <div className="space-y-1.5 text-xs text-[#77736D]">
              <div className="flex justify-between">
                <span>{dict.cart.subtotal}</span>
                <span className="tabular-nums text-[#191919]">
                  {formatMoney(cartTotals.subtotalSar, currency, locale)}
                </span>
              </div>
              {cartTotals.discountSar > 0 && (
                <div className="flex justify-between text-[#191919]">
                  <span>{dict.cart.discount}</span>
                  <span className="tabular-nums">
                    -{formatMoney(cartTotals.discountSar, currency, locale)}
                  </span>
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
              <div className="flex justify-between pt-2 border-t border-[#E8E4DE] text-sm font-medium text-[#191919]">
                <span>{dict.cart.total}</span>
                <span className="tabular-nums">
                  {formatMoney(cartTotals.totalSar, currency, locale)}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/checkout');
                }}
                className="w-full flex items-center justify-center gap-2 bg-[#191919] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-[#191919]/90 transition-colors"
              >
                <span>{dict.cart.proceedCheckout}</span>
                <DirectionalArrowIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/cart');
                }}
                className="w-full border border-[#E8E4DE] py-2.5 text-xs uppercase tracking-[0.14em] text-[#191919] hover:border-[#191919] transition-colors"
              >
                {dict.cart.viewFullBag}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
