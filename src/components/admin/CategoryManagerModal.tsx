import React, { useEffect, useState } from 'react';
import { AlertCircle, Edit3, FolderPlus, Loader2, Trash2, Upload, X } from 'lucide-react';
import type { StoreCategory } from '../../context/CatalogContext';
import { SmartImage } from '../SmartImage';

interface CategoryManagerModalProps {
  isOpen: boolean;
  categories: Array<StoreCategory & { productCount?: number }>;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onClose: () => void;
  onChanged: () => Promise<void> | void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function CategoryManagerModal({
  isOpen,
  categories,
  adminFetch,
  onClose,
  onChanged,
}: CategoryManagerModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [img, setImg] = useState('');
  const [subcategoriesText, setSubcategoriesText] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<(StoreCategory & { productCount?: number }) | null>(
    null
  );
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setShowForm(false);
    setEditingId(null);
    setDeleteTarget(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !deleting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, saving, deleting]);

  const startCreate = () => {
    setError(null);
    setEditingId(null);
    setName('');
    setSubtitle('Curated Beauty Essentials');
    setDescription('');
    setImg(categories[0]?.img || '');
    setSubcategoriesText('');
    setShowForm(true);
    setDeleteTarget(null);
  };

  const startEdit = (cat: StoreCategory) => {
    setError(null);
    setEditingId(cat.id);
    setName(cat.name);
    setSubtitle(cat.subtitle);
    setDescription(cat.description);
    setImg(cat.img);
    setSubcategoriesText((cat.subcategories || []).join(', '));
    setShowForm(true);
    setDeleteTarget(null);
  };

  const handleUploadCover = async (file: File) => {
    setError(null);
    if (file.size > 4 * 1024 * 1024) {
      setError('Cover image must be under 4 MB.');
      return;
    }
    setUploadingImg(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await adminFetch('/api/admin/uploads/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, dataUrl }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'Could not upload category cover image.');
        return;
      }
      setImg(data.url);
    } catch {
      setError('Failed to upload category cover image.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Category name must be at least 2 characters.');
      return;
    }

    const subcategories = Array.from(
      new Set(
        subcategoriesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

    setSaving(true);
    try {
      const endpoint = editingId
        ? `/api/admin/categories/${encodeURIComponent(editingId)}`
        : '/api/admin/categories';
      const method = editingId ? 'PUT' : 'POST';

      const res = await adminFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          subtitle: subtitle.trim(),
          description: description.trim(),
          img: img.trim(),
          subcategories,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not save category.');
        return;
      }
      setShowForm(false);
      setEditingId(null);
      await onChanged();
    } catch {
      setError('Network error while saving category.');
    } finally {
      setSaving(false);
    }
  };

  const openDeletePrompt = (cat: StoreCategory & { productCount?: number }) => {
    const others = categories.filter((c) => c.id !== cat.id);
    setError(null);
    setDeleteTarget(cat);
    setReassignTo(others[0]?.name || '');
    setShowForm(false);
  };

  const confirmDeleteCategory = async () => {
    if (!deleteTarget) return;
    setError(null);
    setDeleting(true);
    try {
      const res = await adminFetch(`/api/admin/categories/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reassignToCategory: reassignTo }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not delete category.');
        return;
      }
      setDeleteTarget(null);
      await onChanged();
    } catch {
      setError('Network error while deleting category.');
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-deep-forest-green/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="categoryMgrTitle"
      onClick={() => {
        if (!saving && !deleting) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[94dvh] rounded-xl bg-warm-cream border border-light-outline-variant shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="bg-light-primary text-light-on-primary px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div>
            <span className="font-body text-label-sm uppercase tracking-wider text-soft-beige">
              Storefront Navigation &amp; Departments
            </span>
            <h2 id="categoryMgrTitle" className="font-headline text-headline-sm text-warm-cream">
              Manage Categories ({categories.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {!showForm && (
              <button
                type="button"
                onClick={startCreate}
                className="inline-flex items-center gap-1.5 rounded-full bg-soft-beige text-deep-forest-green hover:bg-warm-cream px-3.5 py-1.5 font-body text-label-md font-bold transition-colors cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Category</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close category manager"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-warm-cream transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-light-error/40 bg-light-tertiary-container px-4 py-3 flex items-start gap-2 text-light-error font-body text-body-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Add / Edit Category Form */}
          {showForm && (
            <form
              onSubmit={handleSaveCategory}
              className="rounded-lg bg-light-surface-container-lowest border border-light-primary/40 p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <h3 className="font-headline text-title-lg text-deep-forest-green">
                  {editingId ? 'Edit Category' : 'Add New Category'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="font-body text-label-md text-light-on-surface-variant hover:underline cursor-pointer"
                >
                  Close Form
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md font-bold text-deep-forest-green">
                    Category Name *
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Bridal Kits"
                    className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md font-bold text-deep-forest-green">
                    Subtitle
                  </span>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="e.g., Bridal Glow & Prep Rituals"
                    className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Description
                </span>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description shown in category metadata..."
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md font-bold text-deep-forest-green">
                  Subcategories (comma-separated)
                </span>
                <input
                  type="text"
                  value={subcategoriesText}
                  onChange={(e) => setSubcategoriesText(e.target.value)}
                  placeholder="e.g., Serums, Cleansers, Moisturizers"
                  className="rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                />
              </label>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                {img && (
                  <SmartImage
                    src={img}
                    alt={name || 'Category cover'}
                    className="w-16 h-16 rounded-md object-cover border border-light-outline-variant shrink-0"
                  />
                )}
                <div className="flex-1 flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={img}
                    onChange={(e) => setImg(e.target.value)}
                    placeholder="Cover image URL or upload file..."
                    className="flex-1 rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green focus:outline-none focus:border-light-primary"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 rounded-md border border-light-primary px-3.5 py-2 font-body text-label-md font-bold text-light-primary hover:bg-soft-beige/60 cursor-pointer shrink-0">
                    {uploadingImg ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>Upload Cover</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadCover(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-full border border-light-outline px-4 py-2 font-body text-label-md text-deep-forest-green hover:bg-soft-beige/50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImg}
                  className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-secondary px-5 py-2 font-body text-label-md font-bold disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{editingId ? 'Save Category' : 'Create Category'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Delete Reassignment Prompt */}
          {deleteTarget && (
            <div className="rounded-lg border border-light-error/50 bg-light-tertiary-container p-4 space-y-3">
              <p className="font-body text-body-md font-bold text-deep-forest-green">
                Delete category &ldquo;{deleteTarget.name}&rdquo;?
              </p>
              {(deleteTarget.productCount ?? 0) > 0 ? (
                <div className="space-y-2">
                  <p className="font-body text-label-md text-light-on-surface-variant">
                    This category currently contains {deleteTarget.productCount} product(s). Select a destination category to move them before deleting:
                  </p>
                  <select
                    value={reassignTo}
                    onChange={(e) => setReassignTo(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-warm-cream px-3 py-2 font-body text-body-md text-deep-forest-green"
                  >
                    {categories
                      .filter((c) => c.id !== deleteTarget.id)
                      .map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <p className="font-body text-label-md text-light-on-surface-variant">
                  This category has 0 products and will be removed permanently.
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-full border border-light-outline bg-warm-cream px-4 py-1.5 font-body text-label-md text-deep-forest-green cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void confirmDeleteCategory()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-light-error text-white px-4 py-1.5 font-body text-label-md font-bold cursor-pointer disabled:opacity-60"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>Confirm Delete</span>
                </button>
              </div>
            </div>
          )}

          {/* Category List */}
          <div className="space-y-2.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <SmartImage
                    src={cat.img}
                    alt={cat.name}
                    className="w-12 h-12 rounded-md object-cover border border-light-outline-variant shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-body text-title-md font-bold text-deep-forest-green truncate">
                        {cat.name}
                      </h4>
                      <span className="rounded-full bg-soft-beige px-2 py-0.5 font-body text-label-sm font-bold text-deep-forest-green tabular-nums">
                        {cat.productCount ?? 0} products
                      </span>
                    </div>
                    <p className="font-body text-label-md text-light-on-surface-variant truncate">
                      {cat.subtitle}
                    </p>
                    {cat.subcategories && cat.subcategories.length > 0 && (
                      <p className="font-body text-label-sm text-light-secondary truncate mt-0.5">
                        {cat.subcategories.join(' • ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-warm-cream hover:bg-soft-beige px-3 py-1.5 font-body text-label-md font-bold text-deep-forest-green cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={categories.length <= 1}
                    onClick={() => openDeletePrompt(cat)}
                    className="inline-flex items-center gap-1 rounded-full border border-light-error/30 bg-light-tertiary-container/60 hover:bg-light-tertiary-container px-3 py-1.5 font-body text-label-md font-bold text-light-error disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
