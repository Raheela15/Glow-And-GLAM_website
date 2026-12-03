import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Minus, Plus, ShoppingBag, Zap } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { SmartImage } from '../components/SmartImage';

export function CheckoutPage() {
  const { navigate, getSearchParam } = useRouter();
  const {
    cart,
    buyNowItem,
    updateBuyNowQty,
    clearBuyNow,
    updateCartQty,
    guestDelivery,
  } = useStore();
  const { user, isAuthenticated, recordOrder } = useAuth();

  const checkoutMode = getSearchParam('mode');
  const isBuyNowMode = checkoutMode === 'buy-now' && buyNowItem !== null;
  const activeItems = isBuyNowMode ? [buyNowItem] : cart;

  const activeSubtotal = activeItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const activeDeliveryCharge =
    activeSubtotal === 0 ? 0 : activeSubtotal >= 3000 ? 0 : 250;
  const activeGrandTotal = activeSubtotal + activeDeliveryCharge;

  const [fullName, setFullName] = useState(
    () => user?.deliveryAddress.fullName || user?.fullName || guestDelivery.fullName || ''
  );
  const [phone, setPhone] = useState(
    () => user?.deliveryAddress.phone || user?.phone || guestDelivery.phone || ''
  );
  const [email, setEmail] = useState(() => user?.email || '');
  const [city, setCity] = useState(
    () => user?.deliveryAddress.city || guestDelivery.city || ''
  );
  const [address, setAddress] = useState(
    () => user?.deliveryAddress.address || guestDelivery.address || ''
  );
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [formError, setFormError] = useState<string | null>(null);
  const [generatedMessage, setGeneratedMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.deliveryAddress.fullName || user.fullName);
    setPhone((prev) => prev || user.deliveryAddress.phone || user.phone);
    setEmail((prev) => prev || user.email);
    setCity((prev) => prev || user.deliveryAddress.city);
    setAddress((prev) => prev || user.deliveryAddress.address);
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (activeItems.length === 0) {
      setFormError('No items selected for checkout. Please choose a product first.');
      return;
    }

    if (!fullName.trim() || !phone.trim() || !email.trim() || !city.trim() || !address.trim()) {
      setFormError(
        'Please fill in all required delivery fields (Name, Phone, Email, City, and Address).'
      );
      return;
    }

    setFormError(null);

    const lines = [
      isBuyNowMode ? '*EXPRESS BUY NOW ORDER — GLOW AND GLAM*' : '*NEW ORDER — GLOW AND GLAM*',
      '',
      '*Customer Details:*',
      `Name: ${fullName.trim()}`,
      `Phone: ${phone.trim()}`,
      `Email: ${email.trim()}`,
      `City: ${city.trim()}`,
      `Address: ${address.trim()}`,
      notes.trim() ? `Notes: ${notes.trim()}` : null,
      `Payment Method: ${paymentMethod}`,
      '',
      '*Order Items:*',
      ...activeItems.map(
        (x) => `- ${x.name} (x${x.qty}) — Rs. ${(x.price * x.qty).toLocaleString()}`
      ),
      '',
      `Subtotal: Rs. ${activeSubtotal.toLocaleString()}`,
      `Delivery: ${
        activeDeliveryCharge === 0 ? 'Free' : `Rs. ${activeDeliveryCharge.toLocaleString()}`
      }`,
      `*Grand Total: Rs. ${activeGrandTotal.toLocaleString()}*`,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    setGeneratedMessage(lines);
    setCopied(false);

    if (isAuthenticated) {
      await recordOrder({
        city: city.trim(),
        address: address.trim(),
        phone: phone.trim(),
        items: activeItems,
      });
    }
  };

  const handleCopyMessage = async () => {
    if (!generatedMessage) return;
    try {
      await navigator.clipboard.writeText(generatedMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const waUrl = generatedMessage
    ? `https://wa.me/923098205388?text=${encodeURIComponent(generatedMessage)}`
    : '#';

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {isBuyNowMode ? (
              <span className="inline-flex items-center gap-1 font-body text-label-md text-light-secondary uppercase tracking-wide">
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>Express Buy Now Checkout</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-body text-label-md text-light-secondary uppercase tracking-wide">
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>Shopping Cart Checkout</span>
              </span>
            )}
          </div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            Checkout &amp; WhatsApp Order
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isBuyNowMode
              ? 'Ordering this item directly — your existing shopping cart stays untouched.'
              : 'Complete your delivery details below, then review and send your order directly on WhatsApp (03098205388).'}
          </p>
        </div>

        {isBuyNowMode && cart.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearBuyNow();
              navigate('/checkout');
            }}
            className="self-start sm:self-center rounded-full border border-light-primary px-4 py-2 font-body text-label-md text-light-primary hover:bg-light-surface-container transition-colors whitespace-nowrap"
          >
            Checkout Cart Items Instead ({cart.reduce((s, x) => s + x.qty, 0)})
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8" noValidate>
        {/* Customer Information Form */}
        <div className="lg:col-span-7 flex flex-col gap-6 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Delivery Information
            </h2>
            {!isAuthenticated && (
              <a
                href="/login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/login');
                }}
                className="font-body text-label-md text-light-primary hover:underline whitespace-nowrap"
              >
                Sign in to save order history
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface">
                Full Name *
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ayesha Khan"
                className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface">
                Phone Number *
              </span>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface">
                Email Address *
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ayesha@example.com"
                className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface">
                City *
              </span>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lahore / Karachi / Islamabad"
                className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md text-light-on-surface">
              Complete Delivery Address *
            </span>
            <textarea
              rows={3}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House #, Street, Sector / Block, Landmark"
              className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md text-light-on-surface">
              Additional Order Notes (Optional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferred delivery time or gift note"
              className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
            <span className="font-body text-label-md text-light-on-surface">
              Payment Method
            </span>
            <label className="flex items-center gap-3 rounded border border-light-primary bg-light-surface-container-low p-3.5 cursor-pointer">
              <input
                type="radio"
                name="paymentMethod"
                value="Cash on Delivery"
                checked={paymentMethod === 'Cash on Delivery'}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="text-light-primary focus:ring-light-primary"
              />
              <div>
                <span className="font-body text-title-md text-light-on-surface block">
                  Cash on Delivery (COD)
                </span>
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Pay in cash when your parcel arrives anywhere in Pakistan.
                </span>
              </div>
            </label>
          </div>

          {formError && (
            <p role="alert" className="font-body text-body-md text-light-error">
              {formError}
            </p>
          )}
        </div>

        {/* Order Summary & WhatsApp Action */}
        <aside className="lg:col-span-5 flex flex-col gap-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 self-start">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              {isBuyNowMode ? 'Buy Now Summary' : 'Order Summary'}
            </h2>
            {activeSubtotal > 0 && activeSubtotal < 3000 && (
              <span className="font-body text-label-sm text-light-secondary">
                Add Rs. {(3000 - activeSubtotal).toLocaleString()} for Free Delivery
              </span>
            )}
          </div>

          {activeItems.length === 0 ? (
            <div className="py-4 border-b border-light-outline-variant flex flex-col gap-2">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No items selected for checkout yet.
              </p>
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="font-body text-label-lg text-light-primary hover:underline self-start"
              >
                Browse Beauty Essentials
              </a>
            </div>
          ) : (
            <div className="flex flex-col gap-3 border-b border-light-outline-variant pb-4">
              {activeItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartImage
                      src={item.img}
                      alt={item.name}
                      className="w-16 h-16 rounded object-cover border border-light-outline-variant shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-body text-body-md text-light-on-surface font-bold line-clamp-2">
                        {item.name}
                      </p>
                      <p className="font-body text-label-md text-light-on-surface-variant tabular-nums">
                        Rs. {item.price.toLocaleString()} each
                      </p>

                      {/* Quantity selector directly in Checkout */}
                      <div className="mt-1.5 inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.name}`}
                          disabled={isBuyNowMode && item.qty <= 1}
                          onClick={() =>
                            isBuyNowMode ? updateBuyNowQty(-1) : updateCartQty(item.id, -1)
                          }
                          className="h-7 w-7 inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container rounded-l-full disabled:opacity-40"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 font-body text-label-md tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.name}`}
                          onClick={() =>
                            isBuyNowMode ? updateBuyNowQty(1) : updateCartQty(item.id, 1)
                          }
                          className="h-7 w-7 inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container rounded-r-full"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <span className="font-body text-body-md font-bold tabular-nums shrink-0">
                    Rs. {(item.price * item.qty).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2 tabular-nums">
            <div className="flex justify-between font-body text-body-md">
              <span className="text-light-on-surface-variant">Subtotal</span>
              <span className="font-bold">Rs. {activeSubtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-body text-body-md">
              <span className="text-light-on-surface-variant">Delivery Charges</span>
              <span>
                {activeDeliveryCharge === 0
                  ? 'Free'
                  : `Rs. ${activeDeliveryCharge.toLocaleString()}`}
              </span>
            </div>
            <div className="flex justify-between font-body text-title-lg pt-2 border-t border-light-outline-variant">
              <span>Grand Total</span>
              <span>Rs. {activeGrandTotal.toLocaleString()}</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap"
          >
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
            <span>Place Order on WhatsApp</span>
          </button>

          <p className="font-body text-body-md text-light-on-surface-variant">
            Clicking above prepares your pre-filled WhatsApp order message for review. Send the message in WhatsApp to finalize your Cash on Delivery order.
          </p>

          {generatedMessage && (
            <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-md text-light-secondary uppercase">
                  WhatsApp Message Ready to Send
                </span>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1 font-body text-label-md text-light-primary hover:underline"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="font-mono text-mono-sm text-light-on-surface whitespace-pre-wrap">
                {generatedMessage}
              </pre>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-light-secondary px-5 py-2.5 text-light-on-secondary font-body text-label-lg hover:bg-light-primary transition-colors whitespace-nowrap"
              >
                <span>Open WhatsApp Now</span>
                <ExternalLink className="w-[18px] h-[18px]" aria-hidden="true" />
              </a>
            </div>
          )}
        </aside>
      </form>
    </main>
  );
}
