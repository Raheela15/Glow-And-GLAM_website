import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { clerkClient, clerkMiddleware, getAuth } from '@clerk/express';
import {
  generateNextProductId,
  readCatalogStore,
  resolveUploadedImagePath,
  saveUploadedImage,
  writeCatalogStore,
  type InventoryLogEntry,
  type ManagedCategory,
  type ManagedProduct,
} from './server/catalogStore.ts';
import {
  handleShoppingAssistantQuery,
  type ClientChatMessage,
  type ClientStoreSnapshot,
} from './server/aiConsultant.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;
const CLERK_PUBLISHABLE_KEY =
  process.env.CLERK_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  process.env.VITE_CLERK_PUBLISHABLE_KEY;
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');

const INITIAL_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'raheela60@gmail.com').trim().toLowerCase();
const CUSTOMER_COOKIE = 'gg_customer_session';
const ADMIN_COOKIE = 'gg_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const ALLOWED_ORDER_STATUSES = new Set([
  'WhatsApp Order Prepared',
  'Confirmed',
  'Dispatched',
  'Delivered',
  'Cancelled',
]);

type UserRole = 'customer' | 'admin';

interface DeliveryAddress {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
}

interface StoredUser {
  id: string;
  clerkUserId?: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  deliveryAddress: DeliveryAddress;
  createdAt: string;
}

interface OrderItemRecord {
  id: string;
  name: string;
  price: number;
  qty: number;
  img: string;
}

interface StoredOrder {
  id: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  createdAt: string;
  status: string;
  subtotal: number;
  deliveryCharge: number;
  grandTotal: number;
  city: string;
  address: string;
  phone: string;
  items: OrderItemRecord[];
}

interface StoreData {
  users: StoredUser[];
  orders: StoredOrder[];
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

class DatabaseError extends Error {
  readonly code = 'DB_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function ensureStoreInitialized(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initialData: StoreData = { users: [], orders: [] };
      const tempPath = path.resolve(DATA_DIR, `store.init.${process.pid}.tmp`);
      fs.writeFileSync(tempPath, JSON.stringify(initialData, null, 2), 'utf8');
      fs.renameSync(tempPath, STORE_FILE);
    }
  } catch {
    throw new DatabaseError('Database connection error. Unable to initialize storage directory.');
  }
}

function readStore(): StoreData {
  ensureStoreInitialized();
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    if (!parsed || typeof parsed !== 'object') {
      throw new DatabaseError('Database connection error. Store format is invalid.');
    }
    const usersRaw = Array.isArray(parsed.users) ? parsed.users : [];
    const ordersRaw = Array.isArray(parsed.orders) ? parsed.orders : [];

    const users: StoredUser[] = usersRaw
      .filter((u): u is StoredUser => Boolean(u) && typeof u === 'object')
      .map((u) => ({
        ...u,
        email: typeof u.email === 'string' ? u.email.trim().toLowerCase() : '',
        role: u.role === 'admin' ? 'admin' : 'customer',
      }));

    return { users, orders: ordersRaw };
  } catch (err) {
    if (err instanceof DatabaseError) throw err;
    throw new DatabaseError('Database connection error. Unable to read store records.');
  }
}

function writeStore(data: StoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tempPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, STORE_FILE);
  } catch {
    throw new DatabaseError('Database connection error. Unable to persist changes.');
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function syncAdminFromEnv(store: StoreData): StoreData {
  const envPass = getEnvAdminPassword();
  if (!envPass) return store;

  const existingIdx = store.users.findIndex(
    (u) => u.email.trim().toLowerCase() === INITIAL_ADMIN_EMAIL
  );

  if (existingIdx === -1) {
    const adminUser: StoredUser = {
      id: `adm_${crypto.randomUUID()}`,
      role: 'admin',
      fullName: 'GLOW AND GLAM Admin',
      email: INITIAL_ADMIN_EMAIL,
      phone: '03098205388',
      passwordHash: hashPassword(envPass),
      deliveryAddress: {
        fullName: 'GLOW AND GLAM Admin',
        phone: '03098205388',
        city: 'Lahore',
        address: 'Head Office',
        postalCode: '',
      },
      createdAt: new Date().toISOString(),
    };
    const next: StoreData = {
      ...store,
      users: [...store.users, adminUser],
    };
    writeStore(next);
    return next;
  }

  const current = store.users[existingIdx];
  const needsRoleUpdate = current.role !== 'admin';
  const needsPasswordSync = !verifyPassword(envPass, current.passwordHash);
  if (needsRoleUpdate || needsPasswordSync) {
    const updatedUsers = [...store.users];
    updatedUsers[existingIdx] = {
      ...current,
      role: 'admin',
      email: INITIAL_ADMIN_EMAIL,
      passwordHash: needsPasswordSync ? hashPassword(envPass) : current.passwordHash,
    };
    const next: StoreData = { ...store, users: updatedUsers };
    writeStore(next);
    return next;
  }

  return store;
}

function isAdminConfigured(store: StoreData): boolean {
  if (getEnvAdminPassword().length > 0) return true;
  return store.users.some(
    (u) =>
      u.role === 'admin' &&
      u.email.trim().toLowerCase() === INITIAL_ADMIN_EMAIL &&
      Boolean(u.passwordHash)
  );
}

function signToken(userId: string, email: string, role: UserRole): string {
  const payload = {
    sub: userId,
    email,
    role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

type VerifyTokenResult =
  | { ok: true; sub: string; email: string; role: UserRole }
  | { ok: false; expired: boolean };

function verifyToken(token: string): VerifyTokenResult {
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, expired: false };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { ok: false, expired: false };

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return { ok: false, expired: false };
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return { ok: false, expired: false };

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: unknown;
      email?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      (payload.role !== 'customer' && payload.role !== 'admin') ||
      typeof payload.exp !== 'number'
    ) {
      return { ok: false, expired: false };
    }
    if (payload.exp < Date.now()) return { ok: false, expired: true };
    return {
      ok: true,
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return { ok: false, expired: false };
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function setSessionCookie(res: Response, cookieName: string, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.append(
    'Set-Cookie',
    `${cookieName}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response, cookieName: string): void {
  res.append(
    'Set-Cookie',
    `${cookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function extractSessionToken(
  req: Request,
  cookieName: string
): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req);
  const cookieVal = cookies[cookieName];
  if (cookieVal) return { token: cookieVal, viaCookie: true };
  return { token: null, viaCookie: false };
}

function verifyCsrfForCookieMutation(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    deliveryAddress: user.deliveryAddress,
    createdAt: user.createdAt,
  };
}

function handleDbErrorResponse(res: Response, err: unknown): boolean {
  if (err instanceof DatabaseError) {
    res.status(500).json({
      code: 'DB_ERROR',
      error: err.message,
    });
    return true;
  }
  return false;
}

async function requireCustomerAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { token, viaCookie } = extractSessionToken(req, CUSTOMER_COOKIE);
  if (!token) {
    res.status(401).json({
      code: 'UNAUTHORIZED_ACCESS',
      error: 'Authentication required. Please sign in to your customer account.',
    });
    return;
  }

  const mutating = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE';
  if (viaCookie && mutating && !verifyCsrfForCookieMutation(req)) {
    res.status(401).json({
      code: 'UNAUTHORIZED_ACCESS',
      error: 'Request origin check failed.',
    });
    return;
  }

  try {
    const decoded = verifyToken(token);
    if (decoded.ok) {
      if (decoded.role !== 'customer') {
        res.status(401).json({
          code: 'UNAUTHORIZED_ACCESS',
          error: 'Customer account required for this route.',
        });
        return;
      }

      const store = readStore();
      const user = store.users.find((u) => u.id === decoded.sub && u.role === 'customer');
      if (!user) {
        clearSessionCookie(res, CUSTOMER_COOKIE);
        res.status(401).json({
          code: 'UNAUTHORIZED_ACCESS',
          error: 'Customer account not found.',
        });
        return;
      }
      req.authUser = user;
      next();
      return;
    }

    if (decoded.expired) {
      clearSessionCookie(res, CUSTOMER_COOKIE);
      res.status(401).json({
        code: 'SESSION_EXPIRED',
        error: 'Session expired. Please sign in again.',
      });
      return;
    }

    if (!CLERK_SECRET_KEY || !CLERK_PUBLISHABLE_KEY) {
      res.status(503).json({
        code: 'CLERK_NOT_CONFIGURED',
        error: 'Customer authentication is not configured on the server.',
      });
      return;
    }

    const { userId } = getAuth(req);
    if (!userId) {
      res.status(401).json({
        code: 'UNAUTHORIZED_ACCESS',
        error: 'Invalid session. Please sign in again.',
      });
      return;
    }

    const clerkUser = await clerkClient.users.getUser(userId);
    const primaryEmail = clerkUser.primaryEmailAddress;
    const email = primaryEmail?.emailAddress.trim().toLowerCase() || '';
    if (!primaryEmail || primaryEmail.verification?.status !== 'verified' || !isValidEmail(email)) {
      res.status(403).json({
        code: 'VERIFIED_EMAIL_REQUIRED',
        error: 'Verify your primary email address before using your customer account.',
      });
      return;
    }
    if (email === INITIAL_ADMIN_EMAIL) {
      res.status(403).json({
        code: 'USE_ADMIN_PORTAL',
        error: 'Administrator accounts must use the dedicated Admin Login.',
      });
      return;
    }

    const store = readStore();
    const existingByClerkId = store.users.find((u) => u.clerkUserId === userId);
    const existingByEmail = store.users.find((u) => u.email.trim().toLowerCase() === email);
    if (existingByEmail?.role === 'admin' || existingByClerkId?.role === 'admin') {
      res.status(403).json({
        code: 'USE_ADMIN_PORTAL',
        error: 'Administrator accounts must use the dedicated Admin Login.',
      });
      return;
    }
    if (existingByClerkId && existingByEmail && existingByClerkId.id !== existingByEmail.id) {
      res.status(409).json({
        code: 'ACCOUNT_LINK_CONFLICT',
        error: 'This verified email is already linked to a different customer account.',
      });
      return;
    }
    if (existingByEmail?.clerkUserId && existingByEmail.clerkUserId !== userId) {
      res.status(409).json({
        code: 'ACCOUNT_LINK_CONFLICT',
        error: 'This customer account is already linked to a different Clerk user.',
      });
      return;
    }

    let user = existingByClerkId || existingByEmail;
    if (!user) {
      const fullName = clerkUser.fullName?.trim() || email.split('@')[0];
      const phone = clerkUser.primaryPhoneNumber?.phoneNumber || '';
      user = {
        id: `usr_${crypto.randomUUID()}`,
        clerkUserId: userId,
        role: 'customer',
        fullName,
        email,
        phone,
        passwordHash: '',
        deliveryAddress: { fullName, phone, city: '', address: '', postalCode: '' },
        createdAt: new Date().toISOString(),
      };
      store.users.push(user);
      writeStore(store);
    } else if (user.clerkUserId !== userId || user.email !== email) {
      const linkedUser: StoredUser = { ...user, clerkUserId: userId, email };
      user = linkedUser;
      const linkedUserId = linkedUser.id;
      store.users = store.users.map((storedUser) =>
        storedUser.id === linkedUserId ? linkedUser : storedUser
      );
      writeStore(store);
    }

    req.authUser = user;
    next();
  } catch (err) {
    if (!handleDbErrorResponse(res, err)) {
      res.status(500).json({ code: 'SERVER_ERROR', error: 'Unable to verify customer session.' });
    }
  }
}

function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractSessionToken(req, ADMIN_COOKIE);
  if (!token) {
    // Explicitly detect if a customer cookie is present instead of an admin session
    const cookies = parseCookies(req);
    if (cookies[CUSTOMER_COOKIE]) {
      res.status(401).json({
        code: 'UNAUTHORIZED_ACCESS',
        error: 'Unauthorized access. Administrator privileges are required.',
      });
      return;
    }
    res.status(401).json({
      code: 'UNAUTHORIZED_ACCESS',
      error: 'Administrator authentication required.',
    });
    return;
  }

  const mutating = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE';
  if (viaCookie && mutating && !verifyCsrfForCookieMutation(req)) {
    res.status(401).json({
      code: 'UNAUTHORIZED_ACCESS',
      error: 'Request origin check failed.',
    });
    return;
  }

  const decoded = verifyToken(token);
  if (!decoded.ok) {
    clearSessionCookie(res, ADMIN_COOKIE);
    res.status(401).json({
      code: decoded.expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED_ACCESS',
      error: decoded.expired
        ? 'Session expired. Please sign in to the Admin Portal again.'
        : 'Invalid admin session. Please sign in again.',
    });
    return;
  }

  if (decoded.role !== 'admin') {
    res.status(401).json({
      code: 'UNAUTHORIZED_ACCESS',
      error: 'Unauthorized access. Administrator privileges are required.',
    });
    return;
  }

  try {
    const store = syncAdminFromEnv(readStore());
    const adminUser = store.users.find((u) => u.id === decoded.sub && u.role === 'admin');
    if (!adminUser) {
      clearSessionCookie(res, ADMIN_COOKIE);
      res.status(401).json({
        code: 'UNAUTHORIZED_ACCESS',
        error: 'Administrator account not found or revoked.',
      });
      return;
    }
    req.authUser = adminUser;
    next();
  } catch (err) {
    if (!handleDbErrorResponse(res, err)) {
      res.status(500).json({ code: 'SERVER_ERROR', error: 'Unable to verify administrator session.' });
    }
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function startServer() {
  try {
    const initialStore = readStore();
    syncAdminFromEnv(initialStore);
    readCatalogStore();
  } catch (err) {
    console.error('[Store init warning]:', err instanceof Error ? err.message : err);
  }

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));
  if (CLERK_SECRET_KEY && CLERK_PUBLISHABLE_KEY) {
    app.use(
      clerkMiddleware({
        secretKey: CLERK_SECRET_KEY,
        publishableKey: CLERK_PUBLISHABLE_KEY,
      })
    );
  }

  // ===================== CUSTOMER AUTHENTICATION =====================

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (email === INITIAL_ADMIN_EMAIL) {
      res.status(409).json({
        code: 'UNAUTHORIZED_ACCESS',
        error: 'This email address is reserved for store administration.',
      });
      return;
    }
    if (!phone || phone.length < 7) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    try {
      const store = readStore();
      if (store.users.some((u) => u.email.trim().toLowerCase() === email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const newUser: StoredUser = {
        id: `usr_${crypto.randomUUID()}`,
        role: 'customer',
        fullName,
        email,
        phone,
        passwordHash: hashPassword(password),
        deliveryAddress: {
          fullName,
          phone,
          city: '',
          address: '',
          postalCode: '',
        },
        createdAt: new Date().toISOString(),
      };

      store.users.push(newUser);
      writeStore(store);

      const token = signToken(newUser.id, newUser.email, 'customer');
      setSessionCookie(res, CUSTOMER_COOKIE, token);
      res.status(201).json({
        token,
        user: sanitizeUser(newUser),
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to create account right now.' });
      }
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please enter your email address and password.' });
      return;
    }

    try {
      const store = syncAdminFromEnv(readStore());
      const user = store.users.find((u) => u.email.trim().toLowerCase() === email);

      if (email === INITIAL_ADMIN_EMAIL || user?.role === 'admin') {
        res.status(401).json({
          code: 'USE_ADMIN_PORTAL',
          error: 'Administrator accounts must sign in through the dedicated Admin Login (/admin/login).',
        });
        return;
      }

      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({
          code: 'INVALID_CREDENTIALS',
          error: 'Invalid email or password.',
        });
        return;
      }

      const token = signToken(user.id, user.email, 'customer');
      setSessionCookie(res, CUSTOMER_COOKIE, token);
      res.json({
        token,
        user: sanitizeUser(user),
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to sign in right now.' });
      }
    }
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    res.json({
      message:
        'If an account exists for that email, password recovery instructions have been sent. You may also contact support on WhatsApp (03098205388).',
    });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res, CUSTOMER_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireCustomerAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    try {
      const store = readStore();
      const orders = store.orders
        .filter((o) => o.userId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      res.json({ user: sanitizeUser(user), orders });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to load account details.' });
      }
    }
  });

  app.put('/api/account/profile', requireCustomerAuth, (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const body = req.body as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : authUser.fullName;
    const phone = typeof body.phone === 'string' ? body.phone.trim() : authUser.phone;
    const addrRaw =
      body.deliveryAddress && typeof body.deliveryAddress === 'object'
        ? (body.deliveryAddress as Record<string, unknown>)
        : {};

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }

    try {
      const store = readStore();
      const idx = store.users.findIndex((u) => u.id === authUser.id && u.role === 'customer');
      if (idx === -1) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const updatedAddress: DeliveryAddress = {
        fullName:
          typeof addrRaw.fullName === 'string' ? addrRaw.fullName.trim() : fullName,
        phone: typeof addrRaw.phone === 'string' ? addrRaw.phone.trim() : phone,
        city:
          typeof addrRaw.city === 'string'
            ? addrRaw.city.trim()
            : store.users[idx].deliveryAddress.city,
        address:
          typeof addrRaw.address === 'string'
            ? addrRaw.address.trim()
            : store.users[idx].deliveryAddress.address,
        postalCode:
          typeof addrRaw.postalCode === 'string'
            ? addrRaw.postalCode.trim()
            : store.users[idx].deliveryAddress.postalCode,
      };

      store.users[idx] = {
        ...store.users[idx],
        fullName,
        phone,
        deliveryAddress: updatedAddress,
      };
      writeStore(store);

      res.json({ user: sanitizeUser(store.users[idx]) });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to update profile.' });
      }
    }
  });

  app.post('/api/account/orders', requireCustomerAuth, (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    const body = req.body as Record<string, unknown>;
    const itemsRaw = Array.isArray(body.items) ? body.items : [];

    if (itemsRaw.length === 0) {
      res.status(400).json({ error: 'Cannot save an empty order.' });
      return;
    }

    const items: OrderItemRecord[] = itemsRaw
      .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
      .map((x) => ({
        id: typeof x.id === 'string' ? x.id : 'item',
        name: typeof x.name === 'string' ? x.name : 'Beauty Essential',
        price: typeof x.price === 'number' && Number.isFinite(x.price) ? Math.max(0, x.price) : 0,
        qty: typeof x.qty === 'number' && Number.isFinite(x.qty) ? Math.max(1, Math.floor(x.qty)) : 1,
        img: typeof x.img === 'string' ? x.img : '',
      }));

    const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const deliveryCharge = subtotal >= 3000 ? 0 : 250;
    const grandTotal = subtotal + deliveryCharge;

    const newOrder: StoredOrder = {
      id: `GG-${Date.now().toString().slice(-6)}`,
      userId: authUser.id,
      customerName: authUser.fullName,
      customerEmail: authUser.email,
      createdAt: new Date().toISOString(),
      status: 'WhatsApp Order Prepared',
      subtotal,
      deliveryCharge,
      grandTotal,
      city: typeof body.city === 'string' ? body.city.trim() : '',
      address: typeof body.address === 'string' ? body.address.trim() : '',
      phone: typeof body.phone === 'string' ? body.phone.trim() : '',
      items,
    };

    try {
      const store = readStore();
      store.orders.push(newOrder);
      writeStore(store);

      res.status(201).json({ order: newOrder });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to save order right now.' });
      }
    }
  });

  // ===================== DEDICATED ADMIN AUTHENTICATION =====================

  app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
    try {
      const store = syncAdminFromEnv(readStore());
      res.json({
        dbReady: true,
        configured: isAdminConfigured(store),
        adminEmail: INITIAL_ADMIN_EMAIL,
        envManaged: getEnvAdminPassword().length > 0,
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({
          code: 'DB_ERROR',
          error: 'Database connection error.',
          dbReady: false,
          configured: false,
          adminEmail: INITIAL_ADMIN_EMAIL,
        });
      }
    }
  });

  app.post('/api/admin/auth/bootstrap', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (getEnvAdminPassword().length > 0) {
      res.status(409).json({
        code: 'ADMIN_ALREADY_CONFIGURED',
        error: 'Admin credentials are managed by server environment configuration. Please sign in.',
      });
      return;
    }

    if (!isValidEmail(email) || email !== INITIAL_ADMIN_EMAIL) {
      res.status(401).json({
        code: 'UNAUTHORIZED_ACCESS',
        error: `Initial administrator setup is restricted to ${INITIAL_ADMIN_EMAIL}.`,
      });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
      return;
    }

    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    try {
      const store = readStore();
      if (isAdminConfigured(store)) {
        res.status(409).json({
          code: 'ADMIN_ALREADY_CONFIGURED',
          error: 'Admin account is already configured. Please sign in with your password.',
        });
        return;
      }

      const existingIdx = store.users.findIndex(
        (u) => u.email.trim().toLowerCase() === INITIAL_ADMIN_EMAIL
      );
      let adminUser: StoredUser;

      if (existingIdx !== -1) {
        adminUser = {
          ...store.users[existingIdx],
          role: 'admin',
          email: INITIAL_ADMIN_EMAIL,
          passwordHash: hashPassword(password),
        };
        store.users[existingIdx] = adminUser;
      } else {
        adminUser = {
          id: `adm_${crypto.randomUUID()}`,
          role: 'admin',
          fullName: 'GLOW AND GLAM Admin',
          email: INITIAL_ADMIN_EMAIL,
          phone: '03098205388',
          passwordHash: hashPassword(password),
          deliveryAddress: {
            fullName: 'GLOW AND GLAM Admin',
            phone: '03098205388',
            city: 'Lahore',
            address: 'Head Office',
            postalCode: '',
          },
          createdAt: new Date().toISOString(),
        };
        store.users.push(adminUser);
      }

      writeStore(store);

      const token = signToken(adminUser.id, adminUser.email, 'admin');
      setSessionCookie(res, ADMIN_COOKIE, token);
      res.status(201).json({
        token,
        admin: sanitizeUser(adminUser),
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to complete initial admin setup.' });
      }
    }
  });

  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({
        code: 'INVALID_INPUT',
        error: 'Please enter your administrator email and password.',
      });
      return;
    }

    try {
      const store = syncAdminFromEnv(readStore());

      if (!isAdminConfigured(store)) {
        res.status(428).json({
          code: 'ADMIN_NOT_CONFIGURED',
          error:
            'Admin account not configured yet. Complete the initial admin password setup or configure ADMIN_PASSWORD in server secrets.',
        });
        return;
      }

      const candidate = store.users.find((u) => u.email.trim().toLowerCase() === email);
      if (candidate && candidate.role !== 'admin') {
        res.status(401).json({
          code: 'UNAUTHORIZED_ACCESS',
          error: 'Unauthorized access. Customer accounts cannot sign in to the Admin Portal.',
        });
        return;
      }

      if (!candidate || candidate.role !== 'admin' || !verifyPassword(password, candidate.passwordHash)) {
        res.status(401).json({
          code: 'INVALID_CREDENTIALS',
          error: 'Invalid credentials. Please check your administrator email and password.',
        });
        return;
      }

      const token = signToken(candidate.id, candidate.email, 'admin');
      setSessionCookie(res, ADMIN_COOKIE, token);
      res.json({
        token,
        admin: sanitizeUser(candidate),
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({
          code: 'SERVER_ERROR',
          error: 'Unexpected authentication service error.',
        });
      }
    }
  });

  app.post('/api/admin/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res, ADMIN_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/admin/auth/me', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ admin: sanitizeUser(req.authUser!) });
  });

  // ===================== PUBLIC CATALOG & UPLOADED IMAGES =====================

  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const fileName = typeof req.params.filename === 'string' ? req.params.filename : '';
    const resolved = resolveUploadedImagePath(fileName);
    if (!resolved) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  app.get('/api/catalog', (_req: Request, res: Response) => {
    try {
      const catalog = readCatalogStore();
      const activeProducts = catalog.products.filter((p) => p.isActive !== false);
      res.json({
        products: activeProducts,
        categories: catalog.categories,
        updatedAt: catalog.updatedAt,
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to load store catalog.' });
      }
    }
  });

  // ===================== ADMIN OVERVIEW & ORDERS =====================

  app.get('/api/admin/overview', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
    try {
      const store = readStore();
      const catalog = readCatalogStore();
      const customers = store.users
        .filter((u) => u.role === 'customer')
        .map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          city: u.deliveryAddress?.city || '',
          createdAt: u.createdAt,
          orderCount: store.orders.filter((o) => o.userId === u.id).length,
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const userById = new Map(store.users.map((u) => [u.id, u]));
      const orders = [...store.orders]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((o) => {
          const owner = userById.get(o.userId);
          return {
            ...o,
            customerName: o.customerName || owner?.fullName || 'Customer',
            customerEmail: o.customerEmail || owner?.email || '',
          };
        });

      const totalRevenue = orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

      const activeList = catalog.products.filter((p) => p.isActive !== false);
      const inStockProducts = activeList.filter((p) => p.inStock && p.stockCount > 0).length;
      const lowStockProducts = activeList.filter(
        (p) => p.inStock && p.stockCount > 0 && p.stockCount <= (p.lowStockThreshold ?? 5)
      ).length;
      const outOfStockProducts = activeList.filter((p) => !p.inStock || p.stockCount <= 0).length;

      res.json({
        stats: {
          totalProducts: catalog.products.length,
          activeProducts: activeList.length,
          inactiveProducts: catalog.products.length - activeList.length,
          inStockProducts,
          lowStockProducts,
          outOfStockProducts,
          totalCustomers: customers.length,
          totalOrders: orders.length,
          totalRevenue,
        },
        customers,
        orders,
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to load admin overview.' });
      }
    }
  });

  app.patch('/api/admin/orders/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const orderId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const body = req.body as Record<string, unknown>;
    const status = typeof body.status === 'string' ? body.status.trim() : '';

    if (!ALLOWED_ORDER_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid order status specified.' });
      return;
    }

    try {
      const store = readStore();
      const idx = store.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      store.orders[idx] = {
        ...store.orders[idx],
        status,
      };
      writeStore(store);

      res.json({ order: store.orders[idx] });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to update order status.' });
      }
    }
  });

  // ===================== ADMIN PRODUCT, CATEGORY & IMAGE MANAGEMENT =====================

  function inferCollectionFromProductInput(
    category: string,
    labels: {
      isBestSeller: boolean;
      isTrending: boolean;
      isNew: boolean;
      isFeatured: boolean;
      isSpecialOffer: boolean;
    },
    existingCollection?: string
  ): string {
    if (labels.isSpecialOffer) return 'special-offers';
    if (labels.isBestSeller && !existingCollection) return 'best-sellers';
    if (labels.isNew && !existingCollection) return 'new-arrivals';
    if (labels.isTrending && !existingCollection) return 'trending';
    if (existingCollection) return existingCollection;

    const map: Record<string, string> = {
      Skincare: 'skincare-featured',
      Makeup: 'makeup-featured',
      Haircare: 'haircare-featured',
      Fragrances: 'fragrance-featured',
      'Nail Care': 'nailcare-featured',
      'Beauty Tools & Accessories': 'tools-featured',
      'Beauty Parlour & Salon': 'beauty-parlour-featured',
      'Body Care': 'recommended',
    };
    return map[category] || 'new-arrivals';
  }

  function ensureCategoryAndSubcategory(
    categories: ManagedCategory[],
    categoryName: string,
    subCategoryName: string,
    fallbackImg: string
  ): ManagedCategory[] {
    const cleanCat = categoryName.trim();
    const cleanSub = subCategoryName.trim();
    const now = new Date().toISOString();
    const idx = categories.findIndex((c) => c.name.toLowerCase() === cleanCat.toLowerCase());
    if (idx === -1) {
      return [
        ...categories,
        {
          id: `cat-${Date.now().toString(36)}`,
          name: cleanCat,
          subtitle: 'Curated Beauty Essentials',
          description: `${cleanCat} essentials and salon products.`,
          img: fallbackImg,
          subcategories: cleanSub ? [cleanSub] : [],
          createdAt: now,
          updatedAt: now,
        },
      ];
    }
    const existing = categories[idx];
    if (cleanSub && !existing.subcategories.some((s) => s.toLowerCase() === cleanSub.toLowerCase())) {
      const updated = [...categories];
      updated[idx] = {
        ...existing,
        subcategories: [...existing.subcategories, cleanSub],
        updatedAt: now,
      };
      return updated;
    }
    return categories;
  }

  app.post('/api/admin/uploads/image', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName : undefined;

    if (!dataUrl) {
      res.status(400).json({ error: 'No image data provided.' });
      return;
    }

    try {
      const saved = saveUploadedImage({ fileName, dataUrl });
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to upload image.',
      });
    }
  });

  app.get('/api/admin/catalog', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
    try {
      const catalog = readCatalogStore();
      const categoriesWithCounts = catalog.categories.map((cat) => ({
        ...cat,
        productCount: catalog.products.filter(
          (p) => p.category.toLowerCase() === cat.name.toLowerCase()
        ).length,
      }));
      res.json({
        products: catalog.products,
        categories: categoriesWithCounts,
        inventoryHistory: catalog.inventoryHistory,
        updatedAt: catalog.updatedAt,
      });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to load admin catalog.' });
      }
    }
  });

  app.post('/api/admin/products', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const admin = req.authUser!;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const brand = typeof body.brand === 'string' && body.brand.trim() ? body.brand.trim() : 'GLOW AND GLAM';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const subCategory =
      typeof body.subCategory === 'string' && body.subCategory.trim()
        ? body.subCategory.trim()
        : 'Essentials';
    const desc = typeof body.desc === 'string' ? body.desc.trim() : '';
    const shortDesc = typeof body.shortDesc === 'string' ? body.shortDesc.trim() : '';
    const volume =
      typeof body.volume === 'string' && body.volume.trim() ? body.volume.trim() : 'Standard Size';
    const ingredients =
      typeof body.ingredients === 'string' && body.ingredients.trim()
        ? body.ingredients.trim()
        : 'Botanical Beauty Complex';
    const howToUse =
      typeof body.howToUse === 'string' && body.howToUse.trim()
        ? body.howToUse.trim()
        : 'Apply evenly as directed for best results.';

    if (name.length < 2) {
      res.status(400).json({ error: 'Product name must be at least 2 characters.' });
      return;
    }
    if (!category) {
      res.status(400).json({ error: 'Please select or enter a product category.' });
      return;
    }

    const regularPriceNum = Number(body.regularPrice ?? body.price);
    if (!Number.isFinite(regularPriceNum) || regularPriceNum <= 0) {
      res.status(400).json({ error: 'Regular price (PKR) must be greater than 0.' });
      return;
    }
    const regularPrice = Math.round(regularPriceNum);

    const rawDiscount =
      body.discountPrice === '' || body.discountPrice === null || body.discountPrice === undefined
        ? null
        : Number(body.discountPrice);
    if (rawDiscount !== null && (!Number.isFinite(rawDiscount) || rawDiscount < 0)) {
      res.status(400).json({ error: 'Discount price must be a valid positive PKR amount.' });
      return;
    }

    const hasDiscount = rawDiscount !== null && rawDiscount > 0 && rawDiscount < regularPrice;
    const price = hasDiscount ? Math.round(rawDiscount!) : regularPrice;
    const oldPrice = hasDiscount ? regularPrice : null;
    const discountPercent = hasDiscount
      ? Math.max(1, Math.round(((regularPrice - price) / regularPrice) * 100))
      : null;

    const rawGallery = Array.isArray(body.gallery)
      ? body.gallery
          .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
          .map((g) => g.trim())
          .slice(0, 8)
      : [];
    const mainImgInput = typeof body.img === 'string' ? body.img.trim() : '';
    const mainImg = mainImgInput || rawGallery[0] || '';
    if (!mainImg) {
      res.status(400).json({ error: 'Please upload or provide a main product image.' });
      return;
    }
    const gallery = [mainImg, ...rawGallery.filter((g) => g !== mainImg)];

    const stockCountNum = Number(body.stockCount ?? 15);
    const stockCount = Number.isFinite(stockCountNum) ? Math.max(0, Math.floor(stockCountNum)) : 15;
    const lowStockNum = Number(body.lowStockThreshold ?? 5);
    const lowStockThreshold = Number.isFinite(lowStockNum) ? Math.max(0, Math.floor(lowStockNum)) : 5;
    const isActive = body.isActive !== false;
    const inStock = stockCount > 0 && body.inStock !== false;

    const isBestSeller = Boolean(body.isBestSeller);
    const isTrending = Boolean(body.isTrending);
    const isNew = Boolean(body.isNew);
    const isFeatured = Boolean(body.isFeatured);
    const isSpecialOffer = Boolean(body.isSpecialOffer) || Boolean(discountPercent);

    const ratingRaw = Number(body.rating ?? 0);
    const rating =
      Number.isFinite(ratingRaw) && ratingRaw >= 0 && ratingRaw <= 5
        ? Math.round(ratingRaw * 10) / 10
        : 0;
    const reviewsRaw = Number(body.reviews ?? 0);
    const reviews =
      Number.isFinite(reviewsRaw) && reviewsRaw >= 0 ? Math.floor(reviewsRaw) : 0;

    const badgeInput = typeof body.badge === 'string' ? body.badge.trim() : '';
    const autoBadge =
      badgeInput ||
      (discountPercent
        ? `${discountPercent}% Off`
        : isBestSeller
          ? 'Best Seller'
          : isNew
            ? 'New Arrival'
            : isTrending
              ? 'Trending'
              : isSpecialOffer
                ? 'Special Offer'
                : 'GLOW & GLAM');

    try {
      const catalog = readCatalogStore();
      let productId = typeof body.id === 'string' ? body.id.trim() : '';
      if (!productId) {
        productId = generateNextProductId(catalog.products);
      } else {
        if (!/^[a-zA-Z0-9_-]{2,40}$/.test(productId)) {
          res.status(400).json({
            error: 'Product SKU / ID may only contain letters, numbers, hyphens, and underscores.',
          });
          return;
        }
        if (catalog.products.some((p) => p.id.toLowerCase() === productId.toLowerCase())) {
          res.status(409).json({
            error: `A product with SKU / ID "${productId}" already exists.`,
          });
          return;
        }
      }

      const now = new Date().toISOString();
      const newProduct: ManagedProduct = {
        id: productId,
        name,
        brand,
        category,
        subCategory,
        volume,
        price,
        oldPrice,
        discountPercent,
        rating,
        reviews,
        inStock,
        stockCount,
        lowStockThreshold,
        isBestSeller,
        isTrending,
        isNew,
        isFeatured,
        isSpecialOffer,
        isActive,
        badge: autoBadge,
        collection: inferCollectionFromProductInput(
          category,
          { isBestSeller, isTrending, isNew, isFeatured, isSpecialOffer },
          typeof body.collection === 'string' ? body.collection.trim() : undefined
        ),
        popularity: isBestSeller ? 92 : isTrending ? 88 : 80,
        desc: desc || shortDesc || `${name} — botanical beauty essential crafted for daily radiance.`,
        shortDesc: shortDesc || (desc.length > 110 ? `${desc.slice(0, 107)}...` : desc),
        ingredients,
        howToUse,
        img: mainImg,
        gallery,
        imageStyle: { objectPosition: 'center', filter: 'none' },
        createdAt: now,
        updatedAt: now,
      };

      catalog.products.unshift(newProduct);
      catalog.categories = ensureCategoryAndSubcategory(
        catalog.categories,
        category,
        subCategory,
        mainImg
      );

      const logEntry: InventoryLogEntry = {
        id: `inv_${crypto.randomUUID().slice(0, 10)}`,
        productId: newProduct.id,
        productName: newProduct.name,
        previousStock: 0,
        newStock: stockCount,
        delta: stockCount,
        reason: 'Product created',
        adminEmail: admin.email,
        createdAt: now,
      };
      catalog.inventoryHistory.unshift(logEntry);

      writeCatalogStore(catalog);
      res.status(201).json({ product: newProduct });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to create product.' });
      }
    }
  });

  app.put('/api/admin/products/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const admin = req.authUser!;
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    try {
      const catalog = readCatalogStore();
      const idx = catalog.products.findIndex((p) => p.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const existing = catalog.products[idx];
      const name = typeof body.name === 'string' ? body.name.trim() : existing.name;
      if (name.length < 2) {
        res.status(400).json({ error: 'Product name must be at least 2 characters.' });
        return;
      }

      const brand =
        typeof body.brand === 'string' && body.brand.trim() ? body.brand.trim() : existing.brand;
      const category =
        typeof body.category === 'string' && body.category.trim()
          ? body.category.trim()
          : existing.category;
      const subCategory =
        typeof body.subCategory === 'string' && body.subCategory.trim()
          ? body.subCategory.trim()
          : existing.subCategory;
      const volume =
        typeof body.volume === 'string' && body.volume.trim() ? body.volume.trim() : existing.volume;
      const desc = typeof body.desc === 'string' ? body.desc.trim() : existing.desc;
      const shortDesc =
        typeof body.shortDesc === 'string'
          ? body.shortDesc.trim()
          : existing.shortDesc || (desc.length > 110 ? `${desc.slice(0, 107)}...` : desc);
      const ingredients =
        typeof body.ingredients === 'string' ? body.ingredients.trim() : existing.ingredients;
      const howToUse = typeof body.howToUse === 'string' ? body.howToUse.trim() : existing.howToUse;

      const regularPriceRaw =
        body.regularPrice !== undefined
          ? Number(body.regularPrice)
          : body.price !== undefined
            ? Number(body.price)
            : existing.oldPrice ?? existing.price;

      if (!Number.isFinite(regularPriceRaw) || regularPriceRaw <= 0) {
        res.status(400).json({ error: 'Regular price (PKR) must be greater than 0.' });
        return;
      }
      const regularPrice = Math.round(regularPriceRaw);

      let price = regularPrice;
      let oldPrice: number | null = null;
      let discountPercent: number | null = null;

      if (body.discountPrice !== undefined) {
        if (
          body.discountPrice !== null &&
          body.discountPrice !== '' &&
          Number(body.discountPrice) > 0 &&
          Number(body.discountPrice) < regularPrice
        ) {
          price = Math.round(Number(body.discountPrice));
          oldPrice = regularPrice;
          discountPercent = Math.max(1, Math.round(((regularPrice - price) / regularPrice) * 100));
        }
      } else if (body.regularPrice === undefined && body.price !== undefined) {
        price = Math.round(Number(body.price));
        oldPrice = existing.oldPrice && existing.oldPrice > price ? existing.oldPrice : null;
        discountPercent = oldPrice
          ? Math.max(1, Math.round(((oldPrice - price) / oldPrice) * 100))
          : null;
      } else if (
        existing.oldPrice &&
        existing.price < existing.oldPrice &&
        regularPrice === existing.oldPrice
      ) {
        price = existing.price;
        oldPrice = existing.oldPrice;
        discountPercent = existing.discountPercent;
      }

      const incomingGallery = Array.isArray(body.gallery)
        ? body.gallery
            .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
            .map((g) => g.trim())
            .slice(0, 8)
        : null;
      const incomingImg = typeof body.img === 'string' && body.img.trim() ? body.img.trim() : '';

      const nextImg = incomingImg || (incomingGallery ? incomingGallery[0] : '') || existing.img;
      let nextGallery = incomingGallery ?? existing.gallery ?? [existing.img];
      if (!nextGallery.includes(nextImg)) {
        nextGallery = [nextImg, ...nextGallery];
      } else {
        nextGallery = [nextImg, ...nextGallery.filter((g) => g !== nextImg)];
      }

      const prevStock = existing.stockCount ?? 0;
      const nextStock =
        body.stockCount !== undefined && Number.isFinite(Number(body.stockCount))
          ? Math.max(0, Math.floor(Number(body.stockCount)))
          : prevStock;
      const lowStockThreshold =
        body.lowStockThreshold !== undefined && Number.isFinite(Number(body.lowStockThreshold))
          ? Math.max(0, Math.floor(Number(body.lowStockThreshold)))
          : (existing.lowStockThreshold ?? 5);

      const isActive = body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive !== false;
      const inStock =
        nextStock <= 0
          ? false
          : body.inStock !== undefined
            ? Boolean(body.inStock)
            : nextStock > 0;

      const isBestSeller =
        body.isBestSeller !== undefined ? Boolean(body.isBestSeller) : existing.isBestSeller;
      const isTrending =
        body.isTrending !== undefined ? Boolean(body.isTrending) : existing.isTrending;
      const isNew = body.isNew !== undefined ? Boolean(body.isNew) : existing.isNew;
      const isFeatured =
        body.isFeatured !== undefined ? Boolean(body.isFeatured) : Boolean(existing.isFeatured);
      const isSpecialOffer =
        body.isSpecialOffer !== undefined
          ? Boolean(body.isSpecialOffer)
          : Boolean(existing.isSpecialOffer || discountPercent);

      const rating =
        body.rating !== undefined && Number.isFinite(Number(body.rating))
          ? Math.min(5, Math.max(0, Math.round(Number(body.rating) * 10) / 10))
          : existing.rating;
      const reviews =
        body.reviews !== undefined && Number.isFinite(Number(body.reviews))
          ? Math.max(0, Math.floor(Number(body.reviews)))
          : existing.reviews;

      const badge =
        typeof body.badge === 'string' && body.badge.trim() ? body.badge.trim() : existing.badge;

      const now = new Date().toISOString();
      const updatedProduct: ManagedProduct = {
        ...existing,
        id: existing.id,
        name,
        brand,
        category,
        subCategory,
        volume,
        price,
        oldPrice,
        discountPercent,
        rating,
        reviews,
        inStock,
        stockCount: nextStock,
        lowStockThreshold,
        isBestSeller,
        isTrending,
        isNew,
        isFeatured,
        isSpecialOffer,
        isActive,
        badge,
        collection:
          typeof body.collection === 'string' && body.collection.trim()
            ? body.collection.trim()
            : existing.collection,
        desc,
        shortDesc,
        ingredients,
        howToUse,
        img: nextImg,
        gallery: nextGallery,
        updatedAt: now,
      };

      catalog.products[idx] = updatedProduct;
      catalog.categories = ensureCategoryAndSubcategory(
        catalog.categories,
        category,
        subCategory,
        nextImg
      );

      if (nextStock !== prevStock) {
        catalog.inventoryHistory.unshift({
          id: `inv_${crypto.randomUUID().slice(0, 10)}`,
          productId: updatedProduct.id,
          productName: updatedProduct.name,
          previousStock: prevStock,
          newStock: nextStock,
          delta: nextStock - prevStock,
          reason: 'Updated via product editor',
          adminEmail: admin.email,
          createdAt: now,
        });
      }

      writeCatalogStore(catalog);
      res.json({ product: updatedProduct });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to update product.' });
      }
    }
  });

  app.patch(
    '/api/admin/products/:id/stock',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const admin = req.authUser!;
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;

      try {
        const catalog = readCatalogStore();
        const idx = catalog.products.findIndex((p) => p.id === targetId);
        if (idx === -1) {
          res.status(404).json({ error: 'Product not found.' });
          return;
        }

        const existing = catalog.products[idx];
        const prevStock = existing.stockCount ?? 0;

        let nextStock = prevStock;
        if (typeof body.delta === 'number' && Number.isFinite(body.delta)) {
          nextStock = Math.max(0, Math.floor(prevStock + body.delta));
        } else if (typeof body.stockCount === 'number' && Number.isFinite(body.stockCount)) {
          nextStock = Math.max(0, Math.floor(body.stockCount));
        }

        const lowStockThreshold =
          typeof body.lowStockThreshold === 'number' && Number.isFinite(body.lowStockThreshold)
            ? Math.max(0, Math.floor(body.lowStockThreshold))
            : (existing.lowStockThreshold ?? 5);

        const isActive =
          body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive !== false;
        const inStock =
          nextStock <= 0
            ? false
            : body.inStock !== undefined
              ? Boolean(body.inStock)
              : nextStock > 0;

        const now = new Date().toISOString();
        const updated: ManagedProduct = {
          ...existing,
          stockCount: nextStock,
          lowStockThreshold,
          inStock,
          isActive,
          updatedAt: now,
        };
        catalog.products[idx] = updated;

        const reason =
          typeof body.reason === 'string' && body.reason.trim()
            ? body.reason.trim()
            : nextStock === 0 && !inStock
              ? 'Marked out of stock'
              : body.isActive === false
                ? 'Product deactivated'
                : 'Stock adjusted';

        const logEntry: InventoryLogEntry = {
          id: `inv_${crypto.randomUUID().slice(0, 10)}`,
          productId: updated.id,
          productName: updated.name,
          previousStock: prevStock,
          newStock: nextStock,
          delta: nextStock - prevStock,
          reason,
          adminEmail: admin.email,
          createdAt: now,
        };
        catalog.inventoryHistory.unshift(logEntry);

        writeCatalogStore(catalog);
        res.json({ product: updated, logEntry });
      } catch (err) {
        if (!handleDbErrorResponse(res, err)) {
          res.status(500).json({ error: 'Unable to update stock levels.' });
        }
      }
    }
  );

  app.delete('/api/admin/products/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const admin = req.authUser!;
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';

    try {
      const store = readStore();
      const catalog = readCatalogStore();
      const idx = catalog.products.findIndex((p) => p.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const target = catalog.products[idx];
      const referencedInOrders = store.orders.some(
        (order) => Array.isArray(order.items) && order.items.some((item) => item.id === targetId)
      );
      const now = new Date().toISOString();

      let mode: 'archived' | 'removed' = 'removed';
      if (referencedInOrders) {
        mode = 'archived';
        catalog.products[idx] = {
          ...target,
          isActive: false,
          inStock: false,
          updatedAt: now,
        };
      } else {
        catalog.products.splice(idx, 1);
      }

      catalog.inventoryHistory.unshift({
        id: `inv_${crypto.randomUUID().slice(0, 10)}`,
        productId: target.id,
        productName: target.name,
        previousStock: target.stockCount ?? 0,
        newStock: mode === 'archived' ? (target.stockCount ?? 0) : 0,
        delta: mode === 'archived' ? 0 : -(target.stockCount ?? 0),
        reason:
          mode === 'archived'
            ? 'Deactivated from storefront (preserved for order history)'
            : 'Product deleted from catalog',
        adminEmail: admin.email,
        createdAt: now,
      });

      writeCatalogStore(catalog);
      res.json({ ok: true, deletedId: targetId, mode });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to delete product.' });
      }
    }
  });

  app.post('/api/admin/products/bulk', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const admin = req.authUser!;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const idsRaw = Array.isArray(body.ids) ? body.ids : [];
    const ids = Array.from(
      new Set(idsRaw.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    );

    if (ids.length === 0) {
      res.status(400).json({ error: 'Please select at least one product.' });
      return;
    }
    if (!['activate', 'deactivate', 'delete', 'updateCategory'].includes(action)) {
      res.status(400).json({ error: 'Unsupported bulk action requested.' });
      return;
    }

    try {
      const store = readStore();
      const catalog = readCatalogStore();
      const idSet = new Set(ids);
      const now = new Date().toISOString();
      let affected = 0;

      if (action === 'updateCategory') {
        const nextCategory = typeof body.category === 'string' ? body.category.trim() : '';
        const nextSub = typeof body.subCategory === 'string' ? body.subCategory.trim() : '';
        if (!nextCategory) {
          res.status(400).json({ error: 'Please specify a target category.' });
          return;
        }
        catalog.products = catalog.products.map((p) => {
          if (!idSet.has(p.id)) return p;
          affected += 1;
          return {
            ...p,
            category: nextCategory,
            subCategory: nextSub || p.subCategory,
            updatedAt: now,
          };
        });
        catalog.categories = ensureCategoryAndSubcategory(
          catalog.categories,
          nextCategory,
          nextSub,
          catalog.products.find((p) => idSet.has(p.id))?.img || ''
        );
      } else if (action === 'activate' || action === 'deactivate') {
        const nextActive = action === 'activate';
        catalog.products = catalog.products.map((p) => {
          if (!idSet.has(p.id)) return p;
          affected += 1;
          return {
            ...p,
            isActive: nextActive,
            updatedAt: now,
          };
        });
      } else if (action === 'delete') {
        const referencedIds = new Set<string>();
        for (const ord of store.orders) {
          for (const item of ord.items || []) {
            referencedIds.add(item.id);
          }
        }
        const remaining: ManagedProduct[] = [];
        for (const p of catalog.products) {
          if (!idSet.has(p.id)) {
            remaining.push(p);
            continue;
          }
          affected += 1;
          if (referencedIds.has(p.id)) {
            remaining.push({ ...p, isActive: false, inStock: false, updatedAt: now });
          }
        }
        catalog.products = remaining;
      }

      catalog.inventoryHistory.unshift({
        id: `inv_${crypto.randomUUID().slice(0, 10)}`,
        productId: ids.slice(0, 3).join(', '),
        productName: `Bulk ${action} (${affected} items)`,
        previousStock: affected,
        newStock: affected,
        delta: 0,
        reason: `Bulk action: ${action}`,
        adminEmail: admin.email,
        createdAt: now,
      });

      writeCatalogStore(catalog);
      res.json({ ok: true, affected });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to apply bulk product update.' });
      }
    }
  });

  app.post('/api/admin/categories', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const subtitle =
      typeof body.subtitle === 'string' && body.subtitle.trim()
        ? body.subtitle.trim()
        : 'Curated Beauty Essentials';
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim()
        : subtitle;
    const img = typeof body.img === 'string' ? body.img.trim() : '';
    const subcategories = Array.isArray(body.subcategories)
      ? Array.from(
          new Set(
            body.subcategories
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .map((s) => s.trim())
          )
        )
      : [];

    if (name.length < 2) {
      res.status(400).json({ error: 'Category name must be at least 2 characters.' });
      return;
    }

    try {
      const catalog = readCatalogStore();
      if (catalog.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        res.status(409).json({ error: `Category "${name}" already exists.` });
        return;
      }

      const now = new Date().toISOString();
      const created: ManagedCategory = {
        id: `cat-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        name,
        subtitle,
        description,
        img: img || catalog.categories[0]?.img || '',
        subcategories,
        createdAt: now,
        updatedAt: now,
      };
      catalog.categories.push(created);
      writeCatalogStore(catalog);
      res.status(201).json({ category: { ...created, productCount: 0 } });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to create category.' });
      }
    }
  });

  app.put('/api/admin/categories/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    try {
      const catalog = readCatalogStore();
      const idx = catalog.categories.findIndex((c) => c.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }

      const existing = catalog.categories[idx];
      const nextName =
        typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name;
      if (nextName.length < 2) {
        res.status(400).json({ error: 'Category name must be at least 2 characters.' });
        return;
      }
      if (
        catalog.categories.some(
          (c, i) => i !== idx && c.name.toLowerCase() === nextName.toLowerCase()
        )
      ) {
        res.status(409).json({ error: `Another category named "${nextName}" already exists.` });
        return;
      }

      const nextSubtitle =
        typeof body.subtitle === 'string' ? body.subtitle.trim() : existing.subtitle;
      const nextDescription =
        typeof body.description === 'string' ? body.description.trim() : existing.description;
      const nextImg =
        typeof body.img === 'string' && body.img.trim() ? body.img.trim() : existing.img;
      const nextSubcategories = Array.isArray(body.subcategories)
        ? Array.from(
            new Set(
              body.subcategories
                .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                .map((s) => s.trim())
            )
          )
        : existing.subcategories;

      const now = new Date().toISOString();
      const updatedCat: ManagedCategory = {
        ...existing,
        name: nextName,
        subtitle: nextSubtitle || 'Curated Beauty Essentials',
        description: nextDescription || nextSubtitle || existing.description,
        img: nextImg,
        subcategories: nextSubcategories,
        updatedAt: now,
      };
      catalog.categories[idx] = updatedCat;

      // Propagate category rename across all matching products
      if (nextName !== existing.name) {
        catalog.products = catalog.products.map((p) =>
          p.category.toLowerCase() === existing.name.toLowerCase()
            ? { ...p, category: nextName, updatedAt: now }
            : p
        );
      }

      writeCatalogStore(catalog);
      const productCount = catalog.products.filter(
        (p) => p.category.toLowerCase() === updatedCat.name.toLowerCase()
      ).length;
      res.json({ category: { ...updatedCat, productCount } });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to update category.' });
      }
    }
  });

  app.delete('/api/admin/categories/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const reassignToCategory =
      typeof body.reassignToCategory === 'string' ? body.reassignToCategory.trim() : '';

    try {
      const catalog = readCatalogStore();
      if (catalog.categories.length <= 1) {
        res.status(400).json({ error: 'At least one category must remain in the store.' });
        return;
      }

      const idx = catalog.categories.findIndex((c) => c.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }

      const targetCat = catalog.categories[idx];
      const matchingProducts = catalog.products.filter(
        (p) => p.category.toLowerCase() === targetCat.name.toLowerCase()
      );

      if (matchingProducts.length > 0) {
        if (!reassignToCategory) {
          res.status(400).json({
            error: `Category "${targetCat.name}" has ${matchingProducts.length} product(s). Please select a destination category to reassign them before deleting.`,
          });
          return;
        }
        const dest = catalog.categories.find(
          (c) => c.id !== targetId && c.name.toLowerCase() === reassignToCategory.toLowerCase()
        );
        if (!dest) {
          res.status(400).json({ error: 'Valid destination category not found.' });
          return;
        }
        const now = new Date().toISOString();
        catalog.products = catalog.products.map((p) =>
          p.category.toLowerCase() === targetCat.name.toLowerCase()
            ? { ...p, category: dest.name, updatedAt: now }
            : p
        );
      }

      catalog.categories.splice(idx, 1);
      writeCatalogStore(catalog);
      res.json({ ok: true, deletedId: targetId });
    } catch (err) {
      if (!handleDbErrorResponse(res, err)) {
        res.status(500).json({ error: 'Unable to delete category.' });
      }
    }
  });

  // ===================== AI PERSONAL SHOPPING CONSULTANT =====================

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'Please enter a message for the shopping assistant.' });
      return;
    }
    if (message.length > 1500) {
      res.status(400).json({ error: 'Please keep your message under 1,500 characters.' });
      return;
    }

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history: ClientChatMessage[] = rawHistory
      .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
      .slice(-10)
      .map((m) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        text: typeof m.text === 'string' ? m.text.slice(0, 1200) : '',
        recommendedIds: Array.isArray(m.recommendedIds)
          ? m.recommendedIds.filter((id): id is string => typeof id === 'string').slice(0, 6)
          : undefined,
      }))
      .filter((m) => m.text.trim().length > 0);

    const rawSnap =
      body.snapshot && typeof body.snapshot === 'object'
        ? (body.snapshot as Record<string, unknown>)
        : {};
    const snapshot: ClientStoreSnapshot = {
      cartItems: Array.isArray(rawSnap.cartItems)
        ? rawSnap.cartItems
            .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
            .slice(0, 30)
            .map((item) => ({
              id: typeof item.id === 'string' ? item.id : '',
              name: typeof item.name === 'string' ? item.name : '',
              price: typeof item.price === 'number' && Number.isFinite(item.price) ? item.price : 0,
              qty: typeof item.qty === 'number' && Number.isFinite(item.qty) ? item.qty : 1,
            }))
            .filter((item) => item.id.length > 0)
        : [],
      wishlistIds: Array.isArray(rawSnap.wishlistIds)
        ? rawSnap.wishlistIds.filter((id): id is string => typeof id === 'string').slice(0, 50)
        : [],
      recentlyViewedIds: Array.isArray(rawSnap.recentlyViewedIds)
        ? rawSnap.recentlyViewedIds.filter((id): id is string => typeof id === 'string').slice(0, 20)
        : [],
      currentPath: typeof rawSnap.currentPath === 'string' ? rawSnap.currentPath : '/',
      activeProductId:
        typeof rawSnap.activeProductId === 'string' ? rawSnap.activeProductId : null,
    };

    try {
      const result = await handleShoppingAssistantQuery({
        message,
        history,
        snapshot,
        useCatalogFallback: Boolean(body.useCatalogFallback),
      });
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimit = /429|quota|rate limit/i.test(msg);
      const isConfigIssue = /401|403|api key|permission/i.test(msg);
      console.error('[AI Shopping Assistant error]:', msg.slice(0, 240));
      res.status(isRateLimit ? 429 : 500).json({
        error: isRateLimit
          ? 'The AI Shopping Assistant is temporarily busy. Please try again in a moment or use the Catalog Smart Finder.'
          : isConfigIssue
            ? 'The AI service could not verify credentials right now. You can retry or switch to the Catalog Smart Finder.'
            : 'Unable to reach the AI Shopping Assistant right now. You can retry or use the Catalog Smart Finder.',
        retryable: true,
        canUseCatalogFallback: true,
      });
    }
  });

  // Ensure /api/* routes always return JSON even on malformed JSON or unmatched API endpoints
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ code: 'NOT_FOUND', error: 'API endpoint not found.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? ((err as { status: number }).status)
          : 500;
      const message =
        status === 400
          ? 'Invalid request payload.'
          : 'Authentication or server error. Please try again.';
      res.status(status).json({ code: 'SERVER_ERROR', error: message });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GLOW AND GLAM server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
