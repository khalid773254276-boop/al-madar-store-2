import { GoogleGenAI } from '@google/genai';
import type { Locale, Product } from '../lib/commerce';
import { getAllOrders, getPublicStoreConfig } from './store';

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function runMadarIntelligence(params: {
  mode: 'concierge' | 'copilot';
  locale: Locale;
  prompt: string;
  products: Product[];
}): Promise<{ available: boolean; reply?: string; error?: string; code?: string }> {
  const settings = getPublicStoreConfig();
  if (!settings.madarIntelligenceEnabled) {
    return {
      available: false,
      code: 'FEATURE_DISABLED',
      error:
        params.locale === 'ar'
          ? 'خدمة ذكاء المدار متوقفة حالياً من إعدادات المتجر.'
          : 'Madar Intelligence is currently disabled in Store Settings.',
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      available: false,
      code: 'MISSING_API_KEY',
      error:
        params.locale === 'ar'
          ? 'مفتاح Gemini API غير مضاف في البيئة الحالية. يرجى تفعيله في أسرار الإعدادات.'
          : 'Gemini API key is not configured in the server environment. Set GEMINI_API_KEY in Secrets to enable live responses.',
    };
  }

  const catalogSnapshot = params.products.map((p) => ({
    handle: p.handle,
    titleEn: p.title.en,
    titleAr: p.title.ar,
    category: p.categoryName.en,
    brand: p.brand,
    specs: p.specs,
    variants: p.variants.map((v) => ({
      sku: v.sku,
      title: v.titleEn,
      priceSar: v.priceSar,
      compareAtPriceSar: v.compareAtPriceSar,
      stock: v.inventoryQuantity,
      available: v.availableForSale,
    })),
  }));

  const orders = params.mode === 'copilot' ? getAllOrders() : [];
  const lowStock = params.products.flatMap((p) =>
    p.variants
      .filter((v) => v.inventoryQuantity <= 3)
      .map((v) => ({ product: p.title.en, sku: v.sku, stock: v.inventoryQuantity }))
  );

  const systemInstruction =
    params.mode === 'copilot'
      ? `You are MADAR INTELLIGENCE (ذكاء المدار), the executive luxury retail copilot for AL-MADAR's administration team.
Reply in ${params.locale === 'ar' ? 'refined Modern Standard Arabic' : 'concise, refined British/editorial English'}.
Be strictly grounded ONLY in the live JSON store data provided below. Never invent SKUs, revenue figures, or stock levels.
Live Catalog: ${JSON.stringify(catalogSnapshot)}
Low Stock Alerts: ${JSON.stringify(lowStock)}
Recent Orders Summary: ${JSON.stringify(
          orders.map((o) => ({
            orderNumber: o.orderNumber,
            status: o.status,
            totalSar: o.totalSar,
            currency: o.currency,
          }))
        )}`
      : `You are MADAR INTELLIGENCE (ذكاء المدار), the private luxury stylist and concierge for AL-MADAR (المدار) — "The Art of Refined Living".
Reply in ${params.locale === 'ar' ? 'refined, warm, elevated Arabic' : 'calm, architectural luxury English'}.
Recommend ONLY real pieces from the live catalog JSON below. Mention exact prices in SAR, real availability, and product handles (e.g., /products/monolith-obsidian-oud-vessel). Never invent products, specs, or discounts. Keep answers concise (under 140 words) and tactile.
Live Catalog: ${JSON.stringify(catalogSnapshot)}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: params.prompt,
      config: {
        systemInstruction,
      },
    });
    return {
      available: true,
      reply: response.text ?? '',
    };
  } catch (err) {
    const msg = (err as Error).message || 'AI request failed';
    console.error('[Madar Intelligence] Gemini API error:', msg);
    return {
      available: false,
      code: 'UPSTREAM_ERROR',
      error:
        params.locale === 'ar'
          ? 'تعذر الاتصال بخدمة ذكاء المدار مؤقتاً. يرجى المحاولة لاحقاً.'
          : `Madar Intelligence could not complete the request: ${msg}`,
    };
  }
}
