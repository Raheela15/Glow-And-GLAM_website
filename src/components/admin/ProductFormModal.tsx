import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Product } from '../../data/products';
import type { StoreCategory } from '../../context/CatalogContext';
import { SmartImage } from '../SmartImage';

interface ProductFormModalProps {
  isOpen: boolean;
  product: Product | null;
  categories: StoreCategory[];
  nextSku: string;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onClose: () => void;
  onSaved: (saved: Product, mode: 'create' | 'edit') => Promise<void> | void;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function ProductFormModal({
  isOpen,
  product,
  categories,
  nextSku,
  adminFetch,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEdit = Boolean(product);
  const firstCat = categories[0]?.name || 'Skincare';

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('GLOW AND GLAM');
  const [category, setCategory] = useState(firstCat);
  const [subCategory, setSubCategory] = useState('');
  const [newSubCategory, setNewSubCategory] = useState('');
  const [useCustomSub, setUseCustomSub] = useState(false);

  const [shortDesc, setShortDesc] = useState('');
  const [desc, setDesc] = useState('');
  const [regularPrice, setRegularPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');

  const [gallery, setGallery] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);

  const [volume, setVolume] = useState('50 ml');
  const [ingredients, setIngredients] = useState('');
  const [howToUse, setHowToUse] = useState('');
  const [stockCount, setStockCount] = useState('20');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [rating, setRating] = useState('4.8');
  const [reviews, setReviews] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isTrending, setIsTrending] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSpecialOffer, setIsSpecialOffer] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const multiFileRef = useRef<HTMLInputElement | null>(null);
  const replaceFileRef = useRef<HTMLInputElement | null>(null);
  const replaceIdxRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setImageUrlInput('');
    setNewSubCategory('');

    if (product) {
      const reg = product.oldPrice && product.oldPrice > product.price ? product.oldPrice : product.price;
      const disc = product.oldPrice && product.oldPrice > product.price ? String(product.price) : '';
      const rawGallery =
        Array.isArray(product.gallery) && product.gallery.length > 0
          ? product.gallery
          : [product.img];

      setSku(product.id);
      setName(product.name);
      setBrand(product.brand || 'GLOW AND GLAM');
      setCategory(product.category || firstCat);
      setSubCategory(product.subCategory || '');
      setUseCustomSub(false);
      setShortDesc(product.shortDesc || '');
      setDesc(product.desc || '');
      setRegularPrice(String(reg));
      setDiscountPrice(disc);
      setGallery(Array.from(new Set(rawGallery)));
      setVolume(product.volume || 'Standard Size');
      setIngredients(product.ingredients || '');
      setHowToUse(product.howToUse || '');
      setStockCount(String(product.stockCount ?? 0));
      setLowStockThreshold(String(product.lowStockThreshold ?? 5));
      setRating(String(product.rating ?? 0));
      setReviews(String(product.reviews ?? 0));
      setIsActive(product.isActive !== false);
      setIsBestSeller(Boolean(product.isBestSeller));
      setIsTrending(Boolean(product.isTrending));
      setIsNew(Boolean(product.isNew));
      setIsFeatured(Boolean(product.isFeatured));
      setIsSpecialOffer(Boolean(product.isSpecialOffer));
    } else {
      const defaultSubs = categories.find((c) => c.name === firstCat)?.subcategories || [];
      setSku(nextSku);
      setName('');
      setBrand('GLOW AND GLAM');
      setCategory(firstCat);
      setSubCategory(defaultSubs[0] || '');
      setUseCustomSub(defaultSubs.length === 0);
      setShortDesc('');
      setDesc('');
      setRegularPrice('2500');
      setDiscountPrice('');
      setGallery([]);
      setVolume('50 ml');
      setIngredients('');
      setHowToUse('');
      setStockCount('20');
      setLowStockThreshold('5');
      setRating('4.8');
      setReviews('0');
      setIsActive(true);
      setIsBestSeller(false);
      setIsTrending(false);
      setIsNew(true);
      setIsFeatured(false);
      setIsSpecialOffer(false);
    }
  }, [isOpen, product, categories, firstCat, nextSku]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, submitting]);

  const subcategoriesForSelected = useMemo(() => {
    const match = categories.find((c) => c.name.toLowerCase() === category.toLowerCase());
    const list = match?.subcategories ? [...match.subcategories] : [];
    if (subCategory && !list.includes(subCategory)) {
      list.push(subCategory);
    }
    return list;
  }, [categories, category, subCategory]);

  const pricingPreview = useMemo(() => {
    const reg = Number(regularPrice);
    const disc = discountPrice.trim() === '' ? null : Number(discountPrice);
    if (!Number.isFinite(reg) || reg <= 0) {
      return { valid: false, selling: 0, discountPercent: null as number | null };
    }
    if (disc !== null && Number.isFinite(disc) && disc > 0 && disc < reg) {
      return {
        valid: true,
        selling: Math.round(disc),
        discountPercent: Math.max(1, Math.round(((reg - disc) / reg) * 100)),
      };
    }
    return { valid: true, selling: Math.round(reg), discountPercent: null };
  }, [regularPrice, discountPrice]);

  const uploadFilesToServer = async (files: FileList, replaceIndex: number | null = null) => {
    setError(null);
    setUploadingImages(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 4 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 4 MB image upload limit.`);
        }
        const dataUrl = await fileToDataUrl(file);
        const res = await adminFetch('/api/admin/uploads/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, dataUrl }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          throw new Error(data.error || `Failed to upload ${file.name}.`);
        }
        uploadedUrls.push(data.url);
      }

      if (replaceIndex !== null && uploadedUrls[0]) {
        setGallery((prev) => prev.map((img, i) => (i === replaceIndex ? uploadedUrls[0] : img)));
      } else {
        setGallery((prev) => Array.from(new Set([...prev, ...uploadedUrls])).slice(0, 8));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    if (!/^(\/uploads\/|https?:\/\/)/i.test(url)) {
      setError('Image URL must start with https://, http://, or /uploads/.');
      return;
    }
    setError(null);
    setGallery((prev) => Array.from(new Set([...prev, url])).slice(0, 8));
    setImageUrlInput('');
  };

  const setAsMainImage = (idx: number) => {
    if (idx === 0 || idx < 0 || idx >= gallery.length) return;
    setGallery((prev) => {
      const chosen = prev[idx];
      return [chosen, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const removeImageAt = (idx: number) => {
    setGallery((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const resolvedSub = useCustomSub ? newSubCategory.trim() : subCategory.trim();
    if (name.trim().length < 2) {
      setError('Product name must be at least 2 characters.');
      return;
    }
    if (!category.trim()) {
      setError('Please select a product category.');
      return;
    }
    if (!resolvedSub) {
      setError('Please select or enter a subcategory.');
      return;
    }
    if (!pricingPreview.valid) {
      setError('Regular price (PKR) must be greater than 0.');
      return;
    }
    if (discountPrice.trim() !== '') {
      const dNum = Number(discountPrice);
      const rNum = Number(regularPrice);
      if (!Number.isFinite(dNum) || dNum < 0 || dNum >= rNum) {
        setError('Discount price must be lower than regular price (or leave blank).');
        return;
      }
    }
    if (gallery.length === 0) {
      setError('Please upload or add at least one product image.');
      return;
    }

    const parsedRating = Number(rating);
    if (!Number.isFinite(parsedRating) || parsedRating < 0 || parsedRating > 5) {
      setError('Product rating must be between 0 and 5.');
      return;
    }

    const payload = {
      id: isEdit ? product!.id : sku.trim(),
      name: name.trim(),
      brand: brand.trim() || 'GLOW AND GLAM',
      category: category.trim(),
      subCategory: resolvedSub,
      shortDesc: shortDesc.trim(),
      desc: desc.trim() || shortDesc.trim(),
      regularPrice: Math.round(Number(regularPrice)),
      discountPrice:
        discountPrice.trim() === '' ? null : Math.round(Number(discountPrice)),
      img: gallery[0],
      gallery,
      volume: volume.trim() || 'Standard Size',
      ingredients: ingredients.trim(),
      howToUse: howToUse.trim(),
      stockCount: Math.max(0, Math.floor(Number(stockCount) || 0)),
      lowStockThreshold: Math.max(0, Math.floor(Number(lowStockThreshold) || 0)),
      rating: Math.round(parsedRating * 10) / 10,
      reviews: Math.max(0, Math.floor(Number(reviews) || 0)),
      isActive,
      isBestSeller,
      isTrending,
      isNew,
      isFeatured,
      isSpecialOffer: isSpecialOffer || Boolean(pricingPreview.discountPercent),
    };

    setSubmitting(true);
    try {
      const endpoint = isEdit
        ? `/api/admin/products/${encodeURIComponent(product!.id)}`
        : '/api/admin/products';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await adminFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { product?: Product; error?: string };
      if (!res.ok || !data.product) {
        setError(data.error || 'Could not save product changes.');
        return;
      }

      await onSaved(data.product, isEdit ? 'edit' : 'create');
      onClose();
    } catch {
      setError('Network error while saving product.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-deep-forest-green/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="productFormTitle"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[94dvh] rounded-xl bg-warm-cream border border-light-outline-variant shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="bg-light-primary text-light-on-primary px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="font-body text-label-sm uppercase tracking-wider text-soft-beige">
              {isEdit ? `Editing SKU ${product?.id}` : 'New Catalog Entry'}
            </span>
            <h2
              id="productFormTitle"
              className="font-headline text-headline-sm sm:text-headline-md text-warm-cream truncate"
            >
              {isEdit ? `Edit Product — ${product?.name}` : 'Add New Product'}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close product form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-warm-cream transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-light-error/40 bg-light-tertiary-container px-4 py-3 flex items-start gap-2.5 text-light-error font-body text-body-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Basic Information */}
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 sm:p-5 space-y-4">
            <h3 className="font-headline text-title-lg text-deep-forest-green border-b border-light-outline-variant pb-2">
              Basic Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Product Name *
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Botanical Rosehip Brightening Serum"
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Product ID / SKU
                </span>
                <input
                  type="text"
                  value={sku}
                  disabled={isEdit}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder={nextSku}
                  className={`rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md tabular-nums ${
                    isEdit
                      ? 'bg-soft-beige/60 text-light-on-surface-variant cursor-not-allowed'
                      : 'bg-warm-cream text-deep-forest-green focus:outline-none focus:border-light-primary'
                  }`}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Brand Name
                </span>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="GLOW AND GLAM"
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Category *
                </span>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setCategory(nextCat);
                    const subs =
                      categories.find((c) => c.name === nextCat)?.subcategories || [];
                    if (subs.length > 0) {
                      setSubCategory(subs[0]);
                      setUseCustomSub(false);
                    } else {
                      setSubCategory('');
                      setUseCustomSub(true);
                    }
                  }}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Subcategory *
                </span>
                <select
                  value={useCustomSub ? '__NEW__' : subCategory}
                  onChange={(e) => {
                    if (e.target.value === '__NEW__') {
                      setUseCustomSub(true);
                    } else {
                      setUseCustomSub(false);
                      setSubCategory(e.target.value);
                    }
                  }}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                >
                  {subcategoriesForSelected.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="__NEW__">+ Add New Subcategory...</option>
                </select>
                {useCustomSub && (
                  <input
                    type="text"
                    required
                    value={newSubCategory}
                    onChange={(e) => setNewSubCategory(e.target.value)}
                    placeholder="Enter new subcategory name"
                    className="mt-1 rounded-md border border-light-primary bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none"
                  />
                )}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md font-bold text-deep-forest-green">
                Short Description
              </span>
              <input
                type="text"
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                placeholder="Brief one-line highlight for quick cards and search"
                maxLength={160}
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md font-bold text-deep-forest-green">
                Full Product Description *
              </span>
              <textarea
                rows={3}
                required
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Describe skin benefits, texture, salon usage, and key results..."
                className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              />
            </label>
          </section>

          {/* Section 2: Pricing */}
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 sm:p-5 space-y-4">
            <h3 className="font-headline text-title-lg text-deep-forest-green border-b border-light-outline-variant pb-2">
              Pricing (PKR)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Regular Price (PKR) *
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={regularPrice}
                  onChange={(e) => setRegularPrice(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Discount Price (PKR Optional)
                </span>
                <input
                  type="number"
                  min={0}
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value)}
                  placeholder="Leave blank if no discount"
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2.5 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>

              <div className="rounded-md bg-soft-beige/65 border border-light-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="block font-body text-label-sm text-light-on-surface-variant">
                    Storefront Price
                  </span>
                  <span className="font-body text-title-md font-bold text-deep-forest-green tabular-nums">
                    Rs. {pricingPreview.selling.toLocaleString()}
                  </span>
                </div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 font-body text-label-sm font-bold tabular-nums ${
                    pricingPreview.discountPercent
                      ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant'
                  }`}
                >
                  {pricingPreview.discountPercent
                    ? `${pricingPreview.discountPercent}% OFF`
                    : 'No Discount'}
                </span>
              </div>
            </div>
          </section>

          {/* Section 3: Product Images */}
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-2">
              <div>
                <h3 className="font-headline text-title-lg text-deep-forest-green">
                  Product Images *
                </h3>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  First image is the Main Product Image. Upload JPG, PNG, WebP, or GIF (max 4 MB) or paste an image URL.
                </p>
              </div>
              <button
                type="button"
                disabled={uploadingImages}
                onClick={() => multiFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary px-4 py-2 font-body text-label-md font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {uploadingImages ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{uploadingImages ? 'Uploading...' : 'Upload Images'}</span>
              </button>
            </div>

            <input
              ref={multiFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void uploadFilesToServer(e.target.files, null);
                  e.target.value = '';
                }
              }}
            />

            <input
              ref={replaceFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0 && replaceIdxRef.current !== null) {
                  void uploadFilesToServer(e.target.files, replaceIdxRef.current);
                  e.target.value = '';
                  replaceIdxRef.current = null;
                }
              }}
            />

            {/* Add by URL */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste image URL (https://... or /uploads/...)"
                className="flex-1 rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-light-primary px-4 py-2 font-body text-label-md font-bold text-light-primary hover:bg-soft-beige/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Image URL</span>
              </button>
            </div>

            {/* Gallery Preview Grid */}
            {gallery.length === 0 ? (
              <div className="rounded-lg border-2 border-dashed border-light-outline-variant bg-warm-cream/60 p-6 text-center flex flex-col items-center gap-2">
                <ImagePlus className="w-8 h-8 text-light-secondary" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No product images added yet. Click &ldquo;Upload Images&rdquo; or paste a URL above.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {gallery.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className={`rounded-lg border p-2 flex flex-col gap-2 bg-warm-cream ${
                      idx === 0
                        ? 'border-light-primary ring-1 ring-light-primary'
                        : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="relative rounded overflow-hidden bg-light-surface-container-low h-28">
                      <SmartImage
                        src={imgUrl}
                        alt={`Preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 rounded-full bg-light-primary text-light-on-primary px-2 py-0.5 font-body text-[10px] font-bold">
                          Main Image
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      {idx !== 0 ? (
                        <button
                          type="button"
                          onClick={() => setAsMainImage(idx)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-1 font-body text-[11px] font-bold text-light-primary hover:bg-soft-beige cursor-pointer"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Set Main</span>
                        </button>
                      ) : (
                        <span className="font-body text-[11px] font-bold text-light-secondary px-1">
                          Primary
                        </span>
                      )}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Replace image"
                          onClick={() => {
                            replaceIdxRef.current = idx;
                            replaceFileRef.current?.click();
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-light-outline-variant hover:bg-soft-beige text-deep-forest-green cursor-pointer"
                          aria-label={`Replace image ${idx + 1}`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title="Remove image"
                          onClick={() => removeImageAt(idx)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-light-outline-variant hover:bg-light-tertiary-container text-light-error cursor-pointer"
                          aria-label={`Remove image ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 4: Specifications & Inventory */}
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 sm:p-5 space-y-4">
            <h3 className="font-headline text-title-lg text-deep-forest-green border-b border-light-outline-variant pb-2">
              Specifications, Stock &amp; Storefront Status
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Size / Volume
                </span>
                <input
                  type="text"
                  value={volume}
                  onChange={(e) => setVolume(e.target.value)}
                  placeholder="e.g., 50 ml / 200 g"
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Stock Quantity *
                </span>
                <input
                  type="number"
                  min={0}
                  required
                  value={stockCount}
                  onChange={(e) => setStockCount(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Low Stock Alert
                </span>
                <input
                  type="number"
                  min={0}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
                  <span>Rating (0–5)</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step="0.1"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Verified Reviews
                </span>
                <input
                  type="number"
                  min={0}
                  value={reviews}
                  onChange={(e) => setReviews(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Key Ingredients / Materials
                </span>
                <textarea
                  rows={2}
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  placeholder="e.g., 15% Vitamin C, Hyaluronic Acid, Ferulic Acid, Rosehip Oil"
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  How to Use
                </span>
                <textarea
                  rows={2}
                  value={howToUse}
                  onChange={(e) => setHowToUse(e.target.value)}
                  placeholder="e.g., Apply 3-4 drops on clean skin every morning before SPF."
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3.5 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </label>
            </div>

            {/* Visibility & Merchandising Labels */}
            <div className="pt-2 border-t border-light-outline-variant space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-md font-bold text-deep-forest-green">
                    Active (Visible on Storefront, Search &amp; AI Assistant)
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Best Seller', checked: isBestSeller, set: setIsBestSeller },
                  { label: 'Trending', checked: isTrending, set: setIsTrending },
                  { label: 'New Arrival', checked: isNew, set: setIsNew },
                  { label: 'Featured Product', checked: isFeatured, set: setIsFeatured },
                  { label: 'Special Offer', checked: isSpecialOffer, set: setIsSpecialOffer },
                ].map((tag) => (
                  <label
                    key={tag.label}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-body text-label-md cursor-pointer transition-colors ${
                      tag.checked
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-warm-cream text-deep-forest-green border-light-outline-variant hover:bg-soft-beige/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={tag.checked}
                      onChange={(e) => tag.set(e.target.checked)}
                      className="sr-only"
                    />
                    <span>{tag.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </section>

          {/* Sticky Footer Actions */}
          <footer className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-full border border-light-outline px-6 py-2.5 font-body text-label-lg text-deep-forest-green hover:bg-soft-beige/60 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImages}
              className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary px-7 py-2.5 font-body text-label-lg font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {submitting
                  ? 'Saving Product...'
                  : isEdit
                    ? 'Save Product Changes'
                    : 'Create Product'}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
