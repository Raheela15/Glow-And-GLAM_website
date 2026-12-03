import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/SmartImage';

export function CartWishlistPage() {
  const { navigate } = useRouter();
  const { findProductById } = useCatalog();
  const {
    cart,
    wishlist,
    subtotal,
    deliveryCharge,
    grandTotal,
    updateCartQty,
    removeFromCart,
    moveWishlistToCart,
    toggleWishlist,
  } = useStore();

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12 flex flex-col gap-12">
      {/* Shopping Cart Section */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-light-outline-variant mb-6">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Your Shopping Bag
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Orders above Rs. 3,000 qualify for Free Delivery across Pakistan.
            </p>
          </div>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="font-body text-label-lg text-light-primary hover:underline whitespace-nowrap"
          >
            Continue Shopping
          </a>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-12 text-center flex flex-col items-center gap-3">
            <ShoppingBag className="w-11 h-11 text-light-outline" aria-hidden="true" />
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Your shopping bag is empty
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Explore our botanical skincare, velvet lipsticks, nail care, and beauty parlour essentials starting at Rs. 2,000.
            </p>
            <a
              href="/shop"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop');
              }}
              className="mt-2 rounded-full bg-light-primary px-7 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
            >
              Start Shopping
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 flex flex-col gap-4">
              {cart.map((item) => (
                <article
                  key={item.id}
                  className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <a
                      href={`/product?id=${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/product?id=${item.id}`);
                      }}
                    >
                      <SmartImage
                        src={item.img}
                        alt={item.name}
                        className="w-20 h-20 rounded object-cover border border-light-outline-variant"
                      />
                    </a>
                    <div>
                      <a
                        href={`/product?id=${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product?id=${item.id}`);
                        }}
                        className="font-body text-title-md text-light-on-surface hover:text-light-secondary"
                      >
                        {item.name}
                      </a>
                      <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                        Rs. {item.price.toLocaleString()} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-center">
                    <div className="inline-flex items-center rounded-full border border-light-outline-variant">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, -1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="h-9 w-9 inline-flex items-center justify-center hover:bg-light-surface-container rounded-l-full transition-colors"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center font-body text-label-lg tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, 1)}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="h-9 w-9 inline-flex items-center justify-center hover:bg-light-surface-container rounded-r-full transition-colors"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <span className="font-body text-title-md text-light-on-surface w-24 text-right tabular-nums">
                      Rs. {(item.price * item.qty).toLocaleString()}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Remove ${item.name} from bag`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-light-error hover:bg-light-surface-container transition-colors"
                    >
                      <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Order Summary Card */}
            <aside className="lg:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4 self-start">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Order Summary
              </h2>
              <div className="flex flex-col gap-2.5 border-y border-light-outline-variant py-4 tabular-nums">
                <div className="flex items-center justify-between font-body text-body-md">
                  <span className="text-light-on-surface-variant">Subtotal</span>
                  <span className="text-light-on-surface font-bold">
                    Rs. {subtotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between font-body text-body-md">
                  <span className="text-light-on-surface-variant">Delivery Charges</span>
                  <span className="text-light-on-surface">
                    {deliveryCharge === 0 ? 'Free' : `Rs. ${deliveryCharge.toLocaleString()}`}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between font-body text-title-lg tabular-nums">
                <span>Grand Total</span>
                <span>Rs. {grandTotal.toLocaleString()}</span>
              </div>
              <a
                href="/checkout"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/checkout');
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </a>
            </aside>
          </div>
        )}
      </section>

      {/* Wishlist Section */}
      <section id="wishlist" className="pt-8 border-t border-light-outline-variant">
        <div className="mb-6">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            Saved Wishlist
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Move your saved favorites directly into your shopping bag.
          </p>
        </div>

        {wishlist.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant">
            Your wishlist is empty. Tap the heart icon on any product to save it here.
          </p>
        ) : (
          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {wishlist.map((id) => {
              const p = findProductById(id);
              if (!p) return null;
              const available = p.inStock && p.stockCount > 0;
              return (
                <article
                  key={p.id}
                  className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between"
                >
                  <a
                    href={`/product?id=${p.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/product?id=${p.id}`);
                    }}
                  >
                    <SmartImage
                      src={p.img}
                      alt={p.name}
                      style={p.imageStyle}
                      className="w-full h-36 sm:h-44 object-cover"
                    />
                  </a>
                  <div className="p-3 sm:p-4 flex flex-col gap-2">
                    <a
                      href={`/product?id=${p.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/product?id=${p.id}`);
                      }}
                      className="font-body text-body-md sm:text-title-md text-light-on-surface hover:text-light-secondary line-clamp-2"
                    >
                      {p.name}
                    </a>
                    <span className="font-body text-title-md text-light-on-surface tabular-nums font-bold">
                      Rs. {p.price.toLocaleString()}
                    </span>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={!available}
                        onClick={() => moveWishlistToCart(p.id)}
                        className="flex-1 rounded-full bg-light-primary px-3 py-2 text-light-on-primary font-body text-label-md hover:bg-light-secondary transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {available ? 'Move to Cart' : 'Out of Stock'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(p.id)}
                        aria-label={`Remove ${p.name} from wishlist`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-light-outline-variant text-light-error hover:bg-light-surface-container transition-colors shrink-0"
                      >
                        <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
