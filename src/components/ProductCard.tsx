import { Eye, Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import { Product } from '../data/products';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  showQuickView?: boolean;
  badgeMode?: 'editorial' | 'catalog';
}

export function ProductCard({
  product,
  showQuickView = false,
  badgeMode = 'editorial',
}: ProductCardProps) {
  const { navigate } = useRouter();
  const { wishlist, toggleWishlist, addToCart, startBuyNow, openQuickView } = useStore();
  const isWished = wishlist.includes(product.id);

  const detailUrl = `/product?id=${product.id}`;
  const available = product.inStock && product.stockCount > 0;

  const topTag = !available
    ? 'Out of Stock'
    : badgeMode === 'catalog'
      ? product.discountPercent
        ? `-${product.discountPercent}%`
        : product.isNew
          ? 'New'
          : null
      : product.discountPercent
        ? `-${product.discountPercent}%`
        : product.badge;

  const handleBuyNow = () => {
    if (!available) return;
    startBuyNow(product, 1);
    navigate('/checkout?mode=buy-now');
  };

  return (
    <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between h-full transition-all duration-surface-enter hover:shadow-md hover:-translate-y-0.5">
      <div>
        <div className="relative bg-light-surface-container-low overflow-hidden">
          <a
            href={detailUrl}
            onClick={(e) => {
              e.preventDefault();
              navigate(detailUrl);
            }}
            className="block"
          >
            <SmartImage
              src={product.img}
              alt={product.name}
              style={product.imageStyle}
              className="w-full h-36 sm:h-48 lg:h-52 object-cover transition-transform duration-300 hover:scale-[1.03]"
            />
          </a>

          {topTag && (
            <span
              className={`absolute top-2 left-2 sm:top-3 sm:left-3 inline-flex items-center rounded-full px-2 py-0.5 font-body text-[10px] sm:text-label-sm ${
                !available
                  ? 'bg-light-surface-container-high text-light-on-surface-variant'
                  : 'bg-light-tertiary-container text-light-on-tertiary-container'
              }`}
            >
              {topTag}
            </span>
          )}

          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={
              isWished
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className="absolute top-2 right-2 sm:top-3 sm:right-3 inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors"
          >
            <Heart
              className={`w-4 h-4 ${isWished ? 'fill-current text-light-primary' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showQuickView && (
            <button
              type="button"
              onClick={() => openQuickView(product)}
              aria-label={`Quick view ${product.name}`}
              className="hidden sm:inline-flex absolute bottom-2.5 right-2.5 h-8 w-8 items-center justify-center rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="p-2.5 sm:p-4 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-label-sm text-light-secondary uppercase tracking-wide truncate">
            <span className="truncate">{product.subCategory}</span>
            <span aria-hidden="true">&middot;</span>
            <span className="shrink-0 text-light-outline">{product.volume}</span>
          </div>

          <a
            href={detailUrl}
            onClick={(e) => {
              e.preventDefault();
              navigate(detailUrl);
            }}
            className="font-body text-[13px] leading-[18px] sm:text-title-md text-light-on-surface hover:text-light-secondary transition-colors line-clamp-2 min-h-[2.25rem] sm:min-h-[2.75rem]"
          >
            {product.name}
          </a>

          <div className="flex items-center gap-1 text-light-secondary font-body text-[11px] sm:text-label-md">
            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              {product.rating} ({product.reviews})
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2 pt-0.5 tabular-nums">
            <span className="font-body text-[14px] sm:text-title-lg text-light-on-surface font-bold">
              Rs. {product.price.toLocaleString()}
            </span>
            {product.oldPrice && (
              <span className="font-body text-[11px] sm:text-body-md text-light-on-surface-variant line-through">
                Rs. {product.oldPrice.toLocaleString()}
              </span>
            )}
          </div>
        </div>
      </div>

      <footer className="p-2 sm:p-3.5 pt-0 grid grid-cols-2 gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={!available}
          onClick={() => addToCart(product, 1)}
          className={`inline-flex items-center justify-center gap-1 rounded-full min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 py-1.5 font-body text-[11px] sm:text-[13px] font-bold transition-colors duration-state-change whitespace-nowrap ${
            available
              ? 'bg-light-primary text-light-on-primary hover:bg-light-secondary cursor-pointer'
              : 'bg-light-surface-container-high text-light-outline cursor-not-allowed'
          }`}
        >
          <ShoppingBag className="hidden sm:inline w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{available ? 'Add to Cart' : 'Sold Out'}</span>
        </button>

        <button
          type="button"
          disabled={!available}
          onClick={handleBuyNow}
          className={`inline-flex items-center justify-center gap-1 rounded-full min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 py-1.5 font-body text-[11px] sm:text-[13px] font-bold border transition-colors duration-state-change whitespace-nowrap ${
            available
              ? 'bg-soft-beige text-deep-forest-green border-light-outline-variant hover:bg-muted-olive/35 cursor-pointer'
              : 'bg-light-surface-container-high text-light-outline border-light-outline-variant cursor-not-allowed'
          }`}
        >
          <Zap className="hidden sm:inline w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Buy Now</span>
        </button>
      </footer>
    </article>
  );
}
