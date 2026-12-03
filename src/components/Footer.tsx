import { MessageCircle } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';

interface FooterProps {
  variant?: 'full' | 'compact';
}

export function Footer({ variant = 'full' }: FooterProps) {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();
  const { categoryOptions } = useCatalog();

  if (variant === 'compact') {
    return (
      <footer className="bg-light-primary text-light-on-primary border-t border-light-outline-variant mt-12">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-headline text-headline-sm text-center sm:text-left">
            GLOW AND GLAM — Glow Naturally. Shine Beautifully.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4 font-body text-body-md text-light-primary-container">
            <a href="mailto:raheelarani686@gmail.com" className="hover:underline">
              raheelarani686@gmail.com
            </a>
            <span aria-hidden="true">|</span>
            <a
              href="https://wa.me/923098205388"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              WhatsApp: 03098205388
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer id="contact-section" className="bg-light-primary text-light-on-primary border-t border-light-outline-variant">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="flex flex-col gap-3">
          <span className="font-headline text-headline-sm">GLOW AND GLAM</span>
          <p className="font-body text-body-md text-light-primary-container">
            Glow Naturally. Shine Beautifully. Pakistan&apos;s trusted destination for affordable skincare, makeup, haircare, nail care, fragrances, and professional beauty parlour supplies starting from Rs. 2,000.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-body text-title-md mb-1">Shop Categories</h3>
          {categoryOptions.map((cat) => (
            <a
              key={cat}
              href={`/shop?category=${encodeURIComponent(cat)}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/shop?category=${encodeURIComponent(cat)}`);
              }}
              className="font-body text-body-md text-light-primary-container hover:underline"
            >
              {cat}
            </a>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-body text-title-md mb-1">Account &amp; Quick Links</h3>
          {[
            { label: 'Shop All Products', to: '/shop' },
            { label: 'My Account Dashboard', to: isAuthenticated ? '/account' : '/login' },
            { label: 'Create Account', to: '/register' },
            { label: 'Shopping Cart & Wishlist', to: '/cart' },
            { label: 'Checkout & WhatsApp Order', to: '/checkout' },
            { label: 'Privacy & Shipping Policy', to: '/#about-section' },
            { label: 'Return Policy & Terms', to: '/#about-section' },
          ].map((link) => (
            <a
              key={link.label}
              href={link.to}
              onClick={(e) => {
                e.preventDefault();
                navigate(link.to);
              }}
              className="font-body text-body-md text-light-primary-container hover:underline"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-body text-title-md mb-1">Customer &amp; Salon Support</h3>
          <a
            href="mailto:raheelarani686@gmail.com"
            className="font-body text-body-md text-light-primary-container hover:underline"
          >
            raheelarani686@gmail.com
          </a>
          <a
            href="https://wa.me/923098205388"
            target="_blank"
            rel="noopener noreferrer"
            className="font-body text-body-md text-light-primary-container hover:underline"
          >
            WhatsApp: 03098205388
          </a>
          <p className="font-body text-body-md text-light-primary-container/90 pt-1">
            Nationwide Cash on Delivery (COD) across Karachi, Lahore, Islamabad, Rawalpindi, Faisalabad, Multan &amp; all cities in Pakistan.
          </p>
          <div className="pt-2">
            <a
              href="https://wa.me/923098205388?text=Hello%20GLOW%20AND%20GLAM!%20I%20would%20like%20help%20with%20an%20order."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-light-surface px-4 py-2 text-light-on-surface font-body text-label-md hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Contact Us on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-light-secondary py-4 px-4 text-center flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <p className="font-body text-label-md text-light-primary-container">
          &copy; 2026 GLOW AND GLAM Pakistan. All rights reserved.
        </p>
        <a
          href="/admin/login"
          onClick={(e) => {
            e.preventDefault();
            navigate('/admin/login');
          }}
          className="font-body text-label-sm text-light-primary-container/80 hover:text-warm-cream hover:underline"
        >
          Admin Portal
        </a>
      </div>
    </footer>
  );
}
