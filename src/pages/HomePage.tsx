import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  MessageCircle,
  Sparkles,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import {
  BEAUTY_TIPS,
  CollectionKey,
  IMAGES,
  INSTAGRAM_GALLERY,
  TESTIMONIALS,
} from '../data/products';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';

interface CollectionSectionProps {
  id?: string;
  title: string;
  subtitle: string;
  collectionKey: CollectionKey;
  viewAllTo: string;
  viewAllLabel?: string;
  surfaceClass?: string;
  columnsClass?: string;
}

function CollectionSection({
  id,
  title,
  subtitle,
  collectionKey,
  viewAllTo,
  viewAllLabel = 'View All',
  surfaceClass = 'bg-light-surface',
  columnsClass = 'grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
}: CollectionSectionProps) {
  const { navigate } = useRouter();
  const { getProductsByCollection } = useCatalog();
  const items = getProductsByCollection(collectionKey);

  if (items.length === 0) return null;

  return (
    <section id={id} className={surfaceClass}>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
        <div className="flex items-end justify-between gap-4 mb-6 lg:mb-8">
          <div>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              {title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              {subtitle}
            </p>
          </div>
          <a
            href={viewAllTo}
            onClick={(e) => {
              e.preventDefault();
              navigate(viewAllTo);
            }}
            className="inline-flex items-center gap-1 font-body text-label-lg text-light-primary hover:underline whitespace-nowrap shrink-0"
          >
            <span>{viewAllLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        <div className={`grid ${columnsClass} gap-3 sm:gap-5 items-stretch`}>
          {items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              showQuickView
              badgeMode="editorial"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { navigate } = useRouter();
  const { products, homeCategories, getProductsByCollection } = useCatalog();
  const parlourCount = products.filter((p) => p.category === 'Beauty Parlour & Salon').length;
  const [email, setEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setNewsletterMsg({
        text: 'Please enter a valid email address.',
        isError: true,
      });
      return;
    }
    try {
      localStorage.setItem(
        'gg_newsletter',
        JSON.stringify({ email: trimmed, subscribedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage errors
    }
    setNewsletterMsg({
      text: 'Thank you for subscribing to GLOW AND GLAM!',
      isError: false,
    });
    setEmail('');
  };

  return (
    <main className="flex-1">
      {/* 2. Premium Hero Banner */}
      <section className="bg-light-surface-container border-b border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-8 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 flex flex-col gap-4 sm:gap-5">
            <span className="inline-flex self-start items-center rounded-full bg-light-primary-container px-3.5 py-1 text-light-on-primary-container font-body text-label-md uppercase tracking-wide">
              Glow Naturally. Shine Beautifully.
            </span>
            <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface text-balance">
              Discover Your Beauty. Define Your Glow.
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              Explore {products.length}+ thoughtfully crafted skincare, makeup, haircare, nail care, fragrances, and professional beauty parlour essentials across Pakistan starting from Rs. 2,000.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 sm:px-7 py-3 sm:py-3.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Shop All Products</span>
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </a>
              <a
                href="/shop?category=Beauty+Parlour+%26+Salon"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop?category=Beauty+Parlour+%26+Salon');
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-light-primary bg-transparent px-6 sm:px-7 py-3 sm:py-3.5 text-light-primary font-body text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Explore Beauty Parlour</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest">
              <SmartImage
                src={IMAGES.heroEditorial}
                alt="GLOW AND GLAM botanical skincare serums, moisturizer, and matte lipstick flatlay"
                className="w-full h-[260px] sm:h-[360px] lg:h-[440px] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Shop By Categories (8 Major Categories) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
        <div className="flex items-end justify-between gap-4 mb-6 lg:mb-8">
          <div>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Shop By Categories
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Eight specialized departments for everyday beauty and professional salons.
            </p>
          </div>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="font-body text-label-lg text-light-primary hover:underline whitespace-nowrap shrink-0"
          >
            Browse {products.length} Items
          </a>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
          {homeCategories.map((cat) => (
            <a
              key={cat.label}
              href={`/shop?category=${encodeURIComponent(cat.category)}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/shop?category=${encodeURIComponent(cat.category)}`);
              }}
              className="group rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col transition-all duration-surface-enter hover:shadow-md hover:-translate-y-0.5"
            >
              <SmartImage
                src={cat.img}
                alt={cat.label}
                className="w-full h-32 sm:h-40 object-cover"
              />
              <div className="p-3 sm:p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-body text-title-md text-light-on-surface block truncate">
                    {cat.label}
                  </span>
                  <span className="font-body text-label-sm text-light-on-surface-variant block truncate">
                    {cat.subtitle}
                  </span>
                </div>
                <ArrowRight
                  className="w-[18px] h-[18px] text-light-secondary shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 4. Best Sellers (8 unique items) */}
      <CollectionSection
        title="Best Sellers"
        subtitle="Most reordered essentials loved across Karachi, Lahore, and Islamabad."
        collectionKey="best-sellers"
        viewAllTo="/shop?sort=popular"
        viewAllLabel="Shop Best Sellers"
        surfaceClass="bg-light-surface-container-low border-y border-light-outline-variant"
        columnsClass="grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
      />

      {/* 5. New Arrivals (8 unique items) */}
      <CollectionSection
        title="New Arrivals"
        subtitle="Freshly launched skincare, nail polishes, ceramic tools, and parlour kits."
        collectionKey="new-arrivals"
        viewAllTo="/shop?sort=newest"
        viewAllLabel="Explore New"
        columnsClass="grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
      />

      {/* 6. Trending Products (8 unique items) */}
      <CollectionSection
        title="Trending Products"
        subtitle="Viral daily staples and salon favorites trending this season."
        collectionKey="trending"
        viewAllTo="/shop"
        viewAllLabel="See All Trending"
        surfaceClass="bg-light-surface-container-low border-y border-light-outline-variant"
        columnsClass="grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
      />

      {/* 7. Skincare Collection (5 unique items) */}
      <CollectionSection
        title="Skincare Collection"
        subtitle="Vitamin C serums, niacinamide, barrier moisturizers, cleansers, and night repair."
        collectionKey="skincare-featured"
        viewAllTo="/shop?category=Skincare"
        viewAllLabel="Shop Skincare"
      />

      {/* 8. Makeup Collection (5 unique items) */}
      <CollectionSection
        title="Makeup Collection"
        subtitle="Breathable bases, concealers, liquid blush, compact powders, and setting sprays."
        collectionKey="makeup-featured"
        viewAllTo="/shop?category=Makeup"
        viewAllLabel="Shop Makeup"
        surfaceClass="bg-light-surface-container-low border-y border-light-outline-variant"
      />

      {/* 9. Haircare Collection (5 unique items) */}
      <CollectionSection
        title="Haircare Collection"
        subtitle="Botanical shampoos, conditioners, amla root oils, curl creams, and heat shields."
        collectionKey="haircare-featured"
        viewAllTo="/shop?category=Haircare"
        viewAllLabel="Shop Haircare"
      />

      {/* 10. Beauty Parlour Essentials (Dedicated Parlour Showcase + 5 unique items) */}
      <section className="bg-light-surface-container border-y border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center mb-8">
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="inline-flex items-center gap-2 self-start rounded-full bg-light-primary-container px-3.5 py-1 text-light-on-primary-container font-body text-label-md uppercase">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Beauty Parlour &amp; Beautician Pro</span>
              </div>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                Beauty Parlour Essentials
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose">
                Stock your salon with high-yield whitening facial kits, gentle herbal bleach creams, hard wax beans, bridal HD kits, and hygienic threading supplies trusted by Pakistani beauticians.
              </p>
              <div className="pt-1">
                <a
                  href="/shop?category=Beauty+Parlour+%26+Salon"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop?category=Beauty+Parlour+%26+Salon');
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors whitespace-nowrap"
                >
                  <span>Shop All {parlourCount} Parlour Products</span>
                  <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="lg:col-span-5 grid grid-cols-2 gap-3 sm:gap-4">
              <SmartImage
                src={IMAGES.salonFacialKit}
                alt="Professional Salon Facial Kit"
                className="rounded-md w-full h-36 sm:h-44 object-cover border border-light-outline-variant"
              />
              <SmartImage
                src={IMAGES.waxHeaterSalon}
                alt="Digital Salon Wax Heater"
                className="rounded-md w-full h-36 sm:h-44 object-cover border border-light-outline-variant"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5 items-stretch">
            {getProductsByCollection('beauty-parlour-featured').map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                showQuickView
                badgeMode="editorial"
              />
            ))}
          </div>
        </div>
      </section>

      {/* 11. Professional Salon Products (5 unique items) */}
      <CollectionSection
        title="Professional Salon Products"
        subtitle="Backwash 1L shampoos, keratin treatments, titanium stylers, spa pedicures, and clay masks."
        collectionKey="salon-pro-featured"
        viewAllTo="/shop?category=Beauty+Parlour+%26+Salon"
        viewAllLabel="Explore Salon Pro"
      />

      {/* 12. Fragrance Collection (5 unique items) */}
      <CollectionSection
        title="Fragrance Collection"
        subtitle="Long-lasting women's florals, oud men's reserves, unisex woods, and fresh mists."
        collectionKey="fragrance-featured"
        viewAllTo="/shop?category=Fragrances"
        viewAllLabel="Shop Fragrances"
        surfaceClass="bg-light-surface-container-low border-y border-light-outline-variant"
      />

      {/* 13. Nail Care Collection (5 unique items) */}
      <CollectionSection
        title="Nail Care Collection"
        subtitle="10-free nail polishes, gel kits, nail art studios, cuticle oils, and manicure tools."
        collectionKey="nailcare-featured"
        viewAllTo="/shop?category=Nail+Care"
        viewAllLabel="Shop Nail Care"
      />

      {/* 14. Beauty Tools & Accessories (5 unique items) */}
      <CollectionSection
        title="Beauty Tools & Accessories"
        subtitle="LED vanity mirrors, ceramic curlers, quilted cosmetic bags, paddle brushes, and organizers."
        collectionKey="tools-featured"
        viewAllTo="/shop?category=Beauty+Tools+%26+Accessories"
        viewAllLabel="Shop Beauty Tools"
        surfaceClass="bg-light-surface-container-low border-y border-light-outline-variant"
      />

      {/* 15. Special Offers Banner + 5 Discounted Items */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
        <div className="rounded-lg bg-light-surface-container border border-light-outline-variant p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center mb-8">
          <div className="lg:col-span-7 flex flex-col gap-3">
            <span className="inline-flex self-start items-center rounded-full bg-light-tertiary-container px-3.5 py-1 text-light-on-tertiary-container font-body text-label-md uppercase">
              Special Offers &bull; Save Up to 21%
            </span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface text-balance">
              Beauty Looks Better with a Little Discount!
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose">
              Curated value bundles, coffee body scrubs, lip duos, and skincare trios starting at Rs. 2,000 — plus Free Delivery across Pakistan on orders above Rs. 3,000.
            </p>
            <div className="pt-1">
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="inline-flex items-center gap-2 rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors whitespace-nowrap"
              >
                <span>Shop Special Offers</span>
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-3 sm:gap-4">
            <SmartImage
              src={IMAGES.roseToner}
              alt="Damask Rose Water Toner"
              className="rounded-md w-full h-36 sm:h-44 object-cover border border-light-outline-variant"
            />
            <SmartImage
              src={IMAGES.sunscreenSpf50}
              alt="Botanical Sunscreen SPF 50"
              className="rounded-md w-full h-36 sm:h-44 object-cover border border-light-outline-variant"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5 items-stretch">
          {getProductsByCollection('special-offers').map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              showQuickView
              badgeMode="editorial"
            />
          ))}
        </div>
      </section>

      {/* 16. Recommended Products (5 unique items) */}
      <CollectionSection
        title="Recommended Products"
        subtitle="Daily body care and sculpting essentials handpicked for your routine."
        collectionKey="recommended"
        viewAllTo="/shop?category=Body+Care"
        viewAllLabel="View More"
        surfaceClass="bg-light-surface-container-low border-y border-light-outline-variant"
      />

      {/* Why Shop With Us? Trust Pillars */}
      <section id="about-section" className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
        <div className="mb-8 text-center max-w-2xl mx-auto">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            Why Shop With GLOW AND GLAM?
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant mt-2">
            Thoughtful beauty and salon quality made accessible across Pakistan.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-3">
            <Tag className="w-7 h-7 text-light-secondary" aria-hidden="true" />
            <h3 className="font-body text-title-lg text-light-on-surface">
              Affordable PKR Pricing
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Transparent prices starting at Rs. 2,000 with bundle savings for both home users and parlours.
            </p>
          </article>

          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-3">
            <BadgeCheck className="w-7 h-7 text-light-secondary" aria-hidden="true" />
            <h3 className="font-body text-title-lg text-light-on-surface">
              Botanical &amp; Salon Grade
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Gentle skin-friendly formulas tested for Pakistani weather alongside full salon treatment lines.
            </p>
          </article>

          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-3">
            <MessageCircle className="w-7 h-7 text-light-secondary" aria-hidden="true" />
            <h3 className="font-body text-title-lg text-light-on-surface">
              Instant WhatsApp Ordering
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Review your full itemized bill and confirm directly via WhatsApp (03098205388) in seconds.
            </p>
          </article>

          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-3">
            <Truck className="w-7 h-7 text-light-secondary" aria-hidden="true" />
            <h3 className="font-body text-title-lg text-light-on-surface">
              Free Delivery Above Rs. 3,000
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Reliable Cash on Delivery (COD) straight to your doorstep anywhere in Pakistan.
            </p>
          </article>
        </div>
      </section>

      {/* 17. Customer Reviews */}
      <section className="bg-light-surface-container border-y border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
          <div className="mb-8">
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Loved Across Pakistan
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Verified reviews from individual customers and beauty parlour owners.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
            {TESTIMONIALS.map((item) => (
              <article
                key={item.author}
                className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-2">
                  <div
                    className="flex items-center gap-0.5 text-light-secondary"
                    aria-label="5 out of 5 stars"
                  >
                    {[0, 1, 2, 3, 4].map((starIdx) => (
                      <Star
                        key={starIdx}
                        className="w-[18px] h-[18px] fill-current"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {item.quote}
                  </p>
                </div>
                <div className="border-t border-light-outline-variant pt-3">
                  <p className="font-body text-title-md text-light-on-surface">
                    {item.author}
                  </p>
                  <p className="font-body text-label-md text-light-secondary">
                    {item.product}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 18. Beauty Tips & Inspiration */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-10 lg:py-14">
        <div className="flex items-end justify-between gap-4 mb-6 lg:mb-8">
          <div>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Beauty Tips &amp; Ritual Guides
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Practical skincare, bridal prep, hair recovery, and salon hygiene routines.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {BEAUTY_TIPS.map((tip) => (
            <article
              key={tip.title}
              className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 font-body text-label-md text-light-secondary uppercase">
                  <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tip.category}</span>
                </div>
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  {tip.title}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {tip.summary}
                </p>
              </div>
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="font-body text-label-lg text-light-primary hover:underline self-start pt-1"
              >
                Shop Routine Essentials
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* 19. Newsletter Subscription */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pb-10 lg:pb-14">
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 lg:p-12 text-center max-w-3xl mx-auto flex flex-col items-center gap-4">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            Stay Beautiful, Stay Updated!
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
            Subscribe to receive skincare tips, new salon launches, and exclusive seasonal offers.
          </p>
          <form
            onSubmit={handleNewsletterSubmit}
            className="w-full max-w-md flex flex-col sm:flex-row gap-3 mt-2"
            noValidate
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              aria-label="Email address"
              className="flex-1 rounded-full border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
            <button
              type="submit"
              className="rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors duration-state-change whitespace-nowrap"
            >
              Subscribe
            </button>
          </form>
          {newsletterMsg && (
            <p
              role="status"
              className={`font-body text-body-md ${
                newsletterMsg.isError ? 'text-light-error' : 'text-success'
              }`}
            >
              {newsletterMsg.text}
            </p>
          )}
        </div>
      </section>

      {/* 20. Instagram Gallery */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pb-14">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              @glowandglam.pk
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Daily skincare rituals, salon transformations, and natural makeup inspiration.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {INSTAGRAM_GALLERY.map((shot) => (
            <SmartImage
              key={shot.alt}
              src={shot.img}
              alt={shot.alt}
              className="w-full h-36 sm:h-40 object-cover rounded-md border border-light-outline-variant"
            />
          ))}
        </div>
      </section>
    </main>
  );
}
