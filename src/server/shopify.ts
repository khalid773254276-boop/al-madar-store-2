import { DEFAULT_COLLECTIONS, DEFAULT_PRODUCTS } from '../lib/catalog-data';
import type { CartLine, Collection, Product } from '../lib/commerce';

const SHOPIFY_API_VERSION = '2025-01';

let catalogCache: {
  products: Product[];
  collections: Collection[];
  fetchedAt: number;
  source: 'shopify' | 'catalog-fallback';
} | null = null;

const CACHE_TTL_MS = 60_000;

export function invalidateShopifyCache(reason: string): void {
  catalogCache = null;
  console.info(`[Shopify Cache] Revalidated (${reason}) at ${new Date().toISOString()}`);
}

export function isShopifyStorefrontConfigured(): boolean {
  return Boolean(
    process.env.SHOPIFY_STORE_DOMAIN?.trim() &&
      process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim()
  );
}

export function isShopifyAdminConfigured(): boolean {
  return Boolean(
    process.env.SHOPIFY_STORE_DOMAIN?.trim() &&
      process.env.SHOPIFY_ADMIN_ACCESS_TOKEN?.trim()
  );
}

async function storefrontGraphQL<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
  const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
  if (!domain || !token) {
    throw new Error('Shopify Storefront credentials are not configured.');
  }

  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const res = await fetch(`https://${cleanDomain}/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': token,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`Shopify Storefront API HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join('; '));
  }
  if (!payload.data) {
    throw new Error('Empty response from Shopify Storefront API');
  }
  return payload.data;
}

interface ShopifyProductEdge {
  node: {
    id: string;
    handle: string;
    title: string;
    description: string;
    vendor: string;
    productType: string;
    tags: string[];
    createdAt: string;
    titleAr?: { value: string } | null;
    subtitleEn?: { value: string } | null;
    subtitleAr?: { value: string } | null;
    descriptionAr?: { value: string } | null;
    images: { edges: Array<{ node: { url: string; altText: string | null } }> };
    options: Array<{ name: string; values: string[] }>;
    variants: {
      edges: Array<{
        node: {
          id: string;
          sku: string | null;
          title: string;
          availableForSale: boolean;
          quantityAvailable: number | null;
          price: { amount: string; currencyCode: string };
          compareAtPrice: { amount: string; currencyCode: string } | null;
          selectedOptions: Array<{ name: string; value: string }>;
        };
      }>;
    };
  };
}

export async function getCatalogData(): Promise<{
  products: Product[];
  collections: Collection[];
  source: 'shopify' | 'catalog-fallback';
}> {
  if (catalogCache && Date.now() - catalogCache.fetchedAt < CACHE_TTL_MS) {
    return {
      products: catalogCache.products,
      collections: catalogCache.collections,
      source: catalogCache.source,
    };
  }

  if (!isShopifyStorefrontConfigured()) {
    catalogCache = {
      products: DEFAULT_PRODUCTS,
      collections: DEFAULT_COLLECTIONS,
      fetchedAt: Date.now(),
      source: 'catalog-fallback',
    };
    return {
      products: DEFAULT_PRODUCTS,
      collections: DEFAULT_COLLECTIONS,
      source: 'catalog-fallback',
    };
  }

  try {
    const query = `
      query AlMadarCatalog {
        products(first: 50) {
          edges {
            node {
              id
              handle
              title
              description
              vendor
              productType
              tags
              createdAt
              titleAr: metafield(namespace: "almadar", key: "title_ar") { value }
              subtitleEn: metafield(namespace: "almadar", key: "subtitle_en") { value }
              subtitleAr: metafield(namespace: "almadar", key: "subtitle_ar") { value }
              descriptionAr: metafield(namespace: "almadar", key: "description_ar") { value }
              images(first: 6) {
                edges { node { url altText } }
              }
              options { name values }
              variants(first: 25) {
                edges {
                  node {
                    id
                    sku
                    title
                    availableForSale
                    quantityAvailable
                    price { amount currencyCode }
                    compareAtPrice { amount currencyCode }
                    selectedOptions { name value }
                  }
                }
              }
            }
          }
        }
      }
    `;
    const data = await storefrontGraphQL<{ products: { edges: ShopifyProductEdge[] } }>(query);
    if (!data.products.edges.length) {
      throw new Error('Shopify store returned 0 products');
    }

    const products: Product[] = data.products.edges.map(({ node }, idx) => {
      const catSlug = (node.productType || 'architectural-objects')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      return {
        id: node.id,
        handle: node.handle,
        title: {
          en: node.title,
          ar: node.titleAr?.value || node.title,
        },
        subtitle: {
          en: node.subtitleEn?.value || node.productType || 'AL-MADAR Edition',
          ar: node.subtitleAr?.value || node.productType || 'إصدار المدار',
        },
        description: {
          en: node.description || '',
          ar: node.descriptionAr?.value || node.description || '',
        },
        brand: node.vendor || 'AL-MADAR ATELIER',
        categorySlug: catSlug,
        categoryName: {
          en: node.productType || 'Collection',
          ar: node.productType || 'المجموعة',
        },
        tags: node.tags,
        images: node.images.edges.map((img) => ({
          url: img.node.url,
          altEn: img.node.altText || node.title,
          altAr: img.node.altText || node.titleAr?.value || node.title,
        })),
        options: node.options
          .filter((o) => o.name !== 'Title')
          .map((o) => ({
            name: o.name,
            nameAr: o.name === 'Color' ? 'اللون' : o.name === 'Size' ? 'المقاس' : o.name,
            values: o.values.map((v) => ({ value: v, labelEn: v, labelAr: v })),
          })),
        variants: node.variants.edges.map(({ node: v }) => {
          const selected: Record<string, string> = {};
          v.selectedOptions.forEach((opt) => {
            if (opt.name !== 'Title') selected[opt.name] = opt.value;
          });
          return {
            id: v.id,
            sku: v.sku || node.handle.toUpperCase(),
            titleEn: v.title === 'Default Title' ? 'Standard Edition' : v.title,
            titleAr: v.title === 'Default Title' ? 'الإصدار القياسي' : v.title,
            priceSar: Math.round(Number(v.price.amount)),
            compareAtPriceSar: v.compareAtPrice ? Math.round(Number(v.compareAtPrice.amount)) : null,
            inventoryQuantity: v.quantityAvailable ?? (v.availableForSale ? 5 : 0),
            availableForSale: v.availableForSale,
            selectedOptions: selected,
          };
        }),
        specs: [],
        featured: node.tags.includes('featured') || idx < 4,
        newArrival: idx < 4,
        bestSeller: idx < 4,
        editorsPick: idx < 3,
        createdAt: node.createdAt,
        salesRank: idx + 1,
      };
    });

    catalogCache = {
      products,
      collections: DEFAULT_COLLECTIONS,
      fetchedAt: Date.now(),
      source: 'shopify',
    };
    return { products, collections: DEFAULT_COLLECTIONS, source: 'shopify' };
  } catch (err) {
    console.warn('[Shopify] Storefront query failed, preserving graceful fallback:', (err as Error).message);
    return {
      products: DEFAULT_PRODUCTS,
      collections: DEFAULT_COLLECTIONS,
      source: 'catalog-fallback',
    };
  }
}

export async function createShopifyCheckoutSession(
  lines: CartLine[],
  discountCode?: string | null
): Promise<{ mode: 'shopify' | 'preview'; checkoutUrl: string | null; cartId: string | null }> {
  if (!isShopifyStorefrontConfigured()) {
    return { mode: 'preview', checkoutUrl: null, cartId: null };
  }

  const mutation = `
    mutation AlMadarCartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          id
          checkoutUrl
        }
        userErrors {
          field
          message
        }
      }
    }
  `;
  const data = await storefrontGraphQL<{
    cartCreate: {
      cart: { id: string; checkoutUrl: string } | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(mutation, {
    input: {
      lines: lines.map((l) => ({
        merchandiseId: l.variantId,
        quantity: l.quantity,
      })),
      discountCodes: discountCode ? [discountCode] : [],
    },
  });

  if (data.cartCreate.userErrors.length) {
    throw new Error(data.cartCreate.userErrors.map((e) => e.message).join('; '));
  }

  return {
    mode: 'shopify',
    checkoutUrl: data.cartCreate.cart?.checkoutUrl ?? null,
    cartId: data.cartCreate.cart?.id ?? null,
  };
}

// --- Shopify Admin GraphQL API (Ready for live SHOPIFY_ADMIN_ACCESS_TOKEN; graceful fallback in Preview Mode) ---
async function adminGraphQL<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
  const adminToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN?.trim();
  if (!domain || !adminToken) {
    throw new Error('Shopify Admin API credentials are not configured.');
  }

  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const res = await fetch(`https://${cleanDomain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': adminToken,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`Shopify Admin API HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join('; '));
  }
  if (!payload.data) {
    throw new Error('Empty response from Shopify Admin API');
  }
  return payload.data;
}

export async function fetchShopifyAdminStatus(): Promise<{
  mode: 'shopify-admin' | 'preview';
  shopName?: string;
  currencyCode?: string;
}> {
  if (!isShopifyAdminConfigured()) {
    return { mode: 'preview' };
  }
  try {
    const data = await adminGraphQL<{ shop: { name: string; currencyCode: string } }>(`
      query AlMadarAdminHealth {
        shop {
          name
          currencyCode
        }
      }
    `);
    return {
      mode: 'shopify-admin',
      shopName: data.shop.name,
      currencyCode: data.shop.currencyCode,
    };
  } catch (err) {
    console.warn('[Shopify Admin] Query failed, falling back to Preview Mode:', (err as Error).message);
    return { mode: 'preview' };
  }
}

export async function fetchShopifyAdminOrders(): Promise<{
  mode: 'shopify-admin' | 'preview';
  orders: Array<{
    id: string;
    name: string;
    email: string | null;
    createdAt: string;
    displayFinancialStatus: string;
    displayFulfillmentStatus: string;
    totalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
  }>;
}> {
  if (!isShopifyAdminConfigured()) {
    return { mode: 'preview', orders: [] };
  }
  try {
    const data = await adminGraphQL<{
      orders: {
        edges: Array<{
          node: {
            id: string;
            name: string;
            email: string | null;
            createdAt: string;
            displayFinancialStatus: string;
            displayFulfillmentStatus: string;
            totalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
          };
        }>;
      };
    }>(`
      query AlMadarRecentAdminOrders {
        orders(first: 20, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              name
              email
              createdAt
              displayFinancialStatus
              displayFulfillmentStatus
              totalPriceSet {
                shopMoney {
                  amount
                  currencyCode
                }
              }
            }
          }
        }
      }
    `);
    return {
      mode: 'shopify-admin',
      orders: data.orders.edges.map((e) => e.node),
    };
  } catch (err) {
    console.warn('[Shopify Admin] Orders query failed, using curated preview orders:', (err as Error).message);
    return { mode: 'preview', orders: [] };
  }
}

