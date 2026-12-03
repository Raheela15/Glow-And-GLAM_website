import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  FolderKanban,
  History,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAdminAuth, useAuth, type OrderRecord } from '../context/AuthContext';
import { useCatalog, type StoreCategory } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import type { Product } from '../data/products';
import { SmartImage } from '../components/SmartImage';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { CategoryManagerModal } from '../components/admin/CategoryManagerModal';
import {
  InventoryHistoryModal,
  StockManagerModal,
  type InventoryLogEntry,
} from '../components/admin/StockManagerModal';

interface AdminCustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  createdAt: string;
  orderCount: number;
}

interface AdminOverviewData {
  stats: {
    totalProducts: number;
    activeProducts?: number;
    inactiveProducts?: number;
    inStockProducts: number;
    lowStockProducts?: number;
    outOfStockProducts?: number;
    totalCustomers: number;
    totalOrders: number;
    totalRevenue: number;
  };
  customers: AdminCustomerRow[];
  orders: OrderRecord[];
}

interface AdminCategoryRow extends StoreCategory {
  productCount?: number;
}

type AdminTab = 'orders' | 'customers' | 'catalog';
type StockFilter = 'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
type VisibilityFilter = 'ALL' | 'ACTIVE' | 'HIDDEN';
type PriceFilter = 'ALL' | 'UNDER_2500' | '2500_3500' | 'OVER_3500';
type LabelFilter = 'ALL' | 'BEST_SELLER' | 'TRENDING' | 'NEW' | 'FEATURED' | 'SPECIAL_OFFER';
type CatalogSort = 'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'alpha';

const PAGE_SIZE = 20;

const ORDER_STATUS_OPTIONS = [
  'WhatsApp Order Prepared',
  'Confirmed',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCatalogCsv(items: Product[]) {
  const headers = [
    'SKU',
    'Product Name',
    'Brand',
    'Category',
    'Subcategory',
    'Size / Volume',
    'Price (PKR)',
    'Original Price (PKR)',
    'Discount %',
    'Stock Count',
    'Low Stock Threshold',
    'In Stock',
    'Active',
    'Rating',
    'Reviews',
    'Best Seller',
    'Trending',
    'New Arrival',
    'Special Offer',
  ];

  const rows = items.map((p) => [
    p.id,
    p.name,
    p.brand,
    p.category,
    p.subCategory,
    p.volume,
    p.price,
    p.oldPrice ?? '',
    p.discountPercent ?? '',
    p.stockCount ?? 0,
    p.lowStockThreshold ?? 5,
    p.inStock ? 'Yes' : 'No',
    p.isActive !== false ? 'Yes' : 'No',
    p.rating,
    p.reviews,
    p.isBestSeller ? 'Yes' : 'No',
    p.isTrending ? 'Yes' : 'No',
    p.isNew ? 'Yes' : 'No',
    p.isSpecialOffer ? 'Yes' : 'No',
  ]);

  const csvLines = [headers, ...rows]
    .map((row) => row.map(sanitizeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `glow-and-glam-catalog-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function computeNextSkuClient(products: Product[]): string {
  let maxNum = 132;
  for (const p of products) {
    const match = /^gg-(\d+)$/i.exec(p.id);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `gg-${String(maxNum + 1).padStart(3, '0')}`;
}

export function AdminDashboardPage() {
  const { navigate } = useRouter();
  const { user: customerUser } = useAuth();
  const { refreshCatalog } = useCatalog();
  const {
    adminUser,
    isAdminAuthenticated,
    isAdminInitializing,
    adminLogout,
    adminFetch,
  } = useAdminAuth();
  const { showToast } = useStore();

  const [tab, setTab] = useState<AdminTab>('orders');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Admin Catalog State
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<AdminCategoryRow[]>([]);
  const [inventoryHistory, setInventoryHistory] = useState<InventoryLogEntry[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Filters, Search, Sort & Pagination
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('ALL');
  const [stockFilter, setStockFilter] = useState<StockFilter>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('ALL');
  const [labelFilter, setLabelFilter] = useState<LabelFilter>('ALL');
  const [sortBy, setSortBy] = useState<CatalogSort>('newest');
  const [currentPage, setCurrentPage] = useState(1);

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategoryTarget, setBulkCategoryTarget] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setLoadingOverview(true);
    setError(null);
    try {
      const res = await adminFetch('/api/admin/overview');
      const data = (await res.json()) as Partial<AdminOverviewData> & {
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Unable to load store overview.');
        return;
      }
      if (data.stats && Array.isArray(data.customers) && Array.isArray(data.orders)) {
        setOverview({
          stats: data.stats,
          customers: data.customers,
          orders: data.orders,
        });
      }
    } catch {
      setError('Database or network connection error while loading admin data.');
    } finally {
      setLoadingOverview(false);
    }
  }, [adminFetch, isAdminAuthenticated]);

  const loadAdminCatalog = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setLoadingCatalog(true);
    try {
      const res = await adminFetch('/api/admin/catalog', { cache: 'no-store' });
      const data = (await res.json()) as {
        products?: Product[];
        categories?: AdminCategoryRow[];
        inventoryHistory?: InventoryLogEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Unable to load product catalog.');
        return;
      }
      if (Array.isArray(data.products)) {
        setAdminProducts(data.products);
      }
      if (Array.isArray(data.categories)) {
        setAdminCategories(data.categories);
        setBulkCategoryTarget((prev) => prev || data.categories![0]?.name || '');
      }
      if (Array.isArray(data.inventoryHistory)) {
        setInventoryHistory(data.inventoryHistory);
      }
    } catch {
      setError('Unable to reach catalog service right now.');
    } finally {
      setLoadingCatalog(false);
    }
  }, [adminFetch, isAdminAuthenticated]);

  const refreshAllAdminData = useCallback(async () => {
    await Promise.all([loadOverview(), loadAdminCatalog(), refreshCatalog()]);
  }, [loadAdminCatalog, loadOverview, refreshCatalog]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void loadOverview();
      void loadAdminCatalog();
    }
  }, [isAdminAuthenticated, loadAdminCatalog, loadOverview]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await adminFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        showToast(data.error || 'Could not update order status');
        return;
      }
      setOverview((prev) => {
        if (!prev) return prev;
        const updatedOrders = prev.orders.map((o) =>
          o.id === orderId ? { ...o, status: data.order!.status } : o
        );
        const totalRevenue = updatedOrders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
        return {
          ...prev,
          orders: updatedOrders,
          stats: { ...prev.stats, totalRevenue },
        };
      });
      showToast(`Order #${orderId} updated to ${nextStatus}`);
    } catch {
      showToast('Network error while updating order status');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAdminLogout = async () => {
    await adminLogout();
    showToast('Signed out of Admin Portal');
    navigate('/admin/login');
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const list = adminProducts.filter((p) => {
      if (catalogCategory !== 'ALL' && p.category !== catalogCategory) return false;
      if (priceFilter === 'UNDER_2500' && p.price > 2500) return false;
      if (priceFilter === '2500_3500' && (p.price < 2500 || p.price > 3500)) return false;
      if (priceFilter === 'OVER_3500' && p.price < 3500) return false;

      const available = p.inStock && (p.stockCount ?? 0) > 0;
      const threshold = p.lowStockThreshold ?? 5;
      if (stockFilter === 'IN_STOCK' && !available) return false;
      if (stockFilter === 'OUT_OF_STOCK' && available) return false;
      if (stockFilter === 'LOW_STOCK' && (!available || p.stockCount > threshold)) return false;

      const active = p.isActive !== false;
      if (visibilityFilter === 'ACTIVE' && !active) return false;
      if (visibilityFilter === 'HIDDEN' && active) return false;

      if (labelFilter === 'BEST_SELLER' && !p.isBestSeller) return false;
      if (labelFilter === 'TRENDING' && !p.isTrending) return false;
      if (labelFilter === 'NEW' && !p.isNew) return false;
      if (labelFilter === 'FEATURED' && !p.isFeatured) return false;
      if (labelFilter === 'SPECIAL_OFFER' && !p.isSpecialOffer && !p.discountPercent) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'alpha') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'oldest') {
      sorted.sort((a, b) => (a.createdAt || a.id).localeCompare(b.createdAt || b.id));
    } else {
      // newest
      sorted.sort((a, b) => {
        const tDiff = (b.createdAt || '').localeCompare(a.createdAt || '');
        if (tDiff !== 0) return tDiff;
        return 0;
      });
    }
    return sorted;
  }, [
    adminProducts,
    catalogCategory,
    catalogSearch,
    labelFilter,
    priceFilter,
    sortBy,
    stockFilter,
    visibilityFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageProducts = useMemo(
    () => filteredCatalog.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredCatalog, safePage]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [catalogSearch, catalogCategory, priceFilter, stockFilter, visibilityFilter, labelFilter, sortBy]);

  useEffect(() => {
    const validSet = new Set(adminProducts.map((p) => p.id));
    setSelectedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [adminProducts]);

  const hasActiveFilters =
    catalogSearch.trim() !== '' ||
    catalogCategory !== 'ALL' ||
    priceFilter !== 'ALL' ||
    stockFilter !== 'ALL' ||
    visibilityFilter !== 'ALL' ||
    labelFilter !== 'ALL';

  const resetCatalogFilters = () => {
    setCatalogSearch('');
    setCatalogCategory('ALL');
    setPriceFilter('ALL');
    setStockFilter('ALL');
    setVisibilityFilter('ALL');
    setLabelFilter('ALL');
    setSortBy('newest');
    setCurrentPage(1);
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allPageSelected =
    pageProducts.length > 0 && pageProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectPage = () => {
    const pageIds = pageProducts.map((p) => p.id);
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeletingProduct(true);
    try {
      const res = await adminFetch(`/api/admin/products/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { mode?: 'archived' | 'removed'; error?: string };
      if (!res.ok) {
        showToast(data.error || 'Could not delete product');
        return;
      }
      showToast(
        data.mode === 'archived'
          ? `${deleteTarget.name} deactivated (preserved in existing customer order history)`
          : `${deleteTarget.name} permanently deleted`
      );
      setDeleteTarget(null);
      await refreshAllAdminData();
    } catch {
      showToast('Network error while deleting product');
    } finally {
      setDeletingProduct(false);
    }
  };

  const runBulkAction = async (
    action: 'activate' | 'deactivate' | 'delete' | 'updateCategory',
    categoryOverride?: string
  ) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await adminFetch('/api/admin/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ids: selectedIds,
          category: action === 'updateCategory' ? categoryOverride || bulkCategoryTarget : undefined,
        }),
      });
      const data = (await res.json()) as { affected?: number; error?: string };
      if (!res.ok) {
        showToast(data.error || 'Bulk update failed');
        return;
      }
      showToast(`Updated ${data.affected ?? selectedIds.length} product(s)`);
      setSelectedIds([]);
      setBulkDeleteConfirmOpen(false);
      await refreshAllAdminData();
    } catch {
      showToast('Network error while applying bulk action');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleQuickStockStep = async (product: Product, delta: number) => {
    try {
      const res = await adminFetch(`/api/admin/products/${encodeURIComponent(product.id)}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delta,
          reason: delta > 0 ? 'Quick restock (+1)' : 'Quick stock reduction (-1)',
        }),
      });
      if (!res.ok) {
        showToast('Could not adjust stock');
        return;
      }
      await refreshAllAdminData();
      showToast(`Updated stock for ${product.name}`);
    } catch {
      showToast('Network error while adjusting stock');
    }
  };

  const nextSku = useMemo(() => computeNextSkuClient(adminProducts), [adminProducts]);

  if (isAdminInitializing) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col items-center gap-3 text-center max-w-md w-full">
          <RefreshCw className="w-7 h-7 text-light-primary animate-spin" aria-hidden="true" />
          <p className="font-body text-title-md text-light-on-surface">
            Checking Administrator Session...
          </p>
        </div>
      </main>
    );
  }

  // Strictly deny access if not authenticated as Admin (including normal logged-in customers)
  if (!isAdminAuthenticated || !adminUser) {
    return (
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-12">
        <div className="max-w-lg mx-auto rounded-md bg-light-surface-container-lowest border border-light-error/40 p-6 sm:p-8 text-center flex flex-col items-center gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-full bg-light-tertiary-container text-light-error flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Unauthorized Access
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {customerUser
              ? `Signed-in customer account (${customerUser.email}) does not have administrator permissions to view /admin/dashboard.`
              : 'Only authenticated GLOW AND GLAM administrators can access the Admin Dashboard.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/admin/login')}
              className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors cursor-pointer"
            >
              Go to Admin Login
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-full border border-light-outline px-6 py-2.5 text-light-on-surface font-body text-label-lg hover:bg-light-surface-container transition-colors cursor-pointer"
            >
              Return to Store
            </button>
          </div>
        </div>
      </main>
    );
  }

  const totalCatalogCount = overview?.stats.totalProducts ?? adminProducts.length;
  const inStockCount =
    overview?.stats.inStockProducts ??
    adminProducts.filter((p) => p.isActive !== false && p.inStock && p.stockCount > 0).length;
  const lowStockCount =
    overview?.stats.lowStockProducts ??
    adminProducts.filter(
      (p) =>
        p.isActive !== false &&
        p.inStock &&
        p.stockCount > 0 &&
        p.stockCount <= (p.lowStockThreshold ?? 5)
    ).length;

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-6 lg:py-10 flex flex-col gap-6 overflow-x-hidden">
      {/* Admin Header Banner */}
      <section className="rounded-md bg-light-primary text-light-on-primary p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-full bg-soft-sage-green/30 border border-soft-beige/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-warm-cream" aria-hidden="true" />
          </div>
          <div>
            <span className="font-body text-label-sm uppercase tracking-wider text-soft-beige">
              Administrator Dashboard
            </span>
            <h1 className="font-headline text-headline-md sm:text-headline-lg-mobile text-warm-cream">
              GLOW AND GLAM Store Control
            </h1>
            <p className="font-body text-body-md text-soft-beige/90">
              Signed in as <strong>{adminUser.email}</strong> &middot; Role: Administrator
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshAllAdminData()}
            disabled={loadingOverview || loadingCatalog}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-4 py-2 font-body text-label-md text-warm-cream transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${loadingOverview || loadingCatalog ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-soft-beige text-deep-forest-green hover:bg-warm-cream px-4 py-2 font-body text-label-md font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Storefront</span>
          </a>

          <button
            type="button"
            onClick={() => void handleAdminLogout()}
            className="inline-flex items-center gap-1.5 rounded-full border border-soft-beige/50 hover:bg-white/15 px-4 py-2 font-body text-label-md text-warm-cream transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Admin Logout</span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-light-error bg-light-tertiary-container px-4 py-3 flex items-center gap-2 font-body text-body-md text-light-error"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-soft-beige text-deep-forest-green flex items-center justify-center shrink-0">
            <Box className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-body text-label-md text-light-on-surface-variant">
              Catalog Products
            </p>
            <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
              {totalCatalogCount}{' '}
              <span className="font-body text-label-sm text-light-secondary">
                ({inStockCount} in stock{lowStockCount > 0 ? `, ${lowStockCount} low` : ''})
              </span>
            </p>
          </div>
        </div>

        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-soft-beige text-deep-forest-green flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-body text-label-md text-light-on-surface-variant">
              Registered Customers
            </p>
            <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
              {overview?.stats.totalCustomers ?? 0}
            </p>
          </div>
        </div>

        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-soft-beige text-deep-forest-green flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-body text-label-md text-light-on-surface-variant">
              Recorded Orders
            </p>
            <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
              {overview?.stats.totalOrders ?? 0}
            </p>
          </div>
        </div>

        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-soft-beige text-deep-forest-green flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-body text-label-md text-light-on-surface-variant">
              Active Order Revenue
            </p>
            <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
              Rs. {(overview?.stats.totalRevenue ?? 0).toLocaleString()}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-light-outline-variant">
        {(
          [
            { id: 'orders', label: 'Orders', count: overview?.orders.length ?? 0 },
            { id: 'customers', label: 'Customers', count: overview?.customers.length ?? 0 },
            { id: 'catalog', label: 'Catalog Inventory', count: totalCatalogCount },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-body text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-1.5 text-label-sm tabular-nums ${
                  active
                    ? 'bg-light-on-primary text-light-primary'
                    : 'bg-light-surface-container text-light-on-surface'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Orders */}
      {tab === 'orders' && (
        <section className="flex flex-col gap-4">
          {!overview || overview.orders.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-2">
              <Package className="w-9 h-9 text-light-secondary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                No Recorded Orders Yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Orders submitted by signed-in customers through WhatsApp Checkout will appear here for confirmation and dispatch tracking.
              </p>
            </div>
          ) : (
            overview.orders.map((order) => (
              <article
                key={order.id}
                className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 sm:p-5 flex flex-col gap-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-body text-title-md font-bold text-light-on-surface">
                        Order #{order.id}
                      </span>
                      <span className="rounded-full bg-soft-beige px-2.5 py-0.5 font-body text-label-sm text-deep-forest-green">
                        Rs. {order.grandTotal.toLocaleString()}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {order.customerName} ({order.customerEmail || order.phone}) &bull;{' '}
                      {order.city || 'Pakistan'} &bull;{' '}
                      {new Date(order.createdAt).toLocaleDateString('en-PK')}
                    </p>
                    {order.address && (
                      <p className="font-body text-label-md text-light-on-surface-variant mt-0.5">
                        Address: {order.address} ({order.phone})
                      </p>
                    )}
                  </div>

                  <label className="flex items-center gap-2 shrink-0">
                    <span className="font-body text-label-md text-light-on-surface-variant">
                      Status:
                    </span>
                    <select
                      value={order.status}
                      disabled={updatingOrderId === order.id}
                      onChange={(e) => void handleStatusChange(order.id, e.target.value)}
                      className="rounded-full border border-light-outline-variant bg-warm-cream px-3 py-1.5 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                    >
                      {ORDER_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {order.items.map((item) => (
                    <div
                      key={`${order.id}_${item.id}`}
                      className="flex items-center gap-2.5 rounded bg-warm-cream p-2 border border-light-outline-variant/60"
                    >
                      <SmartImage
                        src={item.img}
                        alt={item.name}
                        className="w-11 h-11 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-body text-label-md text-deep-forest-green truncate">
                          {item.name}
                        </p>
                        <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                          Qty {item.qty} &times; Rs. {item.price.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Tab 2: Customers */}
      {tab === 'customers' && (
        <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          {!overview || overview.customers.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2">
              <Users className="w-9 h-9 text-light-secondary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                No Customer Accounts Yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Registered storefront customer accounts will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-soft-beige/60 border-b border-light-outline-variant font-body text-label-md text-deep-forest-green">
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4">Orders</th>
                    <th className="py-3 px-4">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                  {overview.customers.map((c) => (
                    <tr key={c.id} className="hover:bg-warm-cream/60">
                      <td className="py-3 px-4 font-bold text-deep-forest-green">{c.fullName}</td>
                      <td className="py-3 px-4 text-light-on-surface-variant">{c.email}</td>
                      <td className="py-3 px-4 tabular-nums">{c.phone}</td>
                      <td className="py-3 px-4">{c.city || '—'}</td>
                      <td className="py-3 px-4 tabular-nums font-bold">{c.orderCount}</td>
                      <td className="py-3 px-4 text-light-on-surface-variant">
                        {new Date(c.createdAt).toLocaleDateString('en-PK')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Complete Catalog & Inventory Management */}
      {tab === 'catalog' && (
        <section className="flex flex-col gap-4">
          {/* Top Management Action Bar */}
          <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-deep-forest-green">
                Catalog Inventory Management
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Add products, edit pricing &amp; images, manage categories, adjust stock, or run bulk updates. Changes sync live to storefront &amp; AI assistant.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary px-5 py-2.5 font-body text-label-lg font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>+ Add New Product</span>
              </button>

              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-light-primary bg-warm-cream text-light-primary hover:bg-soft-beige px-4 py-2 font-body text-label-md font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderKanban className="w-4 h-4" aria-hidden="true" />
                <span>Manage Categories</span>
              </button>

              <button
                type="button"
                onClick={() => setHistoryModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-warm-cream text-deep-forest-green hover:bg-soft-beige px-4 py-2 font-body text-label-md font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <History className="w-4 h-4" aria-hidden="true" />
                <span>Inventory History</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  downloadCatalogCsv(filteredCatalog);
                  showToast(`Exported ${filteredCatalog.length} products to CSV`);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-warm-cream text-deep-forest-green hover:bg-soft-beige px-4 py-2 font-body text-label-md font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Search, Multi-Facet Filters & Sorting */}
          <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                <input
                  type="search"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search by Product Name, SKU/ID, Brand, Category, or Subcategory..."
                  className="w-full rounded-full border border-light-outline-variant bg-warm-cream pl-10 pr-4 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 font-body text-label-md text-light-secondary">
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                  <span>Sort:</span>
                </span>
                <select
                  aria-label="Sort catalog"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CatalogSort)}
                  className="rounded-full border border-light-outline-variant bg-warm-cream px-3.5 py-2 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                >
                  <option value="newest">Newest Added</option>
                  <option value="oldest">Oldest First</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="alpha">Alphabetical (A–Z)</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetCatalogFilters}
                    className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-soft-beige px-3.5 py-2 font-body text-label-md font-bold text-deep-forest-green hover:bg-muted-olive/40 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <select
                aria-label="Filter by category"
                value={catalogCategory}
                onChange={(e) => setCatalogCategory(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              >
                <option value="ALL">All Categories ({adminProducts.length})</option>
                {adminCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name} ({cat.productCount ?? 0})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by price range"
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value as PriceFilter)}
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              >
                <option value="ALL">All PKR Prices</option>
                <option value="UNDER_2500">Up to Rs. 2,500</option>
                <option value="2500_3500">Rs. 2,500 – Rs. 3,500</option>
                <option value="OVER_3500">Rs. 3,500 &amp; Above</option>
              </select>

              <select
                aria-label="Filter by stock status"
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value as StockFilter)}
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              >
                <option value="ALL">All Stock Statuses</option>
                <option value="IN_STOCK">In Stock Only</option>
                <option value="LOW_STOCK">Low Stock Alerts</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>

              <select
                aria-label="Filter by visibility"
                value={visibilityFilter}
                onChange={(e) => setVisibilityFilter(e.target.value as VisibilityFilter)}
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              >
                <option value="ALL">All Visibility</option>
                <option value="ACTIVE">Active (Visible)</option>
                <option value="HIDDEN">Hidden / Inactive</option>
              </select>

              <select
                aria-label="Filter by storefront label"
                value={labelFilter}
                onChange={(e) => setLabelFilter(e.target.value as LabelFilter)}
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-label-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              >
                <option value="ALL">All Merchandising Labels</option>
                <option value="BEST_SELLER">Best Sellers</option>
                <option value="TRENDING">Trending</option>
                <option value="NEW">New Arrivals</option>
                <option value="FEATURED">Featured Products</option>
                <option value="SPECIAL_OFFER">Special Offers / On Sale</option>
              </select>
            </div>
          </div>

          {/* Bulk Operations Bar */}
          {selectedIds.length > 0 && (
            <div className="rounded-md bg-light-primary text-light-on-primary px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="font-body text-label-lg font-bold tabular-nums">
                  {selectedIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="font-body text-label-sm text-soft-beige underline cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkAction('activate')}
                  className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 font-body text-label-md text-warm-cream cursor-pointer"
                >
                  Activate
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkAction('deactivate')}
                  className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 font-body text-label-md text-warm-cream cursor-pointer"
                >
                  Deactivate
                </button>

                <div className="inline-flex items-center gap-1 rounded-full bg-warm-cream px-2 py-1 text-deep-forest-green">
                  <select
                    aria-label="Bulk move category target"
                    value={bulkCategoryTarget}
                    onChange={(e) => setBulkCategoryTarget(e.target.value)}
                    className="bg-transparent font-body text-label-sm focus:outline-none"
                  >
                    {adminCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={bulkBusy || !bulkCategoryTarget}
                    onClick={() => void runBulkAction('updateCategory')}
                    className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-body text-label-sm font-bold cursor-pointer"
                  >
                    Move
                  </button>
                </div>

                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => {
                    const selectedProducts = adminProducts.filter((p) => selectedIds.includes(p.id));
                    downloadCatalogCsv(selectedProducts);
                    showToast(`Exported ${selectedProducts.length} selected products`);
                  }}
                  className="rounded-full bg-soft-beige text-deep-forest-green hover:bg-warm-cream px-3 py-1.5 font-body text-label-md font-bold cursor-pointer"
                >
                  Export Selected
                </button>

                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setBulkDeleteConfirmOpen(true)}
                  className="rounded-full bg-light-error text-white hover:opacity-90 px-3.5 py-1.5 font-body text-label-md font-bold cursor-pointer"
                >
                  Bulk Delete
                </button>
              </div>
            </div>
          )}

          {/* Product Count + Pagination Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-body text-label-md text-light-on-surface-variant">
            <span className="tabular-nums">
              Showing {pageProducts.length} of {filteredCatalog.length} matching products (Page{' '}
              {safePage} of {totalPages})
            </span>
            <label className="md:hidden inline-flex items-center gap-2 font-body text-label-md text-deep-forest-green cursor-pointer">
              <input
                type="checkbox"
                checked={allPageSelected}
                onChange={toggleSelectPage}
                className="h-4 w-4 rounded border-light-outline-variant text-light-primary"
              />
              <span>Select All on Page</span>
            </label>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-10 text-center flex flex-col items-center gap-3">
              <Box className="w-10 h-10 text-light-outline" aria-hidden="true" />
              <h3 className="font-headline text-headline-sm text-deep-forest-green">
                No Products Match Your Filters
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Try adjusting your search keywords, category, or stock filters, or add a new product.
              </p>
              <button
                type="button"
                onClick={resetCatalogFilters}
                className="rounded-full border border-light-primary px-5 py-2 font-body text-label-lg text-light-primary hover:bg-soft-beige/60 cursor-pointer"
              >
                Reset Catalog Filters
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-soft-beige/60 border-b border-light-outline-variant font-body text-label-md text-deep-forest-green">
                        <th className="py-3 px-3 w-10">
                          <input
                            type="checkbox"
                            checked={allPageSelected}
                            onChange={toggleSelectPage}
                            aria-label="Select all products on this page"
                            className="h-4 w-4 rounded border-light-outline-variant text-light-primary cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-3">Product</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3">Pricing (PKR)</th>
                        <th className="py-3 px-3">Stock &amp; Status</th>
                        <th className="py-3 px-3">Rating</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                      {pageProducts.map((p) => {
                        const isChecked = selectedIds.includes(p.id);
                        const isActive = p.isActive !== false;
                        const available = p.inStock && (p.stockCount ?? 0) > 0;
                        const threshold = p.lowStockThreshold ?? 5;
                        const isLow = available && p.stockCount <= threshold;

                        return (
                          <tr
                            key={p.id}
                            className={`hover:bg-warm-cream/60 ${!isActive ? 'opacity-70 bg-soft-beige/20' : ''}`}
                          >
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectOne(p.id)}
                                aria-label={`Select ${p.name}`}
                                className="h-4 w-4 rounded border-light-outline-variant text-light-primary cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-3">
                                <SmartImage
                                  src={p.img}
                                  alt={p.name}
                                  style={p.imageStyle}
                                  className="w-11 h-11 rounded object-cover shrink-0 border border-light-outline-variant"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-deep-forest-green truncate max-w-[240px]">
                                    {p.name}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 text-label-sm text-light-on-surface-variant">
                                    <span className="tabular-nums font-bold text-light-secondary">
                                      {p.id}
                                    </span>
                                    <span>&middot;</span>
                                    <span>{p.volume}</span>
                                    {!isActive && (
                                      <span className="rounded-full bg-light-surface-container-high px-2 py-0.5 text-[10px] font-bold">
                                        Hidden
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-light-on-surface-variant">
                              <span className="block font-bold text-deep-forest-green text-label-md">
                                {p.category}
                              </span>
                              <span className="block text-label-sm">{p.subCategory}</span>
                            </td>
                            <td className="py-2.5 px-3 tabular-nums">
                              <span className="block font-bold text-deep-forest-green">
                                Rs. {p.price.toLocaleString()}
                              </span>
                              {p.oldPrice && (
                                <span className="block text-label-sm text-light-on-surface-variant line-through">
                                  Rs. {p.oldPrice.toLocaleString()}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleQuickStockStep(p, -1)}
                                  title="Decrease stock by 1"
                                  aria-label={`Decrease stock for ${p.name}`}
                                  className="h-6 w-6 rounded-full border border-light-outline-variant hover:bg-soft-beige text-label-md font-bold cursor-pointer"
                                >
                                  -
                                </button>
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-label-sm font-bold tabular-nums ${
                                    !available
                                      ? 'bg-light-tertiary-container text-light-error'
                                      : isLow
                                        ? 'bg-soft-beige text-deep-forest-green border border-light-outline'
                                        : 'bg-light-primary-container text-light-on-primary-container'
                                  }`}
                                >
                                  {!available
                                    ? 'Out of Stock (0)'
                                    : isLow
                                      ? `Low (${p.stockCount})`
                                      : `In Stock (${p.stockCount})`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleQuickStockStep(p, 1)}
                                  title="Increase stock by 1"
                                  aria-label={`Increase stock for ${p.name}`}
                                  className="h-6 w-6 rounded-full border border-light-outline-variant hover:bg-soft-beige text-label-md font-bold cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 tabular-nums text-label-md">
                              {p.rating} ({p.reviews})
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(p);
                                    setProductModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-warm-cream hover:bg-soft-beige px-2.5 py-1 text-label-sm font-bold text-deep-forest-green cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setStockProduct(p)}
                                  className="inline-flex items-center rounded-full border border-light-outline-variant bg-warm-cream hover:bg-soft-beige px-2.5 py-1 text-label-sm font-bold text-deep-forest-green cursor-pointer"
                                >
                                  Stock
                                </button>

                                {isActive && (
                                  <a
                                    href={`/product?id=${p.id}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      navigate(`/product?id=${p.id}`);
                                    }}
                                    title="View on storefront"
                                    aria-label={`View ${p.name} on storefront`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-light-outline-variant bg-warm-cream hover:bg-soft-beige text-deep-forest-green"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(p)}
                                  aria-label={`Delete ${p.name}`}
                                  title="Delete product"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-light-error/30 bg-light-tertiary-container/60 hover:bg-light-tertiary-container text-light-error cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden grid grid-cols-1 gap-3">
                {pageProducts.map((p) => {
                  const isChecked = selectedIds.includes(p.id);
                  const isActive = p.isActive !== false;
                  const available = p.inStock && (p.stockCount ?? 0) > 0;
                  const threshold = p.lowStockThreshold ?? 5;
                  const isLow = available && p.stockCount <= threshold;

                  return (
                    <article
                      key={`mob-${p.id}`}
                      className={`rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex flex-col gap-3 ${
                        !isActive ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="mt-1 h-4 w-4 rounded border-light-outline-variant text-light-primary shrink-0"
                        />
                        <SmartImage
                          src={p.img}
                          alt={p.name}
                          style={p.imageStyle}
                          className="w-16 h-16 rounded object-cover shrink-0 border border-light-outline-variant"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-body text-label-sm font-bold text-light-secondary tabular-nums">
                              {p.id} &middot; {p.category}
                            </span>
                            {!isActive && (
                              <span className="rounded-full bg-light-surface-container-high px-2 py-0.5 font-body text-[10px] font-bold">
                                Hidden
                              </span>
                            )}
                          </div>
                          <h3 className="font-body text-title-md font-bold text-deep-forest-green leading-snug line-clamp-2">
                            {p.name}
                          </h3>
                          <p className="font-body text-label-sm text-light-on-surface-variant">
                            {p.subCategory} &middot; {p.volume}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-light-outline-variant/60 py-2">
                        <div className="flex items-baseline gap-2 tabular-nums">
                          <span className="font-body text-title-md font-bold text-deep-forest-green">
                            Rs. {p.price.toLocaleString()}
                          </span>
                          {p.oldPrice && (
                            <span className="font-body text-label-sm text-light-on-surface-variant line-through">
                              Rs. {p.oldPrice.toLocaleString()}
                            </span>
                          )}
                        </div>

                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-body text-label-sm font-bold tabular-nums ${
                            !available
                              ? 'bg-light-tertiary-container text-light-error'
                              : isLow
                                ? 'bg-soft-beige text-deep-forest-green border border-light-outline'
                                : 'bg-light-primary-container text-light-on-primary-container'
                          }`}
                        >
                          {!available
                            ? 'Out of Stock (0)'
                            : isLow
                              ? `Low Stock (${p.stockCount})`
                              : `In Stock (${p.stockCount})`}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-light-outline-variant bg-warm-cream py-2 font-body text-label-sm font-bold text-deep-forest-green"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStockProduct(p)}
                          className="inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-warm-cream py-2 font-body text-label-sm font-bold text-deep-forest-green"
                        >
                          Stock
                        </button>
                        <button
                          type="button"
                          disabled={!isActive}
                          onClick={() => navigate(`/product?id=${p.id}`)}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-light-outline-variant bg-warm-cream py-2 font-body text-label-sm font-bold text-deep-forest-green disabled:opacity-40"
                        >
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-light-error/30 bg-light-tertiary-container/70 py-2 font-body text-label-sm font-bold text-light-error"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-body text-label-md font-bold text-deep-forest-green hover:bg-soft-beige disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        className={`h-9 min-w-[36px] rounded-full px-2.5 font-body text-label-md font-bold tabular-nums cursor-pointer ${
                          pageNum === safePage
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container-lowest border border-light-outline-variant text-deep-forest-green hover:bg-soft-beige'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-body text-label-md font-bold text-deep-forest-green hover:bg-soft-beige disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Product Create / Edit Modal */}
      <ProductFormModal
        isOpen={productModalOpen}
        product={editingProduct}
        categories={adminCategories}
        nextSku={nextSku}
        adminFetch={adminFetch}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSaved={async (saved, mode) => {
          await refreshAllAdminData();
          showToast(
            mode === 'create'
              ? `Created "${saved.name}" (${saved.id})`
              : `Updated "${saved.name}" (${saved.id})`
          );
        }}
      />

      {/* Category Manager Modal */}
      <CategoryManagerModal
        isOpen={categoryModalOpen}
        categories={adminCategories}
        adminFetch={adminFetch}
        onClose={() => setCategoryModalOpen(false)}
        onChanged={async () => {
          await refreshAllAdminData();
          showToast('Storefront categories updated');
        }}
      />

      {/* Stock Adjustment Modal */}
      <StockManagerModal
        product={stockProduct}
        adminFetch={adminFetch}
        onClose={() => setStockProduct(null)}
        onUpdated={async (updated) => {
          await refreshAllAdminData();
          showToast(`Inventory updated for ${updated.name} (${updated.stockCount} units)`);
        }}
      />

      {/* Inventory History Modal */}
      <InventoryHistoryModal
        isOpen={historyModalOpen}
        entries={inventoryHistory}
        onClose={() => setHistoryModalOpen(false)}
      />

      {/* Safe Single Product Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-deep-forest-green/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deleteConfirmTitle"
          onClick={() => {
            if (!deletingProduct) setDeleteTarget(null);
          }}
        >
          <div
            className="max-w-md w-full rounded-xl bg-warm-cream border border-light-outline-variant p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-light-tertiary-container text-light-error flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2
                  id="deleteConfirmTitle"
                  className="font-headline text-headline-sm text-deep-forest-green"
                >
                  Are you sure you want to delete this product?
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  <strong>{deleteTarget.name}</strong> ({deleteTarget.id}) will be removed from the storefront catalog. If this item appears in existing customer orders, it will be safely archived and hidden from shopping lists to preserve order history.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingProduct}
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-light-outline px-5 py-2 font-body text-label-md font-bold text-deep-forest-green hover:bg-soft-beige/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingProduct}
                onClick={() => void handleConfirmDeleteProduct()}
                className="inline-flex items-center gap-1.5 rounded-full bg-light-error text-white px-5 py-2 font-body text-label-md font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {deletingProduct && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {bulkDeleteConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-deep-forest-green/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulkDeleteTitle"
          onClick={() => {
            if (!bulkBusy) setBulkDeleteConfirmOpen(false);
          }}
        >
          <div
            className="max-w-md w-full rounded-xl bg-warm-cream border border-light-outline-variant p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-light-tertiary-container text-light-error flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2
                  id="bulkDeleteTitle"
                  className="font-headline text-headline-sm text-deep-forest-green"
                >
                  Delete {selectedIds.length} Selected Product(s)?
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Selected products will be removed from the storefront. Any items linked to existing orders will be safely archived to preserve customer history.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setBulkDeleteConfirmOpen(false)}
                className="rounded-full border border-light-outline px-5 py-2 font-body text-label-md font-bold text-deep-forest-green hover:bg-soft-beige/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulkAction('delete')}
                className="inline-flex items-center gap-1.5 rounded-full bg-light-error text-white px-5 py-2 font-body text-label-md font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {bulkBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
