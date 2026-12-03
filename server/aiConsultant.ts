import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { type Product } from '../src/data/products.ts';
import { getActiveCatalogProducts } from './catalogStore.ts';

export interface ClientChatMessage {
  role: 'user' | 'assistant';
  text: string;
  recommendedIds?: string[];
}

export interface ClientStoreSnapshot {
  cartItems: Array<{ id: string; name: string; price: number; qty: number }>;
  wishlistIds: string[];
  recentlyViewedIds: string[];
  currentPath?: string;
  activeProductId?: string | null;
}

export type ShoppingActionType =
  | 'ADD_TO_CART'
  | 'REMOVE_FROM_CART'
  | 'ADD_TO_WISHLIST'
  | 'OPEN_PRODUCT'
  | 'BUY_NOW'
  | 'OPEN_CART'
  | 'OPEN_CHECKOUT';

export interface ValidatedAction {
  type: ShoppingActionType;
  productId?: string;
  quantity?: number;
}

export interface HydratedRecommendation {
  product: Product;
  reason: string;
}

export interface HydratedBudgetBreakdown {
  budgetAmount: number;
  items: Array<{ id: string; name: string; price: number; category: string }>;
  total: number;
  remainingBudget: number;
}

export interface HydratedComparison {
  items: Product[];
  verdict: string;
}

export interface AssistantApiResponse {
  source: 'gemini' | 'catalog-fallback';
  reply: string;
  recommendations: HydratedRecommendation[];
  followUpChips: string[];
  budgetBreakdown: HydratedBudgetBreakdown | null;
  comparison: HydratedComparison | null;
  actions: ValidatedAction[];
}

const VALID_ACTIONS = new Set<ShoppingActionType>([
  'ADD_TO_CART',
  'REMOVE_FROM_CART',
  'ADD_TO_WISHLIST',
  'OPEN_PRODUCT',
  'BUY_NOW',
  'OPEN_CART',
  'OPEN_CHECKOUT',
]);

function getLiveCatalogSnapshot(): {
  products: Product[];
  productMap: Map<string, Product>;
  compactJson: string;
} {
  const products = getActiveCatalogProducts();
  const productMap = new Map<string, Product>(products.map((p) => [p.id, p]));
  const compactJson = JSON.stringify(
    products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      subCategory: p.subCategory,
      volume: p.volume,
      price: p.price,
      oldPrice: p.oldPrice,
      rating: p.rating,
      reviews: p.reviews,
      inStock: p.inStock && p.stockCount > 0,
      stockCount: p.stockCount,
      badge: p.badge,
      collection: p.collection,
      desc: p.desc,
      ingredients: p.ingredients,
    }))
  );
  return { products, productMap, compactJson };
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseBudgetFromText(text: string): number | null {
  const normalized = text.replace(/,/g, '');
  const patterns = [
    /(?:under|below|within|budget|have|rs\.?|pkr)\s*[:\-]?\s*(\d{3,6})/i,
    /(\d{3,6})\s*(?:rs|pkr|rupees)/i,
  ];
  for (const re of patterns) {
    const match = normalized.match(re);
    if (match && match[1]) {
      const val = Number(match[1]);
      if (Number.isFinite(val) && val >= 500 && val <= 200000) {
        return val;
      }
    }
  }
  return null;
}

function scoreProductForQuery(p: Product, queryLower: string, maxBudget: number | null): number {
  let score = 0;
  const tokens = queryLower
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const haystack = `${p.name} ${p.category} ${p.subCategory} ${p.desc} ${p.ingredients} ${p.badge}`.toLowerCase();

  if (maxBudget !== null) {
    if (p.price <= maxBudget) score += 12;
    else score -= 40;
  }

  for (const tok of tokens) {
    if (p.name.toLowerCase().includes(tok)) score += 10;
    if (p.subCategory.toLowerCase().includes(tok)) score += 9;
    if (p.category.toLowerCase().includes(tok)) score += 7;
    if (haystack.includes(tok)) score += 4;
  }

  if (/salon|parlour|parlor|bridal|wax|facial kit|keratin|manicure|pedicure|bleach/i.test(queryLower)) {
    if (p.category === 'Beauty Parlour & Salon') score += 14;
  }
  if (/best\s*seller|popular|top/i.test(queryLower) && p.isBestSeller) {
    score += 15;
  }
  if (/new|latest|arrival/i.test(queryLower) && p.isNew) {
    score += 12;
  }
  if (/gift|present|bundle|set|kit/i.test(queryLower) && /kit|set|trio|duo|bundle|perfume/i.test(p.name)) {
    score += 10;
  }
  if (/dry\s*skin|hydrat|moisturiz/i.test(queryLower) && /hyaluronic|ceramide|hydra|oat|shea|moisturiz/i.test(haystack)) {
    score += 10;
  }
  if (/dry\s*hair|frizzy|damaged/i.test(queryLower) && /keratin|argan|coconut|avocado|moisture|repair/i.test(haystack)) {
    score += 10;
  }
  if (/party|glam|wedding|bridal/i.test(queryLower) && (p.category === 'Makeup' || /bridal|palette|lipstick|glow/i.test(haystack))) {
    score += 9;
  }
  if (p.inStock) score += 3;
  score += p.rating;
  return score;
}

export function runCatalogSmartFinder(
  message: string,
  history: ClientChatMessage[],
  snapshot: ClientStoreSnapshot
): AssistantApiResponse {
  const { products: liveProducts, productMap } = getLiveCatalogSnapshot();
  const queryLower = message.toLowerCase();
  const budget = parseBudgetFromText(message);

  // Detect referenced products from recent assistant messages for action/compare shortcuts
  const lastAssistantRecIds =
    [...history].reverse().find((m) => m.role === 'assistant' && m.recommendedIds?.length)
      ?.recommendedIds || [];
  const referencedProducts = lastAssistantRecIds
    .map((id) => productMap.get(id))
    .filter((p): p is Product => Boolean(p));

  const wantsCartAdd = /\b(add|put)\b.*\bcart\b|\badd\s+this\b|\badd\s+first\b/i.test(queryLower);
  const wantsWishlistAdd = /\bwishlist\b|\bsave\b.*\blater\b/i.test(queryLower);
  const wantsBuyNow = /\bbuy\s*now\b|\bwant\s+to\s+buy\b|\border\s+this\b/i.test(queryLower);
  const wantsCartView = /\b(view|open|show)\b.*\bcart\b|\bmy\s+bag\b/i.test(queryLower);
  const wantsCheckout = /\bcheckout\b|\bproceed\b/i.test(queryLower);
  const wantsRemove = /\bremove\b.*\bcart\b/i.test(queryLower);
  const wantsCompare = /\bcompare\b|\bwhich.*better\b|\bvs\b|\bdifference\b/i.test(queryLower);

  const actions: ValidatedAction[] = [];

  if (wantsCartView) {
    actions.push({ type: 'OPEN_CART' });
    return {
      source: 'catalog-fallback',
      reply: `Opening your shopping bag! You currently have ${snapshot.cartItems.reduce((s, i) => s + i.qty, 0)} item(s) saved.`,
      recommendations: [],
      followUpChips: ['Proceed to checkout', 'Find skincare under Rs. 3,000', 'Show best-selling products'],
      budgetBreakdown: null,
      comparison: null,
      actions,
    };
  }

  if (wantsCheckout) {
    actions.push({ type: 'OPEN_CHECKOUT' });
    return {
      source: 'catalog-fallback',
      reply: 'Taking you straight to Checkout where you can confirm your delivery details and send your order on WhatsApp.',
      recommendations: [],
      followUpChips: ['Find gifts under Rs. 4,000', 'Show best-selling products'],
      budgetBreakdown: null,
      comparison: null,
      actions,
    };
  }

  if (wantsRemove && snapshot.cartItems.length > 0) {
    const target =
      snapshot.cartItems.find((item) =>
        queryLower.includes(item.name.toLowerCase().split(' ')[0])
      ) || snapshot.cartItems[0];
    actions.push({ type: 'REMOVE_FROM_CART', productId: target.id });
    return {
      source: 'catalog-fallback',
      reply: `Removed ${target.name} from your shopping bag.`,
      recommendations: [],
      followUpChips: ['View my shopping cart', 'Recommend a replacement product'],
      budgetBreakdown: null,
      comparison: null,
      actions,
    };
  }

  // Score catalog
  const scored = liveProducts
    .filter((p) => p.inStock && p.stockCount > 0)
    .map((p) => ({
      product: p,
      score: scoreProductForQuery(p, queryLower, budget),
    }))
    .sort((a, b) => b.score - a.score || b.product.popularity - a.product.popularity);

  const topMatches = scored.slice(0, 4).map((x) => x.product);
  const targetForSingleAction =
    (referencedProducts.length > 0 && /this|that|first|recommended/i.test(queryLower)
      ? referencedProducts[0]
      : topMatches[0]) || liveProducts[0];

  if (wantsCartAdd && targetForSingleAction) {
    actions.push({ type: 'ADD_TO_CART', productId: targetForSingleAction.id, quantity: 1 });
    return {
      source: 'catalog-fallback',
      reply: `I've added ${targetForSingleAction.name} (Rs. ${targetForSingleAction.price.toLocaleString()}) to your shopping cart. Would you like to pair another item or proceed to checkout?`,
      recommendations: [
        {
          product: targetForSingleAction,
          reason: `Matches your request in ${targetForSingleAction.subCategory} at Rs. ${targetForSingleAction.price.toLocaleString()}.`,
        },
      ],
      followUpChips: ['Proceed to checkout', 'View my shopping cart', 'Compare with another option'],
      budgetBreakdown: null,
      comparison: null,
      actions,
    };
  }

  if (wantsBuyNow && targetForSingleAction) {
    actions.push({ type: 'BUY_NOW', productId: targetForSingleAction.id, quantity: 1 });
    return {
      source: 'catalog-fallback',
      reply: `Redirecting you to direct Buy Now checkout for ${targetForSingleAction.name} (Rs. ${targetForSingleAction.price.toLocaleString()}). Your existing shopping cart remains preserved.`,
      recommendations: [
        {
          product: targetForSingleAction,
          reason: 'Selected for immediate direct checkout.',
        },
      ],
      followUpChips: ['Show similar products'],
      budgetBreakdown: null,
      comparison: null,
      actions,
    };
  }

  if (wantsWishlistAdd && targetForSingleAction) {
    actions.push({ type: 'ADD_TO_WISHLIST', productId: targetForSingleAction.id });
    return {
      source: 'catalog-fallback',
      reply: `Saved ${targetForSingleAction.name} to your wishlist!`,
      recommendations: [
        {
          product: targetForSingleAction,
          reason: 'Saved to your wishlist for later.',
        },
      ],
      followUpChips: ['Add this product to my cart', 'Find products under Rs. 3,000'],
      budgetBreakdown: null,
      comparison: null,
      actions,
    };
  }

  if (wantsCompare) {
    const comparePool =
      referencedProducts.length >= 2
        ? referencedProducts.slice(0, 2)
        : scored.slice(0, 2).map((x) => x.product);

    const [a, b] = comparePool;
    const verdict =
      a.price <= b.price
        ? `${a.name} is more budget-friendly at Rs. ${a.price.toLocaleString()} (${a.volume}), while ${b.name} offers ${b.subCategory} care at Rs. ${b.price.toLocaleString()} with a ${b.rating}/5 rating.`
        : `${b.name} gives better value at Rs. ${b.price.toLocaleString()}, whereas ${a.name} is a premium ${a.subCategory} formula rated ${a.rating}/5.`;

    return {
      source: 'catalog-fallback',
      reply: `Here is a direct comparison of these two Glow And Glam essentials based on price, size, ingredients, and ratings. Which one suits your routine best?`,
      recommendations: comparePool.map((p) => ({
        product: p,
        reason: `${p.subCategory} · ${p.volume} · Rated ${p.rating}/5 (${p.reviews} reviews)`,
      })),
      followUpChips: [
        `Add ${a.name.split(' ')[0]} to my cart`,
        `Buy ${b.name.split(' ')[0]} now`,
        'Show options under Rs. 2,500',
      ],
      budgetBreakdown: null,
      comparison: {
        items: comparePool,
        verdict,
      },
      actions: [],
    };
  }

  if (budget !== null) {
    const bundle: Product[] = [];
    let runningTotal = 0;
    const seenSubCats = new Set<string>();
    for (const { product } of scored) {
      if (product.price > budget) continue;
      if (runningTotal + product.price <= budget && !seenSubCats.has(product.subCategory)) {
        bundle.push(product);
        runningTotal += product.price;
        seenSubCats.add(product.subCategory);
      }
      if (bundle.length >= 4) break;
    }

    if (bundle.length === 0) {
      return {
        source: 'catalog-fallback',
        reply: `Our Glow And Glam products start from Rs. 2,000. Would you like to see our top picks starting at Rs. 2,000?`,
        recommendations: liveProducts
          .filter((p) => p.inStock && p.stockCount > 0 && p.price <= 2500)
          .slice(0, 3)
          .map((p) => ({
            product: p,
            reason: `Affordable favorite at Rs. ${p.price.toLocaleString()}.`,
          })),
        followUpChips: ['Show best-selling products', 'Find products under Rs. 3,000'],
        budgetBreakdown: null,
        comparison: null,
        actions: [],
      };
    }

    const remaining = budget - runningTotal;
    return {
      source: 'catalog-fallback',
      reply: `Here is a curated combination within your Rs. ${budget.toLocaleString()} budget totaling Rs. ${runningTotal.toLocaleString()}, leaving Rs. ${remaining.toLocaleString()} remaining. Would you like to add this routine to your cart?`,
      recommendations: bundle.map((p) => ({
        product: p,
        reason: `Fits your Rs. ${budget.toLocaleString()} budget in ${p.subCategory}.`,
      })),
      followUpChips: ['Compare top two picks', 'Show free delivery options above Rs. 3,000'],
      budgetBreakdown: {
        budgetAmount: budget,
        items: bundle.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          category: p.category,
        })),
        total: runningTotal,
        remainingBudget: remaining,
      },
      comparison: null,
      actions: [],
    };
  }

  const finalRecs = topMatches.slice(0, 3);
  return {
    source: 'catalog-fallback',
    reply: `Here are the closest matches from our Glow And Glam catalog! Are you shopping for a specific skin/hair concern or working within a PKR budget?`,
    recommendations: finalRecs.map((p) => ({
      product: p,
      reason: `Top match in ${p.category} (${p.subCategory}) · Rated ${p.rating}/5.`,
    })),
    followUpChips: [
      'Compare the first two products',
      'Show options under Rs. 3,000',
      'Show Beauty Parlour salon picks',
    ],
    budgetBreakdown: null,
    comparison: null,
    actions: [],
  };
}

interface RawGeminiAssistantPayload {
  reply?: unknown;
  followUpChips?: unknown;
  recommendations?: Array<{ productId?: unknown; reason?: unknown }>;
  budgetBreakdown?: {
    hasBudget?: unknown;
    budgetAmount?: unknown;
    selectedIds?: unknown;
  };
  comparison?: {
    isComparison?: unknown;
    comparedIds?: unknown;
    verdict?: unknown;
  };
  actions?: Array<{
    type?: unknown;
    productId?: unknown;
    quantity?: unknown;
  }>;
}

function hydrateGeminiPayload(
  raw: RawGeminiAssistantPayload,
  productMap: Map<string, Product>
): AssistantApiResponse {
  const reply =
    typeof raw.reply === 'string' && raw.reply.trim().length > 0
      ? raw.reply.trim()
      : 'Here are my top recommendations from the Glow And Glam catalog for you.';

  const followUpChips = Array.isArray(raw.followUpChips)
    ? raw.followUpChips
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .slice(0, 4)
    : [];

  const seenRecIds = new Set<string>();
  const recommendations: HydratedRecommendation[] = [];
  if (Array.isArray(raw.recommendations)) {
    for (const item of raw.recommendations) {
      if (!item || typeof item !== 'object') continue;
      const pid = typeof item.productId === 'string' ? item.productId.trim() : '';
      const product = productMap.get(pid);
      if (!product || seenRecIds.has(product.id)) continue;
      seenRecIds.add(product.id);
      const reason =
        typeof item.reason === 'string' && item.reason.trim().length > 0
          ? item.reason.trim()
          : `${product.subCategory} · Rated ${product.rating}/5`;
      recommendations.push({ product, reason });
      if (recommendations.length >= 5) break;
    }
  }

  let budgetBreakdown: HydratedBudgetBreakdown | null = null;
  if (
    raw.budgetBreakdown &&
    typeof raw.budgetBreakdown === 'object' &&
    raw.budgetBreakdown.hasBudget === true
  ) {
    const budgetAmt = Number(raw.budgetBreakdown.budgetAmount);
    const rawIds = Array.isArray(raw.budgetBreakdown.selectedIds)
      ? raw.budgetBreakdown.selectedIds
      : [];
    const rawSelected = Array.from(
      new Set(
        rawIds
          .filter((x): x is string => typeof x === 'string')
          .map((id) => productMap.get(id.trim()))
          .filter((p): p is Product => p !== undefined && p.inStock && p.stockCount > 0)
      )
    );
    const selectedProducts: Product[] = [];
    let runningTotal = 0;
    for (const prod of rawSelected) {
      if (Number.isFinite(budgetAmt) && runningTotal + prod.price <= budgetAmt) {
        selectedProducts.push(prod);
        runningTotal += prod.price;
      }
    }
    if (Number.isFinite(budgetAmt) && budgetAmt > 0 && selectedProducts.length > 0) {
      budgetBreakdown = {
        budgetAmount: budgetAmt,
        items: selectedProducts.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          category: p.category,
        })),
        total: runningTotal,
        remainingBudget: budgetAmt - runningTotal,
      };
    }
  }

  let comparison: HydratedComparison | null = null;
  if (
    raw.comparison &&
    typeof raw.comparison === 'object' &&
    raw.comparison.isComparison === true
  ) {
    const rawCompIds = Array.isArray(raw.comparison.comparedIds)
      ? raw.comparison.comparedIds
      : [];
    const compProducts = Array.from(
      new Set(
        rawCompIds
          .filter((x): x is string => typeof x === 'string')
          .map((id) => productMap.get(id.trim()))
          .filter((p): p is Product => Boolean(p))
      )
    ).slice(0, 3);

    if (compProducts.length >= 2) {
      comparison = {
        items: compProducts,
        verdict:
          typeof raw.comparison.verdict === 'string' && raw.comparison.verdict.trim().length > 0
            ? raw.comparison.verdict.trim()
            : 'Choose based on your preferred texture, volume, and PKR budget.',
      };
    }
  }

  const actions: ValidatedAction[] = [];
  if (Array.isArray(raw.actions)) {
    for (const act of raw.actions) {
      if (!act || typeof act !== 'object') continue;
      const typeStr = typeof act.type === 'string' ? (act.type.trim() as ShoppingActionType) : null;
      if (!typeStr || !VALID_ACTIONS.has(typeStr)) continue;

      if (typeStr === 'OPEN_CART' || typeStr === 'OPEN_CHECKOUT') {
        actions.push({ type: typeStr });
        continue;
      }

      const pid = typeof act.productId === 'string' ? act.productId.trim() : '';
      const product = productMap.get(pid);
      if (!product) continue;

      // Never allow adding or buying out-of-stock products
      if (
        (typeStr === 'ADD_TO_CART' || typeStr === 'BUY_NOW') &&
        (!product.inStock || product.stockCount <= 0)
      ) {
        continue;
      }

      const qty =
        typeof act.quantity === 'number' && Number.isFinite(act.quantity)
          ? Math.max(1, Math.min(10, Math.floor(act.quantity)))
          : 1;

      actions.push({ type: typeStr, productId: product.id, quantity: qty });
    }
  }

  return {
    source: 'gemini',
    reply,
    recommendations,
    followUpChips,
    budgetBreakdown,
    comparison,
    actions,
  };
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: string,
  systemInstruction: string
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Warm, concise personal beauty shopping consultant response grounded strictly in the catalog. Ask 1 helpful clarifying question if user preferences are open-ended.',
              },
              followUpChips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 4 short clickable follow-up prompts for the shopper.',
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: {
                      type: Type.STRING,
                      description: 'Exact product id from the Glow And Glam catalog (e.g. gg-001).',
                    },
                    reason: {
                      type: Type.STRING,
                      description: '1 concise sentence explaining why this product fits the customer.',
                    },
                  },
                  required: ['productId', 'reason'],
                },
              },
              budgetBreakdown: {
                type: Type.OBJECT,
                properties: {
                  hasBudget: { type: Type.BOOLEAN },
                  budgetAmount: { type: Type.NUMBER },
                  selectedIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
              comparison: {
                type: Type.OBJECT,
                properties: {
                  isComparison: { type: Type.BOOLEAN },
                  comparedIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  verdict: { type: Type.STRING },
                },
              },
              actions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description:
                        'One of: ADD_TO_CART, REMOVE_FROM_CART, ADD_TO_WISHLIST, OPEN_PRODUCT, BUY_NOW, OPEN_CART, OPEN_CHECKOUT',
                    },
                    productId: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                  },
                  required: ['type'],
                },
              },
            },
            required: ['reply', 'followUpChips', 'recommendations'],
          },
        },
      });
      return (response.text ?? '{}').trim();
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }
  throw lastError;
}

export async function handleShoppingAssistantQuery(params: {
  message: string;
  history: ClientChatMessage[];
  snapshot: ClientStoreSnapshot;
  useCatalogFallback?: boolean;
}): Promise<AssistantApiResponse> {
  const { message, history, snapshot, useCatalogFallback } = params;

  const ai = createGeminiClient();
  if (!ai || useCatalogFallback) {
    return runCatalogSmartFinder(message, history, snapshot);
  }

  const { products: liveProducts, productMap, compactJson } = getLiveCatalogSnapshot();

  const systemInstruction = [
    'You are the "Glow & Glam AI Shopping Assistant" ("Your Personal Beauty Shopping Assistant") for GLOW AND GLAM, a Pakistani cosmetics, skincare, haircare, body care, fragrance, nail care, beauty tools, and professional beauty parlour store.',
    'STRICT CATALOG GROUNDING RULES:',
    '1. ONLY recommend, compare, budget-plan, or trigger shopping actions using EXACT product IDs from the provided CATALOG JSON below. NEVER invent products, IDs, prices, sizes, or ingredients.',
    '2. Store currency is Pakistani Rupees (Rs. / PKR). Free delivery across Pakistan applies on orders Rs. 3,000 and above; otherwise Rs. 250 delivery charge.',
    '3. If the customer specifies a budget (e.g. "I have Rs. 5,000"), select real in-stock products whose sum is <= their budget, list their IDs in budgetBreakdown.selectedIds, set budgetBreakdown.hasBudget=true and budgetBreakdown.budgetAmount, and state the real total and remaining PKR in reply.',
    '4. If the customer asks to compare two or more products (or "which is better"), set comparison.isComparison=true, include 2-3 exact productIds in comparison.comparedIds, and give a clear recommendation verdict in comparison.verdict.',
    '5. SHOPPING ACTIONS: Only include an item in `actions` when the user explicitly requests adding to cart, removing from cart, saving to wishlist, opening product details, buying now, viewing cart, or checking out. Never claim an action succeeded unless you emit the corresponding action with a valid in-stock productId (or remove an existing cart item).',
    '6. Beauty Parlour & Salon inquiries (facial kits, bleach, waxing, keratin, salon shampoos, bridal kits, nail lamps) should prioritize category "Beauty Parlour & Salon".',
    '7. Keep reply warm, concise (2-5 sentences), natural, and ask at most 1 relevant clarifying question when helpful.',
    '',
    `CURRENT SHOPPER STATE: ${JSON.stringify(snapshot)}`,
    '',
    `AUTHORITATIVE GLOW AND GLAM CATALOG (${liveProducts.length} active products): ${compactJson}`,
  ].join('\n');

  const recentTranscript = history
    .slice(-8)
    .map((m) => {
      const recNote =
        m.recommendedIds && m.recommendedIds.length > 0
          ? ` [Recommended IDs: ${m.recommendedIds.join(', ')}]`
          : '';
      return `${m.role.toUpperCase()}: ${m.text}${recNote}`;
    })
    .join('\n');

  const prompt = recentTranscript
    ? `CONVERSATION HISTORY:\n${recentTranscript}\n\nNEW CUSTOMER MESSAGE:\n${message}`
    : `NEW CUSTOMER MESSAGE:\n${message}`;

  const rawText = await generateWithRetry(ai, prompt, systemInstruction);
  const parsed = JSON.parse(rawText) as RawGeminiAssistantPayload;
  return hydrateGeminiPayload(parsed, productMap);
}
