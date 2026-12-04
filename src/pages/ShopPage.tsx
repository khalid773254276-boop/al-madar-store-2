import React, { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { filterAndSortProducts, type SortOption } from '../lib/commerce';
import { ProductCard } from '../components/ui/ProductCard';
import { BottomSheet } from '../components/ui/BottomSheet';

export const ShopPage: React.FC<{ mode?: 'shop' | 'category' | 'search' }> = ({
  mode = 'shop',
}) => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, collections, locale, dict, loadingBootstrap } = useStore();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const query = searchParams.get('q') || '';
  const category = mode === 'category' && slug ? slug : searchParams.get('category') || 'all';
  const brand = searchParams.get('brand') || 'all';
  const maxPrice = searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : 8000;
  const inStockOnly = searchParams.get('inStock') === 'true';
  const onDiscountOnly = searchParams.get('discount') === 'true';
  const sort = (searchParams.get('sort') as SortOption) || 'featured';

  const brands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand))),
    [products]
  );

  const activeCollection = useMemo(
    () => collections.find((c) => c.slug === category),
    [collections, category]
  );

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        category,
        brand,
        maxPrice,
        inStockOnly,
        onDiscountOnly,
        sort,
      }),
    [products, query, category, brand, maxPrice, inStockOnly, onDiscountOnly, sort]
  );

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || value === 'false') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const resetAll = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const pageTitle =
    mode === 'search'
      ? query
        ? `${locale === 'ar' ? 'نتائج البحث عن' : 'Search'}: "${query}"`
        : dict.nav.shop
      : activeCollection
        ? locale === 'ar'
          ? activeCollection.title.ar
          : activeCollection.title.en
        : dict.shop.title;

  const pageSubtitle = activeCollection
    ? locale === 'ar'
      ? activeCollection.description.ar
      : activeCollection.description.en
    : dict.shop.subtitle;

  const FilterControls = (
    <div className="space-y-6">
      {mode !== 'category' && (
        <div>
          <label
            htmlFor="filter-category"
            className="block text-[11px] uppercase tracking-[0.18em] text-[#77736D] mb-2"
          >
            {dict.shop.category}
          </label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) => updateParam('category', e.target.value)}
            className="w-full border border-[#E8E4DE] bg-[#FFFFFF] px-3 py-2.5 text-xs text-[#191919]"
          >
            <option value="all">{dict.shop.allCategories}</option>
            {collections.map((c) => (
              <option key={c.slug} value={c.slug}>
                {locale === 'ar' ? c.title.ar : c.title.en}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label
          htmlFor="filter-brand"
          className="block text-[11px] uppercase tracking-[0.18em] text-[#77736D] mb-2"
        >
          {dict.shop.brand}
        </label>
        <select
          id="filter-brand"
          value={brand}
          onChange={(e) => updateParam('brand', e.target.value)}
          className="w-full border border-[#E8E4DE] bg-[#FFFFFF] px-3 py-2.5 text-xs text-[#191919]"
        >
          <option value="all">{dict.shop.allBrands}</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#77736D] mb-2">
          <label htmlFor="filter-max-price">{dict.shop.priceRange}</label>
          <span className="tabular-nums text-[#191919] font-medium">{maxPrice}</span>
        </div>
        <input
          id="filter-max-price"
          type="range"
          min={500}
          max={8000}
          step={100}
          value={maxPrice}
          onChange={(e) => updateParam('maxPrice', e.target.value)}
          className="w-full accent-[#191919]"
        />
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#E8E4DE]">
        <label className="flex items-center gap-2.5 text-xs text-[#191919] cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : null)}
            className="h-4 w-4 accent-[#191919]"
          />
          <span>{dict.shop.inStockOnly}</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#191919] cursor-pointer">
          <input
            type="checkbox"
            checked={onDiscountOnly}
            onChange={(e) => updateParam('discount', e.target.checked ? 'true' : null)}
            className="h-4 w-4 accent-[#191919]"
          />
          <span>{dict.shop.onDiscountOnly}</span>
        </label>
      </div>

      <button
        type="button"
        onClick={resetAll}
        className="w-full border border-[#E8E4DE] bg-[#FFFFFF] py-2.5 text-xs uppercase tracking-[0.14em] text-[#191919] hover:border-[#191919]"
      >
        {dict.shop.resetFilters}
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-10 md:py-16">
      <header className="border-b border-[#E8E4DE] pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
            {dict.shop.resultsCount.replace('{n}', String(filteredProducts.length))}
          </p>
          <h1 className="mt-2 font-serif text-3xl md:text-5xl text-[#191919]">{pageTitle}</h1>
          <p className="mt-2 text-sm text-[#77736D] max-w-xl">{pageSubtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden inline-flex min-h-[44px] items-center gap-2 border border-[#191919] bg-[#FFFFFF] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[#191919]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.25} />
            <span>{dict.shop.filters}</span>
          </button>

          <label htmlFor="sort-select" className="sr-only">
            {dict.shop.sortBy}
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="min-h-[44px] border border-[#E8E4DE] bg-[#FFFFFF] px-4 py-2 text-xs uppercase tracking-[0.12em] text-[#191919]"
          >
            {(Object.keys(dict.shop.sortOptions) as SortOption[]).map((opt) => (
              <option key={opt} value={opt}>
                {dict.shop.sortOptions[opt]}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3 border border-[#E8E4DE] bg-[#FFFFFF] p-6 h-fit">
          <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-[#191919] pb-4 mb-5 border-b border-[#E8E4DE]">
            {dict.shop.filters}
          </h2>
          {FilterControls}
        </aside>

        <div className="lg:col-span-9">
          {loadingBootstrap ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="border border-[#E8E4DE] bg-[#FFFFFF]">
                  <div className="aspect-[3/4] skeleton-sand" />
                  <div className="p-4 space-y-2">
                    <div className="h-3 w-1/2 skeleton-sand" />
                    <div className="h-4 w-3/4 skeleton-sand" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-12 text-center">
              <p className="font-serif text-2xl text-[#191919]">{dict.shop.emptyTitle}</p>
              <p className="mt-2 text-sm text-[#77736D]">{dict.shop.emptyDesc}</p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-6 bg-[#191919] px-6 py-3 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
              >
                {dict.shop.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Thumb-Zone Bottom Sheet for Catalog Filters */}
      <BottomSheet
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title={dict.shop.filters}
        footer={
          <button
            type="button"
            onClick={() => setMobileFilterOpen(false)}
            className="w-full bg-[#191919] py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F0E8]"
          >
            {dict.shop.resultsCount.replace('{n}', String(filteredProducts.length))}
          </button>
        }
      >
        {FilterControls}
      </BottomSheet>
    </div>
  );
};
