import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, EyeOff, ExternalLink, Info, KeyRound, Lock, Shield, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_ORDERS, DEFAULT_REVIEWS, DEFAULT_STAFF } from '../lib/catalog-data';
import {
  computeShopifyReadiness,
  formatMoney,
  type AdminRole,
  type AuditLogEntry,
  type Collection,
  type EditorialMetaobject,
  type OrderRecord,
  type Product,
  type ReviewItem,
  type ShopifyReadiness,
  type StaffMember,
  type StoreSettings,
  VALID_DISCOUNT_CODES,
} from '../lib/commerce';
import {
  claimOfflineAdminPasscode,
  clearStoredShopifyCredentials,
  getStoredPreviewOrders,
  getStoredShopifyCredentials,
  hasOfflineAdminCredential,
  saveStoredEditorialOverrides,
  saveStoredSettingsOverrides,
  saveStoredShopifyCredentials,
  verifyOfflineAdminPasscode,
} from '../lib/preferences';
import { testClientShopifyStorefront } from '../lib/shopify-client';

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'discounts'
  | 'reviews'
  | 'shipping'
  | 'payments'
  | 'editorial'
  | 'banners'
  | 'analytics'
  | 'reports'
  | 'staff'
  | 'settings'
  | 'audit';

const SECTIONS: Array<{ id: AdminSection; label: string }> = [
  { id: 'overview', label: '01. Overview' },
  { id: 'products', label: '02. Products' },
  { id: 'categories', label: '03. Categories' },
  { id: 'inventory', label: '04. Inventory' },
  { id: 'orders', label: '05. Orders' },
  { id: 'customers', label: '06. Customers' },
  { id: 'discounts', label: '07. Discounts' },
  { id: 'reviews', label: '08. Reviews Moderation' },
  { id: 'shipping', label: '09. Shipping Config' },
  { id: 'payments', label: '10. Payment Status' },
  { id: 'editorial', label: '11. Homepage Editorial' },
  { id: 'banners', label: '12. Banners & Announcements' },
  { id: 'analytics', label: '13. Analytics' },
  { id: 'reports', label: '14. Reports & Exports' },
  { id: 'staff', label: '15. Staff & RBAC' },
  { id: 'settings', label: '16. Store Settings' },
  { id: 'audit', label: '17. Audit Logs' },
];

interface CockpitPayload {
  actor: { email: string; name: string; role: AdminRole };
  catalogSource: 'shopify' | 'catalog-fallback';
  shopifyReadiness: ShopifyReadiness;
  shopifyAdminHealth: { mode: 'shopify-admin' | 'preview'; shopName?: string; currencyCode?: string };
  products: Product[];
  collections: Collection[];
  orders: OrderRecord[];
  reviews: ReviewItem[];
  staff: StaffMember[];
  auditLogs: AuditLogEntry[];
  editorial: EditorialMetaobject;
  settings: StoreSettings;
}

export const AdminCockpitPage: React.FC = () => {
  const {
    locale,
    currency,
    notify,
    refreshBootstrap,
    products: liveProducts,
    collections: liveCollections,
    editorial: liveEditorial,
    settings: liveSettings,
    catalogSource: liveCatalogSource,
    activeStoreDomain,
  } = useStore();
  // Token strictly held in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    needsSetup: boolean;
    envConfigured: boolean;
    offlineMode?: boolean;
    shopifyReadiness?: ShopifyReadiness;
  } | null>(null);
  const [loginEmail, setLoginEmail] = useState('khalid773254276@gmail.com');
  const [loginPass, setLoginPass] = useState('');
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [cockpitSearch, setCockpitSearch] = useState('');
  const [data, setData] = useState<CockpitPayload | null>(null);
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [copilotReply, setCopilotReply] = useState<string | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  // Editable editorial state
  const [heroTitleEn, setHeroTitleEn] = useState('');
  const [heroTitleAr, setHeroTitleAr] = useState('');
  const [announcementEn, setAnnouncementEn] = useState('');
  const [announcementAr, setAnnouncementAr] = useState('');
  const [freeShipThreshold, setFreeShipThreshold] = useState(1000);

  // In-App Shopify API Connection state (Capacitor Preferences + localStorage fallback)
  const [apiDomain, setApiDomain] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [showApiToken, setShowApiToken] = useState(false);
  const [apiConnecting, setApiConnecting] = useState(false);
  const [apiConnectedShopName, setApiConnectedShopName] = useState<string | null>(null);

  useEffect(() => {
    void getStoredShopifyCredentials().then((creds) => {
      if (creds) {
        setApiDomain(creds.storeDomain);
        setApiToken(creds.storefrontAccessToken);
      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const storedCreds = await getStoredShopifyCredentials();
      try {
        const res = await fetch('/api/admin/auth/status');
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const s = (await res.json()) as {
            needsSetup: boolean;
            envConfigured: boolean;
            shopifyReadiness?: ShopifyReadiness;
          };
          if (active) {
            if (storedCreds && s.shopifyReadiness) {
              s.shopifyReadiness = {
                ...s.shopifyReadiness,
                previewMode: false,
                storefrontReady: true,
              };
            }
            setAuthStatus(s);
          }
          return;
        }
      } catch {
        // Standalone offline APK environment
      }
      const claimed = await hasOfflineAdminCredential();
      const readiness = computeShopifyReadiness({
        shopifyDomainConfigured: Boolean(storedCreds),
        shopifyStorefrontConfigured: Boolean(storedCreds),
        shopifyAdminConfigured: false,
      });
      if (active) {
        setAuthStatus({
          needsSetup: !claimed,
          envConfigured: false,
          offlineMode: true,
          shopifyReadiness: readiness,
        });
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadCockpit = useCallback(
    async (token: string) => {
      const storedCreds = await getStoredShopifyCredentials();
      const storedOrders = await getStoredPreviewOrders();

      try {
        if (!token.startsWith('offline-')) {
          const res = await fetch('/api/admin/cockpit', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const contentType = res.headers.get('content-type') || '';
          if (res.status === 401) {
            setAdminToken(null);
            return;
          }
          if (res.ok && contentType.includes('application/json')) {
            const payload = (await res.json()) as CockpitPayload;
            const effectivePreview =
              !storedCreds && (payload.catalogSource !== 'shopify' || payload.shopifyReadiness?.previewMode);
            setData({
              ...payload,
              catalogSource: storedCreds ? 'shopify' : payload.catalogSource,
              products: storedCreds ? liveProducts : payload.products,
              collections: storedCreds ? liveCollections : payload.collections,
              orders: [...storedOrders, ...payload.orders],
              shopifyReadiness: {
                ...payload.shopifyReadiness,
                previewMode: Boolean(effectivePreview),
                storefrontReady: Boolean(storedCreds) || payload.shopifyReadiness.storefrontReady,
              },
            });
            setHeroTitleEn(payload.editorial.heroTitle.en);
            setHeroTitleAr(payload.editorial.heroTitle.ar);
            setAnnouncementEn(payload.editorial.announcementMessages[0]?.en || '');
            setAnnouncementAr(payload.editorial.announcementMessages[0]?.ar || '');
            setFreeShipThreshold(payload.settings.freeShippingThresholdSar);
            return;
          }
        }
      } catch {
        // Fallback cleanly to bundled offline cockpit data inside standalone APK
      }

      const offlineReadiness = computeShopifyReadiness({
        shopifyDomainConfigured: Boolean(storedCreds || activeStoreDomain),
        shopifyStorefrontConfigured: Boolean(storedCreds || activeStoreDomain),
        shopifyAdminConfigured: false,
      });
      const fallbackPayload: CockpitPayload = {
        actor: {
          email: loginEmail.trim().toLowerCase() || 'khalid773254276@gmail.com',
          name: 'AL-MADAR Executive',
          role: 'SUPER_ADMIN',
        },
        catalogSource: storedCreds || liveCatalogSource === 'shopify' ? 'shopify' : 'catalog-fallback',
        shopifyReadiness: offlineReadiness,
        shopifyAdminHealth: { mode: 'preview' },
        products: liveProducts,
        collections: liveCollections,
        orders: [...storedOrders, ...DEFAULT_ORDERS],
        reviews: DEFAULT_REVIEWS,
        staff: DEFAULT_STAFF,
        auditLogs: [
          {
            id: 'audit-offline-1',
            actorEmail: loginEmail.trim().toLowerCase() || 'khalid773254276@gmail.com',
            actorRole: 'SUPER_ADMIN',
            action: 'OFFLINE_COCKPIT_READY',
            target: 'AL-MADAR Standalone APK',
            details: storedCreds
              ? `Connected live to Storefront ${storedCreds.storeDomain}`
              : 'Running in Luxury Editorial Preview Mode.',
            createdAt: new Date().toISOString(),
          },
        ],
        editorial: liveEditorial,
        settings: liveSettings,
      };
      setData(fallbackPayload);
      setHeroTitleEn(liveEditorial.heroTitle.en);
      setHeroTitleAr(liveEditorial.heroTitle.ar);
      setAnnouncementEn(liveEditorial.announcementMessages[0]?.en || '');
      setAnnouncementAr(liveEditorial.announcementMessages[0]?.ar || '');
      setFreeShipThreshold(liveSettings.freeShippingThresholdSar);
    },
    [activeStoreDomain, liveCatalogSource, liveCollections, liveEditorial, liveProducts, liveSettings, loginEmail]
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authStatus?.offlineMode) {
      try {
        const endpoint = authStatus?.needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail, passcode: loginPass }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const out = (await res.json()) as { token?: string; error?: string };
          if (!res.ok || !out.token) {
            notify(out.error || 'Authentication failed.', 'error');
            return;
          }
          setAdminToken(out.token);
          setLoginPass('');
          await loadCockpit(out.token);
          return;
        }
      } catch {
        // Standalone APK fallback below
      }
    }

    try {
      if (authStatus?.needsSetup) {
        await claimOfflineAdminPasscode(loginEmail, loginPass);
      } else {
        const verified = await verifyOfflineAdminPasscode(loginEmail, loginPass);
        if (!verified) {
          notify('Invalid offline administrative passcode.', 'error');
          return;
        }
      }
      const offlineTok = `offline-${Date.now()}`;
      setAdminToken(offlineTok);
      setLoginPass('');
      await loadCockpit(offlineTok);
    } catch (err) {
      notify((err as Error).message || 'Authentication failed.', 'error');
    }
  };

  const runCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !copilotPrompt.trim()) return;
    setCopilotLoading(true);
    try {
      const res = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ prompt: copilotPrompt, locale }),
      });
      const out = (await res.json()) as { reply?: string; error?: string };
      setCopilotReply(out.reply || out.error || 'Unable to reach Madar Intelligence Copilot.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const exportOrdersCsv = () => {
    if (!data) return;
    const rows = [
      ['OrderNumber', 'Customer', 'Email', 'Status', 'TotalSAR', 'Date'].join(','),
      ...data.orders.map((o) =>
        [o.orderNumber, `"${o.customerName}"`, o.customerEmail, o.status, o.totalSar, o.createdAt].join(',')
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `al-madar-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Protected Auth Gate
  if (!adminToken || !data) {
    return (
      <div className="mx-auto max-w-md px-6 py-16">
        <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-[#191919]">
            <Lock className="w-5 h-5 text-[#B7A48A]" strokeWidth={1.5} />
            <h1 className="font-serif text-3xl">AL-MADAR Command Cockpit</h1>
          </div>
          <p className="text-xs leading-relaxed text-[#77736D]">
            {authStatus?.needsSetup
              ? 'First-run setup: claim your Super Admin passcode (minimum 8 characters). This locks automatically once set or when ADMIN_PASSCODE is configured in Secrets.'
              : 'Sign in with your server-verified administrative passcode to access operations, RBAC, and Madar Intelligence Copilot.'}
          </p>
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label htmlFor="adm-email" className="block text-[11px] uppercase tracking-[0.14em] text-[#77736D] mb-1">
                Staff Email
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-pass" className="block text-[11px] uppercase tracking-[0.14em] text-[#77736D] mb-1">
                {authStatus?.needsSetup ? 'Create Passcode (8+ chars)' : 'Passcode'}
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={authStatus?.needsSetup ? 8 : 1}
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                className="w-full border border-[#E8E4DE] px-3 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#191919] py-3.5 text-xs uppercase tracking-[0.18em] text-[#F4F0E8]"
            >
              {authStatus?.needsSetup ? 'Claim Super Admin & Enter' : 'Enter Command Cockpit'}
            </button>
          </form>
          {authStatus?.shopifyReadiness?.previewMode && (
            <div className="border-t border-[#E8E4DE] pt-4 text-xs text-[#77736D] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#B7A48A] shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>
                {locale === 'ar'
                  ? 'يعمل المتجر حالياً في وضع المعاينة التحريرية ببيانات منسقة إلى حين ربط مفاتيح Shopify.'
                  : 'Running in Editorial Preview Mode with curated bilingual catalog data until live Shopify API keys are connected.'}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  const totalRevenueSar = data.orders
    .filter((o) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED')
    .reduce((sum, o) => sum + o.totalSar, 0);
  const aovSar = data.orders.length > 0 ? Math.round(totalRevenueSar / data.orders.length) : 0;
  const lowStockItems = data.products.flatMap((p) =>
    p.variants
      .filter((v) => v.inventoryQuantity <= 3)
      .map((v) => ({ product: p, variant: v }))
  );

  const filteredSections = SECTIONS.filter((s) =>
    s.label.toLowerCase().includes(cockpitSearch.trim().toLowerCase())
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 md:px-10 py-8">
      {/* Cockpit Top Bar */}
      <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-5 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#77736D]">
            Command Cockpit · {data.actor.role} · {data.actor.email}
          </p>
          <h1 className="font-serif text-3xl text-[#191919]">AL-MADAR Operations</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={cockpitSearch}
            onChange={(e) => setCockpitSearch(e.target.value)}
            placeholder="Jump to section…"
            aria-label="Filter cockpit sections"
            className="border border-[#E8E4DE] bg-[#F4F0E8]/60 px-3 py-2 text-xs w-48"
          />
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="border border-[#191919] px-4 py-2 text-xs uppercase tracking-[0.14em]"
          >
            Lock Cockpit
          </button>
        </div>
      </div>

      {/* Subtle Editorial Preview Mode Banner (only displayed while Shopify API keys remain unconfigured) */}
      {(data.catalogSource !== 'shopify' || data.shopifyReadiness?.previewMode) && (
        <div
          role="status"
          aria-live="polite"
          data-testid="shopify-preview-banner"
          className="border border-[#E8E4DE] bg-[#F4F0E8]/90 px-5 py-3.5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex items-start md:items-center gap-3">
            <Info className="w-4 h-4 text-[#B7A48A] shrink-0 mt-0.5 md:mt-0" strokeWidth={1.5} />
            <div className="text-xs text-[#191919]">
              <span className="font-medium uppercase tracking-[0.14em]">
                {locale === 'ar' ? 'وضع المعاينة التحريرية — Shopify' : 'Shopify Editorial Preview Mode'}
              </span>
              <span className="mx-2 text-[#77736D]">·</span>
              <span className="text-[#77736D]">
                {locale === 'ar'
                  ? 'تُعرض المنتجات والطلبات والمخزون من المجموعة المنسقة. يمكنك ربط مفاتيح Shopify مباشرة من إعدادات المتجر.'
                  : 'Storefront, variants, search, and cockpit operations use the curated luxury dataset until live Shopify Storefront keys are saved.'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {data.shopifyReadiness?.missingEnvVars?.length ? (
              <span className="text-[11px] font-mono text-[#77736D]">
                Awaiting: {data.shopifyReadiness.missingEnvVars.join(' · ')}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setActiveSection('settings')}
              className="border border-[#191919] bg-[#FFFFFF] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#191919] hover:bg-[#191919] hover:text-[#F4F0E8] transition-colors whitespace-nowrap"
            >
              {locale === 'ar' ? 'ربط متجر شوبيفاي' : 'API Connection'}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Navigation Rail */}
        <aside className="lg:col-span-3 border border-[#E8E4DE] bg-[#FFFFFF] p-3 h-fit">
          <nav aria-label="Admin sections" className="space-y-0.5 max-h-[70vh] overflow-y-auto">
            {filteredSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`w-full text-start px-3 py-2.5 text-xs transition-colors ${
                  activeSection === sec.id
                    ? 'bg-[#191919] text-[#F4F0E8] font-medium'
                    : 'text-[#191919] hover:bg-[#F4F0E8]'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Active Section Canvas */}
        <div className="lg:col-span-9 space-y-6">
          {/* Madar Intelligence Admin Copilot Strip */}
          <div className="border border-[#E8E4DE] bg-[#191919] text-[#F4F0E8] p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#B7A48A]">
              <Sparkles className="w-4 h-4" />
              <span>Madar Intelligence Copilot</span>
            </div>
            <form onSubmit={runCopilot} className="mt-3 flex gap-2">
              <input
                type="text"
                value={copilotPrompt}
                onChange={(e) => setCopilotPrompt(e.target.value)}
                placeholder="Summarize low stock alerts, recent orders, or draft bilingual announcement…"
                className="flex-1 bg-[#FFFFFF]/10 border border-[#E8E4DE]/20 px-3 py-2 text-xs text-[#F4F0E8] placeholder:text-[#E5DED2]/60"
              />
              <button
                type="submit"
                disabled={copilotLoading}
                className="bg-[#B7A48A] text-[#191919] px-4 py-2 text-xs font-medium uppercase tracking-[0.14em]"
              >
                {copilotLoading ? 'Analyzing…' : 'Run'}
              </button>
            </form>
            {copilotReply && (
              <p className="mt-3 text-xs leading-relaxed text-[#E5DED2] whitespace-pre-line border-t border-[#E8E4DE]/15 pt-3">
                {copilotReply}
              </p>
            )}
          </div>

          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">Total Sales</p>
                  <p className="mt-2 font-serif text-3xl tabular-nums text-[#191919]">
                    {formatMoney(totalRevenueSar, currency, locale)}
                  </p>
                </div>
                <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">Orders</p>
                  <p className="mt-2 font-serif text-3xl tabular-nums text-[#191919]">{data.orders.length}</p>
                </div>
                <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">Average Order Value</p>
                  <p className="mt-2 font-serif text-3xl tabular-nums text-[#191919]">
                    {formatMoney(aovSar, currency, locale)}
                  </p>
                </div>
                <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#77736D]">Low Stock Alerts</p>
                  <p className="mt-2 font-serif text-3xl tabular-nums text-[#191919]">{lowStockItems.length}</p>
                </div>
              </div>

              <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6">
                <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-[#191919] mb-4">
                  Integration & Source Status
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="p-3 bg-[#F4F0E8] border border-[#E8E4DE]">
                    <p className="text-[#77736D]">Storefront API</p>
                    <p className="mt-1 font-medium text-[#191919]">
                      {data.catalogSource === 'shopify'
                        ? 'Connected · Live Shopify Storefront'
                        : 'Editorial Preview Mode (Curated Dataset)'}
                    </p>
                  </div>
                  <div className="p-3 bg-[#F4F0E8] border border-[#E8E4DE]">
                    <p className="text-[#77736D]">Gemini AI (Madar Intelligence)</p>
                    <p className="mt-1 font-medium text-[#191919]">
                      {data.settings.geminiConfigured ? 'Connected (Server-Side)' : 'Set GEMINI_API_KEY in Secrets'}
                    </p>
                  </div>
                  <div className="p-3 bg-[#F4F0E8] border border-[#E8E4DE]">
                    <p className="text-[#77736D]">Shopify Admin & Webhooks</p>
                    <p className="mt-1 font-medium text-[#191919]">
                      {data.shopifyAdminHealth?.mode === 'shopify-admin'
                        ? `Connected (${data.shopifyAdminHealth.shopName || 'Live'})`
                        : 'Preview Mode (Awaiting SHOPIFY_ADMIN_ACCESS_TOKEN)'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {(activeSection === 'products' || activeSection === 'inventory') && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-medium uppercase tracking-[0.18em]">
                  {activeSection === 'inventory' ? 'Variant Inventory Levels' : 'Catalog & Shopify Sync'}
                </h2>
                <span className="inline-flex items-center gap-1 text-xs text-[#77736D]">
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Shopify Admin Source of Truth</span>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start tabular-nums">
                  <thead>
                    <tr className="border-b border-[#E8E4DE] text-[#77736D]">
                      <th className="py-2 text-start">Piece</th>
                      <th className="py-2 text-start">SKU</th>
                      <th className="py-2 text-start">Price (SAR)</th>
                      <th className="py-2 text-start">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E4DE]">
                    {data.products.flatMap((p) =>
                      p.variants.map((v) => (
                        <tr key={v.id}>
                          <td className="py-3 font-medium text-[#191919]">{p.title.en} ({v.titleEn})</td>
                          <td className="py-3 text-[#77736D]">{v.sku}</td>
                          <td className="py-3">{v.priceSar}</td>
                          <td className="py-3">
                            {v.inventoryQuantity <= 3 ? (
                              <span className="font-medium text-[#191919]">{v.inventoryQuantity} · Low</span>
                            ) : (
                              v.inventoryQuantity
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSection === 'categories' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Collections</h2>
              {data.collections.map((c) => (
                <div key={c.id} className="flex justify-between py-2.5 border-b border-[#E8E4DE] text-xs">
                  <span className="font-medium">{c.title.en} / {c.title.ar}</span>
                  <span className="text-[#77736D]">/{c.slug}</span>
                </div>
              ))}
            </div>
          )}

          {activeSection === 'orders' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Authoritative Orders</h2>
              <div className="divide-y divide-[#E8E4DE]">
                {data.orders.map((o) => (
                  <div key={o.id} className="py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div>
                      <p className="font-medium text-sm text-[#191919]">{o.orderNumber} · {o.customerName}</p>
                      <p className="text-[#77736D]">{o.customerEmail} · {formatMoney(o.totalSar, currency, locale)}</p>
                    </div>
                    <select
                      value={o.status}
                      aria-label={`Order status for ${o.orderNumber}`}
                      onChange={async (e) => {
                        const nextStatus = e.target.value;
                        const res = await fetch(`/api/admin/orders/${o.orderNumber}`, {
                          method: 'PATCH',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${adminToken}`,
                          },
                          body: JSON.stringify({ status: nextStatus }),
                        });
                        if (res.ok) {
                          notify(`Updated ${o.orderNumber} -> ${nextStatus}`);
                          await loadCockpit(adminToken);
                        } else {
                          const err = await res.json();
                          notify(err.error || 'Permission denied', 'error');
                        }
                      }}
                      className="border border-[#E8E4DE] px-3 py-1.5 bg-[#FFFFFF]"
                    >
                      {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].map(
                        (st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'customers' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Patrons</h2>
              {Array.from(new Set(data.orders.map((o) => o.customerEmail))).map((email) => {
                const ord = data.orders.find((o) => o.customerEmail === email)!;
                return (
                  <div key={email} className="py-3 border-b border-[#E8E4DE] flex justify-between text-xs">
                    <span>{ord.customerName} ({email})</span>
                    <span className="text-[#77736D]">{ord.shippingAddress.city}, {ord.shippingAddress.country}</span>
                  </div>
                );
              })}
            </div>
          )}

          {activeSection === 'discounts' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Privilege Codes</h2>
              {Object.entries(VALID_DISCOUNT_CODES).map(([code, meta]) => (
                <div key={code} className="py-3 border-b border-[#E8E4DE] flex justify-between text-xs">
                  <span className="font-mono font-medium">{code}</span>
                  <span className="text-[#77736D]">{meta.labelEn} ({meta.percentOff}%)</span>
                </div>
              ))}
            </div>
          )}

          {activeSection === 'reviews' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Reviews Moderation Queue</h2>
              {data.reviews.map((rev) => (
                <div key={rev.id} className="py-4 border-b border-[#E8E4DE] flex flex-wrap justify-between gap-4 text-xs">
                  <div>
                    <p className="font-medium text-[#191919]">{rev.title} ({rev.rating}/5) · [{rev.status}]</p>
                    <p className="text-[#77736D] mt-1">{rev.comment}</p>
                    <p className="text-[#77736D] mt-1">{rev.authorName} · {rev.productHandle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch(`/api/admin/reviews/${rev.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
                          body: JSON.stringify({ status: 'APPROVED' }),
                        });
                        if (r.ok) await loadCockpit(adminToken);
                      }}
                      className="border border-[#191919] px-3 py-1.5"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch(`/api/admin/reviews/${rev.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
                          body: JSON.stringify({ status: 'REJECTED' }),
                        });
                        if (r.ok) await loadCockpit(adminToken);
                      }}
                      className="border border-[#E8E4DE] px-3 py-1.5 text-[#77736D]"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(activeSection === 'shipping' || activeSection === 'settings') && (
            <div className="space-y-6">
              {/* Dedicated In-App Shopify Storefront API Connection Card (No APK Rebuild Required) */}
              <div
                id="api-connection-card"
                data-testid="shopify-api-connection-form"
                className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E4DE] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#191919]">
                      <KeyRound className="w-4 h-4 text-[#B7A48A]" strokeWidth={1.5} />
                      <span>
                        {locale === 'ar'
                          ? 'ربط واجهة متجر شوبيفاي — API Connection'
                          : 'API Connection · Live Shopify Storefront'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#77736D] leading-relaxed max-w-2xl">
                      {locale === 'ar'
                        ? 'أدخل نطاق المتجر ورمز Storefront Access Token مباشرة داخل التطبيق للانتقال الفوري إلى متجرك الحقيقي دون الحاجة لإعادة بناء ملف APK.'
                        : 'Save your SHOPIFY_STORE_DOMAIN and public SHOPIFY_STOREFRONT_ACCESS_TOKEN on this device via Capacitor Preferences. Switching between Luxury Editorial Preview Mode and live Shopify happens instantaneously with zero APK rebuild.'}
                    </p>
                  </div>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#191919] border border-[#E8E4DE] bg-[#F4F0E8] px-3 py-1.5 shrink-0">
                    {activeStoreDomain || data.catalogSource === 'shopify'
                      ? `Live · ${activeStoreDomain || apiConnectedShopName || 'Shopify'}`
                      : 'Preview Mode'}
                  </span>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setApiConnecting(true);
                    try {
                      const info = await testClientShopifyStorefront(apiDomain, apiToken);
                      await saveStoredShopifyCredentials(apiDomain, apiToken);
                      setApiConnectedShopName(info.shopName);
                      await refreshBootstrap();
                      if (adminToken) await loadCockpit(adminToken);
                      notify(
                        locale === 'ar'
                          ? `تم الاتصال بنجاح بمتجر ${info.shopName}`
                          : `Connected live to ${info.shopName}`
                      );
                    } catch (err) {
                      notify((err as Error).message || 'Could not connect to Shopify Storefront API.', 'error');
                    } finally {
                      setApiConnecting(false);
                    }
                  }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <div>
                    <label
                      htmlFor="shopify-domain-input"
                      className="block text-[11px] uppercase tracking-[0.14em] text-[#77736D] mb-1.5"
                    >
                      SHOPIFY_STORE_DOMAIN
                    </label>
                    <input
                      id="shopify-domain-input"
                      type="text"
                      required
                      value={apiDomain}
                      onChange={(e) => setApiDomain(e.target.value)}
                      placeholder="your-store.myshopify.com"
                      dir="ltr"
                      className="w-full border border-[#E8E4DE] px-3 py-2.5 text-sm font-mono text-[#191919]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="shopify-token-input"
                      className="block text-[11px] uppercase tracking-[0.14em] text-[#77736D] mb-1.5"
                    >
                      SHOPIFY_STOREFRONT_ACCESS_TOKEN
                    </label>
                    <div className="flex border border-[#E8E4DE]">
                      <input
                        id="shopify-token-input"
                        type={showApiToken ? 'text' : 'password'}
                        required
                        value={apiToken}
                        onChange={(e) => setApiToken(e.target.value)}
                        placeholder="shpat_... or Storefront public token"
                        dir="ltr"
                        className="flex-1 px-3 py-2.5 text-sm font-mono text-[#191919] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiToken((s) => !s)}
                        aria-label={showApiToken ? 'Hide token' : 'Show token'}
                        className="px-3 text-[#77736D] hover:text-[#191919]"
                      >
                        {showApiToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={apiConnecting}
                      className="bg-[#191919] px-6 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#F4F0E8] hover:bg-[#191919]/90 disabled:opacity-60"
                    >
                      {apiConnecting
                        ? locale === 'ar'
                          ? 'جاري الاختبار والربط…'
                          : 'Verifying & Connecting…'
                        : locale === 'ar'
                          ? 'حفظ والاتصال بالمتجر المباشر'
                          : 'Test & Connect Live Store'}
                    </button>
                    {(activeStoreDomain || apiDomain) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await clearStoredShopifyCredentials();
                          setApiDomain('');
                          setApiToken('');
                          setApiConnectedShopName(null);
                          await refreshBootstrap();
                          if (adminToken) await loadCockpit(adminToken);
                          notify(
                            locale === 'ar'
                              ? 'تم الرجوع إلى وضع المعاينة التحريرية.'
                              : 'Disconnected device credentials. Returned to Editorial Preview Mode.'
                          );
                        }}
                        className="border border-[#E8E4DE] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#77736D] hover:border-[#191919] hover:text-[#191919]"
                      >
                        {locale === 'ar' ? 'العودة لوضع المعاينة' : 'Reset to Preview Mode'}
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Store & Shipping Threshold Configuration */}
              <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4">
                <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Store & Shipping Configuration</h2>
                <div className="max-w-sm space-y-3">
                  <label className="block text-xs text-[#77736D]">
                    Complimentary Shipping Threshold (SAR)
                    <input
                      type="number"
                      value={freeShipThreshold}
                      onChange={(e) => setFreeShipThreshold(Number(e.target.value))}
                      className="mt-1 w-full border border-[#E8E4DE] px-3 py-2 text-sm text-[#191919]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveStoredSettingsOverrides({ freeShippingThresholdSar: freeShipThreshold });
                      if (adminToken && !adminToken.startsWith('offline-')) {
                        try {
                          await fetch('/api/admin/settings', {
                            method: 'PUT',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${adminToken}`,
                            },
                            body: JSON.stringify({ freeShippingThresholdSar: freeShipThreshold }),
                          });
                        } catch {
                          // Saved locally via Preferences for offline APK
                        }
                      }
                      notify('Store settings updated.');
                      await refreshBootstrap();
                      if (adminToken) await loadCockpit(adminToken);
                    }}
                    className="bg-[#191919] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#F4F0E8]"
                  >
                    Save Settings
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'payments' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-3 text-xs">
              <h2 className="uppercase tracking-[0.18em] font-medium">Payment Gateways</h2>
              <p className="text-[#77736D]">
                Authoritative checkout delegates directly to Shopify Checkout (Apple Pay, Mada, Visa/Mastercard). No raw card data ever enters AL-MADAR servers.
              </p>
              <p className="font-medium text-[#191919]">
                Shopify Storefront Status: {data.settings.shopifyStorefrontConfigured ? 'Live' : 'Configure SHOPIFY_STORE_DOMAIN & SHOPIFY_STOREFRONT_ACCESS_TOKEN in Secrets'}
              </p>
            </div>
          )}

          {(activeSection === 'editorial' || activeSection === 'banners') && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">
                {activeSection === 'banners' ? 'Announcement Bar Copy' : 'Homepage Editorial Metaobjects'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <label className="block">
                  Hero Title (EN)
                  <input
                    type="text"
                    value={heroTitleEn}
                    onChange={(e) => setHeroTitleEn(e.target.value)}
                    className="mt-1 w-full border border-[#E8E4DE] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  Hero Title (AR)
                  <input
                    type="text"
                    dir="rtl"
                    value={heroTitleAr}
                    onChange={(e) => setHeroTitleAr(e.target.value)}
                    className="mt-1 w-full border border-[#E8E4DE] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  Announcement Primary (EN)
                  <input
                    type="text"
                    value={announcementEn}
                    onChange={(e) => setAnnouncementEn(e.target.value)}
                    className="mt-1 w-full border border-[#E8E4DE] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  Announcement Primary (AR)
                  <input
                    type="text"
                    dir="rtl"
                    value={announcementAr}
                    onChange={(e) => setAnnouncementAr(e.target.value)}
                    className="mt-1 w-full border border-[#E8E4DE] px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const editorialPatch = {
                    heroTitle: { en: heroTitleEn, ar: heroTitleAr },
                    announcementMessages: [
                      { en: announcementEn, ar: announcementAr },
                      ...data.editorial.announcementMessages.slice(1),
                    ],
                  };
                  await saveStoredEditorialOverrides(editorialPatch);
                  if (adminToken && !adminToken.startsWith('offline-')) {
                    try {
                      await fetch('/api/admin/editorial', {
                        method: 'PUT',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${adminToken}`,
                        },
                        body: JSON.stringify(editorialPatch),
                      });
                    } catch {
                      // Saved via Preferences for offline standalone APK
                    }
                  }
                  notify('Editorial metaobjects updated.');
                  await refreshBootstrap();
                  if (adminToken) await loadCockpit(adminToken);
                }}
                className="bg-[#191919] px-6 py-2.5 text-xs uppercase tracking-[0.14em] text-[#F4F0E8]"
              >
                Publish Editorial Update
              </button>
            </div>
          )}

          {(activeSection === 'analytics' || activeSection === 'reports') && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Analytics & Financial Exports</h2>
              <p className="text-xs text-[#77736D]">
                Metrics derive strictly from recorded orders without fabricated telemetry.
              </p>
              <button
                type="button"
                onClick={exportOrdersCsv}
                className="inline-flex items-center gap-2 bg-[#191919] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#F4F0E8]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Orders CSV</span>
              </button>
            </div>
          )}

          {activeSection === 'staff' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#B7A48A]" />
                <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Staff & RBAC Permissions</h2>
              </div>
              <div className="divide-y divide-[#E8E4DE]">
                {data.staff.map((m) => (
                  <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-medium text-[#191919]">{m.name}</p>
                      <p className="text-[#77736D]">{m.email}</p>
                    </div>
                    <select
                      value={m.role}
                      aria-label={`Role for ${m.name}`}
                      onChange={async (e) => {
                        const res = await fetch(`/api/admin/staff/${m.id}`, {
                          method: 'PATCH',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${adminToken}`,
                          },
                          body: JSON.stringify({ role: e.target.value }),
                        });
                        if (res.ok) {
                          notify(`Updated ${m.name} role.`);
                          await loadCockpit(adminToken);
                        } else {
                          const err = await res.json();
                          notify(err.error || 'Permission denied', 'error');
                        }
                      }}
                      className="border border-[#E8E4DE] px-3 py-1.5 bg-[#FFFFFF]"
                    >
                      {[
                        'SUPER_ADMIN',
                        'STORE_MANAGER',
                        'PRODUCT_MANAGER',
                        'ORDER_MANAGER',
                        'CUSTOMER_SUPPORT',
                        'ANALYST',
                      ].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'audit' && (
            <div className="border border-[#E8E4DE] bg-[#FFFFFF] p-6 space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-[0.18em]">Immutable Audit Logs</h2>
              <div className="divide-y divide-[#E8E4DE] text-xs">
                {data.auditLogs.map((log) => (
                  <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <div>
                      <span className="font-mono font-medium text-[#191919]">{log.action}</span>{' '}
                      <span className="text-[#77736D]">on {log.target} — {log.details}</span>
                    </div>
                    <span className="text-[#77736D] shrink-0">
                      {log.actorEmail} ({log.actorRole})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
