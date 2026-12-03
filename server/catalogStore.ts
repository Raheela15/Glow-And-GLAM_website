import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATEGORY_SUBCATEGORIES,
  HOME_CATEGORIES,
  PRODUCTS,
  type Product,
} from '../src/data/products.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', '.data');
const CATALOG_FILE = path.resolve(DATA_DIR, 'catalog.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB decoded limit

export interface ManagedProduct extends Product {
  shortDesc: string;
  lowStockThreshold: number;
  isFeatured: boolean;
  isSpecialOffer: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedCategory {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  img: string;
  subcategories: string[];
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLogEntry {
  id: string;
  productId: string;
  productName: string;
  previousStock: number;
  newStock: number;
  delta: number;
  reason: string;
  adminEmail: string;
  createdAt: string;
}

export interface CatalogStoreData {
  products: ManagedProduct[];
  categories: ManagedCategory[];
  inventoryHistory: InventoryLogEntry[];
  updatedAt: string;
}

function buildSeedCatalogData(): CatalogStoreData {
  const now = new Date().toISOString();

  const categories: ManagedCategory[] = HOME_CATEGORIES.map((cat, idx) => ({
    id: `cat-${String(idx + 1).padStart(2, '0')}`,
    name: cat.category,
    subtitle: cat.subtitle,
    description: `${cat.subtitle} — curated essentials for daily radiance and salon professionals.`,
    img: cat.img,
    subcategories: [...(CATEGORY_SUBCATEGORIES[cat.category] || [])],
    createdAt: now,
    updatedAt: now,
  }));

  const featuredCollections = new Set([
    'skincare-featured',
    'makeup-featured',
    'haircare-featured',
    'beauty-parlour-featured',
    'salon-pro-featured',
    'fragrance-featured',
    'nailcare-featured',
    'tools-featured',
    'recommended',
  ]);

  const products: ManagedProduct[] = PRODUCTS.map((p) => {
    const shortDesc = p.desc.length > 110 ? `${p.desc.slice(0, 107).trimEnd()}...` : p.desc;
    return {
      ...p,
      shortDesc,
      lowStockThreshold: 5,
      isFeatured: featuredCollections.has(p.collection),
      isSpecialOffer: p.collection === 'special-offers' || Boolean(p.discountPercent),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
  });

  return {
    products,
    categories,
    inventoryHistory: [],
    updatedAt: now,
  };
}

function ensureCatalogDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function writeCatalogStore(data: CatalogStoreData): void {
  ensureCatalogDirs();
  const payload: CatalogStoreData = {
    ...data,
    inventoryHistory: data.inventoryHistory.slice(0, 500),
    updatedAt: new Date().toISOString(),
  };
  const tempPath = path.resolve(DATA_DIR, `catalog.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tempPath, CATALOG_FILE);
}

export function readCatalogStore(): CatalogStoreData {
  ensureCatalogDirs();
  if (!fs.existsSync(CATALOG_FILE)) {
    const seeded = buildSeedCatalogData();
    writeCatalogStore(seeded);
    return seeded;
  }

  try {
    const raw = fs.readFileSync(CATALOG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CatalogStoreData>;
    const products = Array.isArray(parsed.products) ? parsed.products : null;
    const categories = Array.isArray(parsed.categories) ? parsed.categories : null;
    const inventoryHistory = Array.isArray(parsed.inventoryHistory) ? parsed.inventoryHistory : [];
    if (!products || !categories || categories.length === 0) {
      const seeded = buildSeedCatalogData();
      writeCatalogStore(seeded);
      return seeded;
    }
    return {
      products,
      categories,
      inventoryHistory,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    const seeded = buildSeedCatalogData();
    writeCatalogStore(seeded);
    return seeded;
  }
}

export function getActiveCatalogProducts(): ManagedProduct[] {
  const store = readCatalogStore();
  return store.products.filter((p) => p.isActive !== false);
}

export function generateNextProductId(products: ManagedProduct[]): string {
  let maxNum = 132;
  for (const p of products) {
    const match = /^gg-(\d+)$/i.exec(p.id.trim());
    if (match) {
      const val = Number.parseInt(match[1], 10);
      if (Number.isFinite(val) && val > maxNum) {
        maxNum = val;
      }
    }
  }
  let candidateNum = maxNum + 1;
  const existing = new Set(products.map((p) => p.id.toLowerCase()));
  while (existing.has(`gg-${String(candidateNum).padStart(3, '0')}`)) {
    candidateNum += 1;
  }
  return `gg-${String(candidateNum).padStart(3, '0')}`;
}

function detectImageExtensionFromMagicBytes(buf: Buffer, mimeSubType: string): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return mimeSubType === 'jpeg' || mimeSubType === 'jpg' ? 'jpg' : null;
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return mimeSubType === 'png' ? 'png' : null;
  }
  // GIF: GIF87a or GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return mimeSubType === 'gif' ? 'gif' : null;
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return mimeSubType === 'webp' ? 'webp' : null;
  }

  return null;
}

export function saveUploadedImage(params: {
  fileName?: string;
  dataUrl: string;
}): { url: string; fileName: string; bytes: number } {
  ensureCatalogDirs();

  const match = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    params.dataUrl.trim()
  );
  if (!match) {
    throw new Error('Only JPG, PNG, WEBP, or GIF base64 image uploads are accepted.');
  }

  const mimeSub = match[1].toLowerCase();
  const base64Body = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Body, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image file must be non-empty and 4 MB or smaller.');
  }

  const verifiedExt = detectImageExtensionFromMagicBytes(buffer, mimeSub);
  if (!verifiedExt) {
    throw new Error('Uploaded file content does not match a valid JPG, PNG, WEBP, or GIF image.');
  }

  const baseSlug = (params.fileName || 'product')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'product';

  const storedName = `${baseSlug}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.${verifiedExt}`;
  const targetPath = path.resolve(UPLOADS_DIR, storedName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }

  fs.writeFileSync(targetPath, buffer);
  return {
    url: `/uploads/${storedName}`,
    fileName: storedName,
    bytes: buffer.length,
  };
}

export function resolveUploadedImagePath(rawFileName: string): string | null {
  ensureCatalogDirs();
  const clean = rawFileName.trim();
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif)$/.test(clean)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, clean);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}
