import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, Globe, Home, Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { CurrencyCode } from '../../lib/commerce';
import { buildWhatsappConciergeUrl } from '../../lib/security-client';
import { openCheckoutOrExternal, triggerHaptic } from '../../lib/capacitor';
import {
  BagStrokeIcon,
  BrandLogo,
  BrandMonogram,
  HeartStrokeIcon,
  OrbitalSparkIcon,
  SearchStrokeIcon,
  UserStrokeIcon,
} from '../brand/BrandLogo';
import { CartDrawer } from '../overlays/CartDrawer';
import { CommandPalette } from '../overlays/CommandPalette';
import { MadarIntelligenceDrawer } from '../overlays/MadarIntelligenceDrawer';
import { OfflineIndicator, PWAInstallButton } from '../pwa/PWAInstallButton';

const CURRENCIES: CurrencyCode[] = ['SAR', 'AED', 'KWD', 'QAR', 'USD', 'EUR'];

export const StoreLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    locale,
    toggleLocale,
    currency,
    setCurrency,
    dict,
    editorial,
    cartTotals,
    wishlist,
    setCartOpen,
    setCommandOpen,
    setConciergeOpen,
    settings,
    toasts,
  } = useStore();
  const location = useLocation();
  const [announcementIdx, setAnnouncementIdx] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const messages = editorial.announcementMessages;

  useEffect(() => {
    if (messages.length <= 1) return;
    const timer = window.setInterval(() => {
      setAnnouncementIdx((prev) => (prev + 1) % messages.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  useEffect(() => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  const currentMsg = messages[announcementIdx % Math.max(1, messages.length)];
  const waUrl = buildWhatsappConciergeUrl(
    settings.whatsappConciergeNumber,
    locale === 'ar'
      ? 'مرحباً دار المدار، أرغب بالتواصل مع الكونسيرج.'
      : 'Hello AL-MADAR Flagship, I would like to connect with the concierge.'
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#191919]">
      {/* Non-sticky Minimalist Announcement Bar */}
      {currentMsg && (
        <div className="bg-[#191919] text-[#F4F0E8] px-4 py-2 text-center text-[11px] tracking-[0.12em]">
          <p className="truncate">{locale === 'ar' ? currentMsg.ar : currentMsg.en}</p>
        </div>
      )}

      {/* Sticky 3-Zone Architectural Header */}
      <header className="sticky top-0 z-40 border-b border-[#E8E4DE] bg-[#F4F0E8]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-[1440px] items-center justify-between gap-4 md:gap-8 px-4 md:px-10">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={dict.nav.menu}
              className="md:hidden flex min-h-[44px] min-w-[44px] -ms-2 items-center justify-center text-[#191919]"
            >
              <Menu className="w-4 h-4" strokeWidth={1.25} />
            </button>
            <Link to="/" aria-label="AL-MADAR Home" className="whitespace-nowrap shrink-0">
              <BrandLogo showArabic={locale === 'ar'} />
            </Link>
          </div>

          {/* Zone 2: Concise Single-Line Navigation */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 text-xs uppercase tracking-[0.16em] text-[#77736D]"
          >
            <Link
              to="/shop"
              className={`whitespace-nowrap shrink-0 hover:text-[#191919] transition-colors ${
                location.pathname.startsWith('/shop') ? 'text-[#191919] font-medium' : ''
              }`}
            >
              {dict.nav.shop}
            </Link>
            <Link
              to="/categories"
              className={`whitespace-nowrap shrink-0 hover:text-[#191919] transition-colors ${
                location.pathname.startsWith('/categories') ? 'text-[#191919] font-medium' : ''
              }`}
            >
              {dict.nav.categories}
            </Link>
            <Link
              to="/about"
              className={`whitespace-nowrap shrink-0 hover:text-[#191919] transition-colors ${
                location.pathname === '/about' ? 'text-[#191919] font-medium' : ''
              }`}
            >
              {dict.nav.about}
            </Link>
            <Link
              to="/track-order"
              className={`whitespace-nowrap shrink-0 hover:text-[#191919] transition-colors ${
                location.pathname === '/track-order' ? 'text-[#191919] font-medium' : ''
              }`}
            >
              {dict.nav.track}
            </Link>
            <Link
              to="/admin"
              className={`whitespace-nowrap shrink-0 hover:text-[#191919] transition-colors ${
                location.pathname.startsWith('/admin') ? 'text-[#191919] font-medium' : ''
              }`}
            >
              {dict.nav.admin}
            </Link>
          </nav>

          {/* Zone 3: Action Controls */}
          <div className="flex items-center gap-1 md:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search Command Palette"
              className="flex min-h-[44px] items-center gap-2 px-2.5 text-xs text-[#191919] hover:text-[#77736D] whitespace-nowrap shrink-0"
            >
              <SearchStrokeIcon className="w-4 h-4" />
              <span className="hidden xl:inline text-[11px] uppercase tracking-[0.14em] text-[#77736D]">
                {dict.nav.cmdHint}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              aria-label={locale === 'en' ? 'Switch to Arabic' : 'Switch to English'}
              className="hidden sm:flex min-h-[44px] items-center gap-1.5 px-2.5 text-xs font-medium text-[#191919] hover:text-[#77736D] whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#77736D]" strokeWidth={1.25} />
              <span>{locale === 'en' ? 'عربي' : 'EN'}</span>
            </button>

            <Link
              to="/wishlist"
              aria-label={dict.nav.wishlist}
              className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center relative text-[#191919] hover:text-[#77736D]"
            >
              <HeartStrokeIcon className="w-4 h-4" />
              {wishlist.length > 0 && (
                <span className="absolute top-2 end-1.5 text-[10px] font-medium tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/account"
              aria-label={dict.nav.account}
              className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center text-[#191919] hover:text-[#77736D]"
            >
              <UserStrokeIcon className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => setConciergeOpen(true)}
              aria-label={dict.concierge.title}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[#191919] hover:text-[#B7A48A]"
            >
              <OrbitalSparkIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`${dict.nav.bag} (${cartTotals.itemCount})`}
              className="flex min-h-[44px] items-center gap-1.5 bg-[#191919] px-3.5 py-2 text-xs font-medium uppercase tracking-[0.14em] text-[#F4F0E8] hover:bg-[#191919]/90 whitespace-nowrap shrink-0"
            >
              <BagStrokeIcon className="w-3.5 h-3.5" />
              <span className="tabular-nums">{cartTotals.itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#191919]/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-80 max-w-[85vw] bg-[#F4F0E8] border-e border-[#E8E4DE] flex flex-col justify-between p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#E8E4DE]">
                <BrandLogo />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={dict.common.close}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.25} />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-1">
                {[
                  { to: '/', label: dict.nav.home },
                  { to: '/shop', label: dict.nav.shop },
                  { to: '/categories', label: dict.nav.categories },
                  { to: '/reviews', label: dict.nav.reviews },
                  { to: '/about', label: dict.nav.about },
                  { to: '/track-order', label: dict.nav.track },
                  { to: '/account', label: dict.nav.account },
                  { to: '/admin', label: dict.nav.admin },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="py-3 border-b border-[#E8E4DE] text-sm uppercase tracking-[0.16em] text-[#191919]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className="space-y-3 pt-4">
              <button
                type="button"
                onClick={toggleLocale}
                className="w-full border border-[#191919] py-3 text-xs uppercase tracking-[0.16em]"
              >
                {locale === 'en' ? 'العربية (RTL)' : 'English (LTR)'}
              </button>
              <div className="flex flex-wrap gap-1.5">
                {CURRENCIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`px-2.5 py-1.5 text-[11px] border ${
                      currency === c
                        ? 'border-[#191919] bg-[#191919] text-[#F4F0E8]'
                        : 'border-[#E8E4DE] bg-[#FFFFFF]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      {/* Luxury Architectural Footer */}
      <footer className="border-t border-[#E8E4DE] bg-[#191919] text-[#F4F0E8] pb-20 md:pb-0">
        <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <BrandLogo inverted />
            <p className="text-xs leading-relaxed text-[#E5DED2]/80 max-w-xs">
              {dict.tagline}.{' '}
              {locale === 'ar'
                ? 'من الرياض إلى العالم — دار المدار للتصاميم المعمارية والمقتنيات الرفيعة.'
                : 'Riyadh · London · Dubai. Architectural objects, rare fragrances, and quiet tailoring.'}
            </p>
            <div className="pt-2">
              <PWAInstallButton />
            </div>
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#B7A48A] mb-4">
              {dict.footer.navigation}
            </h3>
            <ul className="space-y-2.5 text-xs text-[#E5DED2]">
              <li><Link to="/shop" className="hover:text-[#FFFFFF]">{dict.nav.shop}</Link></li>
              <li><Link to="/categories" className="hover:text-[#FFFFFF]">{dict.nav.categories}</Link></li>
              <li><Link to="/about" className="hover:text-[#FFFFFF]">{dict.footer.about}</Link></li>
              <li><Link to="/reviews" className="hover:text-[#FFFFFF]">{dict.nav.reviews}</Link></li>
              <li><Link to="/contact" className="hover:text-[#FFFFFF]">{dict.footer.contact}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#B7A48A] mb-4">
              {dict.footer.policies}
            </h3>
            <ul className="space-y-2.5 text-xs text-[#E5DED2]">
              <li><Link to="/track-order" className="hover:text-[#FFFFFF]">{dict.nav.track}</Link></li>
              <li><Link to="/faq" className="hover:text-[#FFFFFF]">{dict.footer.faq}</Link></li>
              <li><Link to="/policies/shipping" className="hover:text-[#FFFFFF]">{dict.footer.shippingPolicy}</Link></li>
              <li><Link to="/policies/returns" className="hover:text-[#FFFFFF]">{dict.footer.returnsPolicy}</Link></li>
              <li><Link to="/policies/privacy" className="hover:text-[#FFFFFF]">{dict.footer.privacyPolicy}</Link></li>
              <li><Link to="/policies/terms" className="hover:text-[#FFFFFF]">{dict.footer.termsPolicy}</Link></li>
            </ul>
          </div>

          <div className="space-y-4">
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#B7A48A]">
              {dict.footer.concierge}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`px-2.5 py-1 text-[11px] border transition-colors ${
                    currency === c
                      ? 'border-[#B7A48A] bg-[#B7A48A] text-[#191919] font-medium'
                      : 'border-[#E8E4DE]/25 text-[#E5DED2] hover:border-[#F4F0E8]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void openCheckoutOrExternal(waUrl)}
              className="w-full border border-[#E8E4DE]/30 px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-[#F4F0E8] hover:border-[#B7A48A] transition-colors"
            >
              {dict.footer.whatsappCta}
            </button>
          </div>
        </div>

        <div className="border-t border-[#E8E4DE]/15 px-6 md:px-10 py-5 mx-auto max-w-[1440px] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#E5DED2]/70">
          <div className="flex items-center gap-3">
            <BrandMonogram className="w-5 h-5" inverted />
            <span>{dict.footer.rights}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/account" className="hover:text-[#FFFFFF]">{dict.nav.account}</Link>
            <span aria-hidden="true">·</span>
            <Link to="/admin" className="hover:text-[#FFFFFF]">{dict.nav.admin}</Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (compact <= 56px, safe-area aware) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 start-0 end-0 z-40 border-t border-[#E8E4DE] bg-[#F4F0E8]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          <Link
            to="/"
            onClick={() => void triggerHaptic('selection')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#191919]"
          >
            <Home className="w-4 h-4" strokeWidth={1.25} />
            <span>{dict.nav.home}</span>
          </Link>
          <Link
            to="/shop"
            onClick={() => void triggerHaptic('selection')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#191919]"
          >
            <Compass className="w-4 h-4" strokeWidth={1.25} />
            <span>{dict.nav.shop}</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              void triggerHaptic('selection');
              setCommandOpen(true);
            }}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#191919]"
          >
            <SearchStrokeIcon className="w-4 h-4" />
            <span>{locale === 'ar' ? 'بحث' : 'Search'}</span>
          </button>
          <Link
            to="/wishlist"
            onClick={() => void triggerHaptic('selection')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#191919] relative"
          >
            <HeartStrokeIcon className="w-4 h-4" />
            <span>{dict.nav.wishlist}</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              void triggerHaptic('selection');
              setCartOpen(true);
            }}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#191919] relative"
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.25} />
            <span>
              {dict.nav.bag} ({cartTotals.itemCount})
            </span>
          </button>
        </div>
      </nav>

      {/* Global Overlays */}
      <CartDrawer />
      <CommandPalette />
      <MadarIntelligenceDrawer />
      <OfflineIndicator />

      {/* Subtle Non-Intrusive Toast Stack */}
      <div className="fixed bottom-20 md:bottom-6 start-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`px-4 py-2.5 text-xs tracking-wide border shadow-sm ${
              t.tone === 'error'
                ? 'bg-[#191919] text-[#F4F0E8] border-[#B7A48A]'
                : 'bg-[#FFFFFF] text-[#191919] border-[#E8E4DE]'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};
