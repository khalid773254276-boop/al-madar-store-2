export type Locale = 'en' | 'ar';

export type CurrencyCode = 'SAR' | 'AED' | 'KWD' | 'QAR' | 'USD' | 'EUR';

export type AdminRole =
  | 'SUPER_ADMIN'
  | 'STORE_MANAGER'
  | 'PRODUCT_MANAGER'
  | 'ORDER_MANAGER'
  | 'CUSTOMER_SUPPORT'
  | 'ANALYST';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface BilingualText {
  en: string;
  ar: string;
}

export interface ProductOption {
  name: string;
  nameAr: string;
  values: Array<{
    value: string;
    labelEn: string;
    labelAr: string;
    swatchHex?: string;
  }>;
}

export interface ProductVariant {
  id: string;
  sku: string;
  barcode?: string;
  titleEn: string;
  titleAr: string;
  priceSar: number;
  compareAtPriceSar?: number | null;
  inventoryQuantity: number;
  availableForSale: boolean;
  selectedOptions: Record<string, string>;
}

export interface ProductSpec {
  labelEn: string;
  labelAr: string;
  valueEn: string;
  valueAr: string;
}

export interface Product {
  id: string;
  handle: string;
  title: BilingualText;
  subtitle: BilingualText;
  description: BilingualText;
  brand: string;
  categorySlug: string;
  categoryName: BilingualText;
  tags: string[];
  images: Array<{
    url: string;
    altEn: string;
    altAr: string;
  }>;
  videoUrl?: string;
  options: ProductOption[];
  variants: ProductVariant[];
  specs: ProductSpec[];
  featured?: boolean;
  newArrival?: boolean;
  bestSeller?: boolean;
  editorsPick?: boolean;
  createdAt: string;
  salesRank: number;
}

export interface Collection {
  id: string;
  slug: string;
  title: BilingualText;
  description: BilingualText;
  image: string;
  editorialKicker: BilingualText;
  productCount: number;
}

export interface CartLine {
  id: string;
  productId: string;
  variantId: string;
  handle: string;
  title: BilingualText;
  variantTitle: BilingualText;
  sku: string;
  image: string;
  unitPriceSar: number;
  compareAtPriceSar?: number | null;
  quantity: number;
  maxStock: number;
}

export interface CartTotals {
  subtotalSar: number;
  discountSar: number;
  shippingSar: number;
  vatSar: number;
  totalSar: number;
  freeShippingProgress: number;
  remainingForFreeShippingSar: number;
  qualifiesFreeShipping: boolean;
  itemCount: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerEmail: string;
  customerPhone: string;
  customerName: string;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED';
  fulfillmentStatus: 'UNFULFILLED' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
  trackingNumber?: string;
  carrier?: string;
  trackingUrl?: string;
  shippingAddress: {
    city: string;
    country: string;
    street: string;
  };
  lines: Array<{
    title: BilingualText;
    variantTitle: BilingualText;
    sku: string;
    image: string;
    quantity: number;
    unitPriceSar: number;
  }>;
  subtotalSar: number;
  discountSar: number;
  shippingSar: number;
  vatSar: number;
  totalSar: number;
  currency: CurrencyCode;
}

export interface ReviewItem {
  id: string;
  productHandle: string;
  productTitle: BilingualText;
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  comment: string;
  photoUrl?: string;
  verifiedPurchase: boolean;
  status: 'APPROVED' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface EditorialMetaobject {
  announcementMessages: BilingualText[];
  heroEyebrow: BilingualText;
  heroTitle: BilingualText;
  heroSubtitle: BilingualText;
  heroCta: BilingualText;
  heroImage: string;
  promoBannerTitle: BilingualText;
  promoBannerSubtitle: BilingualText;
  promoBannerCta: BilingualText;
  storyEyebrow: BilingualText;
  storyTitle: BilingualText;
  storyBody: BilingualText;
  storyImage: string;
}

export interface StoreSettings {
  freeShippingThresholdSar: number;
  standardShippingFeeSar: number;
  expressShippingFeeSar: number;
  vatRate: number;
  whatsappConciergeNumber: string;
  madarIntelligenceEnabled: boolean;
  maintenanceMode: boolean;
  shopifyDomainConfigured: boolean;
  shopifyStorefrontConfigured: boolean;
  shopifyAdminConfigured: boolean;
  geminiConfigured: boolean;
  shopifyPreviewMode?: boolean;
}

export interface ShopifyReadiness {
  previewMode: boolean;
  storefrontReady: boolean;
  adminReady: boolean;
  missingEnvVars: string[];
}

export function computeShopifyReadiness(flags: {
  shopifyDomainConfigured: boolean;
  shopifyStorefrontConfigured: boolean;
  shopifyAdminConfigured: boolean;
}): ShopifyReadiness {
  const missingEnvVars: string[] = [];
  if (!flags.shopifyDomainConfigured) missingEnvVars.push('SHOPIFY_STORE_DOMAIN');
  if (!flags.shopifyStorefrontConfigured) missingEnvVars.push('SHOPIFY_STOREFRONT_ACCESS_TOKEN');
  if (!flags.shopifyAdminConfigured) missingEnvVars.push('SHOPIFY_ADMIN_ACCESS_TOKEN');

  const storefrontReady = flags.shopifyDomainConfigured && flags.shopifyStorefrontConfigured;
  const adminReady = flags.shopifyDomainConfigured && flags.shopifyAdminConfigured;

  return {
    previewMode: !storefrontReady,
    storefrontReady,
    adminReady,
    missingEnvVars,
  };
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  lastActiveAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export const CURRENCY_RATES_FROM_SAR: Record<CurrencyCode, number> = {
  SAR: 1,
  AED: 0.98,
  KWD: 0.082,
  QAR: 0.97,
  USD: 0.2666,
  EUR: 0.246,
};

export const VALID_DISCOUNT_CODES: Record<string, { percentOff: number; labelEn: string; labelAr: string }> = {
  MADAR10: { percentOff: 10, labelEn: '10% Private Flagship Privilege', labelAr: 'خصم ١٠٪ امتياز الدار الخاص' },
  ATELIER15: { percentOff: 15, labelEn: '15% Atelier Collectors Tier', labelAr: 'خصم ١٥٪ لنخبة المقتنين' },
};

export function convertFromSar(amountSar: number, currency: CurrencyCode): number {
  const rate = CURRENCY_RATES_FROM_SAR[currency] ?? 1;
  const converted = amountSar * rate;
  if (currency === 'KWD') {
    return Math.round(converted * 100) / 100;
  }
  return Math.round(converted);
}

export function formatMoney(amountSar: number, currency: CurrencyCode, locale: Locale): string {
  const value = convertFromSar(amountSar, currency);
  const intlLocale = locale === 'ar' ? 'ar-SA' : 'en-US';
  const decimals = currency === 'KWD' ? 2 : 0;
  try {
    return new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

export function computeDiscountPercent(priceSar: number, compareAtPriceSar?: number | null): number | null {
  if (!compareAtPriceSar || compareAtPriceSar <= priceSar) return null;
  const pct = Math.round(((compareAtPriceSar - priceSar) / compareAtPriceSar) * 100);
  return pct > 0 ? pct : null;
}

export function computeCartTotals(
  lines: CartLine[],
  discountCode: string | null | undefined,
  freeShippingThresholdSar = 1000,
  standardShippingFeeSar = 45,
  vatRate = 0.15
): CartTotals {
  const subtotalSar = lines.reduce((sum, l) => sum + l.unitPriceSar * Math.max(0, l.quantity), 0);
  const itemCount = lines.reduce((sum, l) => sum + Math.max(0, l.quantity), 0);
  const normalizedCode = (discountCode ?? '').trim().toUpperCase();
  const discountMeta = VALID_DISCOUNT_CODES[normalizedCode];
  const discountSar = discountMeta ? Math.round((subtotalSar * discountMeta.percentOff) / 100) : 0;
  const discountedSubtotal = Math.max(0, subtotalSar - discountSar);
  const qualifiesFreeShipping = discountedSubtotal >= freeShippingThresholdSar && discountedSubtotal > 0;
  const shippingSar = discountedSubtotal === 0 || qualifiesFreeShipping ? 0 : standardShippingFeeSar;
  const remainingForFreeShippingSar = Math.max(0, freeShippingThresholdSar - discountedSubtotal);
  const freeShippingProgress =
    freeShippingThresholdSar > 0
      ? Math.min(100, Math.round((discountedSubtotal / freeShippingThresholdSar) * 100))
      : 100;
  // Luxury GCC pricing displays VAT-inclusive or itemized calculation cleanly
  const vatSar = Math.round(discountedSubtotal * vatRate);
  const totalSar = discountedSubtotal + shippingSar;

  return {
    subtotalSar,
    discountSar,
    shippingSar,
    vatSar,
    totalSar,
    freeShippingProgress,
    remainingForFreeShippingSar,
    qualifiesFreeShipping,
    itemCount,
  };
}

export function findMatchingVariant(
  product: Product,
  selectedOptions: Record<string, string>
): ProductVariant | undefined {
  return (
    product.variants.find((variant) =>
      Object.entries(selectedOptions).every(([k, v]) => variant.selectedOptions[k] === v)
    ) ?? product.variants[0]
  );
}

export function isOptionValueAvailable(
  product: Product,
  optionName: string,
  optionValue: string,
  currentSelection: Record<string, string>
): boolean {
  const candidate = { ...currentSelection, [optionName]: optionValue };
  return product.variants.some((variant) => {
    const matchesTarget = variant.selectedOptions[optionName] === optionValue;
    const matchesOthers = Object.entries(candidate).every(
      ([key, val]) => !val || variant.selectedOptions[key] === val
    );
    return matchesTarget && matchesOthers && variant.availableForSale && variant.inventoryQuantity > 0;
  });
}

export type SortOption = 'featured' | 'newest' | 'best-selling' | 'price-asc' | 'price-desc';

export interface ProductFilterParams {
  query?: string;
  category?: string;
  brand?: string;
  color?: string;
  size?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  onDiscountOnly?: boolean;
  sort?: SortOption;
}

export function getLowestVariantPrice(product: Product): number {
  if (product.variants.length === 0) return 0;
  return Math.min(...product.variants.map((v) => v.priceSar));
}

export function productHasStock(product: Product): boolean {
  return product.variants.some((v) => v.availableForSale && v.inventoryQuantity > 0);
}

export function productHasDiscount(product: Product): boolean {
  return product.variants.some((v) => v.compareAtPriceSar && v.compareAtPriceSar > v.priceSar);
}

export function filterAndSortProducts(products: Product[], params: ProductFilterParams): Product[] {
  const q = (params.query ?? '').trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (params.category && params.category !== 'all' && p.categorySlug !== params.category) {
      return false;
    }
    if (params.brand && params.brand !== 'all' && p.brand.toLowerCase() !== params.brand.toLowerCase()) {
      return false;
    }
    if (params.color) {
      const hasColor = p.variants.some(
        (v) => v.selectedOptions['Color']?.toLowerCase() === params.color?.toLowerCase()
      );
      if (!hasColor) return false;
    }
    if (params.size) {
      const hasSize = p.variants.some(
        (v) => v.selectedOptions['Size']?.toLowerCase() === params.size?.toLowerCase()
      );
      if (!hasSize) return false;
    }
    const minP = getLowestVariantPrice(p);
    if (typeof params.minPrice === 'number' && !Number.isNaN(params.minPrice) && minP < params.minPrice) {
      return false;
    }
    if (typeof params.maxPrice === 'number' && !Number.isNaN(params.maxPrice) && minP > params.maxPrice) {
      return false;
    }
    if (params.inStockOnly && !productHasStock(p)) {
      return false;
    }
    if (params.onDiscountOnly && !productHasDiscount(p)) {
      return false;
    }
    if (q) {
      const skuMatch = p.variants.some((v) => v.sku.toLowerCase().includes(q));
      const textMatch =
        p.title.en.toLowerCase().includes(q) ||
        p.title.ar.toLowerCase().includes(q) ||
        p.subtitle.en.toLowerCase().includes(q) ||
        p.subtitle.ar.toLowerCase().includes(q) ||
        p.categoryName.en.toLowerCase().includes(q) ||
        p.categoryName.ar.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      if (!skuMatch && !textMatch) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (params.sort) {
    case 'newest':
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'best-selling':
      sorted.sort((a, b) => a.salesRank - b.salesRank);
      break;
    case 'price-asc':
      sorted.sort((a, b) => getLowestVariantPrice(a) - getLowestVariantPrice(b));
      break;
    case 'price-desc':
      sorted.sort((a, b) => getLowestVariantPrice(b) - getLowestVariantPrice(a));
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.salesRank - b.salesRank);
      break;
  }
  return sorted;
}
