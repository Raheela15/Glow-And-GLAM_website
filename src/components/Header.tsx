import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Heart,
  Mail,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';

export function Header() {
  const { location, navigate, getSearchParam } = useRouter();
  const { totalCartCount, wishlist } = useStore();
  const { user, isAuthenticated } = useAuth();
  const { products, categoryOptions, categorySubcategories } = useCatalog();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedCat, setExpandedCat] = useState<string | null>('Beauty Parlour & Salon');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const activeCategory = getSearchParam('category');
  const isHome = location.pathname === '/' || location.pathname === '/home';
  const isShop = location.pathname === '/shop';
  const isAccount =
    location.pathname === '/account' ||
    location.pathname === '/login' ||
    location.pathname === '/register';

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const handleMobileNav = (to: string) => {
    setMobileMenuOpen(false);
    navigate(to);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const navLinkClass = (active: boolean) =>
    `font-body text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
      active
        ? 'text-light-primary border-b-2 border-light-primary pb-0.5'
        : 'text-light-on-surface-variant hover:text-light-primary'
    }`;

  return (
    <>
      {/* Announcement Bar */}
      <div className="bg-light-primary text-light-on-primary py-2 px-3 sm:px-5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-center">
          <span className="font-body text-label-md">
            Free Delivery Across Pakistan on Orders Above Rs. 3,000
          </span>
          <span className="hidden md:inline text-muted-olive" aria-hidden="true">
            |
          </span>
          <span className="hidden md:inline font-body text-label-md">
            {products.length}+ Skincare, Makeup, Nail &amp; Beauty Parlour Essentials
          </span>
          <span className="hidden lg:inline text-muted-olive" aria-hidden="true">
            |
          </span>
          <span className="hidden lg:inline font-body text-label-md">
            Order Directly on WhatsApp: 03098205388
          </span>
        </div>
      </div>

      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="font-headline text-xl sm:text-headline-sm text-light-on-surface tracking-tight whitespace-nowrap shrink-0"
            >
              GLOW AND GLAM
            </a>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-5"
          >
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className={navLinkClass(isHome)}
            >
              Home
            </a>
            <a
              href="/shop"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop');
              }}
              className={navLinkClass(isShop && !activeCategory)}
            >
              Shop All
            </a>
            <a
              href="/shop?category=Skincare"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?category=Skincare');
              }}
              className={navLinkClass(isShop && activeCategory === 'Skincare')}
            >
              Skincare
            </a>
            <a
              href="/shop?category=Makeup"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?category=Makeup');
              }}
              className={navLinkClass(isShop && activeCategory === 'Makeup')}
            >
              Makeup
            </a>
            <a
              href="/shop?category=Haircare"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?category=Haircare');
              }}
              className={navLinkClass(isShop && activeCategory === 'Haircare')}
            >
              Haircare
            </a>
            <a
              href="/shop?category=Beauty+Parlour+%26+Salon"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?category=Beauty+Parlour+%26+Salon');
              }}
              className={navLinkClass(isShop && activeCategory === 'Beauty Parlour & Salon')}
            >
              Beauty Parlour
            </a>
            <a
              href="/shop?category=Fragrances"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?category=Fragrances');
              }}
              className={navLinkClass(isShop && activeCategory === 'Fragrances')}
            >
              Fragrances
            </a>
            <a
              href="/shop?category=Nail+Care"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?category=Nail+Care');
              }}
              className={navLinkClass(isShop && activeCategory === 'Nail Care')}
            >
              Nail Care
            </a>
            <a
              href="/#contact-section"
              onClick={(e) => {
                e.preventDefault();
                navigate('/#contact-section');
              }}
              className={navLinkClass(false)}
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              aria-label="Search products"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>

            <a
              href={isAuthenticated ? '/account' : '/login'}
              onClick={(e) => {
                e.preventDefault();
                navigate(isAuthenticated ? '/account' : '/login');
              }}
              aria-label={isAuthenticated ? `My Account (${user?.fullName})` : 'Account Sign In'}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full border transition-colors duration-state-change px-2.5 sm:px-3 ${
                isAccount
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              <User className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="hidden md:inline font-body text-label-md whitespace-nowrap">
                {isAuthenticated ? user?.fullName.split(' ')[0] : 'Account'}
              </span>
            </a>

            <a
              href="/cart#wishlist"
              onClick={(e) => {
                e.preventDefault();
                navigate('/cart#wishlist');
              }}
              aria-label="Wishlist"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
            >
              <Heart className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-dusty-rose px-1 text-light-on-tertiary-container font-body text-label-sm tabular-nums">
                {wishlist.length}
              </span>
            </a>

            <a
              href="/cart"
              onClick={(e) => {
                e.preventDefault();
                navigate('/cart');
              }}
              aria-label="Shopping cart"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary transition-colors duration-state-change"
            >
              <ShoppingBag className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-dusty-rose px-1 text-light-on-tertiary-container font-body text-label-sm tabular-nums">
                {totalCartCount}
              </span>
            </a>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-light-outline-variant bg-light-surface-container-low px-3 sm:px-5 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[1440px] mx-auto flex items-center gap-2 sm:gap-3"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search serums, facial kits, wax heaters, nail polish, perfumes..."
                  autoFocus
                  className="w-full rounded-full border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-light-primary px-5 py-2 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Responsive Hamburger Slide-Over Drawer */}
      <div
        className={`fixed inset-0 z-50 xl:hidden transition-opacity duration-200 ${
          mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-light-on-surface/50"
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* Drawer Panel */}
        <aside
          aria-label="Mobile Navigation Menu"
          className={`fixed top-0 left-0 bottom-0 w-[86vw] max-w-[360px] bg-light-surface border-r border-light-outline-variant flex flex-col transition-transform duration-250 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="h-16 px-4 border-b border-light-outline-variant flex items-center justify-between gap-3 shrink-0">
            <span className="font-headline text-headline-sm text-light-on-surface">
              GLOW AND GLAM
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-5">
            {/* User Account Box */}
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-body text-label-md text-light-secondary uppercase">
                  {isAuthenticated ? 'Signed In' : 'Customer Account'}
                </p>
                <p className="font-body text-title-md text-light-on-surface truncate">
                  {isAuthenticated ? user?.fullName : 'Sign in or register'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => handleMobileNav('/account')}
                    className="rounded-full bg-light-primary px-3.5 py-1.5 text-light-on-primary font-body text-label-md whitespace-nowrap"
                  >
                    Dashboard
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMobileNav('/login')}
                    className="rounded-full bg-light-primary px-3.5 py-1.5 text-light-on-primary font-body text-label-md whitespace-nowrap"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>

            {/* Primary Navigation Links */}
            <nav className="flex flex-col gap-1 border-b border-light-outline-variant pb-4">
              {[
                { label: 'Home', to: '/' },
                { label: 'Shop All Products', to: '/shop' },
                { label: 'New Arrivals', to: '/shop?sort=newest' },
                { label: 'Beauty Parlour & Salon', to: '/shop?category=Beauty+Parlour+%26+Salon' },
                { label: 'Wishlist', to: '/cart#wishlist', badge: wishlist.length },
                { label: 'Shopping Cart', to: '/cart', badge: totalCartCount },
                { label: 'Checkout & WhatsApp Order', to: '/checkout' },
                { label: 'My Account', to: isAuthenticated ? '/account' : '/login' },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={(e) => {
                    e.preventDefault();
                    handleMobileNav(item.to);
                  }}
                  className="flex items-center justify-between py-2.5 px-2 rounded-md font-body text-title-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
                >
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-dusty-rose px-1.5 text-light-on-tertiary-container font-body text-label-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </a>
              ))}
            </nav>

            {/* Expandable Product Categories Accordion */}
            <div className="flex flex-col gap-2">
              <p className="font-body text-label-md text-light-secondary uppercase tracking-wide px-2">
                Shop By Category
              </p>

              {categoryOptions.map((category) => {
                const isOpen = expandedCat === category;
                const subs = (categorySubcategories[category] || []).slice(0, 8);
                return (
                  <div
                    key={category}
                    className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedCat(isOpen ? null : category)}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left font-body text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                    >
                      <span>{category}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-light-secondary transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div className="border-t border-light-outline-variant bg-light-surface px-3 py-2 flex flex-col gap-1.5">
                        <a
                          href={`/shop?category=${encodeURIComponent(category)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleMobileNav(`/shop?category=${encodeURIComponent(category)}`);
                          }}
                          className="font-body text-label-md text-light-primary hover:underline py-1"
                        >
                          View All {category}
                        </a>
                        <div className="flex flex-wrap gap-1.5 pb-1">
                          {subs.map((sub) => (
                            <a
                              key={sub}
                              href={`/shop?category=${encodeURIComponent(category)}&sub=${encodeURIComponent(sub)}`}
                              onClick={(e) => {
                                e.preventDefault();
                                handleMobileNav(
                                  `/shop?category=${encodeURIComponent(category)}&sub=${encodeURIComponent(sub)}`
                                );
                              }}
                              className="rounded-full bg-light-surface-container-low border border-light-outline-variant px-2.5 py-1 font-body text-label-sm text-light-on-surface-variant hover:border-light-primary"
                            >
                              {sub}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Contact Info */}
            <div className="rounded-md bg-light-surface-container border border-light-outline-variant p-3.5 flex flex-col gap-2">
              <p className="font-body text-label-md text-light-on-surface uppercase">
                Customer Support
              </p>
              <a
                href="https://wa.me/923098205388"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-body text-body-md text-light-primary hover:underline"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp: 03098205388</span>
              </a>
              <a
                href="mailto:raheelarani686@gmail.com"
                className="inline-flex items-center gap-2 font-body text-body-md text-light-on-surface-variant hover:underline break-all"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>raheelarani686@gmail.com</span>
              </a>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

export function FocusedCheckoutHeader() {
  const { navigate } = useRouter();

  return (
    <header className="sticky top-0 z-40 bg-light-surface border-b border-light-outline-variant">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 h-16 flex items-center justify-between gap-4">
        <a
          href="/cart"
          onClick={(e) => {
            e.preventDefault();
            navigate('/cart');
          }}
          className="inline-flex items-center gap-2 font-body text-label-lg text-light-on-surface hover:text-light-primary whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Back to Cart</span>
        </a>
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="font-headline text-headline-sm text-light-on-surface whitespace-nowrap shrink-0"
        >
          GLOW AND GLAM
        </a>
        <a
          href="https://wa.me/923098205388?text=Hello%20GLOW%20AND%20GLAM!%20I%20need%20help%20with%20checkout."
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-light-primary px-4 py-1.5 text-light-primary font-body text-label-md hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Contact Us on WhatsApp</span>
        </a>
      </div>
    </header>
  );
}
