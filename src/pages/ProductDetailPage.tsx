import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown, Maximize2, MessageCircle, Minus, Plus, Ruler, Star, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  computeDiscountPercent,
  findMatchingVariant,
  formatMoney,
  isOptionValueAvailable,
} from '../lib/commerce';
import { buildWhatsappConciergeUrl } from '../lib/security-client';
import { openCheckoutOrExternal } from '../lib/capacitor';
import { HeartStrokeIcon } from '../components/brand/BrandLogo';
import { ProductCard } from '../components/ui/ProductCard';
import { BottomSheet } from '../components/ui/BottomSheet';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const {
    products,
    reviews,
    locale,
    currency,
    dict,
    settings,
    addToCart,
    isWishlisted,
    toggleWishlist,
    recentlyViewed,
    recordRecentlyViewed,
    refreshBootstrap,
    notify,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.handle === slug),
    [products, slug]
  );

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string>('description');
  const [showStickyBar, setShowStickyBar] = useState(false);

  // Review form state
  const [reviewName, setReviewName] = useState('');
  const [reviewEmail, setReviewEmail] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const mainCtaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!product) return;
    recordRecentlyViewed(product.handle);
    setActiveImageIdx(0);
    setQuantity(1);
    const initial: Record<string, string> = {};
    const firstAvailable =
      product.variants.find((v) => v.availableForSale && v.inventoryQuantity > 0) ??
      product.variants[0];
    if (firstAvailable) {
      Object.assign(initial, firstAvailable.selectedOptions);
    }
    setSelectedOptions(initial);
  }, [product, recordRecentlyViewed]);

  // Observe main Add to Bag CTA for mobile sticky bar
  useEffect(() => {
    const el = mainCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [product]);

  // Inject Product JSON-LD structured data
  useEffect(() => {
    if (!product) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title.en,
      description: product.description.en,
      brand: { '@type': 'Brand', name: product.brand },
      sku: product.variants[0]?.sku,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'SAR',
        price: product.variants[0]?.priceSar,
        availability: product.variants.some((v) => v.availableForSale)
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      },
    });
    document.head.appendChild(script);
    return () => {
      document.head.removeChild(script);
    };
  }, [product]);

  if (!product) {
    return (
      <div className="mx-auto max-w-[1440px] px-6 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#191919]">{dict.common.notFoundTitle}</h1>
        <Link
          to="/shop"
          className="mt-6 inline-block bg-[#191919] px-6 py-3 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
        >
          {dict.cart.exploreShop}
        </Link>
      </div>
    );
  }

  const activeVariant = findMatchingVariant(product, selectedOptions) ?? product.variants[0];
  const discountPct = activeVariant
    ? computeDiscountPercent(activeVariant.priceSar, activeVariant.compareAtPriceSar)
    : null;
  const isAvailable =
    Boolean(activeVariant?.availableForSale) && (activeVariant?.inventoryQuantity ?? 0) > 0;
  const saved = isWishlisted(product.handle);

  const productReviews = reviews.filter((r) => r.productHandle === product.handle);
  const relatedProducts = products
    .filter((p) => p.handle !== product.handle && p.categorySlug === product.categorySlug)
    .slice(0, 3);
  const recentProducts = recentlyViewed
    .filter((h) => h !== product.handle)
    .map((h) => products.find((p) => p.handle === h))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 3);

  const waConciergeUrl = buildWhatsappConciergeUrl(
    settings.whatsappConciergeNumber,
    locale === 'ar'
      ? `مرحباً دار المدار، أستفسر عن ${product.title.ar} (${activeVariant?.titleAr || ''}) - SKU: ${activeVariant?.sku}`
      : `Hello AL-MADAR Concierge, I am inquiring about ${product.title.en} (${activeVariant?.titleEn || ''}) — SKU: ${activeVariant?.sku}.`
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productHandle: product.handle,
          authorName: reviewName,
          authorEmail: reviewEmail,
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || 'Could not submit review', 'error');
      } else {
        notify(
          locale === 'ar'
            ? 'شكراً لك، تم إرسال تقييمك للمراجعة والنشر.'
            : 'Thank you. Your impression has been submitted for concierge review.'
        );
        setReviewName('');
        setReviewEmail('');
        setReviewTitle('');
        setReviewComment('');
        await refreshBootstrap();
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const title = locale === 'ar' ? product.title.ar : product.title.en;
  const subtitle = locale === 'ar' ? product.subtitle.ar : product.subtitle.en;
  const description = locale === 'ar' ? product.description.ar : product.description.en;

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-8 md:py-14">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-xs text-[#77736D]">
        <Link to="/" className="hover:text-[#191919]">{dict.nav.home}</Link>
        <span>/</span>
        <Link to={`/categories/${product.categorySlug}`} className="hover:text-[#191919]">
          {locale === 'ar' ? product.categoryName.ar : product.categoryName.en}
        </Link>
        <span>/</span>
        <span className="text-[#191919] truncate">{title}</span>
      </nav>

      {/* Main Contiguous Gallery + Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse md:flex-row gap-4">
          {product.images.length > 1 && (
            <div className="flex md:flex-col gap-3 overflow-x-auto md:w-20 shrink-0">
              {product.images.map((img, i) => (
                <button
                  key={img.url + i}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  aria-label={`View image ${i + 1}`}
                  className={`aspect-[3/4] w-16 md:w-full shrink-0 border overflow-hidden bg-[#FFFFFF] ${
                    activeImageIdx === i ? 'border-[#191919]' : 'border-[#E8E4DE] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={locale === 'ar' ? img.altAr : img.altEn}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="relative flex-1 aspect-[3/4] bg-[#FFFFFF] border border-[#E8E4DE] overflow-hidden group">
            <img
              src={product.images[activeImageIdx]?.url || product.images[0]?.url}
              alt={title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Open full-screen view"
              className="absolute bottom-3 end-3 flex min-h-[44px] min-w-[44px] items-center justify-center bg-[#FFFFFF]/90 border border-[#E8E4DE] text-[#191919]"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.25} />
            </button>
          </div>
        </div>

        {/* Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 h-fit space-y-6">
          <div className="border-b border-[#E8E4DE] pb-6">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#77736D]">
              {product.brand} · {activeVariant?.sku}
            </p>
            <h1 className="mt-2 font-serif text-3xl md:text-4xl leading-tight text-[#191919]">
              {title}
            </h1>
            <p className="mt-2 text-sm text-[#77736D]">{subtitle}</p>

            <div className="mt-5 flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-medium text-[#191919]">
                {formatMoney(activeVariant?.priceSar ?? 0, currency, locale)}
              </span>
              {activeVariant?.compareAtPriceSar &&
                activeVariant.compareAtPriceSar > activeVariant.priceSar && (
                  <>
                    <span className="text-sm text-[#77736D] line-through">
                      {formatMoney(activeVariant.compareAtPriceSar, currency, locale)}
                    </span>
                    {discountPct && (
                      <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#191919]">
                        {dict.product.discountBadge.replace('{pct}', String(discountPct))}
                      </span>
                    )}
                  </>
                )}
            </div>
          </div>

          {/* Dynamic Options (render ONLY options defined on this product) */}
          {product.options.length > 0 && (
            <div className="space-y-5">
              {product.options.map((opt) => (
                <div key={opt.name}>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs uppercase tracking-[0.16em] text-[#77736D]">
                      {locale === 'ar' ? opt.nameAr : opt.name}:{' '}
                      <strong className="text-[#191919] font-medium">
                        {(() => {
                          const found = opt.values.find((v) => v.value === selectedOptions[opt.name]);
                          return found
                            ? locale === 'ar'
                              ? found.labelAr
                              : found.labelEn
                            : selectedOptions[opt.name];
                        })()}
                      </strong>
                    </span>
                    {opt.name === 'Size' && (
                      <button
                        type="button"
                        onClick={() => setSizeGuideOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs underline underline-offset-4 text-[#77736D] hover:text-[#191919]"
                      >
                        <Ruler className="w-3.5 h-3.5" strokeWidth={1.25} />
                        <span>{dict.product.sizeGuide}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {opt.values.map((val) => {
                      const active = selectedOptions[opt.name] === val.value;
                      const available = isOptionValueAvailable(
                        product,
                        opt.name,
                        val.value,
                        selectedOptions
                      );
                      return (
                        <button
                          key={val.value}
                          type="button"
                          onClick={() =>
                            setSelectedOptions((prev) => ({ ...prev, [opt.name]: val.value }))
                          }
                          className={`min-h-[44px] px-4 py-2 text-xs border inline-flex items-center gap-2 transition-colors ${
                            active
                              ? 'border-[#191919] bg-[#191919] text-[#F4F0E8]'
                              : available
                                ? 'border-[#E8E4DE] bg-[#FFFFFF] text-[#191919] hover:border-[#191919]'
                                : 'border-[#E8E4DE] bg-[#F4F0E8] text-[#77736D] line-through opacity-60'
                          }`}
                        >
                          {val.swatchHex && (
                            <span
                              className="h-3 w-3 rounded-full border border-[#E8E4DE]"
                              style={{ backgroundColor: val.swatchHex }}
                            />
                          )}
                          <span>{locale === 'ar' ? val.labelAr : val.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Live Stock Status */}
          <p className="text-xs tracking-[0.08em] text-[#77736D]">
            {!isAvailable
              ? dict.product.soldOut
              : activeVariant.inventoryQuantity <= 3
                ? dict.product.lowStock.replace('{n}', String(activeVariant.inventoryQuantity))
                : dict.product.inStock}
          </p>

          {/* Quantity & Primary Purchase CTA */}
          <div className="space-y-3">
            <div className="flex items-stretch gap-3">
              <div className="inline-flex items-center border border-[#E8E4DE] bg-[#FFFFFF]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex min-h-[48px] w-11 items-center justify-center text-[#191919] hover:bg-[#F4F0E8]"
                >
                  <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(activeVariant?.inventoryQuantity || 1, q + 1)
                    )
                  }
                  aria-label="Increase quantity"
                  className="flex min-h-[48px] w-11 items-center justify-center text-[#191919] hover:bg-[#F4F0E8]"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>

              <button
                ref={mainCtaRef}
                type="button"
                disabled={!isAvailable}
                onClick={() => activeVariant && addToCart(product, activeVariant, quantity)}
                className="flex-1 min-h-[48px] bg-[#191919] px-6 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F0E8] hover:bg-[#191919]/90 disabled:opacity-40 transition-colors"
              >
                {isAvailable ? dict.product.addToCart : dict.product.soldOut}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.handle)}
                aria-label={saved ? dict.product.savedWishlist : dict.product.saveWishlist}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center border border-[#E8E4DE] bg-[#FFFFFF] text-[#191919] hover:border-[#191919]"
              >
                <HeartStrokeIcon className="w-4 h-4" filled={saved} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void openCheckoutOrExternal(waConciergeUrl)}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 border border-[#E8E4DE] bg-[#FFFFFF] px-4 py-2.5 text-xs uppercase tracking-[0.14em] text-[#191919] hover:border-[#191919] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#B7A48A]" strokeWidth={1.5} />
              <span>{dict.product.askConcierge}</span>
            </button>
          </div>

          {/* Expandable Architectural Accordions */}
          <div className="divide-y divide-[#E8E4DE] border-y border-[#E8E4DE]">
            {[
              { id: 'description', label: dict.product.description, body: <p className="text-sm leading-relaxed text-[#77736D]">{description}</p> },
              {
                id: 'specs',
                label: dict.product.specs,
                body: (
                  <dl className="space-y-2 text-xs">
                    {product.specs.map((sp) => (
                      <div key={sp.labelEn} className="flex justify-between gap-4 py-1 border-b border-[#E8E4DE]/60">
                        <dt className="text-[#77736D]">{locale === 'ar' ? sp.labelAr : sp.labelEn}</dt>
                        <dd className="text-[#191919] font-medium text-end">
                          {locale === 'ar' ? sp.valueAr : sp.valueEn}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ),
              },
              { id: 'shipping', label: dict.product.shipping, body: <p className="text-sm leading-relaxed text-[#77736D]">{dict.product.shippingText}</p> },
              { id: 'returns', label: dict.product.returns, body: <p className="text-sm leading-relaxed text-[#77736D]">{dict.product.returnsText}</p> },
            ].map((acc) => (
              <div key={acc.id}>
                <button
                  type="button"
                  aria-expanded={openAccordion === acc.id}
                  onClick={() => setOpenAccordion((prev) => (prev === acc.id ? '' : acc.id))}
                  className="w-full flex items-center justify-between py-4 text-xs font-medium uppercase tracking-[0.16em] text-[#191919]"
                >
                  <span>{acc.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      openAccordion === acc.id ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.25}
                  />
                </button>
                {openAccordion === acc.id && <div className="pb-5">{acc.body}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews */}
      <section className="mt-20 pt-14 border-t border-[#E8E4DE]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-serif text-3xl text-[#191919]">{dict.product.reviewsTitle}</h2>
            {productReviews.length === 0 ? (
              <p className="text-sm text-[#77736D]">
                {locale === 'ar'
                  ? 'لا توجد انطباعات منشورة لهذه القطعة بعد.'
                  : 'No published impressions yet for this piece.'}
              </p>
            ) : (
              <div className="space-y-4">
                {productReviews.map((rev) => (
                  <article key={rev.id} className="border border-[#E8E4DE] bg-[#FFFFFF] p-6">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-1 text-[#191919]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-[#191919]" strokeWidth={1.25} />
                        ))}
                      </div>
                      {rev.verifiedPurchase && (
                        <span className="text-[11px] uppercase tracking-[0.14em] text-[#77736D]">
                          {dict.product.verifiedBuyer}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-sm font-medium text-[#191919]">{rev.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#77736D]">{rev.comment}</p>
                    <p className="mt-3 text-xs text-[#77736D]">
                      {rev.authorName} · {new Date(rev.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 border border-[#E8E4DE] bg-[#FFFFFF] p-6 h-fit">
            <h3 className="text-xs font-medium uppercase tracking-[0.18em] text-[#191919]">
              {locale === 'ar' ? 'إضافة انطباع مقتني' : 'Submit an Impression'}
            </h3>
            <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={reviewName}
                onChange={(e) => setReviewName(e.target.value)}
                placeholder={dict.account.fullName}
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-xs"
              />
              <input
                type="email"
                required
                value={reviewEmail}
                onChange={(e) => setReviewEmail(e.target.value)}
                placeholder={dict.account.email}
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-xs"
              />
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                aria-label="Rating"
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-xs bg-[#FFFFFF]"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder={locale === 'ar' ? 'عنوان مختصر' : 'Headline'}
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-xs"
              />
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={locale === 'ar' ? 'صف تجربتك مع الخامة والتفاصيل…' : 'Describe craftsmanship and fit…'}
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full bg-[#191919] py-3 text-xs uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-[#191919]/90"
              >
                {locale === 'ar' ? 'إرسال للمراجعة' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Related & Recently Viewed */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#E8E4DE]">
          <h2 className="font-serif text-3xl text-[#191919] mb-8">{dict.product.related}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {recentProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E8E4DE]">
          <h2 className="font-serif text-2xl text-[#191919] mb-6">{dict.product.recentlyViewed}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Purchase Bar (compact) */}
      {showStickyBar && (
        <div className="md:hidden fixed bottom-14 start-0 end-0 z-30 border-t border-[#E8E4DE] bg-[#FFFFFF]/95 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[#191919]">{title}</p>
            <p className="text-xs tabular-nums text-[#77736D]">
              {formatMoney(activeVariant?.priceSar ?? 0, currency, locale)}
            </p>
          </div>
          <button
            type="button"
            disabled={!isAvailable}
            onClick={() => activeVariant && addToCart(product, activeVariant, quantity)}
            className="shrink-0 bg-[#191919] px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#F4F0E8] disabled:opacity-40"
          >
            {isAvailable ? dict.product.addToCart : dict.product.soldOut}
          </button>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#191919]/90 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label={dict.common.close}
            className="absolute top-5 end-5 flex h-11 w-11 items-center justify-center bg-[#FFFFFF] text-[#191919]"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={product.images[activeImageIdx]?.url || product.images[0]?.url}
            alt={title}
            className="max-h-[88vh] max-w-full object-contain"
          />
        </div>
      )}

      {/* Size Guide Bottom Sheet */}
      <BottomSheet
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        title={dict.product.sizeGuide}
      >
        <div className="space-y-4 text-xs text-[#191919]">
          <p className="text-[#77736D]">
            {locale === 'ar'
              ? 'تتميز قصّات المدار بانسيابية معمارية مريحة فوق القطع الصوفية الخفيفة.'
              : 'AL-MADAR tailored silhouettes are cut with an architectural drape designed to layer comfortably over fine knitwear.'}
          </p>
          <table className="w-full border border-[#E8E4DE] bg-[#FFFFFF] text-start tabular-nums">
            <thead>
              <tr className="border-b border-[#E8E4DE] bg-[#F4F0E8]">
                <th className="p-3 font-medium">Size</th>
                <th className="p-3 font-medium">Chest (cm)</th>
                <th className="p-3 font-medium">Length (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E4DE]">
              <tr><td className="p-3">S</td><td className="p-3">104</td><td className="p-3">114</td></tr>
              <tr><td className="p-3">M</td><td className="p-3">110</td><td className="p-3">117</td></tr>
              <tr><td className="p-3">L</td><td className="p-3">116</td><td className="p-3">120</td></tr>
            </tbody>
          </table>
        </div>
      </BottomSheet>
    </div>
  );
};
