import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  computeCartTotals,
  computeDiscountPercent,
  computeShopifyReadiness,
  filterAndSortProducts,
  findMatchingVariant,
  formatMoney,
  isOptionValueAvailable,
} from './commerce';
import { DEFAULT_PRODUCTS } from './catalog-data';
import { hasPermission, sanitizeSafeUrl, verifyShopifyHmac } from './security';
import { normalizeSafeShopifyDomain } from './security-client';

test('computeDiscountPercent returns rounded percentage only when compareAt > price', () => {
  assert.equal(computeDiscountPercent(1280, 1450), 12);
  assert.equal(computeDiscountPercent(1000, 1000), null);
  assert.equal(computeDiscountPercent(1000, null), null);
});

test('computeCartTotals computes discount, free shipping threshold, and totals', () => {
  const lines = [
    {
      id: 'l1',
      productId: 'p1',
      variantId: 'v1',
      handle: 'monolith-obsidian-oud-vessel',
      title: { en: 'Monolith', ar: 'مونوليث' },
      variantTitle: { en: 'Obsidian', ar: 'أوبسيديان' },
      sku: 'SKU-1',
      image: '/img.jpg',
      unitPriceSar: 780,
      quantity: 1,
      maxStock: 5,
    },
  ];
  const belowThreshold = computeCartTotals(lines, null, 1000, 45, 0.15);
  assert.equal(belowThreshold.subtotalSar, 780);
  assert.equal(belowThreshold.shippingSar, 45);
  assert.equal(belowThreshold.qualifiesFreeShipping, false);
  assert.equal(belowThreshold.remainingForFreeShippingSar, 220);
  assert.equal(belowThreshold.totalSar, 825);

  const withDiscount = computeCartTotals(
    [{ ...lines[0], quantity: 2 }],
    'MADAR10',
    1000,
    45,
    0.15
  );
  assert.equal(withDiscount.subtotalSar, 1560);
  assert.equal(withDiscount.discountSar, 156);
  assert.equal(withDiscount.qualifiesFreeShipping, true);
  assert.equal(withDiscount.shippingSar, 0);
  assert.equal(withDiscount.totalSar, 1404);
});

test('filterAndSortProducts supports bilingual search, SKU matching, and price sorting', () => {
  const arabicSearch = filterAndSortProducts(DEFAULT_PRODUCTS, { query: 'مبخرة' });
  assert.equal(arabicSearch.length, 1);
  assert.equal(arabicSearch[0].handle, 'monolith-obsidian-oud-vessel');

  const skuSearch = filterAndSortProducts(DEFAULT_PRODUCTS, { query: 'MD-FRG-004' });
  assert.equal(skuSearch.length, 1);
  assert.equal(skuSearch[0].handle, 'nuit-fume-obsidian-extrait');

  const sortedAsc = filterAndSortProducts(DEFAULT_PRODUCTS, { sort: 'price-asc' });
  assert.equal(sortedAsc[0].handle, 'nuit-fume-obsidian-extrait');
});

test('variant selection detects unavailable combinations accurately', () => {
  const coat = DEFAULT_PRODUCTS.find((p) => p.handle === 'sahara-draped-cashmere-coat')!;
  assert.equal(isOptionValueAvailable(coat, 'Size', 'L', { Color: 'Warm Sand' }), false);
  assert.equal(isOptionValueAvailable(coat, 'Size', 'M', { Color: 'Warm Sand' }), true);
  const matched = findMatchingVariant(coat, { Color: 'Obsidian', Size: 'M' });
  assert.equal(matched?.sku, 'MD-RTW-012-OB-M');
});

test('formatMoney formats currencies across locales', () => {
  const sarEn = formatMoney(1280, 'SAR', 'en');
  assert.ok(sarEn.includes('1,280'));
  const usdEn = formatMoney(1000, 'USD', 'en');
  assert.ok(usdEn.includes('$'));
});

test('verifyShopifyHmac validates real HMAC-SHA256 signatures safely', () => {
  const secret = 'shpss_test_secret_123';
  const payload = JSON.stringify({ id: 99, title: 'Updated' });
  const sig = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('base64');
  assert.equal(verifyShopifyHmac(payload, sig, secret), true);
  assert.equal(verifyShopifyHmac(payload, 'invalid-hmac', secret), false);
});

test('hasPermission enforces strict RBAC matrix and sanitizeSafeUrl blocks unsafe schemes', () => {
  assert.equal(hasPermission('SUPER_ADMIN', 'staff:manage'), true);
  assert.equal(hasPermission('ANALYST', 'staff:manage'), false);
  assert.equal(hasPermission('CUSTOMER_SUPPORT', 'reviews:moderate'), true);
  assert.equal(hasPermission('PRODUCT_MANAGER', 'orders:write'), false);

  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeUrl('data:text/html,xss'), null);
  assert.equal(sanitizeSafeUrl('//evil.com'), null);
  assert.equal(sanitizeSafeUrl('https://al-madar.vercel.app/checkout'), 'https://al-madar.vercel.app/checkout');
  assert.equal(sanitizeSafeUrl('/shop?category=all'), '/shop?category=all');
});

test('computeShopifyReadiness enters Editorial Preview Mode cleanly when keys are absent', () => {
  const unconfigured = computeShopifyReadiness({
    shopifyDomainConfigured: false,
    shopifyStorefrontConfigured: false,
    shopifyAdminConfigured: false,
  });
  assert.equal(unconfigured.previewMode, true);
  assert.equal(unconfigured.storefrontReady, false);
  assert.equal(unconfigured.adminReady, false);
  assert.deepEqual(unconfigured.missingEnvVars, [
    'SHOPIFY_STORE_DOMAIN',
    'SHOPIFY_STOREFRONT_ACCESS_TOKEN',
    'SHOPIFY_ADMIN_ACCESS_TOKEN',
  ]);

  const storefrontOnly = computeShopifyReadiness({
    shopifyDomainConfigured: true,
    shopifyStorefrontConfigured: true,
    shopifyAdminConfigured: false,
  });
  assert.equal(storefrontOnly.previewMode, false);
  assert.equal(storefrontOnly.storefrontReady, true);
  assert.equal(storefrontOnly.adminReady, false);
  assert.deepEqual(storefrontOnly.missingEnvVars, ['SHOPIFY_ADMIN_ACCESS_TOKEN']);
});

test('normalizeSafeShopifyDomain accepts valid store domains and blocks unsafe hosts/schemes', () => {
  assert.equal(normalizeSafeShopifyDomain('al-madar.myshopify.com'), 'al-madar.myshopify.com');
  assert.equal(normalizeSafeShopifyDomain('https://Shop.AlMadar.Luxury/'), 'shop.almadar.luxury');
  assert.equal(normalizeSafeShopifyDomain('localhost'), null);
  assert.equal(normalizeSafeShopifyDomain('http://127.0.0.1:8080'), null);
  assert.equal(normalizeSafeShopifyDomain('169.254.169.254'), null);
  assert.equal(normalizeSafeShopifyDomain('192.168.1.10'), null);
  assert.equal(normalizeSafeShopifyDomain('javascript:alert(1)'), null);
});
