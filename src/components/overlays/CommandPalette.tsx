import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  filterAndSortProducts,
  formatMoney,
  getLowestVariantPrice,
  type CurrencyCode,
} from '../../lib/commerce';
import { DirectionalArrowIcon, OrbitalSparkIcon, SearchStrokeIcon } from '../brand/BrandLogo';

const CURRENCIES: CurrencyCode[] = ['SAR', 'AED', 'KWD', 'QAR', 'USD', 'EUR'];

export const CommandPalette: React.FC = () => {
  const {
    isCommandOpen,
    setCommandOpen,
    products,
    collections,
    locale,
    toggleLocale,
    currency,
    setCurrency,
    dict,
    setConciergeOpen,
  } = useStore();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isCommandOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isCommandOpen]);

  const matchingProducts = useMemo(() => {
    if (!query.trim()) return products.slice(0, 4);
    return filterAndSortProducts(products, { query }).slice(0, 6);
  }, [products, query]);

  if (!isCommandOpen) return null;

  const go = (path: string) => {
    setCommandOpen(false);
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] px-4 bg-[#191919]/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-[#F4F0E8] border border-[#E8E4DE] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/shop');
          }}
          className="flex items-center gap-3 px-5 py-4 bg-[#FFFFFF] border-b border-[#E8E4DE]"
        >
          <SearchStrokeIcon className="w-4 h-4 text-[#77736D] shrink-0" />
          <label htmlFor="cmdk-input" className="sr-only">
            {dict.nav.searchPlaceholder}
          </label>
          <input
            ref={inputRef}
            id="cmdk-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.nav.searchPlaceholder}
            className="flex-1 bg-transparent text-sm text-[#191919] placeholder:text-[#77736D] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            aria-label={dict.common.close}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center text-[#77736D] hover:text-[#191919]"
          >
            <X className="w-4 h-4" strokeWidth={1.25} />
          </button>
        </form>

        <div className="max-h-[65vh] overflow-y-auto divide-y divide-[#E8E4DE]">
          {/* Product Results */}
          <div className="p-4">
            <p className="px-2 pb-2 text-[11px] uppercase tracking-[0.18em] text-[#77736D]">
              {query.trim()
                ? locale === 'ar'
                  ? 'نتائج الكتالوج'
                  : 'Catalog Matches'
                : locale === 'ar'
                  ? 'مختارات سريعة'
                  : 'Curated Highlights'}
            </p>
            {matchingProducts.length === 0 ? (
              <p className="px-2 py-4 text-sm text-[#77736D]">{dict.shop.emptyTitle}</p>
            ) : (
              <div className="space-y-1">
                {matchingProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go(`/products/${p.handle}`)}
                    className="w-full flex items-center justify-between gap-3 px-2 py-2 text-start hover:bg-[#FFFFFF] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={p.images[0]?.url}
                        alt=""
                        className="h-11 w-9 object-cover bg-[#E5DED2] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#191919]">
                          {locale === 'ar' ? p.title.ar : p.title.en}
                        </p>
                        <p className="truncate text-xs text-[#77736D]">
                          {locale === 'ar' ? p.categoryName.ar : p.categoryName.en} · {p.variants[0]?.sku}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-[#191919] shrink-0">
                      {formatMoney(getLowestVariantPrice(p), currency, locale)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions & Jumps */}
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FFFFFF]/60">
            <div>
              <p className="px-2 pb-2 text-[11px] uppercase tracking-[0.18em] text-[#77736D]">
                {locale === 'ar' ? 'انتقال سريع' : 'Quick Navigation'}
              </p>
              <div className="space-y-1">
                {collections.slice(0, 3).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => go(`/categories/${c.slug}`)}
                    className="w-full flex items-center justify-between px-2 py-2 text-xs text-[#191919] hover:bg-[#FFFFFF]"
                  >
                    <span>{locale === 'ar' ? c.title.ar : c.title.en}</span>
                    <DirectionalArrowIcon className="w-3.5 h-3.5 text-[#77736D]" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => go('/track-order')}
                  className="w-full flex items-center justify-between px-2 py-2 text-xs text-[#191919] hover:bg-[#FFFFFF]"
                >
                  <span>{dict.nav.track}</span>
                  <DirectionalArrowIcon className="w-3.5 h-3.5 text-[#77736D]" />
                </button>
                <button
                  type="button"
                  onClick={() => go('/admin')}
                  className="w-full flex items-center justify-between px-2 py-2 text-xs text-[#191919] hover:bg-[#FFFFFF]"
                >
                  <span>{dict.nav.admin}</span>
                  <DirectionalArrowIcon className="w-3.5 h-3.5 text-[#77736D]" />
                </button>
              </div>
            </div>

            <div>
              <p className="px-2 pb-2 text-[11px] uppercase tracking-[0.18em] text-[#77736D]">
                {locale === 'ar' ? 'الإعدادات والكونسيرج' : 'Preferences & Intelligence'}
              </p>
              <div className="space-y-2 px-2">
                <button
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    setConciergeOpen(true);
                  }}
                  className="w-full flex items-center justify-between border border-[#E8E4DE] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#191919] hover:border-[#191919]"
                >
                  <span className="inline-flex items-center gap-2">
                    <OrbitalSparkIcon className="w-3.5 h-3.5 text-[#B7A48A]" />
                    <span>{dict.concierge.title}</span>
                  </span>
                  <DirectionalArrowIcon className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={toggleLocale}
                  className="w-full flex items-center justify-between border border-[#E8E4DE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#191919] hover:border-[#191919]"
                >
                  <span>{locale === 'en' ? 'Switch to العربية (RTL)' : 'التبديل إلى English (LTR)'}</span>
                </button>

                <div className="flex flex-wrap gap-1 pt-1">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCurrency(c)}
                      className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                        currency === c
                          ? 'border-[#191919] bg-[#191919] text-[#F4F0E8]'
                          : 'border-[#E8E4DE] bg-[#FFFFFF] text-[#77736D] hover:text-[#191919]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
