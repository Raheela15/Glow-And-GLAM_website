import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getProductById as getStaticProductById, type Product } from '../data/products';
import { normalizeProductId, useCatalog } from './CatalogContext';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  img: string;
}

export interface GuestDeliveryPrefs {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
}

interface StoreContextValue {
  cart: CartItem[];
  buyNowItem: CartItem | null;
  wishlist: string[];
  recentlyViewed: string[];
  guestDelivery: GuestDeliveryPrefs;
  totalCartCount: number;
  subtotal: number;
  deliveryCharge: number;
  grandTotal: number;
  quickViewProduct: Product | null;
  toastMessage: string | null;
  addToCart: (product: Product, quantity?: number) => void;
  startBuyNow: (product: Product, quantity?: number) => void;
  updateBuyNowQty: (delta: number) => void;
  clearBuyNow: () => void;
  updateCartQty: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  toggleWishlist: (id: string) => void;
  moveWishlistToCart: (id: string) => void;
  recordRecentlyViewed: (id: string) => void;
  saveGuestDelivery: (prefs: GuestDeliveryPrefs) => void;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
  showToast: (msg: string) => void;
}

const DEFAULT_CART: CartItem[] = [
  {
    id: 'gg-001',
    name: 'Vitamin C 15% Radiance Glow Serum',
    price: 2450,
    qty: 1,
    img: getStaticProductById('gg-001').img,
  },
  {
    id: 'gg-002',
    name: 'Velvet Matte Lipstick — Dusty Rose',
    price: 2100,
    qty: 2,
    img: getStaticProductById('gg-002').img,
  },
];

const DEFAULT_WISHLIST: string[] = ['gg-003', 'gg-006'];

const DEFAULT_GUEST_DELIVERY: GuestDeliveryPrefs = {
  fullName: '',
  phone: '',
  city: '',
  address: '',
  postalCode: '',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { productById, findProductById, isLoadedFromServer } = useCatalog();

  const [cart, setCart] = useState<CartItem[]>(() => {
    const stored = safeRead<CartItem[]>('gg_cart', DEFAULT_CART);
    return stored.map((item) => {
      const normalized = normalizeProductId(item.id);
      const product = getStaticProductById(normalized);
      return {
        ...item,
        id: product.id === normalized ? product.id : normalized,
        name: product.id === normalized ? product.name : item.name,
        price: product.id === normalized ? product.price : item.price,
        img: product.id === normalized ? product.img : item.img,
      };
    });
  });

  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(() => {
    const stored = safeRead<CartItem | null>('gg_buy_now', null);
    if (!stored || !stored.id) return null;
    const normalized = normalizeProductId(stored.id);
    const product = getStaticProductById(normalized);
    return {
      id: product.id === normalized ? product.id : normalized,
      name: product.id === normalized ? product.name : stored.name,
      price: product.id === normalized ? product.price : stored.price,
      qty: Math.max(1, Number(stored.qty) || 1),
      img: product.id === normalized ? product.img : stored.img,
    };
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    const stored = safeRead<string[]>('gg_wishlist', DEFAULT_WISHLIST);
    return Array.from(new Set(stored.map(normalizeProductId)));
  });

  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => {
    const stored = safeRead<string[]>('gg_recent', ['gg-001', 'gg-007', 'gg-011', 'gg-012']);
    return Array.from(new Set(stored.map(normalizeProductId))).slice(0, 8);
  });

  const [guestDelivery, setGuestDelivery] = useState<GuestDeliveryPrefs>(() =>
    safeRead<GuestDeliveryPrefs>('gg_guest_delivery', DEFAULT_GUEST_DELIVERY)
  );

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync cart, buyNowItem, wishlist, recentlyViewed, and QuickView with live server catalog
  useEffect(() => {
    if (!isLoadedFromServer) return;

    setCart((prev) =>
      prev
        .map((item) => {
          const live = findProductById(item.id);
          if (!live || !live.inStock || live.stockCount <= 0) return null;
          return {
            ...item,
            id: live.id,
            name: live.name,
            price: live.price,
            qty: Math.min(Math.max(1, item.qty), live.stockCount),
            img: live.img,
          };
        })
        .filter((x): x is CartItem => Boolean(x))
    );

    setBuyNowItem((prev) => {
      if (!prev) return null;
      const live = findProductById(prev.id);
      if (!live || !live.inStock || live.stockCount <= 0) return null;
      return {
        ...prev,
        id: live.id,
        name: live.name,
        price: live.price,
        qty: Math.min(Math.max(1, prev.qty), live.stockCount),
        img: live.img,
      };
    });

    setWishlist((prev) => prev.filter((id) => Boolean(findProductById(id))));
    setRecentlyViewed((prev) => prev.filter((id) => Boolean(findProductById(id))));

    setQuickViewProduct((prev) => {
      if (!prev) return null;
      return findProductById(prev.id) || null;
    });
  }, [productById, findProductById, isLoadedFromServer]);

  useEffect(() => {
    safeWrite('gg_cart', cart);
  }, [cart]);

  useEffect(() => {
    safeWrite('gg_buy_now', buyNowItem);
  }, [buyNowItem]);

  useEffect(() => {
    safeWrite('gg_wishlist', wishlist);
  }, [wishlist]);

  useEffect(() => {
    safeWrite('gg_recent', recentlyViewed);
  }, [recentlyViewed]);

  useEffect(() => {
    safeWrite('gg_guest_delivery', guestDelivery);
  }, [guestDelivery]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const recordRecentlyViewed = useCallback((id: string) => {
    const normalized = normalizeProductId(id);
    setRecentlyViewed((prev) =>
      [normalized, ...prev.filter((item) => item !== normalized)].slice(0, 8)
    );
  }, []);

  const saveGuestDelivery = useCallback(
    (prefs: GuestDeliveryPrefs) => {
      setGuestDelivery(prefs);
      showToast('Delivery preferences saved');
    },
    [showToast]
  );

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      const live = findProductById(product.id) || product;
      if (!live.inStock || live.stockCount <= 0) {
        showToast(`${live.name} is currently out of stock`);
        return;
      }

      const maxStock = live.stockCount;
      const requested = Math.max(1, Math.floor(quantity));
      let hitCap = false;
      let addedCount = 0;

      setCart((prev) => {
        const existing = prev.find((item) => item.id === live.id);
        if (existing) {
          const nextQty = Math.min(maxStock, existing.qty + requested);
          hitCap = existing.qty + requested > maxStock;
          addedCount = nextQty - existing.qty;
          return prev.map((item) =>
            item.id === live.id
              ? { ...item, name: live.name, price: live.price, img: live.img, qty: nextQty }
              : item
          );
        }
        const initialQty = Math.min(maxStock, requested);
        hitCap = requested > maxStock;
        addedCount = initialQty;
        return [
          ...prev,
          {
            id: live.id,
            name: live.name,
            price: live.price,
            qty: initialQty,
            img: live.img,
          },
        ];
      });

      if (hitCap && addedCount === 0) {
        showToast(`Maximum available stock (${maxStock}) already in cart`);
      } else if (hitCap) {
        showToast(`Added maximum available stock (${maxStock}) for ${live.name}`);
      } else {
        showToast(
          requested > 1
            ? `Added ${requested}x ${live.name} to cart`
            : `Added ${live.name} to cart`
        );
      }
    },
    [findProductById, showToast]
  );

  const startBuyNow = useCallback(
    (product: Product, quantity = 1) => {
      const live = findProductById(product.id) || product;
      if (!live.inStock || live.stockCount <= 0) {
        showToast(`${live.name} is currently out of stock`);
        return;
      }
      const qty = Math.min(live.stockCount, Math.max(1, Math.floor(quantity)));
      const nextItem: CartItem = {
        id: live.id,
        name: live.name,
        price: live.price,
        qty,
        img: live.img,
      };
      setBuyNowItem(nextItem);
      // Persist synchronously before route navigation so Checkout renders immediately
      safeWrite('gg_buy_now', nextItem);
    },
    [findProductById, showToast]
  );

  const updateBuyNowQty = useCallback(
    (delta: number) => {
      setBuyNowItem((prev) => {
        if (!prev) return prev;
        const live = findProductById(prev.id);
        const maxStock = live ? Math.max(1, live.stockCount) : 99;
        const target = Math.max(1, prev.qty + delta);
        if (target > maxStock) {
          showToast(`Only ${maxStock} unit(s) available in stock`);
        }
        return { ...prev, qty: Math.min(maxStock, target) };
      });
    },
    [findProductById, showToast]
  );

  const clearBuyNow = useCallback(() => {
    setBuyNowItem(null);
    safeWrite('gg_buy_now', null);
  }, []);

  const updateCartQty = useCallback(
    (id: string, delta: number) => {
      const live = findProductById(id);
      const maxStock = live ? Math.max(0, live.stockCount) : 99;
      setCart((prev) =>
        prev
          .map((item) => {
            if (item.id !== id) return item;
            const desired = item.qty + delta;
            if (delta > 0 && desired > maxStock) {
              showToast(`Only ${maxStock} unit(s) available for ${item.name}`);
              return { ...item, qty: Math.min(maxStock, desired) };
            }
            return { ...item, qty: desired };
          })
          .filter((item) => item.qty > 0)
      );
    },
    [findProductById, showToast]
  );

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (id: string) => {
      const normalized = normalizeProductId(id);
      const product = findProductById(normalized);
      setWishlist((prev) => {
        const exists = prev.includes(normalized);
        if (exists) {
          showToast('Removed from wishlist');
          return prev.filter((item) => item !== normalized);
        }
        if (!product) return prev;
        showToast(`Saved ${product.name} to wishlist`);
        return [...prev, normalized];
      });
    },
    [findProductById, showToast]
  );

  const moveWishlistToCart = useCallback(
    (id: string) => {
      const normalized = normalizeProductId(id);
      const product = findProductById(normalized);
      if (!product) {
        setWishlist((prev) => prev.filter((item) => item !== normalized));
        return;
      }
      if (!product.inStock || product.stockCount <= 0) {
        showToast(`${product.name} is currently out of stock`);
        return;
      }
      addToCart(product, 1);
      setWishlist((prev) => prev.filter((item) => item !== normalized));
    },
    [addToCart, findProductById, showToast]
  );

  const openQuickView = useCallback(
    (product: Product) => {
      const live = findProductById(product.id) || product;
      recordRecentlyViewed(live.id);
      setQuickViewProduct(live);
    },
    [findProductById, recordRecentlyViewed]
  );

  const closeQuickView = useCallback(() => {
    setQuickViewProduct(null);
  }, []);

  const totalCartCount = cart.reduce((sum, item) => sum + (item.qty || 1), 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryCharge = subtotal === 0 ? 0 : subtotal >= 3000 ? 0 : 250;
  const grandTotal = subtotal + deliveryCharge;

  return (
    <StoreContext.Provider
      value={{
        cart,
        buyNowItem,
        wishlist,
        recentlyViewed,
        guestDelivery,
        totalCartCount,
        subtotal,
        deliveryCharge,
        grandTotal,
        quickViewProduct,
        toastMessage,
        addToCart,
        startBuyNow,
        updateBuyNowQty,
        clearBuyNow,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        moveWishlistToCart,
        recordRecentlyViewed,
        saveGuestDelivery,
        openQuickView,
        closeQuickView,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
