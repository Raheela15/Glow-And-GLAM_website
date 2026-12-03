import { useEffect, useMemo, useState } from 'react';
import { Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

type SortOption = 'popular' | 'newest' | 'price-asc' | 'price-desc';
type PriceRangeOption = 'all' | 'under-2500' | '2500-3500' | 'over-3500';

export function ShopAllPage() {
  const { location, getSearchParam, navigate } = useRouter();
  const { recentlyViewed } = useStore();
  const {
    products,
    categoryOptions,
    categorySubcategories,
    findProductById,
  } = useCatalog();

  const [searchQuery, setSearchQuery] = useState(() => getSearchParam('q') || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => getSearchParam('category') || 'All'
  );
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>(
    () => getSearchParam('sub') || 'All'
  );
  const [priceRange, setPriceRange] = useState<PriceRangeOption>('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>(
    () => (getSearchParam('sort') as SortOption) || 'popular'
  );
  const [visibleLimit, setVisibleLimit] = useState<number>(15);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const cat = params.get('category');
    const sub = params.get('sub');
    const q = params.get('q');
    const sort = params.get('sort') as SortOption | null;

    setSelectedCategory(cat || 'All');
    setSelectedSubCategory(sub || 'All');
    setSearchQuery(q || '');
    setSortBy(sort || 'popular');
    setVisibleLimit(15);
  }, [location.search]);

  const availableSubCategories = useMemo(() => {
    if (selectedCategory !== 'All' && categorySubcategories[selectedCategory]) {
      return categorySubcategories[selectedCategory];
    }
    return Array.from(new Set(products.map((p) => p.subCategory))).sort();
  }, [categorySubcategories, products, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.brand.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !p.subCategory.toLowerCase().includes(q) &&
        !p.desc.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (selectedCategory !== 'All' && p.category !== selectedCategory) {
        return false;
      }
      if (selectedSubCategory !== 'All' && p.subCategory !== selectedSubCategory) {
        return false;
      }
      if (priceRange === 'under-2500' && p.price > 2500) return false;
      if (priceRange === '2500-3500' && (p.price < 2500 || p.price > 3500)) {
        return false;
      }
      if (priceRange === 'over-3500' && p.price < 3500) return false;
      if (p.rating < minRating) return false;
      if (inStockOnly && (!p.inStock || p.stockCount <= 0)) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'newest') {
      sorted.sort((a, b) => {
        const flagDiff = (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
        if (flagDiff !== 0) return flagDiff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else {
      sorted.sort((a, b) => b.popularity - a.popularity);
    }

    return sorted;
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedSubCategory,
    priceRange,
    minRating,
    inStockOnly,
    sortBy,
  ]);

  const shownProducts = filteredProducts.slice(0, visibleLimit);
  const recentProducts = useMemo(
    () =>
      recentlyViewed
        .map((id) => findProductById(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 5),
    [findProductById, recentlyViewed]
  );

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedSubCategory('All');
    setPriceRange('all');
    setMinRating(0);
    setInStockOnly(false);
    setSortBy('popular');
    setVisibleLimit(15);
    navigate('/shop');
  };

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-light-outline-variant mb-6">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            {selectedCategory === 'All'
              ? 'Shop All Beauty & Parlour Essentials'
              : selectedCategory}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {products.length} unique skincare, makeup, haircare, nail care, fragrance &amp; professional salon products.
          </p>
        </div>
        <div className="flex items-center justify-between md:justify-end gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-body text-label-md text-light-on-surface"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>{mobileFiltersOpen ? 'Hide Filters' : 'Filters'}</span>
          </button>
          <span className="font-body text-label-lg text-light-secondary tabular-nums">
            Showing {shownProducts.length} of {filteredProducts.length} products
          </span>
        </div>
      </div>

      {/* Category Quick-Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-4">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('All');
            setSelectedSubCategory('All');
            setVisibleLimit(15);
          }}
          className={`rounded-full px-4 py-1.5 font-body text-label-md whitespace-nowrap shrink-0 transition-colors ${
            selectedCategory === 'All'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
          }`}
        >
          All ({products.length})
        </button>
        {categoryOptions.map((cat) => {
          const count = products.filter((p) => p.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setSelectedSubCategory('All');
                setVisibleLimit(15);
              }}
              className={`rounded-full px-4 py-1.5 font-body text-label-md whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Filters Sidebar */}
        <aside
          className={`${
            mobileFiltersOpen ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col gap-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 self-start`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-body text-title-lg text-light-on-surface">Filters</h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-body text-label-md text-light-secondary hover:underline"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="lg:hidden text-light-on-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md text-light-on-surface">
              Search Catalog
            </span>
            <div className="relative flex items-center">
              <Search
                className="w-[17px] h-[17px] absolute left-3 text-light-outline"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleLimit(15);
                }}
                placeholder="Name, subcategory, salon..."
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </label>

          <div className="flex flex-col gap-2">
            <label htmlFor="categoryFilter" className="font-body text-label-md text-light-on-surface">
              Category
            </label>
            <select
              id="categoryFilter"
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setSelectedSubCategory('All');
                setVisibleLimit(15);
              }}
              className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="All">All Categories ({products.length})</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="subCategoryFilter" className="font-body text-label-md text-light-on-surface">
              Subcategory
            </label>
            <select
              id="subCategoryFilter"
              aria-label="Filter by subcategory"
              value={selectedSubCategory}
              onChange={(e) => {
                setSelectedSubCategory(e.target.value);
                setVisibleLimit(15);
              }}
              className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="All">All Subcategories</option>
              {availableSubCategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="priceFilter" className="font-body text-label-md text-light-on-surface">
              Price Range (PKR)
            </label>
            <select
              id="priceFilter"
              aria-label="Filter by price range"
              value={priceRange}
              onChange={(e) => {
                setPriceRange(e.target.value as PriceRangeOption);
                setVisibleLimit(15);
              }}
              className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="all">All Stocked Prices (PKR)</option>
              <option value="under-2500">Up to Rs. 2,500</option>
              <option value="2500-3500">Rs. 2,500 – Rs. 3,500</option>
              <option value="over-3500">Rs. 3,500 &amp; Above</option>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="ratingFilter" className="font-body text-label-md text-light-on-surface">
              Minimum Rating
            </label>
            <select
              id="ratingFilter"
              aria-label="Filter by rating"
              value={String(minRating)}
              onChange={(e) => {
                setMinRating(parseFloat(e.target.value));
                setVisibleLimit(15);
              }}
              className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="0">All Ratings</option>
              <option value="4.8">4.8 Stars &amp; Above</option>
              <option value="4.5">4.5 Stars &amp; Above</option>
            </select>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setVisibleLimit(15);
              }}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-body text-body-md text-light-on-surface">
              In Stock Only
            </span>
          </label>
        </aside>

        {/* Product Grid & Sort */}
        <div className="lg:col-span-9 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-light-surface-container-low rounded-md px-4 py-3 border border-light-outline-variant">
            <span className="font-body text-body-md text-light-on-surface-variant">
              {selectedCategory === 'All' ? 'All Beauty Categories' : selectedCategory}
              {selectedSubCategory !== 'All' ? ` / ${selectedSubCategory}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <label htmlFor="sortSelect" className="font-body text-label-md text-light-on-surface">
                Sort by:
              </label>
              <select
                id="sortSelect"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SortOption);
                  setVisibleLimit(15);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              >
                <option value="popular">Popularity</option>
                <option value="newest">Newest</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-12 text-center flex flex-col items-center gap-3">
              <SearchX className="w-10 h-10 text-light-outline" aria-hidden="true" />
              <h3 className="font-headline text-headline-md text-light-on-surface">
                No products matched your filters
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Try clearing your search or choosing another category or subcategory.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-2 rounded-full bg-light-primary px-6 py-2.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 items-stretch">
                {shownProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    showQuickView
                    badgeMode="catalog"
                  />
                ))}
              </div>

              {shownProducts.length < filteredProducts.length && (
                <div className="flex flex-col items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 15)}
                    className="rounded-full border border-light-primary px-8 py-3 text-light-primary font-body text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
                  >
                    Load More Products ({filteredProducts.length - shownProducts.length} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Recently Viewed Products */}
      {recentProducts.length > 0 && (
        <section className="mt-14 pt-10 border-t border-light-outline-variant">
          <h2 className="font-headline text-headline-md text-light-on-surface mb-5">
            Recently Viewed Products
          </h2>
          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5 items-stretch">
            {recentProducts.map((product) => (
              <ProductCard
                key={`recent-${product.id}`}
                product={product}
                badgeMode="catalog"
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
