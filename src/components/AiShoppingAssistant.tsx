import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Heart,
  Minus,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  X,
  Zap,
  ExternalLink,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import { type Product } from '../data/products';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from './SmartImage';

type ActionType =
  | 'ADD_TO_CART'
  | 'REMOVE_FROM_CART'
  | 'ADD_TO_WISHLIST'
  | 'OPEN_PRODUCT'
  | 'BUY_NOW'
  | 'OPEN_CART'
  | 'OPEN_CHECKOUT';

interface AssistantRecommendation {
  product: Product;
  reason: string;
}

interface AssistantBudgetBreakdown {
  budgetAmount: number;
  items: Array<{ id: string; name: string; price: number; category: string }>;
  total: number;
  remainingBudget: number;
}

interface AssistantComparison {
  items: Product[];
  verdict: string;
}

interface AssistantAction {
  type: ActionType;
  productId?: string;
  quantity?: number;
}

interface AssistantApiResponse {
  source: 'gemini' | 'catalog-fallback';
  reply: string;
  recommendations: AssistantRecommendation[];
  followUpChips: string[];
  budgetBreakdown: AssistantBudgetBreakdown | null;
  comparison: AssistantComparison | null;
  actions: AssistantAction[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  source?: 'gemini' | 'catalog-fallback';
  recommendations?: AssistantRecommendation[];
  followUpChips?: string[];
  budgetBreakdown?: AssistantBudgetBreakdown | null;
  comparison?: AssistantComparison | null;
  executedActions?: string[];
  isWelcome?: boolean;
}

const STORAGE_KEY = 'gg_ai_chat_history';

const WELCOME_MESSAGE_TEXT =
  "Hello Beauty! Welcome to Glow And Glam. 💚 I'm here to help you find the perfect beauty products. Tell me what you're looking for, your budget, or your beauty needs, and I'll help you choose the right products!";

const INITIAL_SUGGESTED_QUESTIONS: string[] = [
  'Find products under Rs. 3,000.',
  'Help me choose a moisturizer.',
  'Recommend makeup products.',
  'Compare two products.',
  'Build a skincare shopping list.',
  'Find professional salon products.',
  'Show best-selling products.',
  'Help me choose a gift.',
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'msg_welcome',
    role: 'assistant',
    text: WELCOME_MESSAGE_TEXT,
    createdAt: new Date().toISOString(),
    followUpChips: INITIAL_SUGGESTED_QUESTIONS,
    isWelcome: true,
  };
}

function loadStoredMessages(productById?: Map<string, Product>): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createWelcomeMessage()];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createWelcomeMessage()];
    }
    const sanitized = parsed
      .filter((m): m is ChatMessage => Boolean(m) && typeof m === 'object' && typeof (m as ChatMessage).text === 'string')
      .slice(-24)
      .map((m) => ({
        ...m,
        recommendations: Array.isArray(m.recommendations)
          ? m.recommendations
              .map((rec) => {
                const fresh = rec?.product?.id
                  ? (productById?.get(rec.product.id) || rec.product)
                  : undefined;
                return fresh ? { product: fresh, reason: rec.reason || fresh.subCategory } : null;
              })
              .filter((x): x is AssistantRecommendation => Boolean(x))
          : undefined,
        comparison:
          m.comparison && Array.isArray(m.comparison.items)
            ? {
                items: m.comparison.items
                  .map((p) => (p?.id ? (productById?.get(p.id) || p) : undefined))
                  .filter((p): p is Product => Boolean(p)),
                verdict: m.comparison.verdict || '',
              }
            : null,
      }));
    return sanitized.length > 0 ? sanitized : [createWelcomeMessage()];
  } catch {
    return [createWelcomeMessage()];
  }
}

export function AiShoppingAssistant() {
  const { location, navigate, getSearchParam } = useRouter();
  const { productById, findProductById, isLoadedFromServer } = useCatalog();
  const {
    cart,
    wishlist,
    recentlyViewed,
    addToCart,
    startBuyNow,
    removeFromCart,
    toggleWishlist,
    showToast,
  } = useStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredMessages());
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    lastQuery: string;
    canUseCatalogFallback: boolean;
  } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-24)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isLoading, isOpen, isMinimized, errorState]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, isMinimized]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMinimized(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isLoadedFromServer) return;
    setMessages((prev) =>
      prev.map((m) => ({
        ...m,
        recommendations: Array.isArray(m.recommendations)
          ? m.recommendations
              .map((rec) => {
                const fresh = rec?.product?.id ? productById.get(rec.product.id) : undefined;
                return fresh ? { product: fresh, reason: rec.reason || fresh.subCategory } : null;
              })
              .filter((x): x is AssistantRecommendation => Boolean(x))
          : m.recommendations,
        comparison:
          m.comparison && Array.isArray(m.comparison.items)
            ? {
                items: m.comparison.items
                  .map((p) => (p?.id ? productById.get(p.id) : undefined))
                  .filter((p): p is Product => Boolean(p)),
                verdict: m.comparison.verdict || '',
              }
            : m.comparison,
      }))
    );
  }, [isLoadedFromServer, productById]);

  const activeProductId = useMemo(() => {
    if (location.pathname !== '/product') return null;
    const pid = getSearchParam('id');
    const found = pid ? findProductById(pid) : undefined;
    return found ? found.id : null;
  }, [location.pathname, getSearchParam, findProductById]);

  const executeValidatedActions = useCallback(
    (actions: AssistantAction[]): string[] => {
      const confirmations: string[] = [];
      let shouldMinimizeForRoute = false;

      for (const act of actions) {
        if (act.type === 'OPEN_CART') {
          navigate('/cart');
          confirmations.push('Opened your shopping cart');
          shouldMinimizeForRoute = true;
          continue;
        }

        if (act.type === 'OPEN_CHECKOUT') {
          navigate('/checkout');
          confirmations.push('Opened checkout');
          shouldMinimizeForRoute = true;
          continue;
        }

        if (!act.productId) continue;
        const product = findProductById(act.productId);
        if (!product) continue;
        const available = product.inStock && product.stockCount > 0;

        if (act.type === 'ADD_TO_CART') {
          if (!available) continue;
          const qty = Math.max(1, Math.min(product.stockCount, act.quantity || 1));
          addToCart(product, qty);
          confirmations.push(
            qty > 1
              ? `Added ${qty}x ${product.name} to cart`
              : `Added ${product.name} to cart`
          );
        } else if (act.type === 'REMOVE_FROM_CART') {
          const inCart = cart.find((item) => item.id === product.id);
          if (!inCart) continue;
          removeFromCart(product.id);
          showToast(`Removed ${product.name} from cart`);
          confirmations.push(`Removed ${product.name} from cart`);
        } else if (act.type === 'ADD_TO_WISHLIST') {
          if (wishlist.includes(product.id)) {
            confirmations.push(`${product.name} is already in your wishlist`);
          } else {
            toggleWishlist(product.id);
            confirmations.push(`Saved ${product.name} to wishlist`);
          }
        } else if (act.type === 'OPEN_PRODUCT') {
          navigate(`/product?id=${product.id}`);
          confirmations.push(`Opened ${product.name}`);
          shouldMinimizeForRoute = true;
        } else if (act.type === 'BUY_NOW') {
          if (!available) continue;
          const qty = Math.max(1, Math.min(product.stockCount, act.quantity || 1));
          startBuyNow(product, qty);
          navigate('/checkout?mode=buy-now');
          confirmations.push(`Started Buy Now checkout for ${product.name}`);
          shouldMinimizeForRoute = true;
        }
      }

      if (shouldMinimizeForRoute) {
        setIsMinimized(true);
      }

      return confirmations;
    },
    [addToCart, cart, findProductById, navigate, removeFromCart, showToast, startBuyNow, toggleWishlist, wishlist]
  );

  const sendMessage = useCallback(
    async (rawText: string, options?: { useCatalogFallback?: boolean; skipUserEcho?: boolean }) => {
      const trimmed = rawText.trim();
      if (!trimmed || isLoading) return;

      setErrorState(null);

      let nextHistory = messages;
      if (!options?.skipUserEcho) {
        const userMsg: ChatMessage = {
          id: `msg_u_${Date.now()}`,
          role: 'user',
          text: trimmed,
          createdAt: new Date().toISOString(),
        };
        nextHistory = [...messages, userMsg];
        setMessages(nextHistory);
        setInputValue('');
      }

      setIsLoading(true);
      try {
        const historyPayload = nextHistory
          .filter((m) => !m.isWelcome)
          .slice(-10)
          .map((m) => ({
            role: m.role,
            text: m.text,
            recommendedIds: m.recommendations?.map((r) => r.product.id) || [],
          }));

        const response = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            snapshot: {
              cartItems: cart.map((c) => ({
                id: c.id,
                name: c.name,
                price: c.price,
                qty: c.qty,
              })),
              wishlistIds: wishlist,
              recentlyViewedIds: recentlyViewed,
              currentPath: location.pathname,
              activeProductId,
            },
            useCatalogFallback: Boolean(options?.useCatalogFallback),
          }),
        });

        const data = (await response.json()) as Partial<AssistantApiResponse> & {
          error?: string;
          canUseCatalogFallback?: boolean;
        };

        if (!response.ok || typeof data.reply !== 'string') {
          setErrorState({
            message:
              data.error ||
              'Unable to reach the AI Shopping Assistant right now. Please try again.',
            lastQuery: trimmed,
            canUseCatalogFallback: Boolean(data.canUseCatalogFallback),
          });
          return;
        }

        const validatedRecs: AssistantRecommendation[] = Array.isArray(data.recommendations)
          ? data.recommendations
              .map((rec) => {
                const product = rec?.product?.id
                  ? findProductById(rec.product.id) || rec.product
                  : undefined;
                return product
                  ? { product, reason: rec.reason || product.subCategory }
                  : null;
              })
              .filter((r): r is AssistantRecommendation => Boolean(r))
          : [];

        const validatedActions = Array.isArray(data.actions) ? data.actions : [];
        const executedConfirmations = executeValidatedActions(validatedActions);

        const assistantMsg: ChatMessage = {
          id: `msg_a_${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          createdAt: new Date().toISOString(),
          source: data.source || 'gemini',
          recommendations: validatedRecs,
          followUpChips: Array.isArray(data.followUpChips) ? data.followUpChips.slice(0, 4) : [],
          budgetBreakdown: data.budgetBreakdown || null,
          comparison:
            data.comparison && Array.isArray(data.comparison.items) && data.comparison.items.length >= 2
              ? {
                  items: data.comparison.items
                    .map((p) => (p?.id ? findProductById(p.id) || p : undefined))
                    .filter((p): p is Product => Boolean(p)),
                  verdict: data.comparison.verdict || '',
                }
              : null,
          executedActions: executedConfirmations,
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        setErrorState({
          message: 'Network error while connecting to the shopping assistant. Please retry.',
          lastQuery: trimmed,
          canUseCatalogFallback: true,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeProductId,
      cart,
      executeValidatedActions,
      findProductById,
      isLoading,
      location.pathname,
      messages,
      recentlyViewed,
      wishlist,
    ]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputValue);
  };

  const handleStartNewChat = () => {
    setMessages([createWelcomeMessage()]);
    setErrorState(null);
    setInputValue('');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleAddBudgetBundle = (bundle: AssistantBudgetBreakdown) => {
    let addedCount = 0;
    for (const item of bundle.items) {
      const product = findProductById(item.id);
      if (product && product.inStock && product.stockCount > 0) {
        addToCart(product, 1);
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      showToast(`Added ${addedCount} budget picks to your cart`);
    }
  };

  const handleCardBuyNow = (product: Product) => {
    if (!product.inStock || product.stockCount <= 0) return;
    startBuyNow(product, 1);
    setIsMinimized(true);
    navigate('/checkout?mode=buy-now');
  };

  const handleCardViewDetails = (product: Product) => {
    setIsMinimized(true);
    navigate(`/product?id=${product.id}`);
  };

  // Closed state: Floating Launcher Button at bottom-right
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setIsMinimized(false);
        }}
        aria-label="Open Glow & Glam AI Shopping Assistant"
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-light-primary text-light-on-primary px-4 py-3 sm:px-5 sm:py-3.5 shadow-xl border border-soft-sage-green/40 hover:bg-light-secondary transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group"
      >
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-soft-sage-green/25 text-warm-cream shrink-0">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-soft-beige ring-2 ring-deep-forest-green" />
        </span>
        <span className="flex flex-col items-start text-left leading-tight">
          <span className="font-body text-[13px] sm:text-label-lg font-bold tracking-wide">
            Glow &amp; Glam AI
          </span>
          <span className="hidden sm:block font-body text-[11px] text-soft-beige/90">
            Personal Beauty Assistant
          </span>
        </span>
      </button>
    );
  }

  // Minimized state: Compact bar at bottom-right preserving chat history
  if (isMinimized) {
    return (
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary pl-3.5 pr-2 py-2 shadow-xl border border-soft-sage-green/40 max-w-[calc(100vw-2rem)]">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="inline-flex items-center gap-2 text-left cursor-pointer min-w-0"
          aria-label="Restore Glow & Glam AI Shopping Assistant"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-soft-sage-green/25 shrink-0">
            <MessageSquare className="w-3.5 h-3.5 text-warm-cream" aria-hidden="true" />
          </span>
          <span className="font-body text-[13px] font-bold truncate">
            Glow &amp; Glam AI Assistant
          </span>
        </button>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="rounded-full bg-soft-beige/15 hover:bg-soft-beige/25 px-2.5 py-1 text-[11px] font-bold text-warm-cream transition-colors cursor-pointer shrink-0"
        >
          Open
        </button>
        <button
          type="button"
          onClick={() => {
            setIsOpen(false);
            setIsMinimized(false);
          }}
          aria-label="Close AI Shopping Assistant"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 text-soft-beige transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // Open Chat Window (Mobile full-viewport, Desktop bottom-right floating panel)
  return (
    <aside
      role="dialog"
      aria-label="Glow & Glam AI Shopping Assistant"
      className="fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 z-50 flex flex-col w-full sm:w-[430px] h-[100dvh] sm:h-[min(680px,calc(100dvh-2.5rem))] bg-warm-cream sm:rounded-xl border-0 sm:border sm:border-light-outline-variant shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <header className="bg-light-primary text-light-on-primary px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-soft-sage-green/25">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-soft-sage-green/30 text-warm-cream shrink-0 border border-soft-beige/30">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-headline text-[16px] sm:text-[17px] leading-tight font-semibold text-warm-cream truncate">
              Glow &amp; Glam AI Shopping Assistant
            </h2>
            <p className="font-body text-[11px] text-soft-beige/90 truncate">
              Your Personal Beauty Shopping Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleStartNewChat}
            title="Start New Chat"
            aria-label="Start New Chat"
            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold bg-white/10 hover:bg-white/20 text-warm-cream transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xs:inline sm:inline">New Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            title="Minimize"
            aria-label="Minimize AI Shopping Assistant"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 text-soft-beige transition-colors cursor-pointer"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setIsMinimized(false);
            }}
            title="Close"
            aria-label="Close AI Shopping Assistant"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 text-soft-beige transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Messages Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-4 space-y-4 bg-warm-cream"
      >
        {messages.map((msg, idx) => {
          const isLatestAssistant =
            msg.role === 'assistant' && idx === messages.length - 1;

          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-light-primary text-light-on-primary px-3.5 py-2.5 font-body text-[13.5px] leading-relaxed shadow-sm break-words">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col gap-2.5 items-start max-w-full">
              {/* Assistant Bubble */}
              <div className="w-full max-w-[94%] rounded-2xl rounded-bl-sm bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-3 shadow-xs">
                {msg.source === 'catalog-fallback' && (
                  <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-soft-beige px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep-forest-green">
                    <span>Catalog Smart Finder</span>
                  </div>
                )}

                <p className="font-body text-[13.5px] leading-relaxed text-deep-forest-green whitespace-pre-line break-words">
                  {msg.text}
                </p>

                {/* Verified Executed Actions */}
                {msg.executedActions && msg.executedActions.length > 0 && (
                  <ul className="mt-2.5 space-y-1 border-t border-light-outline-variant/60 pt-2">
                    {msg.executedActions.map((note, actionIdx) => (
                      <li
                        key={actionIdx}
                        className="flex items-center gap-1.5 font-body text-[12px] font-bold text-success"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Budget Breakdown Card */}
              {msg.budgetBreakdown && msg.budgetBreakdown.items.length > 0 && (
                <div className="w-full rounded-xl bg-soft-beige/55 border border-light-outline-variant p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant/70 pb-2">
                    <span className="font-body text-[12px] font-bold uppercase tracking-wider text-deep-forest-green">
                      PKR Budget Breakdown
                    </span>
                    <span className="font-body text-[12px] font-bold text-light-secondary tabular-nums">
                      Budget: Rs. {msg.budgetBreakdown.budgetAmount.toLocaleString()}
                    </span>
                  </div>

                  <ul className="space-y-1.5">
                    {msg.budgetBreakdown.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-baseline justify-between gap-2 font-body text-[12.5px] text-deep-forest-green"
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="font-bold shrink-0 tabular-nums">
                          Rs. {item.price.toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="border-t border-light-outline-variant/70 pt-2 space-y-1 font-body text-[12.5px] tabular-nums">
                    <div className="flex items-center justify-between font-bold text-deep-forest-green">
                      <span>Total</span>
                      <span>Rs. {msg.budgetBreakdown.total.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between text-light-secondary">
                      <span>Remaining Budget</span>
                      <span className="font-bold">
                        Rs. {msg.budgetBreakdown.remainingBudget.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-light-on-surface-variant">
                      {msg.budgetBreakdown.total >= 3000
                        ? '✓ Qualifies for Free Delivery across Pakistan (Rs. 3,000+)'
                        : `Add Rs. ${(3000 - msg.budgetBreakdown.total).toLocaleString()} more to unlock Free Delivery`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddBudgetBundle(msg.budgetBreakdown!)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary px-3 py-2 font-body text-[12px] font-bold transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Full Budget Routine to Cart</span>
                  </button>
                </div>
              )}

              {/* Product Comparison View */}
              {msg.comparison && msg.comparison.items.length >= 2 && (
                <div className="w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-3 space-y-2.5">
                  <div className="font-body text-[12px] font-bold uppercase tracking-wider text-deep-forest-green">
                    Side-by-Side Comparison
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {msg.comparison.items.map((compItem) => (
                      <div
                        key={compItem.id}
                        className="rounded-lg bg-warm-cream border border-light-outline-variant/80 p-2.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-body text-[13px] font-bold text-deep-forest-green leading-snug">
                            {compItem.name}
                          </span>
                          <span className="font-body text-[13px] font-bold text-light-primary shrink-0 tabular-nums">
                            Rs. {compItem.price.toLocaleString()}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11.5px] font-body text-light-on-surface-variant">
                          <span>
                            <strong className="text-deep-forest-green">Size:</strong> {compItem.volume}
                          </span>
                          <span>
                            <strong className="text-deep-forest-green">Rating:</strong> {compItem.rating}/5 ({compItem.reviews})
                          </span>
                          <span className="col-span-2">
                            <strong className="text-deep-forest-green">Category:</strong> {compItem.subCategory}
                          </span>
                          <span className="col-span-2">
                            <strong className="text-deep-forest-green">Key Actives:</strong> {compItem.ingredients}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {msg.comparison.verdict && (
                    <div className="rounded-lg bg-soft-beige/70 px-2.5 py-2 font-body text-[12px] leading-snug text-deep-forest-green">
                      <span className="font-bold">AI Verdict: </span>
                      {msg.comparison.verdict}
                    </div>
                  )}
                </div>
              )}

              {/* Product Recommendation Cards */}
              {msg.recommendations && msg.recommendations.length > 0 && (
                <div className="w-full space-y-2.5">
                  {msg.recommendations.map(({ product, reason }) => {
                    const isWished = wishlist.includes(product.id);
                    return (
                      <div
                        key={`${msg.id}_${product.id}`}
                        className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden shadow-xs"
                      >
                        <div className="p-2.5 flex gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleCardViewDetails(product)}
                            className="shrink-0 w-20 h-20 rounded-lg overflow-hidden bg-light-surface-container-low border border-light-outline-variant/60 cursor-pointer"
                            aria-label={`View ${product.name}`}
                          >
                            <SmartImage
                              src={product.img}
                              alt={product.name}
                              style={product.imageStyle}
                              className="w-full h-full object-cover"
                            />
                          </button>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0">
                                <span className="block font-body text-[10px] font-bold uppercase tracking-wider text-light-secondary truncate">
                                  {product.subCategory} &middot; {product.volume}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCardViewDetails(product)}
                                  className="text-left font-body text-[13px] font-bold text-deep-forest-green hover:text-light-secondary transition-colors line-clamp-2 leading-snug cursor-pointer"
                                >
                                  {product.name}
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleWishlist(product.id)}
                                aria-label={
                                  isWished
                                    ? `Remove ${product.name} from wishlist`
                                    : `Save ${product.name} to wishlist`
                                }
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-light-outline-variant bg-warm-cream text-deep-forest-green hover:bg-soft-beige shrink-0 cursor-pointer"
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${isWished ? 'fill-current text-light-primary' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5 tabular-nums">
                                <span className="font-body text-[13.5px] font-bold text-deep-forest-green">
                                  Rs. {product.price.toLocaleString()}
                                </span>
                                {product.oldPrice && (
                                  <span className="font-body text-[11px] text-light-on-surface-variant line-through">
                                    Rs. {product.oldPrice.toLocaleString()}
                                  </span>
                                )}
                              </div>

                              <div className="inline-flex items-center gap-0.5 text-[11px] font-bold text-light-secondary tabular-nums">
                                <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                                <span>{product.rating}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="px-2.5 pb-2 space-y-1">
                          <p className="font-body text-[11.5px] text-light-on-surface-variant line-clamp-2 leading-snug">
                            {product.desc}
                          </p>
                          <p className="rounded-md bg-warm-cream px-2 py-1 font-body text-[11.5px] text-deep-forest-green leading-snug border border-light-outline-variant/50">
                            <span className="font-bold text-light-secondary">Why it fits: </span>
                            {reason}
                          </p>
                        </div>

                        <div className="px-2.5 pb-2.5 grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCardViewDetails(product)}
                            className="inline-flex items-center justify-center gap-1 rounded-full min-h-[34px] px-2 py-1 font-body text-[11px] font-bold border border-light-outline-variant bg-warm-cream text-deep-forest-green hover:bg-soft-beige transition-colors cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            disabled={!product.inStock || product.stockCount <= 0}
                            onClick={() => addToCart(product, 1)}
                            className={`inline-flex items-center justify-center gap-1 rounded-full min-h-[34px] px-2 py-1 font-body text-[11px] font-bold transition-colors ${
                              product.inStock && product.stockCount > 0
                                ? 'bg-light-primary text-light-on-primary hover:bg-light-secondary cursor-pointer'
                                : 'bg-light-surface-container-high text-light-outline cursor-not-allowed'
                            }`}
                          >
                            <ShoppingBag className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{product.inStock && product.stockCount > 0 ? 'Add Cart' : 'Sold Out'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={!product.inStock || product.stockCount <= 0}
                            onClick={() => handleCardBuyNow(product)}
                            className={`inline-flex items-center justify-center gap-1 rounded-full min-h-[34px] px-2 py-1 font-body text-[11px] font-bold border transition-colors ${
                              product.inStock && product.stockCount > 0
                                ? 'bg-soft-beige text-deep-forest-green border-light-outline-variant hover:bg-muted-olive/35 cursor-pointer'
                                : 'bg-light-surface-container-high text-light-outline border-light-outline-variant cursor-not-allowed'
                            }`}
                          >
                            <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Buy Now</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Suggested / Follow-Up Question Chips */}
              {(msg.isWelcome || isLatestAssistant) &&
                msg.followUpChips &&
                msg.followUpChips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5 max-w-full">
                    {msg.followUpChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={isLoading}
                        onClick={() => void sendMessage(chip)}
                        className="rounded-full border border-soft-sage-green/60 bg-soft-beige/65 hover:bg-soft-beige text-deep-forest-green px-3 py-1.5 font-body text-[11.5px] font-bold text-left transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          );
        })}

        {/* Typing Indicator */}
        {isLoading && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-light-surface-container-lowest border border-light-outline-variant px-4 py-3 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-soft-sage-green animate-bounce [animation-delay:-0.25s]" />
              <span className="h-2 w-2 rounded-full bg-soft-sage-green animate-bounce [animation-delay:-0.12s]" />
              <span className="h-2 w-2 rounded-full bg-deep-forest-green animate-bounce" />
              <span className="ml-1.5 font-body text-[11.5px] text-light-on-surface-variant">
                Finding your best matches...
              </span>
            </div>
          </div>
        )}

        {/* Transparent Error State with Retry or Explicit Catalog Finder Fallback */}
        {errorState && (
          <div className="rounded-xl border border-light-error/30 bg-light-tertiary-container p-3 space-y-2">
            <div className="flex items-start gap-2 text-light-on-tertiary-container">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-light-error" aria-hidden="true" />
              <p className="font-body text-[12.5px] leading-snug">{errorState.message}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() =>
                  void sendMessage(errorState.lastQuery, {
                    skipUserEcho: true,
                    useCatalogFallback: false,
                  })
                }
                className="rounded-full bg-light-primary text-light-on-primary px-3 py-1.5 font-body text-[11.5px] font-bold hover:bg-light-secondary transition-colors cursor-pointer"
              >
                Retry AI Assistant
              </button>
              {errorState.canUseCatalogFallback && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void sendMessage(errorState.lastQuery, {
                      skipUserEcho: true,
                      useCatalogFallback: true,
                    })
                  }
                  className="rounded-full bg-soft-beige text-deep-forest-green border border-light-outline-variant px-3 py-1.5 font-body text-[11.5px] font-bold hover:bg-muted-olive/40 transition-colors cursor-pointer"
                >
                  Use Catalog Smart Finder
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Input Footer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center gap-2 shrink-0"
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask about skincare, makeup, salon kits, or budget..."
          aria-label="Ask Glow & Glam AI Shopping Assistant"
          disabled={isLoading}
          maxLength={1500}
          className="flex-1 min-w-0 min-h-[44px] rounded-full border border-light-outline-variant bg-warm-cream px-4 py-2 font-body text-[13.5px] text-deep-forest-green placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-soft-sage-green"
        />
        <button
          type="submit"
          disabled={isLoading || !inputValue.trim()}
          aria-label="Send message"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary disabled:bg-light-surface-container-high disabled:text-light-outline transition-colors shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}
