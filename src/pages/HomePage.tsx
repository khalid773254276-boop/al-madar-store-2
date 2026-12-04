import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { DirectionalArrowIcon } from '../components/brand/BrandLogo';
import { ProductCard } from '../components/ui/ProductCard';

type CuratedTab = 'new' | 'best' | 'editors';

export const HomePage: React.FC = () => {
  const { locale, dict, editorial, collections, products, notify } = useStore();
  const [curatedTab, setCuratedTab] = useState<CuratedTab>('new');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  const curatedProducts = products
    .filter((p) => {
      if (curatedTab === 'new') return p.newArrival;
      if (curatedTab === 'best') return p.bestSeller;
      return p.editorsPick;
    })
    .slice(0, 3);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.includes('@')) {
      setNewsletterStatus('error');
      notify(dict.home.newsletterInvalid, 'error');
      return;
    }
    setNewsletterStatus('submitting');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      if (!res.ok) throw new Error('Invalid email');
      setNewsletterStatus('success');
      setNewsletterEmail('');
      notify(dict.home.newsletterSuccess);
    } catch {
      setNewsletterStatus('error');
      notify(dict.home.newsletterInvalid, 'error');
    }
  };

  return (
    <div className="bg-[#F4F0E8]">
      {/* 1. Architectural Split / Full-Bleed Editorial Hero */}
      <section className="border-b border-[#E8E4DE] bg-[#F4F0E8]">
        <div className="mx-auto max-w-[1440px] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between px-6 py-12 md:px-12 md:py-20 order-2 lg:order-1">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
                {locale === 'ar' ? editorial.heroEyebrow.ar : editorial.heroEyebrow.en}
              </p>
              <h1 className="mt-5 font-serif text-4xl sm:text-5xl xl:text-6xl font-normal leading-[1.08] text-[#191919] text-balance">
                {locale === 'ar' ? editorial.heroTitle.ar : editorial.heroTitle.en}
              </h1>
              <p className="mt-5 max-w-md text-sm sm:text-base leading-relaxed text-[#77736D]">
                {locale === 'ar' ? editorial.heroSubtitle.ar : editorial.heroSubtitle.en}
              </p>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                to="/shop"
                className="inline-flex items-center gap-3 bg-[#191919] px-7 py-4 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F0E8] hover:bg-[#191919]/90 transition-colors"
              >
                <span>{locale === 'ar' ? editorial.heroCta.ar : editorial.heroCta.en}</span>
                <DirectionalArrowIcon className="w-4 h-4" />
              </Link>
              <Link
                to="/categories"
                className="inline-flex items-center gap-2 border border-[#191919] px-6 py-4 text-xs font-medium uppercase tracking-[0.16em] text-[#191919] hover:bg-[#FFFFFF] transition-colors"
              >
                <span>{dict.nav.categories}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[340px] sm:min-h-[460px] lg:min-h-[600px] bg-[#E5DED2] order-1 lg:order-2 overflow-hidden">
            <img
              src={editorial.heroImage}
              alt={locale === 'ar' ? editorial.heroTitle.ar : editorial.heroTitle.en}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 2. Curated Products Showcase (New Arrivals · Most Acquired · Editor's Selection) */}
      <section className="mx-auto max-w-[1440px] px-6 md:px-10 py-16 md:py-24 border-b border-[#E8E4DE]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
              {locale === 'ar' ? 'انتقاء الدار' : 'Seasonal Monograph'}
            </p>
            <h2 className="mt-2 font-serif text-3xl md:text-4xl text-[#191919]">
              {curatedTab === 'new'
                ? dict.home.newArrivals
                : curatedTab === 'best'
                  ? dict.home.bestSellers
                  : dict.home.editorsSelection}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border border-[#E8E4DE] bg-[#FFFFFF] p-1">
              {(
                [
                  { id: 'new', label: dict.home.newArrivals },
                  { id: 'best', label: dict.home.bestSellers },
                  { id: 'editors', label: dict.home.editorsSelection },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCuratedTab(tab.id)}
                  className={`px-4 py-2 text-xs uppercase tracking-[0.14em] transition-colors whitespace-nowrap ${
                    curatedTab === tab.id
                      ? 'bg-[#191919] text-[#F4F0E8]'
                      : 'text-[#77736D] hover:text-[#191919]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-[#191919] hover:underline underline-offset-4 whitespace-nowrap"
            >
              <span>{dict.home.viewAll}</span>
              <DirectionalArrowIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {curatedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 3. Featured Collections Visual Index */}
      <section className="mx-auto max-w-[1440px] px-6 md:px-10 py-16 md:py-24 border-b border-[#E8E4DE]">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
              {locale === 'ar' ? 'فصول التصميم' : 'Disciplines'}
            </p>
            <h2 className="mt-2 font-serif text-3xl md:text-4xl text-[#191919]">
              {dict.home.featuredCollections}
            </h2>
          </div>
          <Link
            to="/categories"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#191919] hover:underline underline-offset-4"
          >
            <span>{dict.home.viewAll}</span>
            <DirectionalArrowIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {collections.map((col) => (
            <Link
              key={col.id}
              to={`/categories/${col.slug}`}
              className="group border border-[#E8E4DE] bg-[#FFFFFF] flex flex-col overflow-hidden"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#E5DED2]">
                <img
                  src={col.image}
                  alt={locale === 'ar' ? col.title.ar : col.title.en}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">
                    {locale === 'ar' ? col.editorialKicker.ar : col.editorialKicker.en}
                  </p>
                  <h3 className="mt-1.5 font-serif text-xl text-[#191919]">
                    {locale === 'ar' ? col.title.ar : col.title.en}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#77736D] line-clamp-2">
                    {locale === 'ar' ? col.description.ar : col.description.en}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E8E4DE] inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#191919]">
                  <span>{dict.home.discoverCategory}</span>
                  <DirectionalArrowIcon className="w-3.5 h-3.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Craftsmanship & Brand Storytelling */}
      <section className="mx-auto max-w-[1440px] px-6 md:px-10 py-16 md:py-24 border-b border-[#E8E4DE]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
          <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto overflow-hidden bg-[#E5DED2] border border-[#E8E4DE]">
            <img
              src={editorial.storyImage}
              alt={locale === 'ar' ? editorial.storyTitle.ar : editorial.storyTitle.en}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col justify-center py-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
              {locale === 'ar' ? editorial.storyEyebrow.ar : editorial.storyEyebrow.en}
            </p>
            <h2 className="mt-4 font-serif text-3xl md:text-4xl leading-tight text-[#191919] text-balance">
              {locale === 'ar' ? editorial.storyTitle.ar : editorial.storyTitle.en}
            </h2>
            <p className="mt-5 text-sm md:text-base leading-relaxed text-[#77736D] max-w-xl">
              {locale === 'ar' ? editorial.storyBody.ar : editorial.storyBody.en}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 border border-[#191919] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#191919] hover:bg-[#191919] hover:text-[#F4F0E8] transition-colors"
              >
                <span>{dict.footer.about}</span>
                <DirectionalArrowIcon className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/reviews"
                className="inline-flex items-center gap-2 px-4 py-3.5 text-xs uppercase tracking-[0.16em] text-[#77736D] hover:text-[#191919]"
              >
                <span>{dict.nav.reviews}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Promotional Editorial Banner & Private Salon Newsletter */}
      <section className="bg-[#FFFFFF] border-b border-[#E8E4DE]">
        <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="border border-[#E8E4DE] bg-[#F4F0E8] p-8 md:p-10">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#77736D]">
              {locale === 'ar' ? 'خدمة الإهداء الخاص' : 'Concierge Gifting'}
            </p>
            <h2 className="mt-3 font-serif text-2xl md:text-3xl text-[#191919]">
              {locale === 'ar' ? editorial.promoBannerTitle.ar : editorial.promoBannerTitle.en}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#77736D]">
              {locale === 'ar' ? editorial.promoBannerSubtitle.ar : editorial.promoBannerSubtitle.en}
            </p>
            <Link
              to="/shop?category=architectural-objects"
              className="mt-6 inline-flex items-center gap-2 bg-[#191919] px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-[#191919]/90"
            >
              <span>{locale === 'ar' ? editorial.promoBannerCta.ar : editorial.promoBannerCta.en}</span>
              <DirectionalArrowIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div>
            <h2 className="font-serif text-2xl md:text-3xl text-[#191919]">
              {dict.home.newsletterTitle}
            </h2>
            <p className="mt-2 text-sm text-[#77736D] max-w-md">{dict.home.newsletterDesc}</p>

            <form onSubmit={handleNewsletter} className="mt-6 flex flex-col sm:flex-row gap-3 max-w-lg">
              <label htmlFor="newsletter-email" className="sr-only">
                {dict.home.newsletterPlaceholder}
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={dict.home.newsletterPlaceholder}
                className="flex-1 border border-[#E8E4DE] bg-[#F4F0E8]/60 px-4 py-3.5 text-sm text-[#191919] placeholder:text-[#77736D] focus:border-[#191919] focus:outline-none"
              />
              <button
                type="submit"
                disabled={newsletterStatus === 'submitting'}
                className="bg-[#191919] px-7 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F0E8] hover:bg-[#191919]/90 disabled:opacity-50 whitespace-nowrap"
              >
                {dict.home.newsletterSubmit}
              </button>
            </form>

            {newsletterStatus === 'success' && (
              <p className="mt-3 text-xs text-[#191919]" role="status">
                {dict.home.newsletterSuccess}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
