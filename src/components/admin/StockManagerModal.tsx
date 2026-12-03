import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, History, Loader2, PackageCheck, Search, X } from 'lucide-react';
import type { Product } from '../../data/products';

export interface InventoryLogEntry {
  id: string;
  productId: string;
  productName: string;
  previousStock: number;
  newStock: number;
  delta: number;
  reason: string;
  adminEmail: string;
  createdAt: string;
}

interface StockManagerModalProps {
  product: Product | null;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onClose: () => void;
  onUpdated: (updated: Product) => Promise<void> | void;
}

export function StockManagerModal({
  product,
  adminFetch,
  onClose,
  onUpdated,
}: StockManagerModalProps) {
  const [stockCount, setStockCount] = useState(0);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [inStock, setInStock] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setError(null);
    setStockCount(product.stockCount ?? 0);
    setLowStockThreshold(product.lowStockThreshold ?? 5);
    setInStock(product.inStock && (product.stockCount ?? 0) > 0);
    setIsActive(product.isActive !== false);
    setReason('');
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose, saving]);

  if (!product) return null;

  const adjustBy = (delta: number) => {
    setStockCount((prev) => {
      const next = Math.max(0, prev + delta);
      setInStock(next > 0);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const cleanStock = Math.max(0, Math.floor(stockCount));
      const cleanThreshold = Math.max(0, Math.floor(lowStockThreshold));
      const res = await adminFetch(`/api/admin/products/${encodeURIComponent(product.id)}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stockCount: cleanStock,
          lowStockThreshold: cleanThreshold,
          inStock: cleanStock > 0 ? inStock : false,
          isActive,
          reason: reason.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { product?: Product; error?: string };
      if (!res.ok || !data.product) {
        setError(data.error || 'Could not update stock levels.');
        return;
      }
      await onUpdated(data.product);
      onClose();
    } catch {
      setError('Network error while updating inventory.');
    } finally {
      setSaving(false);
    }
  };

  const effectiveInStock = stockCount > 0 && inStock;
  const isLowStock = effectiveInStock && stockCount <= lowStockThreshold;

  return (
    <div
      className="fixed inset-0 z-50 bg-deep-forest-green/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stockModalTitle"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[94dvh] rounded-xl bg-warm-cream border border-light-outline-variant shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="bg-light-primary text-light-on-primary px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="font-body text-label-sm uppercase tracking-wider text-soft-beige">
              Inventory Control &bull; {product.id}
            </span>
            <h2 id="stockModalTitle" className="font-headline text-headline-sm text-warm-cream truncate">
              {product.name}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close stock manager"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-warm-cream cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-light-error/40 bg-light-tertiary-container px-3.5 py-2.5 flex items-center gap-2 text-light-error font-body text-body-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Status Preview */}
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex items-center justify-between gap-2">
            <div>
              <span className="block font-body text-label-sm text-light-on-surface-variant">
                Live Storefront Status
              </span>
              <span className="font-body text-title-md font-bold text-deep-forest-green tabular-nums">
                {stockCount} unit(s) &middot; {isActive ? 'Visible' : 'Hidden'}
              </span>
            </div>
            <span
              className={`rounded-full px-3 py-1 font-body text-label-sm font-bold ${
                !isActive
                  ? 'bg-light-surface-container-high text-light-on-surface-variant'
                  : !effectiveInStock
                    ? 'bg-light-tertiary-container text-light-error'
                    : isLowStock
                      ? 'bg-soft-beige text-deep-forest-green border border-light-outline'
                      : 'bg-light-primary-container text-light-on-primary-container'
              }`}
            >
              {!isActive
                ? 'Hidden'
                : !effectiveInStock
                  ? 'Out of Stock'
                  : isLowStock
                    ? 'Low Stock'
                    : 'In Stock'}
            </span>
          </div>

          {/* Quick Adjustments */}
          <div className="space-y-1.5">
            <span className="font-body text-label-md font-bold text-deep-forest-green">
              Quick Stock Adjustment
            </span>
            <div className="grid grid-cols-4 gap-2">
              {[-5, -1, 1, 10].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => adjustBy(delta)}
                  className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-soft-beige py-2 font-body text-label-lg font-bold text-deep-forest-green tabular-nums cursor-pointer"
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md font-bold text-deep-forest-green">
                Stock Quantity
              </span>
              <input
                type="number"
                min={0}
                value={stockCount}
                onChange={(e) => {
                  const next = Math.max(0, Math.floor(Number(e.target.value) || 0));
                  setStockCount(next);
                  setInStock(next > 0);
                }}
                className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md font-bold text-deep-forest-green">
                Low Stock Alert At
              </span>
              <input
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) =>
                  setLowStockThreshold(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                }
                className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={effectiveInStock}
                disabled={stockCount <= 0}
                onChange={(e) => setInStock(e.target.checked)}
                className="h-4 w-4 rounded border-light-outline-variant text-light-primary"
              />
              <span className="font-body text-body-md text-deep-forest-green">
                Mark as In Stock (requires quantity &gt; 0)
              </span>
            </label>

            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-light-outline-variant text-light-primary"
              />
              <span className="font-body text-body-md text-deep-forest-green">
                Active on Storefront (uncheck to hide product)
              </span>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md font-bold text-deep-forest-green">
              Adjustment Note (Optional)
            </span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Restocked supplier shipment / Damaged batch"
              className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
            />
          </label>

          <footer className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-full border border-light-outline px-5 py-2 font-body text-label-md text-deep-forest-green hover:bg-soft-beige/60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary px-6 py-2 font-body text-label-md font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <PackageCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{saving ? 'Updating...' : 'Save Stock Update'}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

interface InventoryHistoryModalProps {
  isOpen: boolean;
  entries: InventoryLogEntry[];
  onClose: () => void;
}

export function InventoryHistoryModal({
  isOpen,
  entries,
  onClose,
}: InventoryHistoryModalProps) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.productName.toLowerCase().includes(q) ||
        e.productId.toLowerCase().includes(q) ||
        e.reason.toLowerCase().includes(q)
    );
  }, [entries, search]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-deep-forest-green/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invHistoryTitle"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[94dvh] rounded-xl bg-warm-cream border border-light-outline-variant shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="bg-light-primary text-light-on-primary px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-soft-beige" aria-hidden="true" />
            <div>
              <h2 id="invHistoryTitle" className="font-headline text-headline-sm text-warm-cream">
                Inventory Activity History
              </h2>
              <p className="font-body text-label-sm text-soft-beige/90">
                Recent stock adjustments, new additions, and catalog updates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inventory history"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-warm-cream cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-lowest shrink-0">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-light-outline" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter logs by product, SKU, or reason..."
              className="w-full rounded-full border border-light-outline-variant bg-warm-cream pl-9 pr-4 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No inventory changes recorded yet. Updates made from the catalog or stock editor will appear here.
              </p>
            </div>
          ) : (
            filtered.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-body text-title-md font-bold text-deep-forest-green truncate">
                      {entry.productName}
                    </span>
                    <span className="font-body text-label-sm text-light-secondary tabular-nums">
                      ({entry.productId})
                    </span>
                  </div>
                  <p className="font-body text-label-md text-light-on-surface-variant">
                    {entry.reason} &bull; by {entry.adminEmail}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 tabular-nums">
                  <div className="flex items-center gap-1.5 font-body text-label-md font-bold">
                    <span className="text-light-on-surface-variant">
                      {entry.previousStock} &rarr; {entry.newStock}
                    </span>
                    {entry.delta !== 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-label-sm ${
                          entry.delta > 0
                            ? 'bg-light-primary-container text-light-on-primary-container'
                            : 'bg-light-tertiary-container text-light-error'
                        }`}
                      >
                        {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                      </span>
                    )}
                  </div>
                  <span className="font-body text-label-sm text-light-outline">
                    {new Date(entry.createdAt).toLocaleString('en-PK')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
