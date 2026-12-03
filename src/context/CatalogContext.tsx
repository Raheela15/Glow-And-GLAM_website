import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_OPTIONS,
  CATEGORY_SUBCATEGORIES,
  CollectionKey,
  HOME_CATEGORIES,
  PRODUCTS,
  type Product,
} from '../data/products';

export interface StoreCategory {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  img: string;
  subcategories: string[];
  productCount?: number;
}

interface CatalogContextValue {
  products: Product[];
  categories: StoreCategory[];
  categoryOptions: string[];
  categorySubcategories: Record<string, string[]>;
  homeCategories: Array<{
    category: string;
    label: string;
    subtitle: string;
    img: string;
  }>;
  productById: Map<string, Product>;
  isLoading: boolean;
  isLoadedFromServer: boolean;
  updatedAt: string | null;
  refreshCatalog: () => Promise<void>;
  findProductById: (id: string | undefined) => Product | undefined;
  getProductById: (id: string | undefined) => Product;
  getProductsByCollection: (collection: CollectionKey) => Product[];
}

const INITIAL_CATEGORIES: StoreCategory[] = HOME_CATEGORIES.map((cat, idx) => ({
  id: `cat-${String(idx + 1).padStart(2, '0')}`,
  name: cat.category,
  subtitle: cat.subtitle,
  description: `${cat.subtitle} — curated essentials for daily radiance and salon professionals.`,
  img: cat.img,
  subcategories: [...(CATEGORY_SUBCATEGORIES[cat.category] || [])],
}));

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function normalizeProductId(rawId: string): string {
  if (/^gg-\d{2}$/.test(rawId)) {
    return `gg-0${rawId.slice(3)}`;
  }
  return rawId;
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [categories, setCategories] = useState<StoreCategory[]>(INITIAL_CATEGORIES);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadedFromServer, setIsLoadedFromServer] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog', {
        cache: 'no-store',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        products?: Product[];
        categories?: StoreCategory[];
        updatedAt?: string;
      };
      if (Array.isArray(data.products)) {
        setProducts(data.products);
        setIsLoadedFromServer(true);
      }
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
      if (typeof data.updatedAt === 'string') {
        setUpdatedAt(data.updatedAt);
      }
    } catch {
      // Retain current catalog snapshot if offline or restarting
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const productById = useMemo(
    () => new Map<string, Product>(products.map((p) => [p.id, p])),
    [products]
  );

  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    for (const p of products) {
      if (p.category && !names.includes(p.category)) {
        names.push(p.category);
      }
    }
    return names.length > 0 ? names : [...CATEGORY_OPTIONS];
  }, [categories, products]);

  const categorySubcategories = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const cat of categories) {
      map[cat.name] = [...(cat.subcategories || [])];
    }
    for (const p of products) {
      if (!p.category) continue;
      if (!map[p.category]) {
        map[p.category] = [];
      }
      if (p.subCategory && !map[p.category].includes(p.subCategory)) {
        map[p.category].push(p.subCategory);
      }
    }
    return map;
  }, [categories, products]);

  const homeCategories = useMemo(
    () =>
      categories.map((cat) => ({
        category: cat.name,
        label: cat.name,
        subtitle: cat.subtitle,
        img: cat.img,
      })),
    [categories]
  );

  const findProductById = useCallback(
    (rawId: string | undefined): Product | undefined => {
      if (!rawId) return undefined;
      return productById.get(normalizeProductId(rawId));
    },
    [productById]
  );

  const getProductById = useCallback(
    (rawId: string | undefined): Product => {
      const found = findProductById(rawId);
      if (found) return found;
      return products[0] || PRODUCTS[0];
    },
    [findProductById, products]
  );

  const getProductsByCollection = useCallback(
    (collection: CollectionKey): Product[] => {
      const matches = products.filter((p) => p.collection === collection);
      if (matches.length > 0) return matches;
      if (collection === 'best-sellers') return products.filter((p) => p.isBestSeller).slice(0, 8);
      if (collection === 'new-arrivals') return products.filter((p) => p.isNew).slice(0, 8);
      if (collection === 'trending') return products.filter((p) => p.isTrending).slice(0, 8);
      if (collection === 'special-offers') return products.filter((p) => Boolean(p.discountPercent)).slice(0, 5);
      return [];
    },
    [products]
  );

  return (
    <CatalogContext.Provider
      value={{
        products,
        categories,
        categoryOptions,
        categorySubcategories,
        homeCategories,
        productById,
        isLoading,
        isLoadedFromServer,
        updatedAt,
        refreshCatalog,
        findProductById,
        getProductById,
        getProductsByCollection,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used within CatalogProvider');
  return ctx;
}
