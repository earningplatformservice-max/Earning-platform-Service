import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type PaymentMethod = 'JazzCash' | 'Easypaisa';
type RequestType = 'Deposit' | 'Withdrawal';
type RequestStatus = 'Pending' | 'Approved' | 'Rejected';
type UserRole = 'admin' | 'user';
type AuthProviderType = 'google' | 'email' | 'phone';

interface AdminAccount {
  id: string;
  method: PaymentMethod;
  accountName: string;
  accountNumber: string;
}

interface StoredUser {
  id: string;
  fullName: string;
  provider: AuthProviderType;
  email?: string;
  phone?: string;
  passwordHash?: string;
  inviteCode?: string;
  invitedBy?: string;
  balance: number;
  investedPrincipal?: number;
  lastProfitAt?: string;
  totalProfitEarned?: number;
  createdAt: string;
}

interface StoredRequest {
  id: string;
  userId: string;
  userName: string;
  userContact: string;
  type: RequestType;
  amount: number;
  method: PaymentMethod;
  accountName: string;
  accountNumber: string;
  info: string;
  status: RequestStatus;
  createdAt: string;
  processedAt?: string;
}

interface StoredHelp {
  id: string;
  userId: string;
  userName: string;
  userContact: string;
  message: string;
  createdAt: string;
}

interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userContact: string;
  senderRole: UserRole;
  senderName: string;
  text: string;
  createdAt: string;
}

interface ProfitRecord {
  id: string;
  userId: string;
  userName: string;
  principal: number;
  rate: number;
  amount: number;
  creditedAt: string;
}

interface DbSchema {
  rate: number;
  autoProfitEnabled: boolean;
  adminPasswordHash: string | null;
  adminAccounts: AdminAccount[];
  users: StoredUser[];
  requests: StoredRequest[];
  help: StoredHelp[];
  chats: ChatMessage[];
  profits: ProfitRecord[];
}

interface AuthPrincipal {
  id: string;
  fullName: string;
  provider: AuthProviderType;
  email?: string;
  phone?: string;
  inviteCode: string;
  role: UserRole;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthPrincipal;
}

function cleanEnvSecret(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
    (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
  ) {
    val = val.slice(1, -1).trim();
  }
  if (
    !val ||
    /^(my_|your_|replace_|change_me|placeholder)/i.test(val) ||
    val === 'ADMIN_PASSWORD' ||
    val === 'ADMIN_EMAIL'
  ) {
    return '';
  }
  return val;
}

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = (
  cleanEnvSecret(process.env.ADMIN_EMAIL) || 'earningplatformservice@gmail.com'
).toLowerCase();
const ENV_ADMIN_PASSWORD = cleanEnvSecret(process.env.ADMIN_PASSWORD);
const SESSION_SECRET = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'investpro-db.json');

function defaultDb(): DbSchema {
  return {
    rate: 8,
    autoProfitEnabled: true,
    adminPasswordHash: null,
    adminAccounts: [],
    users: [],
    requests: [],
    help: [],
    chats: [],
    profits: [],
  };
}

function loadDb(): DbSchema {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return defaultDb();
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DbSchema>;
    const rawUsers = Array.isArray(parsed.users) ? parsed.users : [];
    const users = rawUsers.map((u) => ({
      ...u,
      inviteCode:
        typeof u.inviteCode === 'string' && u.inviteCode.trim()
          ? u.inviteCode.trim().toUpperCase()
          : `INV${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    }));
    return {
      rate:
        typeof parsed.rate === 'number' && Number.isFinite(parsed.rate)
          ? parsed.rate
          : 8,
      autoProfitEnabled:
        typeof parsed.autoProfitEnabled === 'boolean'
          ? parsed.autoProfitEnabled
          : true,
      adminPasswordHash:
        typeof parsed.adminPasswordHash === 'string'
          ? parsed.adminPasswordHash
          : null,
      adminAccounts: Array.isArray(parsed.adminAccounts)
        ? parsed.adminAccounts
        : [],
      users,
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      help: Array.isArray(parsed.help) ? parsed.help : [],
      chats: Array.isArray(parsed.chats) ? parsed.chats : [],
      profits: Array.isArray(parsed.profits) ? parsed.profits : [],
    };
  } catch {
    return defaultDb();
  }
}

let db: DbSchema = loadDb();

const PROFIT_INTERVAL_MS = 24 * 60 * 60 * 1000;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function getEffectivePrincipal(user: StoredUser): number {
  const storedPrincipal =
    typeof user.investedPrincipal === 'number' &&
    Number.isFinite(user.investedPrincipal)
      ? user.investedPrincipal
      : 0;
  return Math.max(0, Math.min(storedPrincipal, user.balance));
}

function processDailyProfits(): boolean {
  if (!db.autoProfitEnabled || !Number.isFinite(db.rate) || db.rate <= 0) {
    return false;
  }

  const nowMs = Date.now();
  let changed = false;

  for (const user of db.users) {
    const principal = getEffectivePrincipal(user);
    if (principal <= 0) {
      continue;
    }

    if (!user.lastProfitAt) {
      user.lastProfitAt = new Date(nowMs).toISOString();
      changed = true;
      continue;
    }

    const lastMs = Date.parse(user.lastProfitAt);
    if (Number.isNaN(lastMs)) {
      user.lastProfitAt = new Date(nowMs).toISOString();
      changed = true;
      continue;
    }

    const daysElapsed = Math.floor((nowMs - lastMs) / PROFIT_INTERVAL_MS);
    if (daysElapsed < 1) {
      continue;
    }

    const daysToCredit = Math.min(daysElapsed, 365);
    const dailyProfit = roundCurrency((principal * db.rate) / 100);

    for (let day = 1; day <= daysToCredit; day += 1) {
      const creditedAt = new Date(lastMs + day * PROFIT_INTERVAL_MS).toISOString();
      if (dailyProfit > 0) {
        user.balance = roundCurrency(user.balance + dailyProfit);
        user.totalProfitEarned = roundCurrency(
          (user.totalProfitEarned ?? 0) + dailyProfit
        );
        db.profits.push({
          id: makeId('prf'),
          userId: user.id,
          userName: user.fullName,
          principal,
          rate: db.rate,
          amount: dailyProfit,
          creditedAt,
        });
      }
    }

    user.lastProfitAt = new Date(
      lastMs + daysElapsed * PROFIT_INTERVAL_MS
    ).toISOString();
    changed = true;
  }

  if (changed) {
    saveDb();
  }
  return changed;
}

function saveDb(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvAdminPassword(candidate: string): boolean {
  if (!ENV_ADMIN_PASSWORD) return false;
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto
    .createHash('sha256')
    .update(ENV_ADMIN_PASSWORD, 'utf8')
    .digest();
  return crypto.timingSafeEqual(a, b);
}

function createToken(userId: string, role: UserRole): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      role,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { sub: string; role: UserRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  if (
    expectedSig.length !== actualSig.length ||
    !crypto.timingSafeEqual(expectedSig, actualSig)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { sub?: string; role?: UserRole; exp?: number };
    if (
      !parsed.sub ||
      (parsed.role !== 'admin' && parsed.role !== 'user') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { sub: parsed.sub, role: parsed.role };
  } catch {
    return null;
  }
}

function normalizePhone(raw: string): string {
  return raw.replace(/[\s()-]/g, '').trim();
}

const ADMIN_INVITE_CODE = 'INVESTPRO';

function makeInviteCode(): string {
  for (let i = 0; i < 10; i += 1) {
    const candidate = `INV${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (
      candidate !== ADMIN_INVITE_CODE &&
      !db.users.some((u) => u.inviteCode === candidate)
    ) {
      return candidate;
    }
  }
  return `INV${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function resolveInviter(raw: unknown): { code: string; name: string } | null {
  if (typeof raw !== 'string') return null;
  const code = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 24);
  if (!code) return null;
  if (code === ADMIN_INVITE_CODE) {
    return { code: ADMIN_INVITE_CODE, name: 'Invest Pro Admin' };
  }
  const user = db.users.find((u) => u.inviteCode?.toUpperCase() === code);
  if (!user || !user.inviteCode) return null;
  return { code: user.inviteCode, name: user.fullName };
}

function toSafePrincipal(user: StoredUser): AuthPrincipal {
  if (!user.inviteCode) {
    user.inviteCode = makeInviteCode();
    saveDb();
  }
  return {
    id: user.id,
    fullName: user.fullName,
    provider: user.provider,
    email: user.email,
    phone: user.phone,
    inviteCode: user.inviteCode,
    role: 'user',
  };
}

function adminPrincipal(): AuthPrincipal {
  return {
    id: 'admin',
    fullName: 'Super Admin',
    provider: 'email',
    email: ADMIN_EMAIL,
    inviteCode: ADMIN_INVITE_CODE,
    role: 'admin',
  };
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid. Sign in again.' });
    return;
  }

  if (decoded.role === 'admin' && decoded.sub === 'admin') {
    req.authUser = adminPrincipal();
    next();
    return;
  }

  const user = db.users.find((u) => u.id === decoded.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found. Sign in again.' });
    return;
  }

  req.authUser = toSafePrincipal(user);
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  next();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto
    .randomBytes(4)
    .toString('hex')}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  const wsClients = new Map<WebSocket, AuthPrincipal>();

  function buildAdminChatThreads() {
    return db.users
      .map((u) => {
        const userMsgs = db.chats.filter((m) => m.userId === u.id);
        const last = userMsgs[userMsgs.length - 1];
        return {
          userId: u.id,
          userName: u.fullName,
          userContact: u.email ?? u.phone ?? '',
          provider: u.provider,
          lastMessage: last ? last.text : '',
          lastAt: last ? last.createdAt : u.createdAt,
          messageCount: userMsgs.length,
        };
      })
      .sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
  }

  function broadcastChatMessage(msg: ChatMessage): void {
    const payload = JSON.stringify({ type: 'chat:message', message: msg });
    for (const [clientWs, principal] of wsClients.entries()) {
      if (clientWs.readyState !== WebSocket.OPEN) continue;
      if (principal.role === 'admin' || principal.id === msg.userId) {
        clientWs.send(payload);
      }
    }
  }

  function createChatMessage(
    principal: AuthPrincipal,
    rawText: unknown,
    rawTargetUserId?: unknown
  ): { message?: ChatMessage; error?: string; status?: number } {
    const text = typeof rawText === 'string' ? rawText.trim() : '';
    if (!text || text.length > 1000) {
      return {
        error: 'Write a message between 1 and 1000 characters.',
        status: 400,
      };
    }

    if (principal.role === 'admin') {
      const targetUserId =
        typeof rawTargetUserId === 'string' ? rawTargetUserId.trim() : '';
      const targetUser = db.users.find((u) => u.id === targetUserId);
      if (!targetUser) {
        return {
          error: 'Select a user conversation before sending a reply.',
          status: 400,
        };
      }
      const chatMsg: ChatMessage = {
        id: makeId('chat'),
        userId: targetUser.id,
        userName: targetUser.fullName,
        userContact: targetUser.email ?? targetUser.phone ?? '',
        senderRole: 'admin',
        senderName: 'Super Admin',
        text,
        createdAt: new Date().toISOString(),
      };
      db.chats.push(chatMsg);
      saveDb();
      broadcastChatMessage(chatMsg);
      return { message: chatMsg };
    }

    const chatMsg: ChatMessage = {
      id: makeId('chat'),
      userId: principal.id,
      userName: principal.fullName,
      userContact: principal.email ?? principal.phone ?? '',
      senderRole: 'user',
      senderName: principal.fullName,
      text,
      createdAt: new Date().toISOString(),
    };
    db.chats.push(chatMsg);
    saveDb();
    broadcastChatMessage(chatMsg);
    return { message: chatMsg };
  }

  // Auth status (never exposes passwords or hashes)
  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const managedByEnv = Boolean(ENV_ADMIN_PASSWORD);
    const needsClaim = !managedByEnv && !db.adminPasswordHash;
    res.json({ needsClaim, managedByEnv });
  });

  // Public invite code lookup (exposes inviter display name only)
  app.get('/api/invite/info', (req: Request, res: Response) => {
    const inviter = resolveInviter(req.query?.code);
    if (!inviter) {
      res.json({ valid: false, inviterName: null });
      return;
    }
    res.json({ valid: true, inviterName: inviter.name });
  });

  // One-time admin claim route when ADMIN_PASSWORD env var is not configured
  app.post('/api/auth/admin-claim', (req: Request, res: Response) => {
    if (ENV_ADMIN_PASSWORD || db.adminPasswordHash) {
      res.status(403).json({
        error: 'Admin account is already activated. Please sign in.',
      });
      return;
    }

    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (email !== ADMIN_EMAIL) {
      res
        .status(403)
        .json({ error: 'This email is not authorized for the Admin account.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    db.adminPasswordHash = hashPassword(password);
    saveDb();

    const user = adminPrincipal();
    const token = createToken(user.id, user.role);
    res.json({ token, user });
  });

  // Admin login
  app.post('/api/auth/admin-login', (req: Request, res: Response) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (email !== ADMIN_EMAIL) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    if (!ENV_ADMIN_PASSWORD && !db.adminPasswordHash) {
      res.status(400).json({
        error: 'Admin account is not activated yet. Activate it first.',
      });
      return;
    }

    const valid = ENV_ADMIN_PASSWORD
      ? verifyEnvAdminPassword(password)
      : verifyPasswordHash(password, db.adminPasswordHash || '');

    if (!valid) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    const user = adminPrincipal();
    const token = createToken(user.id, user.role);
    res.json({ token, user });
  });

  // Admin: change claimed password (when not overridden by ADMIN_PASSWORD secret)
  app.post(
    '/api/auth/admin-change-password',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      if (ENV_ADMIN_PASSWORD) {
        res.status(400).json({
          error:
            'Admin password is managed by the ADMIN_PASSWORD secret in Settings -> Secrets. Update it there to change it.',
        });
        return;
      }

      const currentPassword =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (
        !db.adminPasswordHash ||
        !verifyPasswordHash(currentPassword, db.adminPasswordHash)
      ) {
        res.status(401).json({ error: 'Current admin password is incorrect.' });
        return;
      }

      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({
          error: 'New password must be between 6 and 128 characters.',
        });
        return;
      }

      db.adminPasswordHash = hashPassword(newPassword);
      saveDb();
      res.json({ ok: true });
    }
  );

  // Email sign up (standard user)
  app.post('/api/auth/email/signup', (req: Request, res: Response) => {
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!fullName || fullName.length > 120) {
      res.status(400).json({ error: 'Enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (email === ADMIN_EMAIL) {
      res.status(403).json({
        error:
          'This email belongs to the Admin account. Please use the Admin tab.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.users.some((u) => u.email?.toLowerCase() === email)) {
      res.status(409).json({
        error: 'An account with this email already exists. Sign in instead.',
      });
      return;
    }

    const inviter = resolveInviter(req.body?.inviteCode);
    const newUser: StoredUser = {
      id: makeId('usr'),
      fullName,
      provider: 'email',
      email,
      passwordHash: hashPassword(password),
      inviteCode: makeInviteCode(),
      invitedBy: inviter?.code,
      balance: 0,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb();

    const principal = toSafePrincipal(newUser);
    const token = createToken(principal.id, principal.role);
    res.status(201).json({ token, user: principal });
  });

  // Email sign in (routes admin email through admin verification too)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Enter your email and password.' });
      return;
    }

    if (email === ADMIN_EMAIL) {
      if (!ENV_ADMIN_PASSWORD && !db.adminPasswordHash) {
        res.status(400).json({
          error:
            'Admin account is not activated yet. Switch to the Admin tab to activate it.',
        });
        return;
      }
      const validAdmin = ENV_ADMIN_PASSWORD
        ? verifyEnvAdminPassword(password)
        : verifyPasswordHash(password, db.adminPasswordHash || '');
      if (!validAdmin) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const principal = adminPrincipal();
      const token = createToken(principal.id, principal.role);
      res.json({ token, user: principal });
      return;
    }

    const match = db.users.find(
      (u) => u.provider === 'email' && u.email?.toLowerCase() === email
    );
    if (
      !match ||
      !match.passwordHash ||
      !verifyPasswordHash(password, match.passwordHash)
    ) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const principal = toSafePrincipal(match);
    const token = createToken(principal.id, principal.role);
    res.json({ token, user: principal });
  });

  // Phone sign up
  app.post('/api/auth/phone/signup', (req: Request, res: Response) => {
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const phone =
      typeof req.body?.phone === 'string' ? normalizePhone(req.body.phone) : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const digits = phone.replace(/\D/g, '');

    if (!fullName || fullName.length > 120) {
      res.status(400).json({ error: 'Enter your full name.' });
      return;
    }
    if (digits.length < 10 || digits.length > 15) {
      res.status(400).json({
        error: 'Enter a valid full mobile number (10 to 15 digits).',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.users.some((u) => u.phone && u.phone.replace(/\D/g, '') === digits)) {
      res.status(409).json({
        error:
          'An account with this phone number already exists. Sign in instead.',
      });
      return;
    }

    const inviter = resolveInviter(req.body?.inviteCode);
    const newUser: StoredUser = {
      id: makeId('usr'),
      fullName,
      provider: 'phone',
      phone,
      passwordHash: hashPassword(password),
      inviteCode: makeInviteCode(),
      invitedBy: inviter?.code,
      balance: 0,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb();

    const principal = toSafePrincipal(newUser);
    const token = createToken(principal.id, principal.role);
    res.status(201).json({ token, user: principal });
  });

  // Phone sign in
  app.post('/api/auth/phone/login', (req: Request, res: Response) => {
    const phone =
      typeof req.body?.phone === 'string' ? normalizePhone(req.body.phone) : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const digits = phone.replace(/\D/g, '');

    if (digits.length < 10 || !password) {
      res
        .status(400)
        .json({ error: 'Enter your registered mobile number and password.' });
      return;
    }

    const match = db.users.find(
      (u) => u.provider === 'phone' && u.phone?.replace(/\D/g, '') === digits
    );
    if (
      !match ||
      !match.passwordHash ||
      !verifyPasswordHash(password, match.passwordHash)
    ) {
      res.status(401).json({ error: 'Invalid phone number or password.' });
      return;
    }

    const principal = toSafePrincipal(match);
    const token = createToken(principal.id, principal.role);
    res.json({ token, user: principal });
  });

  // Google-profile user sign up / sign in
  app.post('/api/auth/google', (req: Request, res: Response) => {
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    if (!fullName || fullName.length > 120) {
      res.status(400).json({ error: 'Enter your Google account name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid Google email address.' });
      return;
    }
    if (email === ADMIN_EMAIL) {
      res.status(403).json({
        error:
          'Admin email requires password authentication. Please use the Admin tab.',
      });
      return;
    }

    const existing = db.users.find((u) => u.email?.toLowerCase() === email);
    if (existing) {
      if (existing.provider !== 'google') {
        res.status(409).json({
          error:
            'This email is registered with Email & Password. Sign in on the Email tab.',
        });
        return;
      }
      const principal = toSafePrincipal(existing);
      const token = createToken(principal.id, principal.role);
      res.json({ token, user: principal });
      return;
    }

    const inviter = resolveInviter(req.body?.inviteCode);
    const newUser: StoredUser = {
      id: makeId('usr'),
      fullName,
      provider: 'google',
      email,
      inviteCode: makeInviteCode(),
      invitedBy: inviter?.code,
      balance: 0,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb();

    const principal = toSafePrincipal(newUser);
    const token = createToken(principal.id, principal.role);
    res.status(201).json({ token, user: principal });
  });

  // Authenticated user dashboard data
  app.get(
    '/api/dashboard',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      processDailyProfits();
      const authUser = req.authUser!;
      const myInviteCode = authUser.inviteCode || ADMIN_INVITE_CODE;
      const invitedUsers = db.users
        .filter((u) => u.invitedBy === myInviteCode)
        .map((u) => ({
          id: u.id,
          fullName: u.fullName,
          joinedAt: u.createdAt,
        }));
      const inviteSummary = {
        inviteCode: myInviteCode,
        invitedCount: invitedUsers.length,
        invitedUsers,
      };

      if (authUser.role === 'admin') {
        const totalUserBalances = roundCurrency(
          db.users.reduce((sum, u) => sum + u.balance, 0)
        );
        const totalActivePrincipal = roundCurrency(
          db.users.reduce((sum, u) => sum + getEffectivePrincipal(u), 0)
        );
        const totalProfitPaid = roundCurrency(
          db.profits.reduce((sum, p) => sum + p.amount, 0)
        );
        res.json({
          balance: totalUserBalances,
          rate: db.rate,
          autoProfitEnabled: db.autoProfitEnabled,
          activePrincipal: totalActivePrincipal,
          totalProfitEarned: totalProfitPaid,
          nextProfitAt: null,
          profits: db.profits,
          adminAccounts: db.adminAccounts,
          requests: db.requests,
          help: db.help,
          inviteSummary,
        });
        return;
      }

      const userRecord = db.users.find((u) => u.id === authUser.id);
      const balance = userRecord ? userRecord.balance : 0;
      const activePrincipal = userRecord
        ? getEffectivePrincipal(userRecord)
        : 0;
      const totalProfitEarned = userRecord?.totalProfitEarned ?? 0;
      const nextProfitAt =
        activePrincipal > 0 && db.autoProfitEnabled && userRecord?.lastProfitAt
          ? new Date(
              Date.parse(userRecord.lastProfitAt) + PROFIT_INTERVAL_MS
            ).toISOString()
          : null;
      const profits = db.profits.filter((p) => p.userId === authUser.id);
      const requests = db.requests.filter((r) => r.userId === authUser.id);
      const help = db.help.filter((h) => h.userId === authUser.id);

      res.json({
        balance,
        rate: db.rate,
        autoProfitEnabled: db.autoProfitEnabled,
        activePrincipal,
        totalProfitEarned,
        nextProfitAt,
        profits,
        adminAccounts: db.adminAccounts,
        requests,
        help,
        inviteSummary,
      });
    }
  );

  // Submit deposit request
  app.post(
    '/api/requests/deposit',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      if (authUser.role === 'admin') {
        res.status(400).json({
          error: 'Sign in with a standard user account to submit user deposits.',
        });
        return;
      }

      const amount = Number(req.body?.amount);
      const method: PaymentMethod =
        req.body?.method === 'Easypaisa' ? 'Easypaisa' : 'JazzCash';
      const accountName =
        typeof req.body?.accountName === 'string'
          ? req.body.accountName.trim()
          : '';
      const accountNumber =
        typeof req.body?.accountNumber === 'string'
          ? req.body.accountNumber.trim()
          : '';
      const trx =
        typeof req.body?.trx === 'string' ? req.body.trx.trim() : '';

      if (!Number.isFinite(amount) || amount < 100 || amount > 5000) {
        res
          .status(400)
          .json({ error: 'Enter a deposit amount between Rs. 100 and Rs. 5,000.' });
        return;
      }
      if (!accountName || accountName.length > 120) {
        res.status(400).json({ error: 'Enter your full sender name.' });
        return;
      }
      if (accountNumber.replace(/\D/g, '').length < 10 || accountNumber.length > 30) {
        res.status(400).json({
          error: 'Enter a valid full account or mobile number (at least 10 digits).',
        });
        return;
      }
      if (!trx || trx.length > 150) {
        res
          .status(400)
          .json({ error: 'Enter the transaction ID or reference.' });
        return;
      }

      const newReq: StoredRequest = {
        id: makeId('req'),
        userId: authUser.id,
        userName: authUser.fullName,
        userContact: authUser.email ?? authUser.phone ?? '',
        type: 'Deposit',
        amount,
        method,
        accountName,
        accountNumber,
        info: trx,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      db.requests.push(newReq);
      saveDb();

      res.status(201).json({ request: newReq });
    }
  );

  // Submit withdrawal request
  app.post(
    '/api/requests/withdrawal',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      if (authUser.role === 'admin') {
        res.status(400).json({
          error:
            'Sign in with a standard user account to submit user withdrawals.',
        });
        return;
      }

      processDailyProfits();
      const userRecord = db.users.find((u) => u.id === authUser.id);
      if (!userRecord) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      const amount = Number(req.body?.amount);
      const method: PaymentMethod =
        req.body?.method === 'Easypaisa' ? 'Easypaisa' : 'JazzCash';
      const accountName =
        typeof req.body?.accountName === 'string'
          ? req.body.accountName.trim()
          : '';
      const accountNumber =
        typeof req.body?.accountNumber === 'string'
          ? req.body.accountNumber.trim()
          : '';
      const note =
        typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';

      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > userRecord.balance
      ) {
        res
          .status(400)
          .json({ error: 'Invalid amount or insufficient available balance.' });
        return;
      }
      if (!accountName || accountName.length > 120) {
        res.status(400).json({ error: 'Enter the account holder full name.' });
        return;
      }
      if (accountNumber.replace(/\D/g, '').length < 10 || accountNumber.length > 30) {
        res.status(400).json({
          error: 'Enter a valid full account or mobile number (at least 10 digits).',
        });
        return;
      }

      const newReq: StoredRequest = {
        id: makeId('req'),
        userId: authUser.id,
        userName: authUser.fullName,
        userContact: authUser.email ?? authUser.phone ?? '',
        type: 'Withdrawal',
        amount,
        method,
        accountName,
        accountNumber,
        info: note,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      db.requests.push(newReq);
      saveDb();

      res.status(201).json({ request: newReq });
    }
  );

  // Submit help message
  app.post(
    '/api/help',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      const message =
        typeof req.body?.message === 'string' ? req.body.message.trim() : '';

      if (!message || message.length > 1000) {
        res
          .status(400)
          .json({ error: 'Write a message (max 1000 characters).' });
        return;
      }

      const newHelp: StoredHelp = {
        id: makeId('help'),
        userId: authUser.id,
        userName: authUser.fullName,
        userContact: authUser.email ?? authUser.phone ?? '',
        message,
        createdAt: new Date().toISOString(),
      };
      db.help.push(newHelp);
      saveDb();

      res.status(201).json({ help: newHelp });
    }
  );

  // Live Support Chat: Fetch conversation messages (and threads for admin)
  app.get(
    '/api/chat/messages',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const authUser = req.authUser!;
      if (authUser.role === 'admin') {
        res.json({
          threads: buildAdminChatThreads(),
          messages: db.chats,
        });
        return;
      }

      const messages = db.chats.filter((m) => m.userId === authUser.id);
      res.json({
        threads: [],
        messages,
      });
    }
  );

  // Live Support Chat: Send message (persists and broadcasts over WebSocket)
  app.post(
    '/api/chat/messages',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const result = createChatMessage(
        req.authUser!,
        req.body?.text,
        req.body?.targetUserId
      );
      if (result.error || !result.message) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.status(201).json({ message: result.message });
    }
  );

  // Admin: Platform overview
  app.get(
    '/api/admin/overview',
    requireAuth,
    requireAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      processDailyProfits();
      const totalUserBalances = roundCurrency(
        db.users.reduce((sum, u) => sum + u.balance, 0)
      );
      const totalActivePrincipal = roundCurrency(
        db.users.reduce((sum, u) => sum + getEffectivePrincipal(u), 0)
      );
      const totalProfitPaid = roundCurrency(
        db.profits.reduce((sum, p) => sum + p.amount, 0)
      );
      res.json({
        rate: db.rate,
        autoProfitEnabled: db.autoProfitEnabled,
        adminAccounts: db.adminAccounts,
        requests: db.requests,
        help: db.help,
        profits: db.profits,
        usersCount: db.users.length,
        totalUserBalances,
        totalActivePrincipal,
        totalProfitPaid,
      });
    }
  );

  // Admin: Update daily percentage rate
  app.put(
    '/api/admin/rate',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      processDailyProfits();
      const rate = Number(req.body?.rate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
        res.status(400).json({ error: 'Enter percentage from 0 to 100.' });
        return;
      }
      db.rate = rate;
      saveDb();
      res.json({ rate: db.rate });
    }
  );

  // Admin: Enable or pause automatic daily profit accrual
  app.put(
    '/api/admin/auto-profit',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      if (db.autoProfitEnabled) {
        processDailyProfits();
      }
      const enabled = Boolean(req.body?.enabled);
      db.autoProfitEnabled = enabled;
      if (enabled) {
        const nowIso = new Date().toISOString();
        for (const u of db.users) {
          if (getEffectivePrincipal(u) > 0) {
            u.lastProfitAt = nowIso;
          }
        }
      }
      saveDb();
      res.json({ autoProfitEnabled: db.autoProfitEnabled });
    }
  );

  // Admin: Add receiving account number
  app.post(
    '/api/admin/accounts',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const method: PaymentMethod =
        req.body?.method === 'Easypaisa' ? 'Easypaisa' : 'JazzCash';
      const accountName =
        typeof req.body?.accountName === 'string'
          ? req.body.accountName.trim()
          : '';
      const accountNumber =
        typeof req.body?.accountNumber === 'string'
          ? req.body.accountNumber.trim()
          : '';

      if (!accountName || accountName.length > 120) {
        res.status(400).json({ error: 'Enter the account holder name.' });
        return;
      }
      if (accountNumber.replace(/\D/g, '').length < 10 || accountNumber.length > 30) {
        res.status(400).json({
          error: 'Enter a valid full account or mobile number (at least 10 digits).',
        });
        return;
      }

      const acc: AdminAccount = {
        id: makeId('acc'),
        method,
        accountName,
        accountNumber,
      };
      db.adminAccounts.push(acc);
      saveDb();
      res.status(201).json({ account: acc });
    }
  );

  // Admin: Remove receiving account number
  app.delete(
    '/api/admin/accounts/:id',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = req.params.id;
      db.adminAccounts = db.adminAccounts.filter((acc) => acc.id !== id);
      saveDb();
      res.json({ ok: true });
    }
  );

  // Admin: Approve request
  app.post(
    '/api/admin/requests/:id/approve',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      processDailyProfits();
      const target = db.requests.find((r) => r.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      if (target.status !== 'Pending') {
        res.status(400).json({ error: 'Request has already been processed.' });
        return;
      }

      const owner = db.users.find((u) => u.id === target.userId);
      if (!owner) {
        res.status(404).json({ error: 'Request owner account not found.' });
        return;
      }

      if (target.type === 'Withdrawal' && target.amount > owner.balance) {
        res.status(400).json({
          error: 'Insufficient user balance to approve withdrawal.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      if (target.type === 'Deposit') {
        const prevPrincipal = getEffectivePrincipal(owner);
        owner.balance = roundCurrency(owner.balance + target.amount);
        owner.investedPrincipal = roundCurrency(prevPrincipal + target.amount);
        if (prevPrincipal <= 0 || !owner.lastProfitAt) {
          owner.lastProfitAt = nowIso;
        }
      } else {
        owner.balance = roundCurrency(owner.balance - target.amount);
        if (owner.balance < (owner.investedPrincipal ?? 0)) {
          owner.investedPrincipal = owner.balance;
        }
      }

      target.status = 'Approved';
      target.processedAt = nowIso;
      saveDb();

      res.json({ request: target });
    }
  );

  // Admin: Reject request
  app.post(
    '/api/admin/requests/:id/reject',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = db.requests.find((r) => r.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      if (target.status !== 'Pending') {
        res.status(400).json({ error: 'Request has already been processed.' });
        return;
      }

      target.status = 'Rejected';
      target.processedAt = new Date().toISOString();
      saveDb();

      res.json({ request: target });
    }
  );

  // Admin: Reset ledger (keeps registered user accounts and admin password)
  app.post(
    '/api/admin/reset',
    requireAuth,
    requireAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      db.rate = 8;
      db.autoProfitEnabled = true;
      db.adminAccounts = [];
      db.requests = [];
      db.help = [];
      db.chats = [];
      db.profits = [];
      db.users = db.users.map((u) => ({
        ...u,
        balance: 0,
        investedPrincipal: 0,
        totalProfitEarned: 0,
        lastProfitAt: undefined,
      }));
      saveDb();
      res.json({ ok: true });
    }
  );

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url ? request.url.split('?')[0] : '';
    if (reqUrl === '/ws/chat') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
      return;
    }

    const protocol = request.headers['sec-websocket-protocol'];
    const isViteWs =
      protocol === 'vite-hmr' || protocol === 'vite-ping';
    if (!isViteWs || process.env.NODE_ENV === 'production') {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      if (parsed.type === 'auth') {
        const token = typeof parsed.token === 'string' ? parsed.token.trim() : '';
        const decoded = verifyToken(token);
        if (!decoded) {
          ws.send(
            JSON.stringify({
              type: 'auth:error',
              error: 'Session expired or invalid.',
            })
          );
          ws.close(4001, 'Unauthorized');
          return;
        }

        let principal: AuthPrincipal | null = null;
        if (decoded.role === 'admin' && decoded.sub === 'admin') {
          principal = adminPrincipal();
        } else {
          const found = db.users.find((u) => u.id === decoded.sub);
          if (found) {
            principal = toSafePrincipal(found);
          }
        }

        if (!principal) {
          ws.send(
            JSON.stringify({ type: 'auth:error', error: 'Account not found.' })
          );
          ws.close(4001, 'Unauthorized');
          return;
        }

        wsClients.set(ws, principal);
        if (principal.role === 'admin') {
          ws.send(
            JSON.stringify({
              type: 'chat:init',
              threads: buildAdminChatThreads(),
              messages: db.chats,
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'chat:init',
              threads: [],
              messages: db.chats.filter((m) => m.userId === principal!.id),
            })
          );
        }
        return;
      }

      if (parsed.type === 'chat:send') {
        const principal = wsClients.get(ws);
        if (!principal) {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              error: 'Authentication required.',
            })
          );
          return;
        }

        const result = createChatMessage(
          principal,
          parsed.text,
          parsed.targetUserId
        );
        if (result.error) {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              error: result.error,
            })
          );
        }
      }
    });

    ws.on('close', () => {
      wsClients.delete(ws);
    });

    ws.on('error', () => {
      wsClients.delete(ws);
    });
  });

  processDailyProfits();
  const profitTimer = setInterval(() => {
    processDailyProfits();
  }, 60_000);
  profitTimer.unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Invest Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
