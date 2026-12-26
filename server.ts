import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { initializeApp as initAdminApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Initialize Firebase Admin ONLY for IAM-free ID token verification
const adminApp = getApps().length
  ? getApp()
  : initAdminApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAdminAuth(adminApp);

// Initialize server-side Gemini client with required User-Agent header
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const PATTERN_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// Security headers (no X-Frame-Options because preview runs in an iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

// Rate limiters
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

const patternLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Pattern challenge rate limit reached. Please retry shortly.' },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 18,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'AI request rate limit reached. Please wait a minute before retrying.',
    quotaExceeded: true,
  },
});

app.use('/api', apiLimiter);

// --- Authenticated Request Extension ---
interface AuthedRequest extends Request {
  user?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Authentication token missing.' });
      return;
    }
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

// ============================================================================
// 1. ROTATING VISUAL PATTERN CHALLENGE (Replaces OTP)
//    Note: Because the reference pattern is visibly displayed below the grid,
//    this is a visual application access challenge / demonstration mechanism,
//    NOT secure two-factor authentication.
// ============================================================================
const ROTATION_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

interface PatternChallenge {
  challengeId: string;
  gridSize: 3 | 4;
  sequence: number[];
  createdAt: number;
  expiresAt: number;
  used: boolean;
  ownerKey: string;
}

const challenges = new Map<string, PatternChallenge>();
const usedChallengeIds = new Set<string>();
const attemptBuckets = new Map<string, { fails: number; lockedUntil: number }>();

function getNeighbors(index: number, gridSize: number): number[] {
  const row = Math.floor(index / gridSize);
  const col = index % gridSize;
  const neighbors: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
        neighbors.push(nr * gridSize + nc);
      }
    }
  }
  return neighbors;
}

function generateConnectedPattern(gridSize: 3 | 4, targetLength: number): number[] {
  const total = gridSize * gridSize;
  const start = crypto.randomInt(0, total);
  const seq: number[] = [start];
  const visited = new Set<number>([start]);

  while (seq.length < targetLength) {
    const current = seq[seq.length - 1];
    const candidates = getNeighbors(current, gridSize).filter((n) => !visited.has(n));
    if (candidates.length === 0) break;
    const nextNode = candidates[crypto.randomInt(0, candidates.length)];
    seq.push(nextNode);
    visited.add(nextNode);
  }
  return seq;
}

function pruneExpiredChallenges() {
  const now = Date.now();
  for (const [id, ch] of challenges.entries()) {
    if (ch.expiresAt < now || ch.used) {
      challenges.delete(id);
    }
  }
  if (usedChallengeIds.size > 5000) {
    usedChallengeIds.clear();
  }
}

function signChallengePass(ownerKey: string, challengeId: string): string {
  const payload = JSON.stringify({
    ownerKey,
    challengeId,
    verifiedAt: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000,
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto
    .createHmac('sha256', PATTERN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

app.get('/api/pattern/challenge', patternLimiter, (req: Request, res: Response) => {
  pruneExpiredChallenges();
  const gridParam = req.query.gridSize === '4' ? 4 : 3;
  const ownerKey = (req.headers['x-client-key'] as string) || req.ip || 'anon';

  const bucket = attemptBuckets.get(ownerKey);
  if (bucket && bucket.lockedUntil > Date.now()) {
    res.status(429).json({
      error: 'Too many incorrect pattern attempts. Temporary lockout active.',
      lockedUntil: bucket.lockedUntil,
      remainingLockSeconds: Math.ceil((bucket.lockedUntil - Date.now()) / 1000),
    });
    return;
  }

  // Expire any previous active challenges for this client key
  for (const [id, ch] of challenges.entries()) {
    if (ch.ownerKey === ownerKey && !ch.used) {
      challenges.delete(id);
    }
  }

  const now = Date.now();
  const windowEnd = Math.ceil((now + 1) / ROTATION_INTERVAL_MS) * ROTATION_INTERVAL_MS;
  const expiresAt = Math.min(now + ROTATION_INTERVAL_MS, Math.max(now + 60_000, windowEnd));
  const length = gridParam === 4 ? 6 : 5;
  const sequence = generateConnectedPattern(gridParam, length);
  const challengeId = crypto.randomUUID();

  challenges.set(challengeId, {
    challengeId,
    gridSize: gridParam,
    sequence,
    createdAt: now,
    expiresAt,
    used: false,
    ownerKey,
  });

  res.json({
    challengeId,
    gridSize: gridParam,
    sequence, // Visible reference pattern below the grid as requested
    createdAt: now,
    expiresAt,
    remainingMs: expiresAt - now,
    attemptsRemaining: Math.max(0, MAX_ATTEMPTS - (bucket?.fails || 0)),
    notice:
      'Visual application access challenge (not secure MFA). Reproduce the reference pattern shown below.',
  });
});

const verifyPatternSchema = z.object({
  challengeId: z.string().uuid(),
  submittedSequence: z.array(z.number().int().min(0).max(15)).min(2).max(16),
});

app.post('/api/pattern/verify', patternLimiter, (req: Request, res: Response) => {
  pruneExpiredChallenges();
  const ownerKey = (req.headers['x-client-key'] as string) || req.ip || 'anon';
  const bucket = attemptBuckets.get(ownerKey) || { fails: 0, lockedUntil: 0 };

  if (bucket.lockedUntil > Date.now()) {
    res.status(429).json({
      error: 'Temporary lockout active due to repeated incorrect attempts.',
      lockedUntil: bucket.lockedUntil,
      remainingLockSeconds: Math.ceil((bucket.lockedUntil - Date.now()) / 1000),
    });
    return;
  }

  const parsed = verifyPatternSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid pattern submission format.' });
    return;
  }

  const { challengeId, submittedSequence } = parsed.data;
  if (usedChallengeIds.has(challengeId)) {
    res.status(409).json({ error: 'This challenge has already been used. Please request a new pattern.' });
    return;
  }

  const ch = challenges.get(challengeId);
  if (!ch) {
    res.status(410).json({ error: 'Pattern challenge has expired or is invalid. A new pattern is required.' });
    return;
  }

  if (ch.expiresAt < Date.now()) {
    challenges.delete(challengeId);
    res.status(410).json({ error: 'Pattern challenge has expired. Request a new pattern.' });
    return;
  }

  if (ch.used) {
    res.status(409).json({ error: 'Pattern challenge replay rejected.' });
    return;
  }

  const expectedBuf = Buffer.from(ch.sequence.join(','));
  const actualBuf = Buffer.from(submittedSequence.join(','));
  const isMatch =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isMatch) {
    bucket.fails += 1;
    if (bucket.fails >= MAX_ATTEMPTS) {
      bucket.lockedUntil = Date.now() + LOCKOUT_MS;
      bucket.fails = 0;
      attemptBuckets.set(ownerKey, bucket);
      challenges.delete(challengeId);
      res.status(429).json({
        error: 'Maximum incorrect attempts reached. Access locked for 5 minutes.',
        lockedUntil: bucket.lockedUntil,
        remainingLockSeconds: Math.ceil(LOCKOUT_MS / 1000),
      });
      return;
    }
    attemptBuckets.set(ownerKey, bucket);
    res.status(400).json({
      error: 'Pattern does not match the reference sequence. Please try again.',
      attemptsRemaining: MAX_ATTEMPTS - bucket.fails,
    });
    return;
  }

  // Success: mark single-use and clear failure counter
  ch.used = true;
  usedChallengeIds.add(challengeId);
  challenges.delete(challengeId);
  attemptBuckets.delete(ownerKey);

  const challengePassToken = signChallengePass(ownerKey, challengeId);
  res.json({
    verified: true,
    challengePassToken,
    verifiedAt: new Date().toISOString(),
  });
});

// ============================================================================
// 2. PASSIVE DOMAIN & WEBSITE INTELLIGENCE (SSRF-SAFE)
// ============================================================================
const PROTECTED_BRANDS = [
  'sbi.co.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'kotak.com',
  'pnbindia.in',
  'canarabank.com',
  'npci.org.in',
  'paytm.com',
  'phonepe.com',
  'razorpay.com',
  'amazon.in',
  'flipkart.com',
  'incometax.gov.in',
  'cybercrime.gov.in',
  'parivahan.gov.in',
  'epfindia.gov.in',
  'uidai.gov.in',
  'indiapost.gov.in',
];

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!net.isIP(ip)) return true;
  if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) {
    return true;
  }
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return false;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function normalizeHostname(raw: string): string | null {
  try {
    const cleaned = raw.trim().toLowerCase();
    const urlStr = cleaned.includes('://') ? cleaned : `https://${cleaned}`;
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.replace(/^www\./, '');
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) && !net.isIP(host)) return null;
    if (net.isIP(host) && isPrivateOrBlockedIp(host)) return null;
    return host;
  } catch {
    return null;
  }
}

function inspectTlsCert(host: string): Promise<{
  issuer: string;
  validFrom: string;
  validTo: string;
  authorized: boolean;
} | null> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host, port: 443, servername: host, rejectUnauthorized: false, timeout: 4000 },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const authorized = socket.authorized;
          socket.end();
          if (!cert || Object.keys(cert).length === 0) {
            resolve(null);
            return;
          }
          const issuerStr = cert.issuer
            ? Object.values(cert.issuer).filter(Boolean).join(', ')
            : 'Unknown';
          resolve({
            issuer: issuerStr.slice(0, 280),
            validFrom: cert.valid_from || '',
            validTo: cert.valid_to || '',
            authorized: Boolean(authorized),
          });
        } catch {
          socket.destroy();
          resolve(null);
        }
      }
    );
    socket.on('timeout', () => {
      socket.destroy();
      resolve(null);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(null);
    });
  });
}

function riskLevelFromScore(score: number): 'low' | 'medium' | 'high' | 'critical' {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

const domainSchema = z.object({
  domain: z.string().min(3).max(255),
});

app.post('/api/domain/analyze', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = domainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid domain name or URL.' });
    return;
  }

  const host = normalizeHostname(parsed.data.domain);
  if (!host) {
    res.status(400).json({
      error: 'Invalid or restricted hostname. Private, local, and non-HTTP targets are blocked.',
    });
    return;
  }

  const suspiciousFlags: string[] = [];
  let riskScore = 10;

  // Domain similarity check
  const hostBase = host.split('.')[0];
  let bestTarget = '';
  let bestSim = 0;
  for (const brand of PROTECTED_BRANDS) {
    const brandBase = brand.split('.')[0];
    if (host === brand) {
      bestTarget = '';
      bestSim = 0;
      break;
    }
    const dist = levenshtein(hostBase, brandBase);
    const maxLen = Math.max(hostBase.length, brandBase.length, 1);
    const sim = Math.round((1 - dist / maxLen) * 100);
    if (host.includes(brandBase) && host !== brand) {
      bestTarget = brand;
      bestSim = Math.max(sim, 88);
      break;
    }
    if (sim > bestSim) {
      bestSim = sim;
      bestTarget = brand;
    }
  }

  if (bestSim >= 72 && bestTarget) {
    suspiciousFlags.push(`Potential lookalike similarity (${bestSim}%) to ${bestTarget}`);
    riskScore += 32;
  }

  const suspiciousTlds = ['.xyz', '.top', '.vip', '.click', '.loan', '.work', '.shop', '.buzz', '.tk', '.ml', '.gq', '.cf', '.icu', '.info'];
  if (suspiciousTlds.some((t) => host.endsWith(t))) {
    suspiciousFlags.push('Uses high-abuse top-level domain extension');
    riskScore += 20;
  }

  const lureKeywords = ['kyc', 'verify', 'update', 'reward', 'refund', 'urgent', 'secure', 'login', 'claim', 'bonus', 'loan', 'job', 'task', 'upi', 'wallet', 'support', 'helpdesk'];
  const matchedKeywords = lureKeywords.filter((kw) => host.includes(kw));
  if (matchedKeywords.length > 0) {
    suspiciousFlags.push(`Contains lure keywords: ${matchedKeywords.slice(0, 4).join(', ')}`);
    riskScore += Math.min(25, matchedKeywords.length * 10);
  }

  if (host.split('.').length >= 4) {
    suspiciousFlags.push('Deeply nested subdomain structure');
    riskScore += 10;
  }

  let resolvedIps: string[] = [];
  let nameservers: string[] = [];
  let mxRecords: string[] = [];
  let txtRecords: string[] = [];

  try {
    const [v4, ns, mx, txt] = await Promise.allSettled([
      dns.resolve4(host),
      dns.resolveNs(host),
      dns.resolveMx(host),
      dns.resolveTxt(host),
    ]);
    if (v4.status === 'fulfilled') {
      resolvedIps = v4.value.filter((ip) => !isPrivateOrBlockedIp(ip)).slice(0, 10);
    }
    if (ns.status === 'fulfilled') nameservers = ns.value.slice(0, 10);
    if (mx.status === 'fulfilled') {
      mxRecords = mx.value.map((m) => `${m.exchange} (p:${m.priority})`).slice(0, 10);
    }
    if (txt.status === 'fulfilled') {
      txtRecords = txt.value.map((arr) => arr.join('')).slice(0, 6).map((s) => s.slice(0, 180));
    }
  } catch {
    // DNS may fail for parked/non-existent domains
  }

  if (resolvedIps.length === 0) {
    suspiciousFlags.push('No public IPv4 A record resolved (inactive or NXDOMAIN)');
  }

  let sslInfo: { issuer: string; validFrom: string; validTo: string; authorized: boolean } | null = null;
  let httpStatus = 0;
  let redirectUrl = '';

  if (resolvedIps.length > 0) {
    sslInfo = await inspectTlsCert(host);
    if (!sslInfo) {
      suspiciousFlags.push('No TLS/SSL certificate detected on port 443');
      riskScore += 12;
    } else if (!sslInfo.authorized) {
      suspiciousFlags.push('TLS/SSL certificate chain is not publicly trusted');
      riskScore += 18;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(`https://${host}`, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'CyberPatrolPassiveInspector/1.0' },
      });
      clearTimeout(timer);
      httpStatus = resp.status;
      const loc = resp.headers.get('location') || '';
      if (loc && (loc.startsWith('http://') || loc.startsWith('https://'))) {
        redirectUrl = loc.slice(0, 500);
        const targetHost = normalizeHostname(loc);
        if (targetHost && targetHost !== host) {
          suspiciousFlags.push(`Cross-domain redirect detected to ${targetHost}`);
          riskScore += 12;
        }
      }
    } catch {
      httpStatus = 0;
    }
  }

  riskScore = Math.min(100, Math.max(0, riskScore));

  res.json({
    domain: host,
    resolvedIps,
    nameservers,
    mxRecords,
    txtRecords,
    sslIssuer: sslInfo?.issuer || '',
    sslValidFrom: sslInfo?.validFrom || '',
    sslValidTo: sslInfo?.validTo || '',
    sslAuthorized: sslInfo ? sslInfo.authorized : false,
    httpStatus,
    redirectUrl,
    similarityTarget: bestSim >= 72 ? bestTarget : '',
    similarityScore: bestSim >= 72 ? bestSim : 0,
    suspiciousFlags,
    riskScore,
    riskLevel: riskLevelFromScore(riskScore),
    checkedAt: new Date().toISOString(),
    disclaimer:
      'Passive analysis only. No credentials or personal information were submitted. Findings are analytical indicators, not confirmed malicious activity.',
  });
});

// ============================================================================
// 3. GEMINI AI SERVICE (Server-side only, quota tracking, caching, graceful fallback)
// ============================================================================
const AI_DAILY_REQUEST_CAP = Number(process.env.AI_DAILY_REQUEST_CAP || 150);
let aiQuotaState = {
  dateKey: new Date().toISOString().slice(0, 10),
  requestsUsed: 0,
  quotaExhaustedUntil: 0,
  cacheHits: 0,
};

const aiCache = new Map<string, { value: unknown; expiresAt: number }>();

function resetQuotaIfNewDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (aiQuotaState.dateKey !== today) {
    aiQuotaState = {
      dateKey: today,
      requestsUsed: 0,
      quotaExhaustedUntil: 0,
      cacheHits: 0,
    };
    aiCache.clear();
  }
}

function getCacheKey(prefix: string, payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(`${prefix}:${JSON.stringify(payload)}`)
    .digest('hex');
}

function classifyGeminiError(err: unknown): { status: number; message: string; quotaExceeded: boolean } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.toLowerCase().includes('quota')) {
    aiQuotaState.quotaExhaustedUntil = Date.now() + 10 * 60 * 1000;
    return {
      status: 429,
      message:
        'Gemini API quota is currently exhausted. All non-AI modules remain fully operational. Please retry later or review billing/quota in Settings > Secrets.',
      quotaExceeded: true,
    };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('403')) {
    return {
      status: 503,
      message:
        'Gemini API key is missing or not authorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
      quotaExceeded: false,
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 502,
      message: 'Configured Gemini model was unavailable. Please retry shortly.',
      quotaExceeded: false,
    };
  }
  return {
    status: 502,
    message: 'AI analysis service is temporarily unavailable. Non-AI workflows continue normally.',
    quotaExceeded: false,
  };
}

app.get('/api/ai/status', requireAuth, (_req: AuthedRequest, res: Response) => {
  resetQuotaIfNewDay();
  res.json({
    configured: Boolean(ai),
    model: 'gemini-helium',
    requestsUsedToday: aiQuotaState.requestsUsed,
    dailyCap: AI_DAILY_REQUEST_CAP,
    cacheHits: aiQuotaState.cacheHits,
    quotaTemporarilyUnavailable: aiQuotaState.quotaExhaustedUntil > Date.now(),
  });
});

async function runCachedInteraction(params: {
  cacheKey: string;
  systemInstruction: string;
  input: string;
  jsonSchema?: Record<string, unknown>;
}): Promise<{ text: string; cached: boolean }> {
  resetQuotaIfNewDay();
  const cached = aiCache.get(params.cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    aiQuotaState.cacheHits += 1;
    return { text: String(cached.value), cached: true };
  }
  if (!ai) {
    throw new Error('PERMISSION_DENIED: GEMINI_API_KEY is not configured');
  }
  if (aiQuotaState.quotaExhaustedUntil > Date.now()) {
    throw new Error('RESOURCE_EXHAUSTED: Temporary cooldown active');
  }
  if (aiQuotaState.requestsUsed >= AI_DAILY_REQUEST_CAP) {
    throw new Error('RESOURCE_EXHAUSTED: Local daily request cap reached');
  }

  aiQuotaState.requestsUsed += 1;
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: params.input,
    system_instruction: params.systemInstruction,
    store: false,
    generation_config: { thinking_level: 'low' },
    ...(params.jsonSchema
      ? {
          response_format: {
            type: 'text' as const,
            mime_type: 'application/json',
            schema: params.jsonSchema,
          },
        }
      : {}),
  });

  const text = interaction.output_text?.trim() || '';
  if (!text) {
    throw new Error('Empty response received from Gemini model');
  }
  aiCache.set(params.cacheKey, { value: text, expiresAt: Date.now() + 15 * 60 * 1000 });
  return { text, cached: false };
}

const assistantSchema = z.object({
  question: z.string().min(2).max(1200),
  contextSummary: z.string().max(18000),
  language: z.enum(['en', 'ta']).default('en'),
});

app.post('/api/ai/assistant', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid investigation question.' });
    return;
  }

  const { question, contextSummary, language } = parsed.data;
  const langRule =
    language === 'ta'
      ? 'Respond in clear Tamil for explanations, keeping original Case IDs, domains, IPs, URLs, and UPI IDs untranslated.'
      : 'Respond in clear, professional English.';

  try {
    const cacheKey = getCacheKey('assistant', { question, contextSummary, language });
    const result = await runCachedInteraction({
      cacheKey,
      systemInstruction: `You are an analytical Cyber Patrolling Investigation Assistant supporting authorised human reviewers.
Rules:
1. Base EVERY factual statement strictly on the authorised dataset context provided. Never invent case IDs, domains, amounts, or findings.
2. Always reference relevant Case IDs when citing records.
3. Explicitly separate "Verified Facts from Dataset" from "AI-Generated Analytical Observations".
4. Never treat an AI observation as confirmed criminal activity; remind analysts that human verification is required before action.
5. ${langRule}`,
      input: `Authorised Dataset Context:\n${contextSummary}\n\nAnalyst Question:\n${question}`,
    });

    res.json({
      answer: result.text,
      cached: result.cached,
      requestsUsedToday: aiQuotaState.requestsUsed,
      dailyCap: AI_DAILY_REQUEST_CAP,
    });
  } catch (err) {
    const mapped = classifyGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, quotaExceeded: mapped.quotaExceeded });
  }
});

const riskAiSchema = z.object({
  title: z.string().max(240),
  category: z.string().max(100),
  description: z.string().max(4000),
  indicators: z.array(z.string().max(300)).max(40),
});

app.post('/api/ai/analyze-risk', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = riskAiSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid risk analysis input.' });
    return;
  }
  try {
    const cacheKey = getCacheKey('risk', parsed.data);
    const result = await runCachedInteraction({
      cacheKey,
      systemInstruction:
        'You are a cybersecurity risk analyst. Produce an explainable, non-accusatory risk evaluation in JSON. Never claim confirmed criminal guilt; frame findings as risk indicators requiring human review.',
      input: `Case Title: ${parsed.data.title}\nCategory: ${parsed.data.category}\nDescription: ${parsed.data.description}\nIndicators: ${parsed.data.indicators.join(', ') || 'None provided'}`,
      jsonSchema: {
        type: 'object',
        properties: {
          suggestedScore: { type: 'number', description: 'Risk score between 0 and 100' },
          confidence: { type: 'number', description: 'Confidence percentage between 0 and 100' },
          redFlags: { type: 'array', items: { type: 'string' } },
          explanation: { type: 'string' },
        },
        required: ['suggestedScore', 'confidence', 'redFlags', 'explanation'],
      },
    });
    const parsedJson = JSON.parse(result.text);
    res.json({
      suggestedScore: Math.max(0, Math.min(100, Number(parsedJson.suggestedScore) || 0)),
      confidence: Math.max(0, Math.min(100, Number(parsedJson.confidence) || 60)),
      redFlags: Array.isArray(parsedJson.redFlags) ? parsedJson.redFlags.slice(0, 12) : [],
      explanation: String(parsedJson.explanation || ''),
      cached: result.cached,
      aiAssisted: true,
    });
  } catch (err) {
    const mapped = classifyGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, quotaExceeded: mapped.quotaExceeded });
  }
});

const noticeAiSchema = z.object({
  recipientType: z.enum(['bank', 'psp', 'registrar', 'telecom']),
  recipientName: z.string().max(200),
  caseCode: z.string().max(80),
  legalReference: z.string().max(200),
  indicators: z.array(z.string().max(300)).max(40),
  summary: z.string().max(3000),
});

app.post('/api/ai/draft-notice', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = noticeAiSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid notice draft input.' });
    return;
  }
  try {
    const cacheKey = getCacheKey('notice', parsed.data);
    const result = await runCachedInteraction({
      cacheKey,
      systemInstruction:
        'Draft a formal, neutral, editable preliminary notice strictly marked DRAFT — SUBJECT TO LEGAL REVIEW AND AUTHORISED HUMAN APPROVAL. Cite only the supplied legal reference, case code, and verified indicators. Do not invent facts or signatures.',
      input: `Recipient Type: ${parsed.data.recipientType}\nRecipient: ${parsed.data.recipientName}\nCase Code: ${parsed.data.caseCode}\nLegal Reference: ${parsed.data.legalReference}\nVerified Indicators:\n${parsed.data.indicators.join('\n') || 'None'}\nCase Summary: ${parsed.data.summary}`,
    });
    res.json({ body: result.text, cached: result.cached });
  } catch (err) {
    const mapped = classifyGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, quotaExceeded: mapped.quotaExceeded });
  }
});

const summarizeSchema = z.object({
  text: z.string().min(10).max(8000),
});

app.post('/api/ai/summarize', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = summarizeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide sufficient complaint text to summarise.' });
    return;
  }
  try {
    const cacheKey = getCacheKey('summarize', parsed.data);
    const result = await runCachedInteraction({
      cacheKey,
      systemInstruction:
        'Summarise this cybercrime complaint concisely in 3-5 factual bullet points without translating identifiers (URLs, IPs, UPI IDs, phone numbers). Clearly note that conclusions require human verification.',
      input: parsed.data.text,
    });
    res.json({ summary: result.text, cached: result.cached });
  } catch (err) {
    const mapped = classifyGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, quotaExceeded: mapped.quotaExceeded });
  }
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// --- Serve Vite in Dev / Static in Prod ---
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '../dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cyber Patrol Command Centre server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
