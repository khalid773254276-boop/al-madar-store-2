import { DEFAULT_COLLECTIONS } from './catalog-data';
import type { CartLine, Collection, Product } from './commerce';
import { normalizeSafeShopifyDomain } from './preferences';
import { sanitizeSafeUrl } from './security-client';

const SHOPIFY_STOREFRONT_API_VERSION = '2025-01';

async function clientStorefrontGraphQL<T>(
  storeDomain: string,
  storefrontToken: string,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const safeHost = normalizeSafeShopifyDomain(storeDomain);
  if (!safeHost) {
    throw new Error('Invalid Shopify store domain.');
  }
  const cleanToken = storefrontToken.trim();
  if (!cleanToken) {
    throw new Error('Missing Shopify Storefront Access Token.');
  }

  const res = await fetch(
    `https://${safeHost}/api/${SHOPIFY_STOREFRONT_API_VERSION}/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': cleanToken,
      },
      body: JSON.stringify({ query, variables }),
    }
  );

  if (!res.ok) {
    throw new Error(`Shopify Storefront API HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join('; '));
  }
  if (!payload.data) {
    throw new Error('Empty response from Shopify Storefront API.');
  }
  return payload.data;
}

export async function testClientShopifyStorefront(
  storeDomain: string,
  storefrontToken: string
): Promise<{ shopName: string; primaryDomainUrl: string }> {
  const data = await clientStorefrontGraphQL<{
    shop: { name: string; primaryDomain: { url: string } };
  }>(
    storeDomain,
    storefrontToken,
    `
      query AlMadarShopTest {
        shop {
          name
          primaryDomain {
            url
          }
        }
      }
    `
  );
  return {
    shopName: data.shop.name,
    primaryDomainUrl: data.shop.primaryDomain?.url || `https://${storeDomain}`,
  };
}

interface StorefrontProductNode {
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
}

export async function fetchClientShopifyCatalog(
  storeDomain: string,
  storefrontToken: string
): Promise<{ products: Product[]; collections: Collection[] }> {
  const query = `
    query AlMadarClientCatalog {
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

  const data = await clientStorefrontGraphQL<{
    products: { edges: Array<{ node: StorefrontProductNode }> };
  }>(storeDomain, storefrontToken, query);

  if (!data.products.edges.length) {
    throw new Error('Connected Shopify store has 0 published products.');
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
      images: node.images.edges
        .map((img) => ({
          url: sanitizeSafeUrl(img.node.url) || '',
          altEn: img.node.altText || node.title,
          altAr: img.node.altText || node.titleAr?.value || node.title,
        }))
        .filter((img) => Boolean(img.url)),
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

  return { products, collections: DEFAULT_COLLECTIONS };
}

export async function createClientShopifyCheckout(
  storeDomain: string,
  storefrontToken: string,
  lines: CartLine[],
  discountCode?: string | null
): Promise<{ checkoutUrl: string; cartId: string }> {
  const mutation = `
    mutation AlMadarClientCartCreate($input: CartInput!) {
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

  const data = await clientStorefrontGraphQL<{
    cartCreate: {
      cart: { id: string; checkoutUrl: string } | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(storeDomain, storefrontToken, mutation, {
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

  const safeCheckoutUrl = sanitizeSafeUrl(data.cartCreate.cart?.checkoutUrl ?? '');
  if (!safeCheckoutUrl) {
    throw new Error('Shopify did not return a valid checkout URL.');
  }

  return {
    checkoutUrl: safeCheckoutUrl,
    cartId: data.cartCreate.cart?.id || '',
  };
}
