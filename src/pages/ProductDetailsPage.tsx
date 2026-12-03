import { useEffect, useMemo, useState } from 'react';
import { Heart, Minus, PackageX, Plus, ShoppingBag, Star } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/SmartImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailsPage() {
  const { getSearchParam, navigate } = useRouter();
  const { products, findProductById, isLoadedFromServer } = useCatalog();
  const { wishlist, recentlyViewed, toggleWishlist, addToCart, startBuyNow, recordRecentlyViewed } =
    useStore();

  const productId = getSearchParam('id') || 'gg-001';
  const matchedProduct = useMemo(() => findProductById(productId), [findProductById, productId]);
  const product = matchedProduct || products[0];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!matchedProduct) return;
    setSelectedImageIdx(0);
    setQty(1);
    recordRecentlyViewed(matchedProduct.id);
  }, [matchedProduct, recordRecentlyViewed]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCat = products.filter(
      (p) => p.id !== product.id && p.category === product.category
    );
    const others = products.filter(
      (p) => p.id !== product.id && p.category !== product.category
    );
    return [...sameCat, ...others].slice(0, 4);
  }, [product, products]);

  const recentProducts = useMemo(
    () =>
      recentlyViewed
        .filter((id) => id !== product?.id)
        .map((id) => findProductById(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 5),
    [findProductById, product?.id, recentlyViewed]
  );

  if (isLoadedFromServer && !matchedProduct) {
    return (
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-14">
        <div className="max-w-lg mx-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
          <PackageX className="w-10 h-10 text-light-outline" aria-hidden="true" />
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Product No Longer Available
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            This item has been archived or removed from the active catalog. Explore our current beauty and salon collection below.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-2 rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors cursor-pointer"
          >
            Browse All Products
          </button>
        </div>
      </main>
    );
  }

  if (!product) return null;

  const isWished = wishlist.includes(product.id);
  const available = product.inStock && product.stockCount > 0;
  const maxQty = Math.max(1, product.stockCount);
  const gallery = product.gallery && product.gallery.length > 0 ? product.gallery : [product.img];
  const activeImage = gallery[selectedImageIdx] || product.img;

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 font-body text-body-md text-light-on-surface-variant mb-6 flex-wrap"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="hover:underline"
        >
          Home
        </a>
        <span aria-hidden="true">/</span>
        <a
          href={`/shop?category=${encodeURIComponent(product.category)}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/shop?category=${encodeURIComponent(product.category)}`);
          }}
          className="hover:underline"
        >
          {product.category}
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-light-on-surface">{product.name}</span>
      </nav>

      {/* Main Product Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest">
            <SmartImage
              src={activeImage}
              alt={product.name}
              style={selectedImageIdx === 0 ? product.imageStyle : undefined}
              className="w-full h-[320px] sm:h-[420px] lg:h-[480px] object-cover"
            />
          </div>
          {gallery.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {gallery.map((thumbSrc, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`rounded-md overflow-hidden transition-all ${
                    selectedImageIdx === idx
                      ? 'border-2 border-light-primary'
                      : 'border border-light-outline-variant opacity-85 hover:opacity-100'
                  }`}
                >
                  <SmartImage
                    src={thumbSrc}
                    alt={`${product.name} preview ${idx + 1}`}
                    className="w-full h-16 sm:h-20 object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info & Actions */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-body text-label-md text-light-secondary uppercase tracking-wide">
              {product.brand} &middot; {product.subCategory} &middot; {product.volume}
            </span>
            {available ? (
              <span className="inline-flex items-center rounded-full bg-light-primary-container px-3 py-0.5 text-light-on-primary-container font-body text-label-sm">
                In Stock ({product.stockCount} Available)
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-light-surface-container-high px-3 py-0.5 text-light-on-surface-variant font-body text-label-sm">
                Out of Stock
              </span>
            )}
            {product.discountPercent && (
              <span className="inline-flex items-center rounded-full bg-light-tertiary-container px-3 py-0.5 text-light-on-tertiary-container font-body text-label-sm">
                Save {product.discountPercent}%
              </span>
            )}
          </div>

          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            {product.name}
          </h1>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 text-light-secondary" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((starIdx) => (
                <Star key={starIdx} className="w-[18px] h-[18px] fill-current" />
              ))}
            </div>
            <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              {product.rating} ({product.reviews} verified reviews)
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-3 tabular-nums py-2 border-y border-light-outline-variant">
            <span className="font-headline text-headline-lg text-light-on-surface">
              Rs. {product.price.toLocaleString()}
            </span>
            {product.oldPrice && (
              <span className="font-body text-body-lg text-light-on-surface-variant line-through">
                Rs. {product.oldPrice.toLocaleString()}
              </span>
            )}
            {product.discountPercent && (
              <span className="font-body text-label-md text-light-tertiary">
                ({product.discountPercent}% OFF)
              </span>
            )}
          </div>

          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            {product.desc}
          </p>

          {/* Quantity + Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => (q > 1 ? q - 1 : 1))}
                className="h-11 w-11 inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container rounded-l-full transition-colors"
              >
                <Minus className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
              <span className="w-10 text-center font-body text-title-md tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!available || qty >= maxQty}
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                className="h-11 w-11 inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container rounded-r-full transition-colors disabled:opacity-40"
              >
                <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={!available}
              onClick={() => addToCart(product, qty)}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              <span>{available ? 'Add to Cart' : 'Out of Stock'}</span>
            </button>

            <button
              type="button"
              disabled={!available}
              onClick={() => {
                startBuyNow(product, qty);
                navigate('/checkout?mode=buy-now');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-light-outline-variant bg-soft-beige px-6 py-3 text-deep-forest-green font-body text-label-lg hover:bg-muted-olive/35 transition-colors duration-state-change whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>Buy Now</span>
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={isWished ? 'Remove from wishlist' : 'Add to wishlist'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container transition-colors"
            >
              <Heart
                className={`w-5 h-5 ${isWished ? 'fill-current text-light-primary' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Ingredients & How To Use */}
          <div className="mt-4 flex flex-col gap-4 rounded-md bg-light-surface-container-low border border-light-outline-variant p-5">
            <div>
              <h2 className="font-body text-title-md text-light-on-surface mb-1">
                Key Ingredients &amp; Specifications
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {product.ingredients}
              </p>
            </div>
            <div className="border-t border-light-outline-variant pt-3">
              <h2 className="font-body text-title-md text-light-on-surface mb-1">
                How to Use
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {product.howToUse}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      <section className="mt-14 pt-10 border-t border-light-outline-variant">
        <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface mb-6">
          Complete Your Glow Routine
        </h2>
        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 items-stretch">
          {relatedProducts.map((rel) => (
            <ProductCard
              key={rel.id}
              product={rel}
              badgeMode="catalog"
            />
          ))}
        </div>
      </section>

      {/* Recently Viewed Products */}
      {recentProducts.length > 0 && (
        <section className="mt-12 pt-10 border-t border-light-outline-variant">
          <h2 className="font-headline text-headline-md text-light-on-surface mb-6">
            Recently Viewed Products
          </h2>
          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5 items-stretch">
            {recentProducts.map((item) => (
              <ProductCard
                key={`pd-recent-${item.id}`}
                product={item}
                badgeMode="catalog"
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
