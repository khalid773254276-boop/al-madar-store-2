import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useState,
} from 'react';
import {
  DEFAULT_COLLECTIONS,
  DEFAULT_EDITORIAL,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
} from '../lib/catalog-data';
import {
  computeCartTotals,
  type CartLine,
  type CartTotals,
  type Collection,
  type CurrencyCode,
  type EditorialMetaobject,
  type Locale,
  type OrderRecord,
  type Product,
  type ProductVariant,
  type ReviewItem,
  type StoreSettings,
  VALID_DISCOUNT_CODES,
} from '../lib/commerce';
import { getDict } from '../lib/i18n';
import { triggerHaptic } from '../lib/capacitor';
import {
  getStoredEditorialOverrides,
  getStoredSettingsOverrides,
  getStoredShopifyCredentials,
} from '../lib/preferences';
import { fetchClientShopifyCatalog } from '../lib/shopify-client';

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  wishlistHandles: string[];
  addresses: Array<{ id: string; label: string; city: string; country: string; street: string }>;
}

interface ToastItem {
  id: string;
  message: string;
  tone: 'neutral' | 'error';
}

type OptimisticCartAction =
  | { type: 'ADD'; line: CartLine }
  | { type: 'QTY'; variantId: string; quantity: number }
  | { type: 'REMOVE'; variantId: string };

interface StoreContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  dict: ReturnType<typeof getDict>;
  products: Product[];
  collections: Collection[];
  editorial: EditorialMetaobject;
  reviews: ReviewItem[];
  settings: StoreSettings;
  catalogSource: 'shopify' | 'catalog-fallback';
  activeStoreDomain: string | null;
  loadingBootstrap: boolean;
  refreshBootstrap: () => Promise<void>;
  // Cart
  cartLines: CartLine[];
  optimisticCartLines: CartLine[];
  cartTotals: CartTotals;
  discountCode: string;
  applyDiscountCode: (code: string) => boolean;
  clearDiscountCode: () => void;
  addToCart: (product: Product, variant: ProductVariant, quantity?: number) => void;
  updateCartQuantity: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  // Wishlist & Recently Viewed
  wishlist: string[];
  toggleWishlist: (handle: string) => void;
  isWishlisted: (handle: string) => boolean;
  recentlyViewed: string[];
  recordRecentlyViewed: (handle: string) => void;
  // Customer Auth (strictly in React memory)
  customerToken: string | null;
  customerProfile: CustomerProfile | null;
  customerOrders: OrderRecord[];
  setCustomerSession: (token: string | null, profile: CustomerProfile | null) => void;
  refreshCustomerAccount: () => Promise<void>;
  // Overlays & Toasts
  isCommandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  isConciergeOpen: boolean;
  setConciergeOpen: (open: boolean) => void;
  notify: (message: string, tone?: 'neutral' | 'error') => void;
  toasts: ToastItem[];
}

const StoreContext = createContext<StoreContextValue | null>(null);

const DEFAULT_SETTINGS: StoreSettings = {
  freeShippingThresholdSar: 1000,
  standardShippingFeeSar: 45,
  expressShippingFeeSar: 85,
  vatRate: 0.15,
  whatsappConciergeNumber: '966500000000',
  madarIntelligenceEnabled: true,
  maintenanceMode: false,
  shopifyDomainConfigured: false,
  shopifyStorefrontConfigured: false,
  shopifyAdminConfigured: false,
  geminiConfigured: false,
};

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() =>
    readStored<Locale>('almadar_locale', 'en')
  );
  const [currency, setCurrencyState] = useState<CurrencyCode>(() =>
    readStored<CurrencyCode>('almadar_currency', 'SAR')
  );
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [collections, setCollections] = useState<Collection[]>(DEFAULT_COLLECTIONS);
  const [editorial, setEditorial] = useState<EditorialMetaobject>(DEFAULT_EDITORIAL);
  const [reviews, setReviews] = useState<ReviewItem[]>(DEFAULT_REVIEWS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [catalogSource, setCatalogSource] = useState<'shopify' | 'catalog-fallback'>('catalog-fallback');
  const [activeStoreDomain, setActiveStoreDomain] = useState<string | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);

  const [cartLines, setCartLines] = useState<CartLine[]>(() =>
    readStored<CartLine[]>('almadar_cart', [])
  );
  const [discountCode, setDiscountCode] = useState<string>(() =>
    readStored<string>('almadar_discount', '')
  );
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStored<string[]>('almadar_wishlist', [])
  );
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() =>
    readStored<string[]>('almadar_recent', [])
  );

  // Customer session token strictly held in React memory (never localStorage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);

  const [isCartOpen, setCartOpen] = useState(false);
  const [isCommandOpen, setCommandOpen] = useState(false);
  const [isConciergeOpen, setConciergeOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [optimisticCartLines, dispatchOptimisticCart] = useOptimistic(
    cartLines,
    (state: CartLine[], action: OptimisticCartAction) => {
      if (action.type === 'ADD') {
        const idx = state.findIndex((l) => l.variantId === action.line.variantId);
        if (idx >= 0) {
          const next = [...state];
          const updatedQty = Math.min(next[idx].maxStock, next[idx].quantity + action.line.quantity);
          next[idx] = { ...next[idx], quantity: updatedQty };
          return next;
        }
        return [...state, action.line];
      }
      if (action.type === 'QTY') {
        if (action.quantity <= 0) {
          return state.filter((l) => l.variantId !== action.variantId);
        }
        return state.map((l) =>
          l.variantId === action.variantId
            ? { ...l, quantity: Math.min(l.maxStock, action.quantity) }
            : l
        );
      }
      return state.filter((l) => l.variantId !== action.variantId);
    }
  );

  const notify = useCallback((message: string, tone: 'neutral' | 'error' = 'neutral') => {
    const id = `t-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const [storedCreds, storedEditorial, storedSettings] = await Promise.all([
        getStoredShopifyCredentials(),
        getStoredEditorialOverrides(),
        getStoredSettingsOverrides(),
      ]);

      let nextProducts = DEFAULT_PRODUCTS;
      let nextCollections = DEFAULT_COLLECTIONS;
      let nextEditorial = storedEditorial
        ? { ...DEFAULT_EDITORIAL, ...storedEditorial }
        : DEFAULT_EDITORIAL;
      let nextReviews = DEFAULT_REVIEWS;
      let nextSettings: StoreSettings = storedSettings
        ? { ...DEFAULT_SETTINGS, ...storedSettings }
        : DEFAULT_SETTINGS;
      let nextSource: 'shopify' | 'catalog-fallback' = 'catalog-fallback';
      let nextDomain: string | null = null;

      // 1. Check in-app saved Shopify Storefront credentials first (Capacitor Preferences / localStorage)
      if (storedCreds) {
        try {
          const live = await fetchClientShopifyCatalog(
            storedCreds.storeDomain,
            storedCreds.storefrontAccessToken
          );
          nextProducts = live.products;
          nextCollections = live.collections;
          nextSource = 'shopify';
          nextDomain = storedCreds.storeDomain;
          nextSettings = {
            ...nextSettings,
            shopifyDomainConfigured: true,
            shopifyStorefrontConfigured: true,
            shopifyPreviewMode: false,
          };
        } catch {
          // Preserve graceful fallback if device is currently offline
          nextDomain = storedCreds.storeDomain;
        }
      }

      // 2. If not resolved via in-app credentials, try backend /api/bootstrap (when web server is running)
      if (nextSource !== 'shopify') {
        try {
          const res = await fetch('/api/bootstrap');
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const data = (await res.json()) as {
              products: Product[];
              collections: Collection[];
              editorial: EditorialMetaobject;
              reviews: ReviewItem[];
              settings: StoreSettings;
              catalogSource: 'shopify' | 'catalog-fallback';
            };
            nextProducts = data.products;
            nextCollections = data.collections;
            nextEditorial = storedEditorial ? { ...data.editorial, ...storedEditorial } : data.editorial;
            nextReviews = data.reviews;
            nextSettings = storedSettings
              ? { ...data.settings, ...storedSettings }
              : data.settings;
            nextSource = data.catalogSource;
          }
        } catch {
          // Expected in standalone offline Capacitor APK (no Node backend)
        }
      }

      setProducts(nextProducts);
      setCollections(nextCollections);
      setEditorial(nextEditorial);
      setReviews(nextReviews);
      setSettings(nextSettings);
      setCatalogSource(nextSource);
      setActiveStoreDomain(nextDomain);
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  // Sync <html dir="rtl|ltr" lang="ar|en"> and persistence
  useEffect(() => {
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('dir', dir);
    document.documentElement.setAttribute('lang', locale);
    try {
      window.localStorage.setItem('almadar_locale', JSON.stringify(locale));
    } catch {
      // ignore storage errors
    }
  }, [locale]);

  useEffect(() => {
    try {
      window.localStorage.setItem('almadar_currency', JSON.stringify(currency));
    } catch {
      // ignore
    }
  }, [currency]);

  useEffect(() => {
    try {
      window.localStorage.setItem('almadar_cart', JSON.stringify(cartLines));
    } catch {
      // ignore
    }
  }, [cartLines]);

  useEffect(() => {
    try {
      window.localStorage.setItem('almadar_discount', JSON.stringify(discountCode));
    } catch {
      // ignore
    }
  }, [discountCode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('almadar_wishlist', JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem('almadar_recent', JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed]);

  // Global Cmd+K / Ctrl+K / / shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === '/' && !isInput) {
        e.preventDefault();
        setCommandOpen(true);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const dict = useMemo(() => getDict(locale), [locale]);

  const setLocale = useCallback((loc: Locale) => setLocaleState(loc), []);
  const toggleLocale = useCallback(
    () => setLocaleState((prev) => (prev === 'en' ? 'ar' : 'en')),
    []
  );
  const setCurrency = useCallback((c: CurrencyCode) => setCurrencyState(c), []);

  const addToCart = useCallback(
    (product: Product, variant: ProductVariant, quantity = 1) => {
      if (!variant.availableForSale || variant.inventoryQuantity <= 0) {
        notify(dict.product.soldOut, 'error');
        return;
      }
      const existing = cartLines.find((l) => l.variantId === variant.id);
      if (existing && existing.quantity >= variant.inventoryQuantity) {
        notify(dict.cart.stockCapWarning, 'error');
        setCartOpen(true);
        return;
      }
      const line: CartLine = {
        id: variant.id,
        productId: product.id,
        variantId: variant.id,
        handle: product.handle,
        title: product.title,
        variantTitle: { en: variant.titleEn, ar: variant.titleAr },
        sku: variant.sku,
        image: product.images[0]?.url || '',
        unitPriceSar: variant.priceSar,
        compareAtPriceSar: variant.compareAtPriceSar,
        quantity: Math.min(variant.inventoryQuantity, quantity),
        maxStock: variant.inventoryQuantity,
      };
      startTransition(() => {
        dispatchOptimisticCart({ type: 'ADD', line });
        setCartLines((prev) => {
          const idx = prev.findIndex((l) => l.variantId === line.variantId);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              quantity: Math.min(next[idx].maxStock, next[idx].quantity + line.quantity),
            };
            return next;
          }
          return [...prev, line];
        });
      });
      setCartOpen(true);
      void triggerHaptic('medium');
      notify(dict.product.added);
    },
    [cartLines, dict, dispatchOptimisticCart, notify]
  );

  const updateCartQuantity = useCallback(
    (variantId: string, quantity: number) => {
      const target = cartLines.find((l) => l.variantId === variantId);
      if (target && quantity > target.maxStock) {
        notify(dict.cart.stockCapWarning, 'error');
        return;
      }
      startTransition(() => {
        dispatchOptimisticCart({ type: 'QTY', variantId, quantity });
        setCartLines((prev) => {
          if (quantity <= 0) return prev.filter((l) => l.variantId !== variantId);
          return prev.map((l) =>
            l.variantId === variantId
              ? { ...l, quantity: Math.min(l.maxStock, quantity) }
              : l
          );
        });
      });
    },
    [cartLines, dict.cart.stockCapWarning, dispatchOptimisticCart, notify]
  );

  const removeFromCart = useCallback(
    (variantId: string) => {
      startTransition(() => {
        dispatchOptimisticCart({ type: 'REMOVE', variantId });
        setCartLines((prev) => prev.filter((l) => l.variantId !== variantId));
      });
    },
    [dispatchOptimisticCart]
  );

  const clearCart = useCallback(() => {
    setCartLines([]);
    setDiscountCode('');
  }, []);

  const applyDiscountCode = useCallback(
    (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!VALID_DISCOUNT_CODES[clean]) {
        notify(
          locale === 'ar' ? 'رمز الامتياز غير صالح.' : 'Privilege code not recognized.',
          'error'
        );
        return false;
      }
      setDiscountCode(clean);
      notify(
        locale === 'ar'
          ? VALID_DISCOUNT_CODES[clean].labelAr
          : VALID_DISCOUNT_CODES[clean].labelEn
      );
      return true;
    },
    [locale, notify]
  );

  const clearDiscountCode = useCallback(() => setDiscountCode(''), []);

  const cartTotals = useMemo(
    () =>
      computeCartTotals(
        optimisticCartLines,
        discountCode,
        settings.freeShippingThresholdSar,
        settings.standardShippingFeeSar,
        settings.vatRate
      ),
    [optimisticCartLines, discountCode, settings]
  );

  const toggleWishlist = useCallback(
    (handle: string) => {
      void triggerHaptic('light');
      setWishlist((prev) => {
        const exists = prev.includes(handle);
        const next = exists ? prev.filter((h) => h !== handle) : [handle, ...prev];
        if (customerToken) {
          void fetch('/api/account/wishlist', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${customerToken}`,
            },
            body: JSON.stringify({ handles: next }),
          }).catch(() => {});
        }
        return next;
      });
    },
    [customerToken]
  );

  const isWishlisted = useCallback((handle: string) => wishlist.includes(handle), [wishlist]);

  const recordRecentlyViewed = useCallback((handle: string) => {
    setRecentlyViewed((prev) => [handle, ...prev.filter((h) => h !== handle)].slice(0, 8));
  }, []);

  const refreshCustomerAccount = useCallback(async () => {
    if (!customerToken) return;
    try {
      const res = await fetch('/api/account/me', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { user: CustomerProfile | null; orders: OrderRecord[] };
      if (data.user) setCustomerProfile(data.user);
      setCustomerOrders(data.orders || []);
    } catch {
      // ignore
    }
  }, [customerToken]);

  const setCustomerSession = useCallback(
    (token: string | null, profile: CustomerProfile | null) => {
      setCustomerToken(token);
      setCustomerProfile(profile);
      if (token && profile) {
        const mergedWishlist = Array.from(
          new Set([...wishlist, ...(profile.wishlistHandles || [])])
        );
        setWishlist(mergedWishlist);
        void fetch('/api/account/wishlist', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ handles: mergedWishlist }),
        });
        void fetch('/api/account/me', {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { orders?: OrderRecord[] } | null) => {
            if (d?.orders) setCustomerOrders(d.orders);
          });
      } else {
        setCustomerOrders([]);
      }
    },
    [wishlist]
  );

  const value: StoreContextValue = {
    locale,
    setLocale,
    toggleLocale,
    currency,
    setCurrency,
    dict,
    products,
    collections,
    editorial,
    reviews,
    settings,
    catalogSource,
    activeStoreDomain,
    loadingBootstrap,
    refreshBootstrap,
    cartLines,
    optimisticCartLines,
    cartTotals,
    discountCode,
    applyDiscountCode,
    clearDiscountCode,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    isCartOpen,
    setCartOpen,
    wishlist,
    toggleWishlist,
    isWishlisted,
    recentlyViewed,
    recordRecentlyViewed,
    customerToken,
    customerProfile,
    customerOrders,
    setCustomerSession,
    refreshCustomerAccount,
    isCommandOpen,
    setCommandOpen,
    isConciergeOpen,
    setConciergeOpen,
    notify,
    toasts,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
