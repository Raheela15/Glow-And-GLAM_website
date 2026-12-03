import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from './SmartImage';

export function QuickViewModal() {
  const { quickViewProduct, closeQuickView, addToCart, startBuyNow } = useStore();
  const { navigate } = useRouter();

  useEffect(() => {
    if (!quickViewProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickViewProduct, closeQuickView]);

  if (!quickViewProduct) return null;

  const available = quickViewProduct.inStock && quickViewProduct.stockCount > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qvTitle"
      onClick={closeQuickView}
    >
      <div
        className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant max-w-2xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <SmartImage
          src={quickViewProduct.img}
          alt={quickViewProduct.name}
          style={quickViewProduct.imageStyle}
          className="w-full h-64 md:h-full object-cover"
        />
        <div className="p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="font-body text-label-md text-light-secondary uppercase">
                {quickViewProduct.category} &middot; {quickViewProduct.subCategory}
              </span>
              <button
                type="button"
                onClick={closeQuickView}
                aria-label="Close quick view"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <h3 id="qvTitle" className="font-headline text-headline-md text-light-on-surface">
              {quickViewProduct.name}
            </h3>
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="font-body text-title-lg text-light-on-surface">
                Rs. {quickViewProduct.price.toLocaleString()}
              </span>
              {quickViewProduct.oldPrice && (
                <span className="font-body text-body-md text-light-outline line-through">
                  Rs. {quickViewProduct.oldPrice.toLocaleString()}
                </span>
              )}
              {quickViewProduct.discountPercent && (
                <span className="font-body text-label-sm text-light-tertiary">
                  Save {quickViewProduct.discountPercent}%
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {quickViewProduct.desc}
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!available}
                onClick={() => {
                  addToCart(quickViewProduct, 1);
                  closeQuickView();
                }}
                className="rounded-full bg-light-primary px-4 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap disabled:opacity-50"
              >
                {available ? 'Add to Cart' : 'Out of Stock'}
              </button>
              <button
                type="button"
                disabled={!available}
                onClick={() => {
                  startBuyNow(quickViewProduct, 1);
                  closeQuickView();
                  navigate('/checkout?mode=buy-now');
                }}
                className="rounded-full bg-soft-beige border border-light-outline-variant px-4 py-2.5 text-deep-forest-green font-body text-label-lg hover:bg-muted-olive/35 transition-colors duration-state-change whitespace-nowrap disabled:opacity-50"
              >
                Buy Now
              </button>
            </div>
            <a
              href={`/product?id=${quickViewProduct.id}`}
              onClick={(e) => {
                e.preventDefault();
                const id = quickViewProduct.id;
                closeQuickView();
                navigate(`/product?id=${id}`);
              }}
              className="text-center font-body text-label-md text-light-primary hover:underline py-1"
            >
              View Full Product Details
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
