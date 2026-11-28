import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  classifyProduct,
  extractProductBrand,
  extractVolumeAndAbv,
  prepareGasTransactionPayload,
} from './src/utils/ortukillLogic';
import type { OnlineOrder, OnlineOrderStatus, Product, ShiftRecord } from './src/types';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const CONFIG_FILE = path.join(ROOT_DIR, 'gas_config.json');
const MEMORIZED_CACHE_FILE = path.join(ROOT_DIR, 'gas_memorized_cache.json');
const AUTH_HASH_FILE = path.join(ROOT_DIR, '.ortukill_staff_hash.json');
const ORDERS_FILE = path.join(ROOT_DIR, '.ortukill_online_orders.json');
const OPS_STATE_FILE = path.join(ROOT_DIR, '.ortukill_ops_state.json');
const MEDIA_CONFIG_FILE = path.join(ROOT_DIR, '.ortukill_storefront_media.json');
const UPLOADS_DIR = path.join(ROOT_DIR, 'public', 'uploads');

const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbx4NPmzfYJbGAXmgBM4KvRT4V9vN3CnWL3klU1xtYoW3pOxgVCVGVIm1YFLpSOJRTvBxw/exec';
const EXPECTED_GAS_VERSION = 'v3.5';

// Session signing key (env or ephemeral per-process CSPRNG)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface GasConfig {
  webAppUrl: string;
  primaryWebAppUrl: string;
  sheetConfig: {
    productsSheet: string;
    productRange: string;
    salesLogSheet: string;
    barangMasukSheet: string;
    productStartRow: number;
    salesLogStartRow: number;
    barangMasukStartRow: number;
  };
  lastSynced?: string;
}

interface StoredAuthHash {
  salt: string;
  hash: string;
  claimedAt: string;
  claimedBy: string;
}

interface OpsState {
  shifts: ShiftRecord[];
  monthlyTarget: { targetAmount: number; month: string; updatedAt: string };
}

interface SessionPayload {
  sub: string;
  role: 'ADMIN' | 'KASIR';
  exp: number;
  jti: string;
}

interface AuthedRequest extends Request {
  staff?: SessionPayload;
}

/* ============================================================
 * SSRF & URL VALIDATION
 * ============================================================ */
function validateGasWebAppUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL Google Apps Script tidak valid.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('URL Google Apps Script wajib menggunakan HTTPS.');
  }
  const allowedHosts = new Set(['script.google.com', 'script.googleusercontent.com']);
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
    throw new Error('Host URL harus berasal dari script.google.com.');
  }
  if (!parsed.pathname.startsWith('/macros/')) {
    throw new Error('Path URL harus mengarah ke Google Apps Script Web App (/macros/...).');
  }
  return parsed.toString();
}

/* ============================================================
 * CONFIG & PERSISTENCE HELPERS
 * ============================================================ */
function loadGasConfig(): GasConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
      const webAppUrl = parsed.webAppUrl || process.env.GAS_WEBAPP_URL || DEFAULT_GAS_URL;
      const primaryWebAppUrl = parsed.primaryWebAppUrl || webAppUrl || DEFAULT_GAS_URL;
      return {
        webAppUrl,
        primaryWebAppUrl,
        sheetConfig: {
          productsSheet: parsed.sheetConfig?.productsSheet || 'DASHBOARD_MUTASI_&_PROFIT',
          productRange: parsed.sheetConfig?.productRange || 'B70:J',
          salesLogSheet: parsed.sheetConfig?.salesLogSheet || 'LOG_PENJUALAN',
          barangMasukSheet: parsed.sheetConfig?.barangMasukSheet || 'LOG_BARANG_MASUK',
          productStartRow: Number(parsed.sheetConfig?.productStartRow) || 70,
          salesLogStartRow: Number(parsed.sheetConfig?.salesLogStartRow) || 7,
          barangMasukStartRow: Number(parsed.sheetConfig?.barangMasukStartRow) || 4,
        },
        lastSynced: parsed.lastSynced,
      };
    }
  } catch (err) {
    console.error('Error reading gas_config.json:', err);
  }
  const envUrl = process.env.GAS_WEBAPP_URL || DEFAULT_GAS_URL;
  return {
    webAppUrl: envUrl,
    primaryWebAppUrl: envUrl,
    sheetConfig: {
      productsSheet: 'DASHBOARD_MUTASI_&_PROFIT',
      productRange: 'B70:J',
      salesLogSheet: 'LOG_PENJUALAN',
      barangMasukSheet: 'LOG_BARANG_MASUK',
      productStartRow: 70,
      salesLogStartRow: 7,
      barangMasukStartRow: 4,
    },
  };
}

function saveGasConfig(config: GasConfig): void {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

function loadMemorizedCache(): any | null {
  try {
    if (fs.existsSync(MEMORIZED_CACHE_FILE)) {
      return JSON.parse(fs.readFileSync(MEMORIZED_CACHE_FILE, 'utf-8'));
    }
  } catch (err) {
    console.warn('Could not read memorized cache:', err);
  }
  return null;
}

function saveMemorizedCache(data: any): void {
  try {
    fs.writeFileSync(MEMORIZED_CACHE_FILE, JSON.stringify(data), 'utf-8');
  } catch (err) {
    console.error('Error saving memorized cache:', err);
  }
}

function loadOnlineOrders(): OnlineOrder[] {
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback empty
  }
  return [];
}

function saveOnlineOrders(orders: OnlineOrder[]): void {
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders.slice(0, 200), null, 2), 'utf-8');
}

function loadOpsState(): OpsState {
  const currentMonth = new Date().toISOString().slice(0, 7);
  try {
    if (fs.existsSync(OPS_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OPS_STATE_FILE, 'utf-8'));
      return {
        shifts: Array.isArray(parsed.shifts) ? parsed.shifts : [],
        monthlyTarget: parsed.monthlyTarget || {
          targetAmount: 35000000,
          month: currentMonth,
          updatedAt: new Date().toISOString(),
        },
      };
    }
  } catch {
    // ignore
  }
  return {
    shifts: [],
    monthlyTarget: {
      targetAmount: 35000000,
      month: currentMonth,
      updatedAt: new Date().toISOString(),
    },
  };
}

function saveOpsState(state: OpsState): void {
  fs.writeFileSync(OPS_STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

interface StoredPromoSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: 'katalog' | 'zona-antar' | 'whatsapp';
  imageUrl?: string;
  accent?: 'crimson' | 'gold' | 'emerald' | 'obsidian';
  isActive: boolean;
}

interface StoredMediaConfig {
  headerLogo?: string;
  heroLogo?: string;
  menuBg?: string;
  categoryImages: Record<string, string>;
  productImages: Record<string, string>;
  promoSlides: StoredPromoSlide[];
  updatedAt?: string;
}

const DEFAULT_PROMO_SLIDES: StoredPromoSlide[] = [
  {
    id: 'promo-free-ongkir',
    badge: 'PROMO 24 JAM',
    title: 'Gratis Ongkir Radius 10 KM Kediri',
    subtitle: 'Pesan dari mana saja di Kota & Kabupaten Kediri langsung dari base ATLAS AMER KEDIRI.',
    ctaLabel: 'Cek Zona Antar',
    ctaTarget: 'zona-antar',
    accent: 'crimson',
    isActive: true,
  },
  {
    id: 'promo-harga-merah',
    badge: 'HARGA SPESIAL',
    title: 'Harga Merah Otomatis di Katalog',
    subtitle: 'Semua koleksi Anggur, Vodka, Bir, Arak & Whisky langsung tampil dengan harga spesial terbaik.',
    ctaLabel: 'Lihat Katalog',
    ctaTarget: 'katalog',
    accent: 'gold',
    isActive: true,
  },
  {
    id: 'promo-fast-wa',
    badge: 'FAST RESPONSE',
    title: 'Stok Real-Time · Order Cepat via WA',
    subtitle: 'Pilih minuman favoritmu, hitung ongkir otomatis, dan langsung konfirmasi ke CS 087779779796.',
    ctaLabel: 'Chat WhatsApp CS',
    ctaTarget: 'whatsapp',
    accent: 'obsidian',
    isActive: true,
  },
];

function sanitizeMediaUrl(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/uploads/') && !val.includes('..')) return val;
  if (val.startsWith('/src/assets/') && !val.includes('..')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return '';
}

function loadMediaConfig(): StoredMediaConfig {
  try {
    if (fs.existsSync(MEDIA_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MEDIA_CONFIG_FILE, 'utf-8'));
      return {
        headerLogo: sanitizeMediaUrl(parsed.headerLogo),
        heroLogo: sanitizeMediaUrl(parsed.heroLogo),
        menuBg: sanitizeMediaUrl(parsed.menuBg),
        categoryImages:
          parsed.categoryImages && typeof parsed.categoryImages === 'object'
            ? parsed.categoryImages
            : {},
        productImages:
          parsed.productImages && typeof parsed.productImages === 'object'
            ? parsed.productImages
            : {},
        promoSlides:
          Array.isArray(parsed.promoSlides) && parsed.promoSlides.length > 0
            ? parsed.promoSlides
            : DEFAULT_PROMO_SLIDES,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch (err) {
    console.warn('Could not read storefront media config:', err);
  }
  return {
    headerLogo: '',
    heroLogo: '',
    menuBg: '',
    categoryImages: {},
    productImages: {},
    promoSlides: DEFAULT_PROMO_SLIDES,
  };
}

function saveMediaConfig(config: StoredMediaConfig): void {
  fs.writeFileSync(MEDIA_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

/* ============================================================
 * AUTHENTICATION (SCRYPT + HMAC BEARER TOKEN)
 * ============================================================ */
function loadStoredAuthHash(): StoredAuthHash | null {
  try {
    if (fs.existsSync(AUTH_HASH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_HASH_FILE, 'utf-8'));
      if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function hashPasscode(passcode: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

function verifyConstantTimeString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isPasscodeConfigured(): { configured: boolean; source: 'env' | 'claimed' | 'none' } {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return { configured: true, source: 'env' };
  }
  if (loadStoredAuthHash()) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'none' };
}

function verifyStaffPasscode(passcode: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return verifyConstantTimeString(passcode, envPass);
  }
  const stored = loadStoredAuthHash();
  if (!stored) return false;
  const { hash } = hashPasscode(passcode, stored.salt);
  return verifyConstantTimeString(hash, stored.hash);
}

const revokedTokens = new Set<string>();

function signSessionToken(operatorName: string, role: 'ADMIN' | 'KASIR'): { token: string; expiresAt: string } {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload: SessionPayload = {
    sub: operatorName,
    role,
    exp,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

function verifySessionToken(token: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!verifyConstantTimeString(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (revokedTokens.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function requireStaffAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ success: false, message: 'Sesi staf tidak valid atau berakhir. Silakan login kembali.' });
    return;
  }
  req.staff = session;
  next();
}

/* ============================================================
 * GOOGLE APPS SCRIPT CLIENT + SMART CACHE
 * ============================================================ */
async function callGas(url: string, method: 'GET' | 'POST' = 'GET', payload?: unknown) {
  const safeUrl = validateGasWebAppUrl(url);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16000);
  try {
    const options: RequestInit = {
      method,
      redirect: 'follow',
      signal: controller.signal,
    };
    if (method === 'POST') {
      options.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
      options.body = JSON.stringify(payload || {});
    }
    const response = await fetch(safeUrl, options);
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Google Apps Script error [HTTP ${response.status}]: ${text.slice(0, 240)}`);
    }
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`Respon Google Apps Script bukan JSON valid: ${text.slice(0, 180)}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeProductRecord(raw: any, includeCost: boolean): Product {
  const sku = String(raw.sku || raw.id || '').trim() || `SKU-${raw.rowNumber || '0'}`;
  const name = String(raw.name || 'Produk Tanpa Nama').trim();
  const category = classifyProduct(sku, name, raw.category);
  const { volume, abv } = extractVolumeAndAbv(name);
  const price = Number(raw.price ?? raw.regularPrice ?? 0) || 0;
  const redPrice = Number(raw.redPrice ?? price) || price;
  const stock = Number(raw.stock) || 0;

  const base: Product = {
    id: String(raw.id || sku),
    sku,
    name,
    category,
    brand: extractProductBrand(name),
    volume: raw.volume || volume,
    abv: raw.abv || abv,
    stock,
    price,
    regularPrice: price,
    redPrice,
    minStockAlert: Number(raw.minStockAlert) || 5,
    rowNumber: raw.rowNumber ? Number(raw.rowNumber) : undefined,
    description: raw.description || `${name} — Produk resmi ${category} dari ORTUKILL KEDIRI`,
  };

  if (includeCost) {
    const cost = Number(raw.cost ?? raw.purchasePrice ?? 0) || 0;
    base.cost = cost;
    base.purchasePrice = cost;
    base.totalAsset = Number(raw.totalAsset) || Math.max(0, stock) * cost;
  }

  return base;
}

let inMemoryLiveCache: { fetchedAt: number; data: any } | null = null;
let backgroundRefreshInFlight: Promise<void> | null = null;
const LIVE_CACHE_TTL_MS = 120_000;

function refreshGasInBackground(): void {
  if (backgroundRefreshInFlight) return;
  const config = loadGasConfig();
  const sep = config.webAppUrl.includes('?') ? '&' : '?';
  backgroundRefreshInFlight = callGas(`${config.webAppUrl}${sep}action=getAllData`, 'GET')
    .then((liveData) => {
      if (liveData && liveData.success) {
        const nowIso = new Date().toISOString();
        config.lastSynced = nowIso;
        saveGasConfig(config);
        saveMemorizedCache(liveData);
        inMemoryLiveCache = { fetchedAt: Date.now(), data: liveData };
      }
    })
    .catch((err) => {
      console.warn('Background GAS sync skipped:', err instanceof Error ? err.message : err);
    })
    .finally(() => {
      backgroundRefreshInFlight = null;
    });
}

async function fetchDatasetWithCache(forceRefresh = false): Promise<{ data: any; source: 'live' | 'cache'; lastSynced: string | null }> {
  const config = loadGasConfig();

  // Fast path: fresh in-memory live cache
  if (!forceRefresh && inMemoryLiveCache) {
    const isStale = Date.now() - inMemoryLiveCache.fetchedAt >= LIVE_CACHE_TTL_MS;
    if (isStale) refreshGasInBackground();
    return {
      data: inMemoryLiveCache.data,
      source: 'live',
      lastSynced: config.lastSynced || new Date(inMemoryLiveCache.fetchedAt).toISOString(),
    };
  }

  // Instant Stale-While-Revalidate path: return memorized cache immediately (<10ms) and refresh live in background
  if (!forceRefresh) {
    const memorized = loadMemorizedCache();
    if (memorized && Array.isArray(memorized.products) && memorized.products.length > 0) {
      refreshGasInBackground();
      return {
        data: memorized,
        source: 'cache',
        lastSynced: config.lastSynced || memorized.timestamp || null,
      };
    }
  }

  // Blocking live fetch (explicit force refresh or no local cache available)
  try {
    const sep = config.webAppUrl.includes('?') ? '&' : '?';
    const liveData = await callGas(`${config.webAppUrl}${sep}action=getAllData`, 'GET');
    if (liveData && liveData.success) {
      const nowIso = new Date().toISOString();
      config.lastSynced = nowIso;
      saveGasConfig(config);
      saveMemorizedCache(liveData);
      inMemoryLiveCache = { fetchedAt: Date.now(), data: liveData };
      return { data: liveData, source: 'live', lastSynced: nowIso };
    }
  } catch (err) {
    console.warn('Live GAS fetch fallback to memorized cache:', err instanceof Error ? err.message : err);
  }

  const memorized = loadMemorizedCache();
  if (memorized) {
    return { data: memorized, source: 'cache', lastSynced: config.lastSynced || memorized.timestamp || null };
  }

  return {
    data: { products: [], todayTransactions: [], salesHistory: [], barangMasukList: [], pengeluaranLainList: [] },
    source: 'cache',
    lastSynced: null,
  };
}

function purgeTransactionFromCache(transactionId: string): void {
  const target = String(transactionId || '').trim();
  if (!target) return;
  const applyPurge = (dataset: any) => {
    if (!dataset) return;
    if (Array.isArray(dataset.todayTransactions)) {
      dataset.todayTransactions = dataset.todayTransactions.filter((t: any) => String(t.id) !== target);
    }
    if (Array.isArray(dataset.salesHistory)) {
      dataset.salesHistory = dataset.salesHistory.filter((t: any) => String(t.id) !== target);
    }
  };
  if (inMemoryLiveCache?.data) applyPurge(inMemoryLiveCache.data);
  const memorized = loadMemorizedCache();
  if (memorized) {
    applyPurge(memorized);
    saveMemorizedCache(memorized);
  }
}

/* ============================================================
 * EXPRESS APPLICATION
 * ============================================================ */
async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ortukill-ecosystem', timestamp: new Date().toISOString() });
  });

  /* ----------------------------------------------------------
   * PUBLIC STOREFRONT ROUTES
   * ---------------------------------------------------------- */
  app.get('/api/store/media', (_req, res) => {
    try {
      res.json({ success: true, config: loadMediaConfig() });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Gagal memuat media toko.' });
    }
  });

  app.post('/api/media/upload', requireStaffAuth, (req, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '').trim();
      const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
      if (!match) {
        res.status(400).json({
          success: false,
          message: 'Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP.',
        });
        return;
      }
      const mime = match[1].toLowerCase();
      const base64Body = match[2].replace(/\s+/g, '');
      const buffer = Buffer.from(base64Body, 'base64');
      if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({
          success: false,
          message: 'Ukuran gambar maksimal 4 MB.',
        });
        return;
      }
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const fileName = `media_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buffer);
      res.json({ success: true, url: `/uploads/${fileName}` });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Gagal mengunggah gambar.' });
    }
  });

  app.put('/api/media/config', requireStaffAuth, (req, res) => {
    try {
      const body = req.body || {};
      const current = loadMediaConfig();

      const nextCategoryImages: Record<string, string> = {};
      if (body.categoryImages && typeof body.categoryImages === 'object') {
        for (const [k, v] of Object.entries(body.categoryImages)) {
          const clean = sanitizeMediaUrl(v);
          if (clean) nextCategoryImages[String(k).toUpperCase().slice(0, 32)] = clean;
        }
      } else {
        Object.assign(nextCategoryImages, current.categoryImages);
      }

      const nextProductImages: Record<string, string> = {};
      if (body.productImages && typeof body.productImages === 'object') {
        for (const [k, v] of Object.entries(body.productImages)) {
          const clean = sanitizeMediaUrl(v);
          if (clean) nextProductImages[String(k).trim().toUpperCase().slice(0, 64)] = clean;
        }
      } else {
        Object.assign(nextProductImages, current.productImages);
      }

      const allowedTargets = new Set(['katalog', 'zona-antar', 'whatsapp']);
      const allowedAccents = new Set(['crimson', 'gold', 'emerald', 'obsidian']);
      const nextPromoSlides: StoredPromoSlide[] = Array.isArray(body.promoSlides)
        ? body.promoSlides
            .slice(0, 10)
            .map((s: any, idx: number) => ({
              id: String(s?.id || `promo-${Date.now()}-${idx}`).slice(0, 64),
              badge: String(s?.badge || 'PROMO').trim().slice(0, 32),
              title: String(s?.title || '').trim().slice(0, 90),
              subtitle: String(s?.subtitle || '').trim().slice(0, 180),
              ctaLabel: String(s?.ctaLabel || 'Lihat Promo').trim().slice(0, 36),
              ctaTarget: allowedTargets.has(s?.ctaTarget) ? s.ctaTarget : 'katalog',
              imageUrl: sanitizeMediaUrl(s?.imageUrl),
              accent: allowedAccents.has(s?.accent) ? s.accent : 'crimson',
              isActive: s?.isActive !== false,
            }))
            .filter((s: StoredPromoSlide) => s.title.length > 0)
        : current.promoSlides;

      const updated: StoredMediaConfig = {
        headerLogo:
          body.headerLogo !== undefined ? sanitizeMediaUrl(body.headerLogo) : current.headerLogo,
        heroLogo: body.heroLogo !== undefined ? sanitizeMediaUrl(body.heroLogo) : current.heroLogo,
        menuBg: body.menuBg !== undefined ? sanitizeMediaUrl(body.menuBg) : current.menuBg,
        categoryImages: nextCategoryImages,
        productImages: nextProductImages,
        promoSlides: nextPromoSlides.length > 0 ? nextPromoSlides : DEFAULT_PROMO_SLIDES,
        updatedAt: new Date().toISOString(),
      };

      saveMediaConfig(updated);
      res.json({ success: true, config: updated });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Gagal menyimpan media.' });
    }
  });

  app.get('/api/store/catalog', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const { data, source, lastSynced } = await fetchDatasetWithCache(force);
      const rawProducts = Array.isArray(data.products) ? data.products : [];
      // Public storefront strips internal cost/HPP & totalAsset
      const products: Product[] = rawProducts.map((p: any) => normalizeProductRecord(p, false));
      res.json({
        success: true,
        source,
        lastSynced,
        totalProducts: products.length,
        inStockCount: products.filter((p: Product) => p.stock > 0).length,
        products,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message || 'Gagal memuat katalog.' });
    }
  });

  // Public customer order submission (writes to server queue, NOT directly to LOG_PENJUALAN)
  app.post('/api/orders', (req, res) => {
    try {
      const body = req.body || {};
      const customerName = String(body.customerName || '').trim();
      if (!customerName || customerName.length > 120) {
        res.status(400).json({ success: false, message: 'Nama pemesan wajib diisi (maks 120 karakter).' });
        return;
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0 || rawItems.length > 50) {
        res.status(400).json({ success: false, message: 'Keranjang pesanan tidak boleh kosong.' });
        return;
      }

      const allowedPayments = new Set(['CASH', 'TRANSFER', 'QRIS', 'GOPAY']);
      const paymentMethod = allowedPayments.has(body.paymentMethod) ? body.paymentMethod : 'CASH';

      const items = rawItems.map((it: any) => {
        const qty = Math.min(999, Math.max(1, Math.round(Number(it.qty) || 1)));
        const price = Math.max(0, Math.round(Number(it.price) || 0));
        const regularPrice = Math.max(0, Math.round(Number(it.regularPrice ?? price) || 0));
        const redPrice = Math.max(0, Math.round(Number(it.redPrice ?? price) || 0));
        return {
          productId: String(it.productId || it.sku || '').slice(0, 64),
          sku: String(it.sku || it.productId || '').slice(0, 64),
          name: String(it.name || 'Item').slice(0, 140),
          category: String(it.category || 'ANGGUR').slice(0, 40),
          qty,
          price,
          regularPrice,
          redPrice,
          subtotal: price * qty,
        };
      });

      const subtotal = items.reduce((sum: number, it: { subtotal: number }) => sum + it.subtotal, 0);
      const shippingFee = Math.max(0, Math.round(Number(body.shippingFee) || 0));
      const grandTotal = subtotal + shippingFee;

      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      const orderId = `ORD-${stamp}-${randomSuffix}`;

      const order: OnlineOrder = {
        id: orderId,
        createdAt: now.toISOString(),
        customerName,
        customerPhone: String(body.customerPhone || '').trim().slice(0, 32),
        addressDetails: String(body.addressDetails || '').trim().slice(0, 300),
        location:
          body.location && Number.isFinite(Number(body.location.lat)) && Number.isFinite(Number(body.location.lng))
            ? {
                lat: Number(body.location.lat),
                lng: Number(body.location.lng),
                label: String(body.location.label || 'Titik Lokasi Kediri').slice(0, 140),
                district: body.location.district ? String(body.location.district).slice(0, 80) : undefined,
                mapsUrl: `https://maps.google.com/?q=${Number(body.location.lat)},${Number(body.location.lng)}`,
              }
            : null,
        delivery:
          body.delivery && Number.isFinite(Number(body.delivery.distanceKm))
            ? {
                distanceKm: Number(body.delivery.distanceKm),
                durationMinutes: Number(body.delivery.durationMinutes) || 10,
                isFreeShipping: Boolean(body.delivery.isFreeShipping),
                shippingFee,
                isDirectRoute: Boolean(body.delivery.isDirectRoute),
                source: body.delivery.source === 'osrm' ? 'osrm' : 'haversine-estimate',
              }
            : null,
        paymentMethod,
        notes: String(body.notes || '').trim().slice(0, 280),
        useRedPrice: Boolean(body.useRedPrice),
        items,
        subtotal,
        shippingFee,
        grandTotal,
        status: 'MENUNGGU_KONFIRMASI',
      };

      const orders = loadOnlineOrders();
      orders.unshift(order);
      saveOnlineOrders(orders);

      res.status(201).json({ success: true, order });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message || 'Gagal mencatat pesanan.' });
    }
  });

  // Public customer order status tracking (sanitized)
  app.get('/api/orders/track/:orderId', (req, res) => {
    const id = String(req.params.orderId || '').trim().toUpperCase();
    if (!/^ORD-\d{8}-[A-F0-9]{4}$/.test(id)) {
      res.status(400).json({ success: false, message: 'Format kode pesanan tidak valid.' });
      return;
    }
    const found = loadOnlineOrders().find((o) => o.id === id);
    if (!found) {
      res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
      return;
    }
    res.json({
      success: true,
      order: {
        id: found.id,
        createdAt: found.createdAt,
        customerName: found.customerName,
        status: found.status,
        paymentMethod: found.paymentMethod,
        itemCount: found.items.reduce((acc, it) => acc + it.qty, 0),
        subtotal: found.subtotal,
        shippingFee: found.shippingFee,
        grandTotal: found.grandTotal,
        delivery: found.delivery,
        locationLabel: found.location?.label || 'Share Live Location via WhatsApp',
      },
    });
  });

  /* ----------------------------------------------------------
   * STAFF AUTHENTICATION ROUTES
   * ---------------------------------------------------------- */
  app.get('/api/auth/status', (req, res) => {
    const status = isPasscodeConfigured();
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = verifySessionToken(token);
    res.json({
      success: true,
      requiresSetup: !status.configured,
      authSource: status.source,
      authenticated: Boolean(session),
      operatorName: session?.sub || null,
      role: session?.role || null,
    });
  });

  // Atomic first-run passcode claim (locked once claimed or when ADMIN_PASSCODE env is set)
  app.post('/api/auth/setup', (req, res) => {
    const status = isPasscodeConfigured();
    if (status.configured) {
      res.status(409).json({
        success: false,
        message: 'Passcode staf sudah dikonfigurasi. Silakan masuk menggunakan passcode yang berlaku.',
      });
      return;
    }

    const passcode = String(req.body?.passcode || '').trim();
    const operatorName = String(req.body?.operatorName || 'Admin Ortukill').trim().slice(0, 60);
    if (passcode.length < 4 || passcode.length > 128) {
      res.status(400).json({ success: false, message: 'Passcode minimal 4 karakter.' });
      return;
    }

    const { salt, hash } = hashPasscode(passcode);
    const record: StoredAuthHash = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
      claimedBy: operatorName || 'Admin Ortukill',
    };
    fs.writeFileSync(AUTH_HASH_FILE, JSON.stringify(record, null, 2), 'utf-8');

    const { token, expiresAt } = signSessionToken(record.claimedBy, 'ADMIN');
    res.status(201).json({
      success: true,
      token,
      operatorName: record.claimedBy,
      role: 'ADMIN',
      expiresAt,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const status = isPasscodeConfigured();
    if (!status.configured) {
      res.status(400).json({
        success: false,
        requiresSetup: true,
        message: 'Belum ada passcode staf. Silakan buat passcode admin terlebih dahulu.',
      });
      return;
    }

    const passcode = String(req.body?.passcode || '').trim();
    const operatorName = String(req.body?.operatorName || 'Kasir Ortukill').trim().slice(0, 60) || 'Kasir Ortukill';
    const role: 'ADMIN' | 'KASIR' = req.body?.role === 'KASIR' ? 'KASIR' : 'ADMIN';

    if (!verifyStaffPasscode(passcode)) {
      res.status(401).json({ success: false, message: 'Passcode salah. Periksa kembali PIN/Passcode staf.' });
      return;
    }

    const { token, expiresAt } = signSessionToken(operatorName, role);
    res.json({ success: true, token, operatorName, role, expiresAt });
  });

  app.post('/api/auth/logout', requireStaffAuth, (req: AuthedRequest, res) => {
    if (req.staff?.jti) revokedTokens.add(req.staff.jti);
    res.json({ success: true });
  });

  /* ----------------------------------------------------------
   * PROTECTED STAFF ROUTES — ONLINE ORDER QUEUE & OPS STATE
   * ---------------------------------------------------------- */
  app.get('/api/orders', requireStaffAuth, (_req, res) => {
    res.json({ success: true, orders: loadOnlineOrders() });
  });

  app.patch('/api/orders/:id/status', requireStaffAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    const allowed: OnlineOrderStatus[] = [
      'MENUNGGU_KONFIRMASI',
      'DIPROSES',
      'DIANTAR',
      'SELESAI',
      'DIBATALKAN',
    ];
    const nextStatus = req.body?.status as OnlineOrderStatus;
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ success: false, message: 'Status pesanan tidak valid.' });
      return;
    }
    const orders = loadOnlineOrders();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
      return;
    }
    orders[idx].status = nextStatus;
    if (req.body?.processedTransactionId) {
      orders[idx].processedTransactionId = String(req.body.processedTransactionId).slice(0, 64);
    }
    saveOnlineOrders(orders);
    res.json({ success: true, order: orders[idx] });
  });

  app.get('/api/ops/state', requireStaffAuth, (_req, res) => {
    res.json({ success: true, state: loadOpsState() });
  });

  app.post('/api/ops/shifts', requireStaffAuth, (req, res) => {
    const shift = req.body as ShiftRecord;
    if (!shift || !shift.id || !shift.cashierName) {
      res.status(400).json({ success: false, message: 'Data shift tidak lengkap.' });
      return;
    }
    const state = loadOpsState();
    const existingIdx = state.shifts.findIndex((s) => s.id === shift.id);
    if (existingIdx >= 0) state.shifts[existingIdx] = shift;
    else state.shifts.unshift(shift);
    state.shifts = state.shifts.slice(0, 100);
    saveOpsState(state);
    res.json({ success: true, shifts: state.shifts });
  });

  app.post('/api/ops/target', requireStaffAuth, (req, res) => {
    const targetAmount = Math.max(0, Math.round(Number(req.body?.targetAmount) || 0));
    const month = String(req.body?.month || new Date().toISOString().slice(0, 7)).slice(0, 7);
    const state = loadOpsState();
    state.monthlyTarget = { targetAmount, month, updatedAt: new Date().toISOString() };
    saveOpsState(state);
    res.json({ success: true, monthlyTarget: state.monthlyTarget });
  });

  /* ----------------------------------------------------------
   * PROTECTED STAFF ROUTES — GOOGLE APPS SCRIPT INTEGRATION
   * ---------------------------------------------------------- */
  app.get('/api/gas/status', requireStaffAuth, (_req, res) => {
    const config = loadGasConfig();
    res.json({
      success: true,
      configured: Boolean(config.webAppUrl),
      webAppUrl: config.webAppUrl,
      primaryWebAppUrl: config.primaryWebAppUrl,
      sheetConfig: config.sheetConfig,
      lastSynced: config.lastSynced || null,
    });
  });

  app.get('/api/gas/ping', requireStaffAuth, async (_req, res) => {
    try {
      const config = loadGasConfig();
      const sep = config.webAppUrl.includes('?') ? '&' : '?';
      const response = await callGas(`${config.webAppUrl}${sep}action=ping&_=${Date.now()}`, 'GET');
      const message = String(response?.message || '');
      const match = /v\d+(?:\.\d+)?/i.exec(message);
      const installedVersion = match ? match[0] : null;
      res.json({
        success: true,
        message,
        installedVersion,
        expectedVersion: EXPECTED_GAS_VERSION,
        upToDate: Boolean(installedVersion && installedVersion.toLowerCase().startsWith(EXPECTED_GAS_VERSION)),
      });
    } catch (error: any) {
      res.status(502).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/configure', requireStaffAuth, async (req, res) => {
    try {
      const targetUrl = validateGasWebAppUrl(req.body?.webAppUrl);
      const current = loadGasConfig();
      const newConfig: GasConfig = {
        ...current,
        webAppUrl: targetUrl,
        primaryWebAppUrl: req.body?.setAsPrimary ? targetUrl : current.primaryWebAppUrl || targetUrl,
      };
      let testResult: any = null;
      try {
        const sep = targetUrl.includes('?') ? '&' : '?';
        testResult = await callGas(`${targetUrl}${sep}action=ping`, 'GET');
        newConfig.lastSynced = new Date().toISOString();
      } catch (err: any) {
        testResult = { success: false, message: 'Koneksi gagal: ' + err.message };
      }
      saveGasConfig(newConfig);
      inMemoryLiveCache = null;
      res.json({ success: true, config: newConfig, testResult });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  });

  app.get('/api/gas/fetch-all', requireStaffAuth, async (req, res) => {
    try {
      const force = req.query.force === '1';
      const { data, source, lastSynced } = await fetchDatasetWithCache(force);
      const products = (Array.isArray(data.products) ? data.products : []).map((p: any) =>
        normalizeProductRecord(p, true)
      );
      res.json({
        success: true,
        source,
        lastSynced,
        products,
        todayTransactions: Array.isArray(data.todayTransactions) ? data.todayTransactions : [],
        salesHistory: Array.isArray(data.salesHistory) ? data.salesHistory : [],
        barangMasukList: Array.isArray(data.barangMasukList) ? data.barangMasukList : [],
        pengeluaranLainList: Array.isArray(data.pengeluaranLainList) ? data.pengeluaranLainList : [],
        diagnostics: data.diagnostics || null,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/transaction', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const normalized = prepareGasTransactionPayload(req.body);
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'saveTransaction',
        transaction: normalized,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/delete-transaction', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const targetId = String(req.body?.transactionId || req.body?.id || '').trim();
      const reason = String(req.body?.reason || 'Dihapus oleh kasir').trim().slice(0, 140);
      if (!targetId) {
        res.status(400).json({ success: false, message: 'ID transaksi wajib diisi.' });
        return;
      }
      let response = await callGas(config.webAppUrl, 'POST', {
        action: 'deleteTransaction',
        transactionId: targetId,
        reason,
      });
      if (!response?.success && String(response?.message || '').includes('Unknown POST action')) {
        response = await callGas(config.webAppUrl, 'POST', {
          action: 'voidTransaction',
          transactionId: targetId,
          reason,
        });
      }
      purgeTransactionFromCache(targetId);
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/update-stock', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const sku = String(req.body?.sku || '').trim();
      const delta = Number(req.body?.delta);
      const reason = String(req.body?.reason || 'Koreksi stok POS').trim().slice(0, 140);
      if (!sku || !Number.isFinite(delta)) {
        res.status(400).json({ success: false, message: 'SKU dan perubahan stok harus valid.' });
        return;
      }
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'updateStock',
        sku,
        delta,
        reason,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/barang-masuk', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'recordBarangMasuk',
        entry: req.body,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/add-product', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'addProduct',
        product: req.body,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/update-product', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'updateProduct',
        product: req.body,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/pengeluaran-lain', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const entry = { ...(req.body || {}) };
      const desc = String(entry.description || '').toUpperCase();
      const isIncome = entry.type === 'INCOME' || desc.includes('ONGKIR');
      entry.type = isIncome ? 'INCOME' : 'EXPENSE';
      entry.isIncome = isIncome;
      entry.isExpense = !isIncome;
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'recordPengeluaranLain',
        entry,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/pengeluaran-lain/delete', requireStaffAuth, async (req, res) => {
    try {
      const config = loadGasConfig();
      const rowNumber = Number(req.body?.rowNumber);
      if (!Number.isFinite(rowNumber) || rowNumber < 4) {
        res.status(400).json({ success: false, message: 'Nomor baris LAIN-LAIN tidak valid.' });
        return;
      }
      const response = await callGas(config.webAppUrl, 'POST', {
        action: 'deletePengeluaranLain',
        rowNumber,
      });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/fill-categories', requireStaffAuth, async (_req, res) => {
    try {
      const config = loadGasConfig();
      const sep = config.webAppUrl.includes('?') ? '&' : '?';
      const response = await callGas(`${config.webAppUrl}${sep}action=fillCategories`, 'GET');
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/clean-duplicates', requireStaffAuth, async (_req, res) => {
    try {
      const config = loadGasConfig();
      const response = await callGas(config.webAppUrl, 'POST', { action: 'cleanDuplicates' });
      inMemoryLiveCache = null;
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/gas/test-write-delete', requireStaffAuth, async (_req, res) => {
    try {
      const config = loadGasConfig();
      const response = await callGas(config.webAppUrl, 'POST', { action: 'testWriteDelete' });
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  /* ----------------------------------------------------------
   * VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
   * ---------------------------------------------------------- */
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // HMR WebSocket is disabled in preview; serve a WebSocket-free @vite/client shim
    // that preserves CSS injection (updateStyle/removeStyle) and React Fast Refresh hooks
    // without attempting unreachable ws://:24678 connections.
    const NOOP_VITE_CLIENT = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (typeof document === 'undefined' || linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const data = {};
  return {
    get data() { return data; },
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const parsed = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (parsed.search ? '&' + parsed.search.slice(1) : '') + (parsed.hash || '');
}
export class ErrorOverlay {}
`;
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(NOOP_VITE_CLIENT);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ORTUKILL Ecosystem Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ORTUKILL server:', err);
  process.exit(1);
});
