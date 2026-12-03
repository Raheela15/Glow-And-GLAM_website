import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Heart,
  LogOut,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { type Product } from '../data/products';
import { SmartImage } from '../components/SmartImage';
import { ProductCard } from '../components/ProductCard';

type AccountTab = 'profile' | 'orders' | 'wishlist' | 'cart' | 'recent';

export function AccountDashboardPage() {
  const { navigate } = useRouter();
  const { findProductById } = useCatalog();
  const { user, orders, isAuthenticated, isLoading, logout, updateProfile, refreshProfile } =
    useAuth();
  const {
    cart,
    wishlist,
    recentlyViewed,
    guestDelivery,
    saveGuestDelivery,
    subtotal,
    deliveryCharge,
    grandTotal,
    updateCartQty,
    removeFromCart,
    toggleWishlist,
    moveWishlistToCart,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AccountTab>('profile');

  // Authenticated profile form fields
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [deliveryName, setDeliveryName] = useState(user?.deliveryAddress.fullName || '');
  const [deliveryPhone, setDeliveryPhone] = useState(user?.deliveryAddress.phone || '');
  const [city, setCity] = useState(user?.deliveryAddress.city || '');
  const [address, setAddress] = useState(user?.deliveryAddress.address || '');
  const [postalCode, setPostalCode] = useState(user?.deliveryAddress.postalCode || '');
  const [profileStatus, setProfileStatus] = useState<{ ok: boolean; message: string } | null>(null);

  // Guest non-sensitive delivery preferences form
  const [guestForm, setGuestForm] = useState(guestDelivery);

  useEffect(() => {
    if (isAuthenticated) {
      refreshProfile();
    }
  }, [isAuthenticated, refreshProfile]);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setPhone(user.phone);
    setDeliveryName(user.deliveryAddress.fullName || user.fullName);
    setDeliveryPhone(user.deliveryAddress.phone || user.phone);
    setCity(user.deliveryAddress.city || '');
    setAddress(user.deliveryAddress.address || '');
    setPostalCode(user.deliveryAddress.postalCode || '');
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    const res = await updateProfile({
      fullName: fullName.trim(),
      phone: phone.trim(),
      deliveryAddress: {
        fullName: deliveryName.trim() || fullName.trim(),
        phone: deliveryPhone.trim() || phone.trim(),
        city: city.trim(),
        address: address.trim(),
        postalCode: postalCode.trim(),
      },
    });
    if (res.ok) {
      setProfileStatus({ ok: true, message: 'Profile and delivery details updated.' });
      showToast('Profile saved');
    } else {
      setProfileStatus({ ok: false, message: res.error || 'Could not update profile.' });
    }
  };

  const handleSaveGuestPrefs = (e: React.FormEvent) => {
    e.preventDefault();
    saveGuestDelivery({
      fullName: guestForm.fullName.trim(),
      phone: guestForm.phone.trim(),
      city: guestForm.city.trim(),
      address: guestForm.address.trim(),
      postalCode: guestForm.postalCode.trim(),
    });
  };

  const handleLogout = async () => {
    await logout();
    showToast('You have been signed out.');
    navigate('/');
  };

  const wishlistProducts = wishlist
    .map((id) => findProductById(id))
    .filter((p): p is Product => Boolean(p));
  const recentProducts = recentlyViewed
    .map((id) => findProductById(id))
    .filter((p): p is Product => Boolean(p));

  const tabs: Array<{ id: AccountTab; label: string; count?: number }> = [
    { id: 'profile', label: isAuthenticated ? 'Profile & Delivery' : 'Delivery Preferences' },
    { id: 'orders', label: 'My Orders', count: orders.length },
    { id: 'wishlist', label: 'Wishlist', count: wishlistProducts.length },
    { id: 'cart', label: 'Shopping Cart', count: cart.reduce((s, i) => s + i.qty, 0) },
    { id: 'recent', label: 'Recently Viewed', count: recentProducts.length },
  ];

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12">
      {/* Top Account Header */}
      <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-5 sm:p-6 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <User className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <span className="font-body text-label-md text-light-secondary uppercase tracking-wide">
              {isAuthenticated ? 'Member Dashboard' : 'Guest Customer Hub'}
            </span>
            <h1 className="font-headline text-headline-md sm:text-headline-lg-mobile text-light-on-surface">
              {isAuthenticated ? user?.fullName : 'Welcome to GLOW AND GLAM'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isAuthenticated
                ? `${user?.email} • ${user?.phone}`
                : 'Sign in or register to sync your delivery profile and track WhatsApp orders.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-light-outline px-5 py-2.5 font-body text-label-lg text-light-on-surface hover:bg-light-surface-container transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          ) : (
            <>
              <a
                href="/login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/login');
                }}
                className="rounded-full bg-light-primary px-5 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors whitespace-nowrap"
              >
                Sign In
              </a>
              <a
                href="/register"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/register');
                }}
                className="rounded-full border border-light-primary px-5 py-2.5 text-light-primary font-body text-label-lg hover:bg-light-surface-container transition-colors whitespace-nowrap"
              >
                Create Account
              </a>
            </>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 border-b border-light-outline-variant">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-body text-label-lg whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-label-sm tabular-nums ${
                    active
                      ? 'bg-light-on-primary text-light-primary'
                      : 'bg-light-surface-container text-light-on-surface'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Profile & Delivery */}
      {activeTab === 'profile' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isAuthenticated ? (
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5"
            >
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Profile &amp; Delivery Information
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Update your personal details and default delivery address used at checkout.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Email Address
                  </span>
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface-variant cursor-not-allowed"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Account Phone Number *
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Delivery Recipient Name
                  </span>
                  <input
                    type="text"
                    value={deliveryName}
                    onChange={(e) => setDeliveryName(e.target.value)}
                    placeholder="Recipient name"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Delivery Phone
                  </span>
                  <input
                    type="tel"
                    value={deliveryPhone}
                    onChange={(e) => setDeliveryPhone(e.target.value)}
                    placeholder="03001234567"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">City</span>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Karachi / Lahore / Islamabad"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Postal Code
                  </span>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="Optional"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-light-on-surface">
                  Complete Delivery Address
                </span>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House #, Street, Sector / Block, Landmark"
                  className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              {profileStatus && (
                <div
                  role={profileStatus.ok ? 'status' : 'alert'}
                  className={`flex items-center gap-2 rounded border px-4 py-2.5 font-body text-body-md ${
                    profileStatus.ok
                      ? 'border-light-primary bg-light-surface-container-low text-light-primary'
                      : 'border-light-error bg-light-error-container/30 text-light-error'
                  }`}
                >
                  {profileStatus.ok && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                  <span>{profileStatus.message}</span>
                </div>
              )}

              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors disabled:opacity-60"
                >
                  {isLoading ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleSaveGuestPrefs}
              className="lg:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5"
            >
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Guest Delivery Preferences
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Save non-sensitive shipping details locally on this device so checkout fields pre-fill automatically. Sign in to sync across devices and save order history.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">Full Name</span>
                  <input
                    type="text"
                    value={guestForm.fullName}
                    onChange={(e) => setGuestForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Ayesha Khan"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Phone Number
                  </span>
                  <input
                    type="tel"
                    value={guestForm.phone}
                    onChange={(e) => setGuestForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="03001234567"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">City</span>
                  <input
                    type="text"
                    value={guestForm.city}
                    onChange={(e) => setGuestForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder="Lahore / Karachi / Islamabad"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-light-on-surface">
                    Postal Code
                  </span>
                  <input
                    type="text"
                    value={guestForm.postalCode}
                    onChange={(e) => setGuestForm((p) => ({ ...p, postalCode: e.target.value }))}
                    placeholder="Optional"
                    className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-light-on-surface">
                  Delivery Address
                </span>
                <textarea
                  rows={3}
                  value={guestForm.address}
                  onChange={(e) => setGuestForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="House #, Street, Sector / Block"
                  className="rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              <div>
                <button
                  type="submit"
                  className="rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
                >
                  Save Delivery Preferences
                </button>
              </div>
            </form>
          )}

          {/* Account Summary Sidebar */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-light-primary">
                <MapPin className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  Quick Account Overview
                </h3>
              </div>
              <div className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
                <div className="flex justify-between">
                  <span>Saved Wishlist Items</span>
                  <strong className="text-light-on-surface tabular-nums">
                    {wishlistProducts.length}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Items in Shopping Cart</span>
                  <strong className="text-light-on-surface tabular-nums">
                    {cart.reduce((s, i) => s + i.qty, 0)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Recorded Orders</span>
                  <strong className="text-light-on-surface tabular-nums">{orders.length}</strong>
                </div>
              </div>
              <a
                href="/checkout"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/checkout');
                }}
                className="mt-2 inline-flex items-center justify-center rounded-full bg-light-primary px-5 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
              >
                Proceed to WhatsApp Checkout
              </a>
            </div>
          </aside>
        </section>
      )}

      {/* TAB 2: My Orders */}
      {activeTab === 'orders' && (
        <section className="flex flex-col gap-4">
          {!isAuthenticated ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
              <Package className="w-10 h-10 text-light-secondary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Sign In to View Order History
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Orders prepared while signed in are stored securely under your member account so you can track and reorder them anytime.
              </p>
              <div className="flex flex-wrap gap-3 mt-2">
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/login');
                  }}
                  className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary"
                >
                  Sign In
                </a>
                <a
                  href="/register"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/register');
                  }}
                  className="rounded-full border border-light-primary px-6 py-2.5 text-light-primary font-body text-label-lg hover:bg-light-surface-container"
                >
                  Create Account
                </a>
              </div>
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
              <Package className="w-10 h-10 text-light-secondary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                No Orders Recorded Yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Once you complete WhatsApp checkout while signed in, your orders will appear here.
              </p>
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary mt-2"
              >
                Start Shopping
              </a>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                    <div>
                      <span className="font-body text-title-md text-light-on-surface font-bold">
                        Order #{order.id}
                      </span>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {new Date(order.createdAt).toLocaleDateString('en-PK', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        &bull; {order.city || 'Pakistan'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-light-tertiary-container text-light-on-tertiary-container px-3 py-1 font-body text-label-sm">
                        {order.status}
                      </span>
                      <span className="font-body text-title-lg text-light-on-surface font-bold tabular-nums">
                        Rs. {order.grandTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {order.items.map((item) => (
                      <div
                        key={`${order.id}-${item.id}`}
                        className="flex items-center gap-3 rounded bg-light-surface-container-low p-2.5"
                      >
                        <SmartImage
                          src={item.img}
                          alt={item.name}
                          className="w-12 h-12 rounded object-cover shrink-0 border border-light-outline-variant"
                        />
                        <div className="min-w-0">
                          <p className="font-body text-body-md text-light-on-surface truncate">
                            {item.name}
                          </p>
                          <p className="font-body text-label-md text-light-on-surface-variant tabular-nums">
                            Qty: {item.qty} &times; Rs. {item.price.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Wishlist */}
      {activeTab === 'wishlist' && (
        <section>
          {wishlistProducts.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
              <Heart className="w-10 h-10 text-light-secondary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Your Wishlist Is Empty
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Tap the heart icon on any cosmetic, skincare, or salon essential to save it here.
              </p>
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary mt-2"
              >
                Explore Products
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {wishlistProducts.map((product) => (
                <article
                  key={product.id}
                  className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <a
                      href={`/product?id=${product.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/product?id=${product.id}`);
                      }}
                    >
                      <SmartImage
                        src={product.img}
                        alt={product.name}
                        style={product.imageStyle}
                        className="w-full h-40 sm:h-48 object-cover"
                      />
                    </a>
                    <div className="p-3 sm:p-4 flex flex-col gap-1">
                      <span className="font-body text-label-sm text-light-secondary uppercase truncate">
                        {product.subCategory}
                      </span>
                      <a
                        href={`/product?id=${product.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product?id=${product.id}`);
                        }}
                        className="font-body text-title-md text-light-on-surface hover:underline line-clamp-2"
                      >
                        {product.name}
                      </a>
                      <span className="font-body text-title-md font-bold tabular-nums">
                        Rs. {product.price.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="p-3 sm:p-4 pt-0 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!product.inStock || product.stockCount <= 0}
                      onClick={() => moveWishlistToCart(product.id)}
                      className="flex-1 rounded-full bg-light-primary px-3 py-2 text-light-on-primary font-body text-label-md hover:bg-light-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {product.inStock && product.stockCount > 0 ? 'Move to Cart' : 'Out of Stock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: Shopping Cart */}
      {activeTab === 'cart' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 flex flex-col gap-3">
            {cart.length === 0 ? (
              <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
                <ShoppingBag className="w-10 h-10 text-light-secondary" aria-hidden="true" />
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Your Shopping Cart Is Empty
                </h2>
                <a
                  href="/shop"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop');
                  }}
                  className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary"
                >
                  Browse Products
                </a>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartImage
                      src={item.img}
                      alt={item.name}
                      className="w-16 h-16 rounded object-cover shrink-0 border border-light-outline-variant"
                    />
                    <div className="min-w-0">
                      <p className="font-body text-title-md text-light-on-surface truncate">
                        {item.name}
                      </p>
                      <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                        Rs. {item.price.toLocaleString()} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="inline-flex items-center rounded-full border border-light-outline-variant">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, -1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="h-8 w-8 inline-flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="px-2 font-body text-label-md tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, 1)}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="h-8 w-8 inline-flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-light-outline-variant text-light-error hover:bg-light-error-container/30"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <aside className="lg:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 self-start">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Cart Summary</h2>
            <div className="flex justify-between font-body text-body-md tabular-nums">
              <span className="text-light-on-surface-variant">Subtotal</span>
              <span className="font-bold">Rs. {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-body text-body-md tabular-nums">
              <span className="text-light-on-surface-variant">Delivery Charges</span>
              <span>{deliveryCharge === 0 ? 'Free' : `Rs. ${deliveryCharge.toLocaleString()}`}</span>
            </div>
            <div className="flex justify-between font-body text-title-lg pt-2 border-t border-light-outline-variant tabular-nums">
              <span>Grand Total</span>
              <span>Rs. {grandTotal.toLocaleString()}</span>
            </div>
            <a
              href="/checkout"
              onClick={(e) => {
                e.preventDefault();
                navigate('/checkout');
              }}
              className="mt-2 rounded-full bg-light-primary px-5 py-3 text-center text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
            >
              Proceed to WhatsApp Checkout
            </a>
          </aside>
        </section>
      )}

      {/* TAB 5: Recently Viewed */}
      {activeTab === 'recent' && (
        <section>
          {recentProducts.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-3">
              <Clock className="w-10 h-10 text-light-secondary" aria-hidden="true" />
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                No Recently Viewed Products
              </h2>
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary"
              >
                Explore Products
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {recentProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  showQuickView
                  badgeMode="catalog"
                />
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
