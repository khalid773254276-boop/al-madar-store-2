import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  computeCartTotals,
  computeShopifyReadiness,
  filterAndSortProducts,
  type AdminRole,
  type CartLine,
  type CurrencyCode,
  type SortOption,
} from './src/lib/commerce';
import { hasPermission, sanitizeSafeUrl, verifyShopifyHmac, type AdminPermission } from './src/lib/security';
import { runMadarIntelligence } from './src/server/ai';
import {
  createShopifyCheckoutSession,
  fetchShopifyAdminStatus,
  getCatalogData,
  invalidateShopifyCache,
} from './src/server/shopify';
import {
  appendAuditLog,
  authenticateAdmin,
  claimFirstRunAdmin,
  createOrderRecord,
  findOrderForTracking,
  getAdminAuthState,
  getAllOrders,
  getAuditLogs,
  getCustomerProfile,
  getEditorial,
  getOrdersByEmail,
  getPublicStoreConfig,
  getReviews,
  getStaff,
  loginCustomer,
  moderateReview,
  registerCustomer,
  submitReview,
  subscribeNewsletter,
  syncCustomerWishlist,
  updateEditorial,
  updateOrderStatus,
  updateStaffRole,
  updateStoreSettings,
  verifySessionToken,
  type SessionClaims,
} from './src/server/store';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please pause briefly and try again.' });
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    return next();
  };
}

interface AuthedRequest extends Request {
  session?: SessionClaims;
}

function requireAdmin(permission: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.header('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const claims = verifySessionToken(token);
    if (!claims || claims.kind !== 'admin' || !claims.role) {
      return res.status(401).json({ error: 'Admin authentication required.' });
    }
    if (!hasPermission(claims.role, permission)) {
      return res.status(403).json({ error: `Role ${claims.role} lacks permission ${permission}.` });
    }
    req.session = claims;
    return next();
  };
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.header('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const claims = verifySessionToken(token);
  if (!claims || claims.kind !== 'customer') {
    return res.status(401).json({ error: 'Customer authentication required.' });
  }
  req.session = claims;
  return next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (no X-Frame-Options because AI Studio renders inside an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // 1. Shopify Webhook endpoint MUST receive raw body BEFORE express.json()
  app.post(
    '/api/webhooks/shopify',
    express.raw({ type: 'application/json' }),
    (req, res) => {
      const secret = process.env.SHOPIFY_WEBHOOK_SECRET?.trim();
      if (!secret) {
        return res.status(503).json({ error: 'SHOPIFY_WEBHOOK_SECRET is not configured.' });
      }
      const hmacHeader = req.header('x-shopify-hmac-sha256');
      const topic = req.header('x-shopify-topic') || 'unknown';
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ''));
      if (!verifyShopifyHmac(rawBuf, hmacHeader, secret)) {
        return res.status(401).json({ error: 'Invalid Shopify HMAC signature.' });
      }

      if (
        topic === 'products/update' ||
        topic === 'products/delete' ||
        topic === 'inventory_levels/update' ||
        topic === 'collections/update'
      ) {
        invalidateShopifyCache(`webhook:${topic}`);
      }
      appendAuditLog('shopify-webhook@system', 'SUPER_ADMIN', 'WEBHOOK_RECEIVED', topic, 'Verified HMAC and revalidated cache.');
      return res.status(200).json({ ok: true, topic, revalidated: true });
    }
  );

  // Standard JSON parser for all remaining routes
  app.use(express.json({ limit: '1mb' }));

  // 2. Public SEO endpoints
  app.get('/robots.txt', (_req, res) => {
    const base = (process.env.APP_URL || 'https://al-madar.vercel.app').replace(/\/$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const base = (process.env.APP_URL || 'https://al-madar.vercel.app').replace(/\/$/, '');
    const { products, collections } = await getCatalogData();
    const staticPaths = [
      '/',
      '/shop',
      '/categories',
      '/about',
      '/contact',
      '/faq',
      '/reviews',
      '/track-order',
      '/policies/shipping',
      '/policies/returns',
      '/policies/privacy',
      '/policies/terms',
    ];
    const urls = [
      ...staticPaths,
      ...collections.map((c) => `/categories/${c.slug}`),
      ...products.map((p) => `/products/${p.handle}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${base}${u}</loc><changefreq>daily</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // 3. Public Storefront APIs
  app.get('/api/bootstrap', async (_req, res) => {
    const { products, collections, source } = await getCatalogData();
    res.json({
      products,
      collections,
      catalogSource: source,
      editorial: getEditorial(),
      reviews: getReviews(false),
      settings: getPublicStoreConfig(),
    });
  });

  app.get('/api/products', rateLimit(60, 60_000), async (req, res) => {
    const { products } = await getCatalogData();
    const filtered = filterAndSortProducts(products, {
      query: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      brand: typeof req.query.brand === 'string' ? req.query.brand : undefined,
      color: typeof req.query.color === 'string' ? req.query.color : undefined,
      size: typeof req.query.size === 'string' ? req.query.size : undefined,
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      inStockOnly: req.query.inStock === 'true',
      onDiscountOnly: req.query.discount === 'true',
      sort: (typeof req.query.sort === 'string' ? req.query.sort : 'featured') as SortOption,
    });
    res.json({ products: filtered, total: filtered.length });
  });

  // Server-authoritative Cart & Shopify Checkout creation
  const checkoutSchema = z.object({
    lines: z
      .array(
        z.object({
          variantId: z.string().min(1),
          quantity: z.number().int().min(1).max(20),
        })
      )
      .min(1),
    discountCode: z.string().max(40).optional().nullable(),
    currency: z.enum(['SAR', 'AED', 'KWD', 'QAR', 'USD', 'EUR']).optional().default('SAR'),
    customerEmail: z.string().email().optional(),
    customerName: z.string().min(2).max(80).optional(),
    confirmPreviewOrder: z.boolean().optional(),
  });

  app.post('/api/checkout', rateLimit(20, 60_000), async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart payload.', issues: parsed.error.issues });
    }

    const { products } = await getCatalogData();
    const verifiedLines: CartLine[] = [];

    for (const item of parsed.data.lines) {
      let matchedProduct = undefined;
      let matchedVariant = undefined;
      for (const p of products) {
        const v = p.variants.find((vr) => vr.id === item.variantId);
        if (v) {
          matchedProduct = p;
          matchedVariant = v;
          break;
        }
      }
      if (!matchedProduct || !matchedVariant) {
        return res.status(400).json({ error: `Variant ${item.variantId} not found.` });
      }
      if (!matchedVariant.availableForSale || matchedVariant.inventoryQuantity < item.quantity) {
        return res.status(409).json({
          error: `Insufficient inventory for ${matchedProduct.title.en} (${matchedVariant.titleEn}). Available: ${matchedVariant.inventoryQuantity}`,
        });
      }
      verifiedLines.push({
        id: matchedVariant.id,
        productId: matchedProduct.id,
        variantId: matchedVariant.id,
        handle: matchedProduct.handle,
        title: matchedProduct.title,
        variantTitle: { en: matchedVariant.titleEn, ar: matchedVariant.titleAr },
        sku: matchedVariant.sku,
        image: matchedProduct.images[0]?.url || '',
        unitPriceSar: matchedVariant.priceSar,
        compareAtPriceSar: matchedVariant.compareAtPriceSar,
        quantity: item.quantity,
        maxStock: matchedVariant.inventoryQuantity,
      });
    }

    const settings = getPublicStoreConfig();
    const totals = computeCartTotals(
      verifiedLines,
      parsed.data.discountCode,
      settings.freeShippingThresholdSar,
      settings.standardShippingFeeSar,
      settings.vatRate
    );

    try {
      const session = await createShopifyCheckoutSession(verifiedLines, parsed.data.discountCode);
      const safeCheckoutUrl = session.checkoutUrl ? sanitizeSafeUrl(session.checkoutUrl) : null;

      if (session.mode === 'preview' && parsed.data.confirmPreviewOrder) {
        const orderNumber = `ALM-${Math.floor(1050 + Math.random() * 8900)}`;
        const created = createOrderRecord({
          id: `gid://shopify/Order/${Date.now()}`,
          orderNumber,
          customerEmail: parsed.data.customerEmail || 'guest@almadar.luxury',
          customerPhone: '+966500000000',
          customerName: parsed.data.customerName || 'AL-MADAR Patron',
          createdAt: new Date().toISOString(),
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          fulfillmentStatus: 'UNFULFILLED',
          shippingAddress: {
            city: 'Riyadh',
            country: 'Saudi Arabia',
            street: 'Flagship Courier Dispatch',
          },
          lines: verifiedLines.map((l) => ({
            title: l.title,
            variantTitle: l.variantTitle,
            sku: l.sku,
            image: l.image,
            quantity: l.quantity,
            unitPriceSar: l.unitPriceSar,
          })),
          subtotalSar: totals.subtotalSar,
          discountSar: totals.discountSar,
          shippingSar: totals.shippingSar,
          vatSar: totals.vatSar,
          totalSar: totals.totalSar,
          currency: parsed.data.currency as CurrencyCode,
        });
        return res.json({ mode: 'preview', totals, order: created, checkoutUrl: null });
      }

      return res.json({
        mode: session.mode,
        checkoutUrl: safeCheckoutUrl,
        cartId: session.cartId,
        totals,
      });
    } catch (err) {
      return res.status(502).json({ error: (err as Error).message });
    }
  });

  // Newsletter & Contact
  app.post('/api/newsletter', rateLimit(10, 60_000), (req, res) => {
    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    return res.json(subscribeNewsletter(parsed.data.email));
  });

  app.post('/api/contact', rateLimit(10, 60_000), (req, res) => {
    const schema = z.object({
      name: z.string().min(2).max(100),
      email: z.string().email(),
      subject: z.string().min(2).max(120),
      message: z.string().min(10).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please complete all inquiry fields.' });
    }
    return res.json({ ok: true, reference: `CNG-${Math.floor(10000 + Math.random() * 89999)}` });
  });

  // Reviews
  app.post('/api/reviews', rateLimit(8, 60_000), async (req, res) => {
    const schema = z.object({
      productHandle: z.string().min(1),
      authorName: z.string().min(2).max(80),
      authorEmail: z.string().email(),
      rating: z.number().int().min(1).max(5),
      title: z.string().min(2).max(120),
      comment: z.string().min(8).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please fill out all review fields.' });
    }
    const { products } = await getCatalogData();
    const product = products.find((p) => p.handle === parsed.data.productHandle);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    try {
      const review = submitReview({
        ...parsed.data,
        productTitle: product.title,
      });
      return res.status(201).json({ review });
    } catch (err) {
      if ((err as Error).message === 'DUPLICATE_REVIEW') {
        return res.status(409).json({ error: 'A review from this email already exists for this piece.' });
      }
      return res.status(500).json({ error: 'Could not submit review.' });
    }
  });

  // Self-service Order Tracking
  app.post('/api/orders/track', rateLimit(15, 60_000), (req, res) => {
    const schema = z.object({
      orderNumber: z.string().min(3).max(40),
      contact: z.string().min(4).max(120),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide both order number and email/phone.' });
    }
    const order = findOrderForTracking(parsed.data.orderNumber, parsed.data.contact);
    if (!order) {
      return res.status(404).json({ error: 'No matching order found. Please verify your details.' });
    }
    return res.json({ order });
  });

  // Customer Authentication & Account APIs
  app.post('/api/auth/register', rateLimit(10, 60_000), (req, res) => {
    const schema = z.object({
      name: z.string().min(2).max(80),
      email: z.string().email(),
      phone: z.string().min(6).max(30),
      password: z.string().min(8).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid registration details. Password must be at least 8 characters.' });
    }
    try {
      const result = registerCustomer(parsed.data);
      return res.status(201).json(result);
    } catch {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
  });

  app.post('/api/auth/login', rateLimit(12, 60_000), (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const result = loginCustomer(parsed.data.email, parsed.data.password);
    if (!result) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    return res.json(result);
  });

  app.get('/api/account/me', requireCustomer, (req: AuthedRequest, res) => {
    const profile = getCustomerProfile(req.session!.email);
    const orders = getOrdersByEmail(req.session!.email);
    return res.json({ user: profile, orders });
  });

  app.put('/api/account/wishlist', requireCustomer, (req: AuthedRequest, res) => {
    const schema = z.object({ handles: z.array(z.string()).max(100) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid wishlist payload.' });
    }
    const synced = syncCustomerWishlist(req.session!.email, parsed.data.handles);
    return res.json({ wishlistHandles: synced });
  });

  // 4. Madar Intelligence AI Endpoints (Server-Side Gemini API)
  app.post('/api/ai/concierge', rateLimit(15, 60_000), async (req, res) => {
    const schema = z.object({
      prompt: z.string().min(2).max(600),
      locale: z.enum(['en', 'ar']).default('en'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a concise question.' });
    }
    const { products } = await getCatalogData();
    const result = await runMadarIntelligence({
      mode: 'concierge',
      locale: parsed.data.locale,
      prompt: parsed.data.prompt,
      products,
    });
    if (!result.available) {
      return res.status(result.code === 'MISSING_API_KEY' ? 503 : 502).json(result);
    }
    return res.json(result);
  });

  app.post('/api/ai/copilot', rateLimit(20, 60_000), requireAdmin('ai:copilot'), async (req, res) => {
    const schema = z.object({
      prompt: z.string().min(2).max(800),
      locale: z.enum(['en', 'ar']).default('en'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }
    const { products } = await getCatalogData();
    const result = await runMadarIntelligence({
      mode: 'copilot',
      locale: parsed.data.locale,
      prompt: parsed.data.prompt,
      products,
    });
    if (!result.available) {
      return res.status(result.code === 'MISSING_API_KEY' ? 503 : 502).json(result);
    }
    return res.json(result);
  });

  // 5. Protected Admin Authentication & RBAC Command Cockpit Routes
  app.get('/api/admin/auth/status', (_req, res) => {
    const config = getPublicStoreConfig();
    const shopifyReadiness = computeShopifyReadiness({
      shopifyDomainConfigured: config.shopifyDomainConfigured,
      shopifyStorefrontConfigured: config.shopifyStorefrontConfigured,
      shopifyAdminConfigured: config.shopifyAdminConfigured,
    });
    res.json({
      ...getAdminAuthState(),
      shopifyReadiness,
    });
  });

  app.post('/api/admin/auth/setup', rateLimit(5, 60_000), (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      passcode: z.string().min(8).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid email and passcode of at least 8 characters.' });
    }
    try {
      const auth = claimFirstRunAdmin(parsed.data.email, parsed.data.passcode);
      return res.status(201).json(auth);
    } catch (err) {
      return res.status(409).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/auth/login', rateLimit(10, 60_000), (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      passcode: z.string().min(1),
      role: z
        .enum([
          'SUPER_ADMIN',
          'STORE_MANAGER',
          'PRODUCT_MANAGER',
          'ORDER_MANAGER',
          'CUSTOMER_SUPPORT',
          'ANALYST',
        ])
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Email and passcode are required.' });
    }
    const auth = authenticateAdmin(parsed.data.email, parsed.data.passcode, parsed.data.role as AdminRole | undefined);
    if (!auth) {
      return res.status(401).json({ error: 'Invalid administrative credentials.' });
    }
    return res.json(auth);
  });

  app.get('/api/admin/cockpit', requireAdmin('overview:read'), async (req: AuthedRequest, res) => {
    const role = req.session!.role!;
    const { products, collections, source } = await getCatalogData();
    const orders = hasPermission(role, 'orders:read') ? getAllOrders() : [];
    const reviews = hasPermission(role, 'reviews:moderate') ? getReviews(true) : getReviews(false);
    const staff = hasPermission(role, 'staff:manage') ? getStaff() : [];
    const auditLogs = hasPermission(role, 'audit:read') ? getAuditLogs() : [];
    const settings = getPublicStoreConfig();
    const shopifyReadiness = computeShopifyReadiness({
      shopifyDomainConfigured: settings.shopifyDomainConfigured,
      shopifyStorefrontConfigured: settings.shopifyStorefrontConfigured,
      shopifyAdminConfigured: settings.shopifyAdminConfigured,
    });
    const adminHealth = await fetchShopifyAdminStatus();

    res.json({
      actor: {
        email: req.session!.email,
        name: req.session!.name,
        role,
      },
      catalogSource: source,
      shopifyReadiness,
      shopifyAdminHealth: adminHealth,
      products: hasPermission(role, 'products:read') ? products : [],
      collections,
      orders,
      reviews,
      staff,
      auditLogs,
      editorial: getEditorial(),
      settings,
    });
  });

  app.put('/api/admin/editorial', requireAdmin('editorial:write'), (req: AuthedRequest, res) => {
    const updated = updateEditorial(req.body, req.session!.email, req.session!.role!);
    return res.json({ editorial: updated });
  });

  app.put('/api/admin/settings', requireAdmin('settings:write'), (req: AuthedRequest, res) => {
    const schema = z.object({
      freeShippingThresholdSar: z.number().min(0).max(50000).optional(),
      standardShippingFeeSar: z.number().min(0).max(1000).optional(),
      expressShippingFeeSar: z.number().min(0).max(2000).optional(),
      whatsappConciergeNumber: z.string().min(6).max(25).optional(),
      madarIntelligenceEnabled: z.boolean().optional(),
      maintenanceMode: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid settings payload.' });
    }
    const updated = updateStoreSettings(parsed.data, req.session!.email, req.session!.role!);
    return res.json({ settings: updated });
  });

  app.patch('/api/admin/reviews/:id', requireAdmin('reviews:moderate'), (req: AuthedRequest, res) => {
    const schema = z.object({ status: z.enum(['APPROVED', 'REJECTED']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const updated = moderateReview(req.params.id, parsed.data.status, req.session!.email, req.session!.role!);
    if (!updated) return res.status(404).json({ error: 'Review not found.' });
    return res.json({ review: updated });
  });

  app.patch('/api/admin/orders/:id', requireAdmin('orders:write'), (req: AuthedRequest, res) => {
    const schema = z.object({
      status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }
    const updated = updateOrderStatus(req.params.id, parsed.data.status, req.session!.email, req.session!.role!);
    if (!updated) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ order: updated });
  });

  app.patch('/api/admin/staff/:id', requireAdmin('staff:manage'), (req: AuthedRequest, res) => {
    const schema = z.object({
      role: z.enum([
        'SUPER_ADMIN',
        'STORE_MANAGER',
        'PRODUCT_MANAGER',
        'ORDER_MANAGER',
        'CUSTOMER_SUPPORT',
        'ANALYST',
      ]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    const updated = updateStaffRole(req.params.id, parsed.data.role, req.session!.email, req.session!.role!);
    if (!updated) return res.status(404).json({ error: 'Staff member not found.' });
    return res.json({ member: updated });
  });

  // 6. Vite dev middleware or Production static serving
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AL-MADAR Flagship Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AL-MADAR server:', err);
  process.exit(1);
});
