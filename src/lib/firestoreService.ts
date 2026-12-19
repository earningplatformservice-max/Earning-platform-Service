import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { UserAccount } from '../types/auth';
import {
  AdminAccount,
  AdminOverviewData,
  ChatMessage,
  ChatThreadSummary,
  HelpMessage,
  InvestProData,
  InvestRequest,
  InvitedMember,
  PaymentMethod,
  ProfitRecord,
} from '../types/investPro';
import {
  db,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
} from './firebase';

const PROFIT_INTERVAL_MS = 24 * 60 * 60 * 1000;
const ADMIN_INVITE_CODE = 'INVESTPRO';

interface FirestoreUserDoc {
  uid: string;
  fullName: string;
  provider: 'google';
  email: string;
  inviteCode: string;
  invitedBy?: string;
  balance: number;
  investedPrincipal: number;
  totalProfitEarned: number;
  lastProfitAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

interface FirestoreSettingsDoc {
  rate: number;
  autoProfitEnabled: boolean;
  updatedAt?: Timestamp;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function toIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value) {
    const d = (value as Timestamp).toDate();
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString();
    }
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function toMillis(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value) {
    return (value as Timestamp).toMillis();
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function generateInviteCode(uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = cleanUid.slice(-4).padStart(4, 'X');
  const rand = Math.random().toString(36).replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, '7');
  return `INV${suffix}${rand}`.slice(0, 12);
}

function sanitizeInviteCode(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 24);
}

function getEffectivePrincipal(user: FirestoreUserDoc): number {
  const stored = Number.isFinite(user.investedPrincipal)
    ? user.investedPrincipal
    : 0;
  const bal = Number.isFinite(user.balance) ? user.balance : 0;
  return Math.max(0, Math.min(stored, bal));
}

export async function checkIsAdminUser(firebaseUser: User): Promise<boolean> {
  if (isBootstrappedAdminEmail(firebaseUser.email)) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function resolveInviteCodeInfo(
  rawCode: string
): Promise<{ valid: boolean; inviterName: string | null; ownerUid?: string }> {
  const code = sanitizeInviteCode(rawCode);
  if (code.length < 4) {
    return { valid: false, inviterName: null };
  }
  try {
    const snap = await getDoc(doc(db, 'inviteCodes', code));
    if (snap.exists()) {
      const data = snap.data() as { ownerName?: string; ownerUid?: string };
      return {
        valid: true,
        inviterName: data.ownerName ?? 'Invest Pro Member',
        ownerUid: data.ownerUid,
      };
    }
    if (code === ADMIN_INVITE_CODE) {
      return { valid: true, inviterName: 'Invest Pro Admin' };
    }
    return { valid: false, inviterName: null };
  } catch {
    if (code === ADMIN_INVITE_CODE) {
      return { valid: true, inviterName: 'Invest Pro Admin' };
    }
    return { valid: false, inviterName: null };
  }
}

async function ensureAdminPlatformSetup(
  uid: string,
  fullName: string
): Promise<void> {
  try {
    const settingsRef = doc(db, 'settings', 'platform');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        rate: 8,
        autoProfitEnabled: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/platform');
  }

  try {
    const adminInviteRef = doc(db, 'inviteCodes', ADMIN_INVITE_CODE);
    const adminInviteSnap = await getDoc(adminInviteRef);
    if (!adminInviteSnap.exists()) {
      await setDoc(adminInviteRef, {
        code: ADMIN_INVITE_CODE,
        ownerUid: uid,
        ownerName: fullName || 'Invest Pro Admin',
        createdAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-fatal if already exists
  }
}

export async function syncFirebaseUserAccount(
  firebaseUser: User,
  inviteCodeInput?: string
): Promise<UserAccount> {
  const uid = firebaseUser.uid;
  const email = (firebaseUser.email || '').trim().toLowerCase();
  const displayName = (
    firebaseUser.displayName?.trim() ||
    email.split('@')[0] ||
    'Investor'
  ).slice(0, 120);
  const isAdmin = await checkIsAdminUser(firebaseUser);

  const userRef = doc(db, 'users', uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  let inviteCode = '';

  if (!userSnap.exists()) {
    inviteCode = generateInviteCode(uid);
    const cleanedRef = sanitizeInviteCode(inviteCodeInput);
    let inviterUid: string | undefined;
    let inviterCodeToSave: string | undefined;

    if (cleanedRef.length >= 4 && cleanedRef !== inviteCode) {
      const invInfo = await resolveInviteCodeInfo(cleanedRef);
      if (invInfo.valid && invInfo.ownerUid && invInfo.ownerUid !== uid) {
        inviterUid = invInfo.ownerUid;
        inviterCodeToSave = cleanedRef;
      }
    }

    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = {
      uid,
      fullName: displayName,
      provider: 'google',
      email,
      inviteCode,
      balance: 0,
      investedPrincipal: 0,
      totalProfitEarned: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (inviterCodeToSave) {
      userPayload.invitedBy = inviterCodeToSave;
    }

    batch.set(userRef, userPayload);
    batch.set(doc(db, 'inviteCodes', inviteCode), {
      code: inviteCode,
      ownerUid: uid,
      ownerName: displayName,
      createdAt: serverTimestamp(),
    });

    if (inviterUid && inviterCodeToSave) {
      batch.set(doc(db, 'referrals', uid), {
        userId: uid,
        fullName: displayName,
        invitedByCode: inviterCodeToSave,
        inviterUid,
        joinedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
    }
  } else {
    const existing = userSnap.data() as FirestoreUserDoc;
    inviteCode = existing.inviteCode || generateInviteCode(uid);
    try {
      const inviteSnap = await getDoc(doc(db, 'inviteCodes', inviteCode));
      if (!inviteSnap.exists()) {
        await setDoc(doc(db, 'inviteCodes', inviteCode), {
          code: inviteCode,
          ownerUid: uid,
          ownerName: existing.fullName || displayName,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Ignore transient invite index sync issues
    }
  }

  if (isAdmin) {
    await ensureAdminPlatformSetup(uid, displayName);
  }

  return {
    id: uid,
    fullName: displayName,
    provider: 'google',
    email,
    inviteCode,
    role: isAdmin ? 'admin' : 'user',
  };
}

async function fetchPlatformSettings(): Promise<{
  rate: number;
  autoProfitEnabled: boolean;
}> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) {
      return { rate: 8, autoProfitEnabled: true };
    }
    const data = snap.data() as Partial<FirestoreSettingsDoc>;
    return {
      rate:
        typeof data.rate === 'number' && Number.isFinite(data.rate)
          ? data.rate
          : 8,
      autoProfitEnabled:
        typeof data.autoProfitEnabled === 'boolean'
          ? data.autoProfitEnabled
          : true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/platform');
  }
}

async function processUserProfitIfDue(
  userDoc: FirestoreUserDoc,
  settings: { rate: number; autoProfitEnabled: boolean }
): Promise<boolean> {
  if (
    !settings.autoProfitEnabled ||
    !Number.isFinite(settings.rate) ||
    settings.rate <= 0
  ) {
    return false;
  }

  const principal = getEffectivePrincipal(userDoc);
  if (principal <= 0 || !userDoc.lastProfitAt) {
    return false;
  }

  const lastMs = toMillis(userDoc.lastProfitAt);
  if (lastMs <= 0) return false;

  const elapsedMs = Date.now() - lastMs;
  const daysElapsed = Math.floor(elapsedMs / PROFIT_INTERVAL_MS);
  if (daysElapsed < 1) {
    return false;
  }

  const daysToCredit = Math.min(daysElapsed, 365);
  const dailyProfit = roundCurrency((principal * settings.rate) / 100);
  const totalAdded = roundCurrency(dailyProfit * daysToCredit);
  if (totalAdded <= 0) {
    return false;
  }

  const batch = writeBatch(db);
  const userRef = doc(db, 'users', userDoc.uid);
  const profitId = makeDocId('prf');

  batch.update(userRef, {
    balance: roundCurrency(userDoc.balance + totalAdded),
    totalProfitEarned: roundCurrency((userDoc.totalProfitEarned || 0) + totalAdded),
    lastProfitAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'profits', profitId), {
    id: profitId,
    userId: userDoc.uid,
    userName: userDoc.fullName,
    principal,
    rate: settings.rate,
    amount: totalAdded,
    creditedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userDoc.uid}`);
  }
}

async function processAllUsersProfitIfDue(
  settings: { rate: number; autoProfitEnabled: boolean },
  users: FirestoreUserDoc[]
): Promise<boolean> {
  if (
    !settings.autoProfitEnabled ||
    !Number.isFinite(settings.rate) ||
    settings.rate <= 0
  ) {
    return false;
  }

  const nowMs = Date.now();
  const batch = writeBatch(db);
  let hasWrites = false;

  for (const userDoc of users) {
    const principal = getEffectivePrincipal(userDoc);
    if (principal <= 0) continue;

    if (!userDoc.lastProfitAt) {
      batch.update(doc(db, 'users', userDoc.uid), {
        lastProfitAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
      continue;
    }

    const lastMs = toMillis(userDoc.lastProfitAt);
    if (lastMs <= 0) continue;

    const daysElapsed = Math.floor((nowMs - lastMs) / PROFIT_INTERVAL_MS);
    if (daysElapsed < 1) continue;

    const daysToCredit = Math.min(daysElapsed, 365);
    const dailyProfit = roundCurrency((principal * settings.rate) / 100);
    const totalAdded = roundCurrency(dailyProfit * daysToCredit);
    if (totalAdded <= 0) continue;

    const profitId = makeDocId('prf');
    batch.update(doc(db, 'users', userDoc.uid), {
      balance: roundCurrency(userDoc.balance + totalAdded),
      totalProfitEarned: roundCurrency(
        (userDoc.totalProfitEarned || 0) + totalAdded
      ),
      lastProfitAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'profits', profitId), {
      id: profitId,
      userId: userDoc.uid,
      userName: userDoc.fullName,
      principal,
      rate: settings.rate,
      amount: totalAdded,
      creditedAt: serverTimestamp(),
    });
    hasWrites = true;
  }

  if (!hasWrites) return false;

  try {
    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'users');
  }
}

function mapAdminAccount(data: Record<string, unknown>, id: string): AdminAccount {
  return {
    id,
    method: data.method === 'Easypaisa' ? 'Easypaisa' : 'JazzCash',
    accountName: String(data.accountName || ''),
    accountNumber: String(data.accountNumber || ''),
  };
}

function mapRequest(data: Record<string, unknown>, id: string): InvestRequest {
  const status =
    data.status === 'Approved' || data.status === 'Rejected'
      ? data.status
      : 'Pending';
  return {
    id,
    userId: String(data.userId || ''),
    userName: String(data.userName || ''),
    userContact: String(data.userContact || ''),
    type: data.type === 'Withdrawal' ? 'Withdrawal' : 'Deposit',
    amount: Number(data.amount || 0),
    method: data.method === 'Easypaisa' ? 'Easypaisa' : 'JazzCash',
    accountName: String(data.accountName || ''),
    accountNumber: String(data.accountNumber || ''),
    info: String(data.info || ''),
    status,
    createdAt: toIso(data.createdAt),
    processedAt: data.processedAt ? toIso(data.processedAt) : undefined,
  };
}

function mapProfit(data: Record<string, unknown>, id: string): ProfitRecord {
  return {
    id,
    userId: String(data.userId || ''),
    userName: String(data.userName || ''),
    principal: Number(data.principal || 0),
    rate: Number(data.rate || 0),
    amount: Number(data.amount || 0),
    creditedAt: toIso(data.creditedAt),
  };
}

function mapHelp(data: Record<string, unknown>, id: string): HelpMessage {
  return {
    id,
    userId: String(data.userId || ''),
    userName: String(data.userName || ''),
    userContact: String(data.userContact || ''),
    message: String(data.message || ''),
    createdAt: toIso(data.createdAt),
  };
}

export async function fetchWorkspaceData(user: UserAccount): Promise<{
  dashboard: InvestProData;
  adminOverview: AdminOverviewData | null;
}> {
  const settings = await fetchPlatformSettings();

  let adminAccounts: AdminAccount[] = [];
  try {
    const accSnap = await getDocs(
      query(collection(db, 'adminAccounts'), orderBy('createdAt', 'asc'), limit(50))
    );
    adminAccounts = accSnap.docs.map((d) => mapAdminAccount(d.data(), d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adminAccounts');
  }

  let invitedUsers: InvitedMember[] = [];
  try {
    const refSnap = await getDocs(
      query(
        collection(db, 'referrals'),
        where('inviterUid', '==', user.id),
        limit(100)
      )
    );
    invitedUsers = refSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          fullName: String(data.fullName || 'Member'),
          joinedAt: toIso(data.joinedAt),
        };
      })
      .sort((a, b) => (a.joinedAt < b.joinedAt ? -1 : 1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'referrals');
  }

  const inviteSummary = {
    inviteCode: user.inviteCode || ADMIN_INVITE_CODE,
    invitedCount: invitedUsers.length,
    invitedUsers,
  };

  if (user.role === 'admin') {
    let usersList: FirestoreUserDoc[] = [];
    try {
      const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
      usersList = usersSnap.docs.map((d) => d.data() as FirestoreUserDoc);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }

    const credited = await processAllUsersProfitIfDue(settings, usersList);
    if (credited) {
      try {
        const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
        usersList = usersSnap.docs.map((d) => d.data() as FirestoreUserDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    }

    let requests: InvestRequest[] = [];
    try {
      const reqSnap = await getDocs(
        query(collection(db, 'requests'), orderBy('createdAt', 'asc'), limit(200))
      );
      requests = reqSnap.docs.map((d) => mapRequest(d.data(), d.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'requests');
    }

    let profits: ProfitRecord[] = [];
    try {
      const prfSnap = await getDocs(
        query(collection(db, 'profits'), orderBy('creditedAt', 'asc'), limit(200))
      );
      profits = prfSnap.docs.map((d) => mapProfit(d.data(), d.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'profits');
    }

    let help: HelpMessage[] = [];
    try {
      const helpSnap = await getDocs(
        query(collection(db, 'helpMessages'), orderBy('createdAt', 'asc'), limit(100))
      );
      help = helpSnap.docs.map((d) => mapHelp(d.data(), d.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'helpMessages');
    }

    const totalUserBalances = roundCurrency(
      usersList.reduce((sum, u) => sum + (Number(u.balance) || 0), 0)
    );
    const totalActivePrincipal = roundCurrency(
      usersList.reduce((sum, u) => sum + getEffectivePrincipal(u), 0)
    );
    const totalProfitPaid = roundCurrency(
      profits.reduce((sum, p) => sum + p.amount, 0)
    );

    const dashboard: InvestProData = {
      balance: totalUserBalances,
      rate: settings.rate,
      autoProfitEnabled: settings.autoProfitEnabled,
      activePrincipal: totalActivePrincipal,
      totalProfitEarned: totalProfitPaid,
      nextProfitAt: null,
      profits,
      adminAccounts,
      requests,
      help,
      inviteSummary,
    };

    const adminOverview: AdminOverviewData = {
      rate: settings.rate,
      autoProfitEnabled: settings.autoProfitEnabled,
      adminAccounts,
      requests,
      help,
      profits,
      usersCount: usersList.length,
      totalUserBalances,
      totalActivePrincipal,
      totalProfitPaid,
    };

    return { dashboard, adminOverview };
  }

  // Standard User Dashboard
  let userDoc: FirestoreUserDoc | null = null;
  try {
    const uSnap = await getDoc(doc(db, 'users', user.id));
    if (uSnap.exists()) {
      userDoc = uSnap.data() as FirestoreUserDoc;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.id}`);
  }

  if (userDoc) {
    const credited = await processUserProfitIfDue(userDoc, settings);
    if (credited) {
      try {
        const refreshed = await getDoc(doc(db, 'users', user.id));
        if (refreshed.exists()) {
          userDoc = refreshed.data() as FirestoreUserDoc;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.id}`);
      }
    }
  }

  let requests: InvestRequest[] = [];
  try {
    const reqSnap = await getDocs(
      query(
        collection(db, 'requests'),
        where('userId', '==', user.id),
        limit(100)
      )
    );
    requests = reqSnap.docs
      .map((d) => mapRequest(d.data(), d.id))
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'requests');
  }

  let profits: ProfitRecord[] = [];
  try {
    const prfSnap = await getDocs(
      query(
        collection(db, 'profits'),
        where('userId', '==', user.id),
        limit(100)
      )
    );
    profits = prfSnap.docs
      .map((d) => mapProfit(d.data(), d.id))
      .sort((a, b) => (a.creditedAt < b.creditedAt ? -1 : 1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'profits');
  }

  let help: HelpMessage[] = [];
  try {
    const helpSnap = await getDocs(
      query(
        collection(db, 'helpMessages'),
        where('userId', '==', user.id),
        limit(50)
      )
    );
    help = helpSnap.docs
      .map((d) => mapHelp(d.data(), d.id))
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'helpMessages');
  }

  const balance = userDoc ? Number(userDoc.balance || 0) : 0;
  const activePrincipal = userDoc ? getEffectivePrincipal(userDoc) : 0;
  const totalProfitEarned = userDoc ? Number(userDoc.totalProfitEarned || 0) : 0;
  const nextProfitAt =
    activePrincipal > 0 &&
    settings.autoProfitEnabled &&
    userDoc?.lastProfitAt
      ? new Date(
          toMillis(userDoc.lastProfitAt) + PROFIT_INTERVAL_MS
        ).toISOString()
      : null;

  return {
    dashboard: {
      balance,
      rate: settings.rate,
      autoProfitEnabled: settings.autoProfitEnabled,
      activePrincipal,
      totalProfitEarned,
      nextProfitAt,
      profits,
      adminAccounts,
      requests,
      help,
      inviteSummary,
    },
    adminOverview: null,
  };
}

export async function submitDepositFirestore(
  user: UserAccount,
  payload: {
    amount: number;
    method: PaymentMethod;
    accountName: string;
    accountNumber: string;
    trx: string;
  }
): Promise<void> {
  const id = makeDocId('req');
  try {
    await setDoc(doc(db, 'requests', id), {
      id,
      userId: user.id,
      userName: user.fullName.trim().slice(0, 120),
      userContact: (user.email ?? user.phone ?? '').slice(0, 160),
      type: 'Deposit',
      amount: payload.amount,
      method: payload.method,
      accountName: payload.accountName.trim().slice(0, 120),
      accountNumber: payload.accountNumber.trim().slice(0, 30),
      info: payload.trx.trim().slice(0, 200),
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `requests/${id}`);
  }
}

export async function submitWithdrawalFirestore(
  user: UserAccount,
  payload: {
    amount: number;
    method: PaymentMethod;
    accountName: string;
    accountNumber: string;
    note: string;
  }
): Promise<void> {
  const id = makeDocId('req');
  try {
    await setDoc(doc(db, 'requests', id), {
      id,
      userId: user.id,
      userName: user.fullName.trim().slice(0, 120),
      userContact: (user.email ?? user.phone ?? '').slice(0, 160),
      type: 'Withdrawal',
      amount: payload.amount,
      method: payload.method,
      accountName: payload.accountName.trim().slice(0, 120),
      accountNumber: payload.accountNumber.trim().slice(0, 30),
      info: payload.note.trim().slice(0, 200),
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `requests/${id}`);
  }
}

export async function submitHelpFirestore(
  user: UserAccount,
  message: string
): Promise<void> {
  const id = makeDocId('help');
  try {
    await setDoc(doc(db, 'helpMessages', id), {
      id,
      userId: user.id,
      userName: user.fullName.trim().slice(0, 120),
      userContact: (user.email ?? user.phone ?? '').slice(0, 160),
      message: message.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `helpMessages/${id}`);
  }
}

export async function saveRateFirestore(rate: number): Promise<void> {
  const settings = await fetchPlatformSettings();
  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
    const usersList = usersSnap.docs.map((d) => d.data() as FirestoreUserDoc);
    await processAllUsersProfitIfDue(settings, usersList);
  } catch {
    // Continue updating rate
  }

  try {
    await setDoc(doc(db, 'settings', 'platform'), {
      rate,
      autoProfitEnabled: settings.autoProfitEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/platform');
  }
}

export async function toggleAutoProfitFirestore(enabled: boolean): Promise<void> {
  const settings = await fetchPlatformSettings();
  let usersList: FirestoreUserDoc[] = [];
  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
    usersList = usersSnap.docs.map((d) => d.data() as FirestoreUserDoc);
    if (settings.autoProfitEnabled) {
      await processAllUsersProfitIfDue(settings, usersList);
    }
  } catch {
    // Ignore transient profit pass error
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'platform'), {
    rate: settings.rate,
    autoProfitEnabled: enabled,
    updatedAt: serverTimestamp(),
  });

  if (enabled) {
    for (const u of usersList) {
      if (getEffectivePrincipal(u) > 0) {
        batch.update(doc(db, 'users', u.uid), {
          lastProfitAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/platform');
  }
}

export async function addAdminAccountFirestore(payload: {
  method: PaymentMethod;
  accountName: string;
  accountNumber: string;
}): Promise<void> {
  const id = makeDocId('acc');
  try {
    await setDoc(doc(db, 'adminAccounts', id), {
      id,
      method: payload.method,
      accountName: payload.accountName.trim().slice(0, 120),
      accountNumber: payload.accountNumber.trim().slice(0, 30),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `adminAccounts/${id}`);
  }
}

export async function removeAdminAccountFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'adminAccounts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `adminAccounts/${id}`);
  }
}

export async function approveRequestFirestore(
  requestId: string
): Promise<'Deposit' | 'Withdrawal'> {
  const reqRef = doc(db, 'requests', requestId);
  let reqSnap;
  try {
    reqSnap = await getDoc(reqRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `requests/${requestId}`);
  }

  if (!reqSnap.exists()) {
    throw new Error('Request not found.');
  }
  const reqData = reqSnap.data() as Record<string, unknown>;
  if (reqData.status !== 'Pending') {
    throw new Error('Request has already been processed.');
  }

  const ownerId = String(reqData.userId || '');
  const reqType = reqData.type === 'Withdrawal' ? 'Withdrawal' : 'Deposit';
  const amount = Number(reqData.amount || 0);

  const ownerRef = doc(db, 'users', ownerId);
  let ownerSnap;
  try {
    ownerSnap = await getDoc(ownerRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${ownerId}`);
  }
  if (!ownerSnap.exists()) {
    throw new Error('Request owner account not found.');
  }
  const owner = ownerSnap.data() as FirestoreUserDoc;

  if (reqType === 'Withdrawal' && amount > owner.balance) {
    throw new Error('Insufficient user balance to approve withdrawal.');
  }

  const batch = writeBatch(db);

  if (reqType === 'Deposit') {
    const prevPrincipal = getEffectivePrincipal(owner);
    const nextBalance = roundCurrency(owner.balance + amount);
    const nextPrincipal = roundCurrency(prevPrincipal + amount);
    const userUpdate: Record<string, unknown> = {
      balance: nextBalance,
      investedPrincipal: nextPrincipal,
      updatedAt: serverTimestamp(),
    };
    if (prevPrincipal <= 0 || !owner.lastProfitAt) {
      userUpdate.lastProfitAt = serverTimestamp();
    }
    batch.update(ownerRef, userUpdate);
  } else {
    const nextBalance = roundCurrency(owner.balance - amount);
    const nextPrincipal =
      nextBalance < (owner.investedPrincipal || 0)
        ? nextBalance
        : owner.investedPrincipal || 0;
    batch.update(ownerRef, {
      balance: nextBalance,
      investedPrincipal: nextPrincipal,
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(reqRef, {
    status: 'Approved',
    processedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
  }

  return reqType;
}

export async function rejectRequestFirestore(
  requestId: string
): Promise<'Deposit' | 'Withdrawal'> {
  const reqRef = doc(db, 'requests', requestId);
  let reqSnap;
  try {
    reqSnap = await getDoc(reqRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `requests/${requestId}`);
  }

  if (!reqSnap.exists()) {
    throw new Error('Request not found.');
  }
  const reqData = reqSnap.data() as Record<string, unknown>;
  if (reqData.status !== 'Pending') {
    throw new Error('Request has already been processed.');
  }

  const reqType = reqData.type === 'Withdrawal' ? 'Withdrawal' : 'Deposit';
  try {
    await updateDoc(reqRef, {
      status: 'Rejected',
      processedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
  }

  return reqType;
}

export async function resetLedgerFirestore(): Promise<void> {
  const collectionsToClear = [
    'requests',
    'profits',
    'helpMessages',
    'adminAccounts',
  ] as const;

  const batch = writeBatch(db);

  for (const colName of collectionsToClear) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(200)));
      for (const d of snap.docs) {
        batch.delete(d.ref);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
    }
  }

  try {
    const threadsSnap = await getDocs(
      query(collection(db, 'chatThreads'), limit(100))
    );
    for (const threadDoc of threadsSnap.docs) {
      const msgsSnap = await getDocs(
        query(collection(db, 'chatThreads', threadDoc.id, 'messages'), limit(200))
      );
      for (const msgDoc of msgsSnap.docs) {
        batch.delete(msgDoc.ref);
      }
      batch.delete(threadDoc.ref);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'chatThreads');
  }

  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
    for (const uDoc of usersSnap.docs) {
      batch.update(uDoc.ref, {
        balance: 0,
        investedPrincipal: 0,
        totalProfitEarned: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  batch.set(doc(db, 'settings', 'platform'), {
    rate: 8,
    autoProfitEnabled: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'resetLedger');
  }
}

// --- Real-Time Firestore Live Support Chat ---

export function subscribeChatMessagesFirestore(
  threadUserId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `chatThreads/${threadUserId}/messages`;
  const threadRef = doc(db, 'chatThreads', threadUserId);

  let unsubMessages: Unsubscribe | null = null;
  let cancelled = false;

  const attachMessagesListener = () => {
    if (cancelled || unsubMessages) return;
    const q = query(
      collection(db, 'chatThreads', threadUserId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    unsubMessages = onSnapshot(
      q,
      (snapshot) => {
        const msgs: ChatMessage[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || threadUserId),
            userName: '',
            userContact: '',
            senderRole: data.senderRole === 'admin' ? 'admin' : 'user',
            senderName: String(data.senderName || 'User'),
            text: String(data.text || ''),
            createdAt: toIso(data.createdAt),
          };
        });
        onMessages(msgs);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );
  };

  const unsubThread = onSnapshot(
    threadRef,
    (snap) => {
      if (cancelled) return;
      if (!snap.exists()) {
        onMessages([]);
        return;
      }
      attachMessagesListener();
    },
    (err) => {
      if (cancelled) return;
      try {
        handleFirestoreError(err, OperationType.GET, `chatThreads/${threadUserId}`);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  );

  return () => {
    cancelled = true;
    unsubThread();
    unsubMessages?.();
  };
}

export async function fetchAdminChatThreadsFirestore(): Promise<
  ChatThreadSummary[]
> {
  let usersList: FirestoreUserDoc[] = [];
  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
    usersList = usersSnap.docs.map((d) => d.data() as FirestoreUserDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  let threadsMap = new Map<string, ChatThreadSummary>();
  try {
    const threadSnap = await getDocs(
      query(collection(db, 'chatThreads'), orderBy('lastAt', 'desc'), limit(200))
    );
    for (const d of threadSnap.docs) {
      const data = d.data();
      threadsMap.set(d.id, {
        userId: d.id,
        userName: String(data.userName || 'User'),
        userContact: String(data.userContact || ''),
        provider: 'google',
        lastMessage: String(data.lastMessage || ''),
        lastAt: toIso(data.lastAt),
        messageCount: Number(data.messageCount || 0),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'chatThreads');
  }

  for (const u of usersList) {
    if (!threadsMap.has(u.uid)) {
      threadsMap.set(u.uid, {
        userId: u.uid,
        userName: u.fullName,
        userContact: u.email,
        provider: 'google',
        lastMessage: '',
        lastAt: toIso(u.createdAt),
        messageCount: 0,
      });
    }
  }

  return Array.from(threadsMap.values()).sort((a, b) =>
    a.lastAt < b.lastAt ? 1 : -1
  );
}

export function subscribeAdminChatThreadsFirestore(
  onThreads: (threads: ChatThreadSummary[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'chatThreads'),
    orderBy('lastAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    async () => {
      try {
        const merged = await fetchAdminChatThreadsFirestore();
        onThreads(merged);
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'chatThreads');
      } catch (wrapped) {
        onError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  );
}

export async function sendChatMessageFirestore(
  sender: UserAccount,
  rawText: string,
  targetThread?: { userId: string; userName: string; userContact: string }
): Promise<void> {
  const text = rawText.trim().slice(0, 1000);
  if (!text) {
    throw new Error('Write a message before sending.');
  }

  const isAdmin = sender.role === 'admin';
  const threadUserId = isAdmin ? targetThread?.userId ?? '' : sender.id;
  if (!threadUserId) {
    throw new Error('Select a user conversation before sending a reply.');
  }

  const threadUserName = (
    isAdmin ? targetThread?.userName || 'User' : sender.fullName
  ).slice(0, 120);
  const threadUserContact = (
    isAdmin ? targetThread?.userContact || '' : sender.email ?? ''
  ).slice(0, 160);

  const threadRef = doc(db, 'chatThreads', threadUserId);
  const msgId = makeDocId('chat');
  const msgRef = doc(db, 'chatThreads', threadUserId, 'messages', msgId);

  let threadExists = false;
  try {
    const snap = await getDoc(threadRef);
    threadExists = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `chatThreads/${threadUserId}`);
  }

  const batch = writeBatch(db);
  if (!threadExists) {
    batch.set(threadRef, {
      userId: threadUserId,
      userName: threadUserName,
      userContact: threadUserContact,
      lastMessage: text,
      lastAt: serverTimestamp(),
      messageCount: 1,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(threadRef, {
      userName: threadUserName,
      userContact: threadUserContact,
      lastMessage: text,
      lastAt: serverTimestamp(),
      messageCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(msgRef, {
    id: msgId,
    userId: threadUserId,
    senderUid: sender.id,
    senderRole: isAdmin ? 'admin' : 'user',
    senderName: (isAdmin ? 'Super Admin' : sender.fullName).slice(0, 120),
    text,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `chatThreads/${threadUserId}/messages/${msgId}`
    );
  }
}
