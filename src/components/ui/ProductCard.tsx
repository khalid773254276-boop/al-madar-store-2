import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import {
  computeDiscountPercent,
  formatMoney,
  getLowestVariantPrice,
  productHasStock,
  type Product,
} from '../../lib/commerce';
import { HeartStrokeIcon } from '../brand/BrandLogo';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { locale, currency, isWishlisted, toggleWishlist, dict } = useStore();
  const [hovered, setHovered] = useState(false);

  const primaryImg = product.images[0];
  const secondaryImg = product.images[1] ?? product.images[0];
  const firstVariant = product.variants[0];
  const lowestPrice = getLowestVariantPrice(product);
  const discountPct = firstVariant
    ? computeDiscountPercent(firstVariant.priceSar, firstVariant.compareAtPriceSar)
    : null;
  const inStock = productHasStock(product);
  const saved = isWishlisted(product.handle);
  const colorOption = product.options.find((o) => o.name === 'Color');

  const title = locale === 'ar' ? product.title.ar : product.title.en;
  const category = locale === 'ar' ? product.categoryName.ar : product.categoryName.en;

  return (
    <article
      className="group relative flex flex-col border border-[#E8E4DE] bg-[#FFFFFF] transition-transform duration-200 hover:-translate-y-0.5"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F4F0E8]">
        <Link
          to={`/products/${product.handle}`}
          className="block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#191919]"
          aria-label={title}
        >
          {primaryImg ? (
            <>
              <img
                src={primaryImg.url}
                alt={locale === 'ar' ? primaryImg.altAr : primaryImg.altEn}
                referrerPolicy="no-referrer"
                loading="lazy"
                className={`h-full w-full object-cover transition-opacity duration-300 ${
                  hovered && secondaryImg !== primaryImg ? 'opacity-0' : 'opacity-100'
                }`}
              />
              {secondaryImg && secondaryImg !== primaryImg && (
                <img
                  src={secondaryImg.url}
                  alt={locale === 'ar' ? secondaryImg.altAr : secondaryImg.altEn}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                    hovered ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#E5DED2] text-xs uppercase tracking-[0.2em] text-[#77736D]">
              AL-MADAR
            </div>
          )}
        </Link>

        {/* One-tap wishlist button with 44px accessible touch hitbox */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.handle)}
          aria-label={saved ? `${dict.product.savedWishlist}: ${title}` : `${dict.product.saveWishlist}: ${title}`}
          aria-pressed={saved}
          className="absolute top-2 end-2 flex min-h-[44px] min-w-[44px] items-center justify-center bg-[#FFFFFF]/85 text-[#191919] backdrop-blur-sm transition-colors hover:bg-[#FFFFFF]"
        >
          <HeartStrokeIcon className="w-4 h-4" filled={saved} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          {/* Unboxed clean metadata line (Zero-Pill rule) */}
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-[#77736D]">
            <span className="truncate">{category}</span>
            {discountPct && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#191919] font-medium">
                  {dict.product.discountBadge.replace('{pct}', String(discountPct))}
                </span>
              </>
            )}
            {!inStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#77736D]">{dict.product.soldOut}</span>
              </>
            )}
          </div>

          <h3 className="mt-1.5 text-sm font-medium leading-snug text-[#191919]">
            <Link to={`/products/${product.handle}`} className="hover:underline underline-offset-4">
              {title}
            </Link>
          </h3>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-[#E8E4DE]">
          <div className="flex items-baseline gap-2 tabular-nums text-sm">
            <span className="font-medium text-[#191919]">
              {formatMoney(lowestPrice, currency, locale)}
            </span>
            {firstVariant?.compareAtPriceSar && firstVariant.compareAtPriceSar > lowestPrice && (
              <span className="text-xs text-[#77736D] line-through">
                {formatMoney(firstVariant.compareAtPriceSar, currency, locale)}
              </span>
            )}
          </div>

          {colorOption && colorOption.values.length > 0 && (
            <div className="flex items-center gap-1.5" aria-label={locale === 'ar' ? colorOption.nameAr : colorOption.name}>
              {colorOption.values.map((val) => (
                <span
                  key={val.value}
                  title={locale === 'ar' ? val.labelAr : val.labelEn}
                  className="h-2.5 w-2.5 rounded-full border border-[#E8E4DE]"
                  style={{ backgroundColor: val.swatchHex || '#B7A48A' }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
