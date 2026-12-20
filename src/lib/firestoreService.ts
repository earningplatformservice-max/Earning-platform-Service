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
import { AuthProviderType, UserAccount } from '../types/auth';
import {
  AdminAccount,
  AdminOverviewData,
  ChatMessage,
  ChatThreadSummary,
  HelpMessage,
  INVESTMENT_PLANS,
  InvestProData,
  InvestRequest,
  InvitedMember,
  PaymentMethod,
  PLAN_DURATION_DAYS,
  ProfitRecord,
  PurchasedPlan,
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
  avatarId?: string;
  provider: AuthProviderType;
  email?: string;
  phone?: string;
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

const pendingUserSyncs = new Map<string, Promise<UserAccount>>();
let pendingInviteCodeInput: string | undefined;

export function setPendingInviteCode(raw?: string): void {
  const cleaned = sanitizeInviteCode(raw);
  pendingInviteCodeInput = cleaned.length >= 4 ? cleaned : undefined;
}

function generateInviteCode(uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = cleanUid.slice(-4).padStart(4, 'X');
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
      : Math.random().toString(36).replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(6, '7');
  return `INV${suffix}${rand}`.slice(0, 14);
}

function sanitizeInviteCode(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 24);
}

function getNextPlanPayoutIso(plan: PurchasedPlan): string | null {
  if (plan.status !== 'Active' || plan.daysCredited >= plan.durationDays) {
    return null;
  }
  const lastMs = toMillis(plan.lastProfitAt);
  if (lastMs <= 0) return null;
  return new Date(lastMs + PROFIT_INTERVAL_MS).toISOString();
}

export function detectAuthProvider(firebaseUser: User): AuthProviderType {
  const providerIds = (firebaseUser.providerData || []).map((p) => p.providerId);
  if (providerIds.includes('google.com')) return 'google';
  if (providerIds.includes('facebook.com')) return 'facebook';
  if (providerIds.includes('phone') || Boolean(firebaseUser.phoneNumber)) {
    return 'phone';
  }
  return 'email';
}

export function isPasswordOnlyUnverifiedUser(firebaseUser: User): boolean {
  const providerIds = (firebaseUser.providerData || []).map((p) => p.providerId);
  const isPasswordProvider =
    providerIds.includes('password') &&
    !providerIds.includes('google.com') &&
    !providerIds.includes('facebook.com') &&
    !providerIds.includes('phone');
  return isPasswordProvider && !firebaseUser.emailVerified;
}

export function checkIsAdminUser(firebaseUser: User): boolean {
  return Boolean(
    firebaseUser.emailVerified && isBootstrappedAdminEmail(firebaseUser.email)
  );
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

async function performSyncFirebaseUserAccount(
  firebaseUser: User,
  inviteCodeInput?: string
): Promise<UserAccount> {
  const uid = firebaseUser.uid;
  const provider = detectAuthProvider(firebaseUser);
  const rawEmail = (firebaseUser.email || '').trim().toLowerCase();
  const validEmail = rawEmail.length >= 3 && rawEmail.length <= 160 ? rawEmail : undefined;
  const rawPhone = (firebaseUser.phoneNumber || '').trim();
  const validPhone =
    rawPhone.length >= 10 &&
    rawPhone.length <= 20 &&
    /^\+?[0-9]{10,18}$/.test(rawPhone)
      ? rawPhone
      : undefined;
  const displayName = (
    firebaseUser.displayName?.trim() ||
    (validEmail ? validEmail.split('@')[0] : '') ||
    (validPhone ? `Member ${validPhone.slice(-4)}` : 'Investor')
  ).slice(0, 120);
  const isAdmin = checkIsAdminUser(firebaseUser);
  const effectiveInviteInput = inviteCodeInput || pendingInviteCodeInput;

  const userRef = doc(db, 'users', uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  let inviteCode = '';
  let resolvedFullName = displayName;
  let resolvedProvider: AuthProviderType = provider;
  let resolvedEmail: string | undefined = validEmail;
  let resolvedPhone: string | undefined = validPhone;

  if (!userSnap.exists()) {
    inviteCode = generateInviteCode(uid);
    const cleanedRef = sanitizeInviteCode(effectiveInviteInput);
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
      provider,
      inviteCode,
      balance: 0,
      investedPrincipal: 0,
      totalProfitEarned: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (validEmail) {
      userPayload.email = validEmail;
    }
    if (validPhone) {
      userPayload.phone = validPhone;
    }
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
      pendingInviteCodeInput = undefined;
    } catch (err) {
      // Handle cross-tab race where the user profile was just created by another tab
      try {
        const retrySnap = await getDoc(userRef);
        if (retrySnap.exists()) {
          const existing = retrySnap.data() as FirestoreUserDoc;
          inviteCode = existing.inviteCode || inviteCode;
          pendingInviteCodeInput = undefined;
        } else {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      } catch (retryErr) {
        if (retryErr instanceof Error && retryErr.message.startsWith('{')) {
          throw retryErr;
        }
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
      }
    }
  } else {
    const existing = userSnap.data() as FirestoreUserDoc;
    inviteCode = existing.inviteCode || generateInviteCode(uid);
    resolvedFullName = existing.fullName || displayName;
    resolvedProvider = existing.provider || provider;
    resolvedEmail = existing.email || validEmail;
    resolvedPhone = existing.phone || validPhone;
    pendingInviteCodeInput = undefined;
    try {
      const inviteSnap = await getDoc(doc(db, 'inviteCodes', inviteCode));
      if (!inviteSnap.exists()) {
        await setDoc(doc(db, 'inviteCodes', inviteCode), {
          code: inviteCode,
          ownerUid: uid,
          ownerName: resolvedFullName,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Ignore transient invite index sync issues
    }
  }

  if (isAdmin) {
    await ensureAdminPlatformSetup(uid, resolvedFullName);
  }

  let resolvedAvatarId: string | undefined;
  if (userSnap.exists()) {
    resolvedAvatarId = (userSnap.data() as FirestoreUserDoc).avatarId;
  }

  const account: UserAccount = {
    id: uid,
    fullName: resolvedFullName,
    provider: resolvedProvider,
    inviteCode,
    role: isAdmin ? 'admin' : 'user',
  };
  if (resolvedAvatarId) account.avatarId = resolvedAvatarId;
  if (resolvedEmail) account.email = resolvedEmail;
  if (resolvedPhone) account.phone = resolvedPhone;
  return account;
}

export async function updateUserProfileFirestore(
  userId: string,
  payload: { fullName?: string; avatarId?: string }
): Promise<{ fullName?: string; avatarId?: string }> {
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  const result: { fullName?: string; avatarId?: string } = {};

  if (typeof payload.fullName === 'string') {
    const clean = payload.fullName.trim().slice(0, 120);
    if (!clean) {
      throw new Error('Please enter a valid name.');
    }
    updates.fullName = clean;
    result.fullName = clean;
  }

  if (typeof payload.avatarId === 'string') {
    const allowed = new Set([
      'cartoon-1',
      'cartoon-2',
      'cartoon-3',
      'cartoon-4',
      'cartoon-5',
      'cartoon-6',
    ]);
    if (!allowed.has(payload.avatarId)) {
      throw new Error('Selected avatar is not valid.');
    }
    updates.avatarId = payload.avatarId;
    result.avatarId = payload.avatarId;
  }

  try {
    await updateDoc(doc(db, 'users', userId), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }

  return result;
}

export function syncFirebaseUserAccount(
  firebaseUser: User,
  inviteCodeInput?: string
): Promise<UserAccount> {
  if (inviteCodeInput) {
    setPendingInviteCode(inviteCodeInput);
  }
  const existing = pendingUserSyncs.get(firebaseUser.uid);
  if (existing) {
    return existing;
  }
  const promise = performSyncFirebaseUserAccount(
    firebaseUser,
    inviteCodeInput
  ).finally(() => {
    pendingUserSyncs.delete(firebaseUser.uid);
  });
  pendingUserSyncs.set(firebaseUser.uid, promise);
  return promise;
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

function mapUserPlan(data: Record<string, unknown>, id: string): PurchasedPlan {
  const durationDays = Number(data.durationDays || PLAN_DURATION_DAYS);
  const daysCredited = Number(data.daysCredited || 0);
  const status =
    data.status === 'Completed' || daysCredited >= durationDays
      ? 'Completed'
      : 'Active';
  const lastProfitAt = toIso(data.lastProfitAt);
  const basePlan: PurchasedPlan = {
    id,
    userId: String(data.userId || ''),
    userName: String(data.userName || 'Member'),
    planId: String(data.planId || ''),
    planName: String(data.planName || 'Plan'),
    amount: Number(data.amount || 0),
    dailyRate: Number(data.dailyRate || 8),
    dailyProfit: Number(data.dailyProfit || 0),
    durationDays,
    daysCredited,
    totalEarned: Number(data.totalEarned || 0),
    status,
    purchasedAt: toIso(data.purchasedAt),
    lastProfitAt,
    nextProfitAt: null,
  };
  basePlan.nextProfitAt = getNextPlanPayoutIso(basePlan);
  return basePlan;
}

export async function purchasePlanFirestore(
  user: UserAccount,
  planId: string
): Promise<void> {
  const plan = INVESTMENT_PLANS.find((p) => p.id === planId);
  if (!plan) {
    throw new Error('Selected plan is not available.');
  }

  const userRef = doc(db, 'users', user.id);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.id}`);
  }
  if (!userSnap.exists()) {
    throw new Error('Account record not found.');
  }
  const userDoc = userSnap.data() as FirestoreUserDoc;
  const currentBalance = Number(userDoc.balance || 0);
  if (currentBalance < plan.amount) {
    throw new Error(
      `Insufficient available balance. Deposit at least Rs. ${(plan.amount - currentBalance).toFixed(2)} more to purchase ${plan.name}.`
    );
  }

  const userPlanId = makeDocId('pln');
  const nextBalance = roundCurrency(currentBalance - plan.amount);
  const batch = writeBatch(db);

  batch.set(doc(db, 'userPlans', userPlanId), {
    id: userPlanId,
    userId: user.id,
    userName: (userDoc.fullName || user.fullName || 'Member').slice(0, 120),
    planId: plan.id,
    planName: plan.name,
    amount: plan.amount,
    dailyRate: plan.dailyRate,
    dailyProfit: plan.dailyProfit,
    durationDays: PLAN_DURATION_DAYS,
    daysCredited: 0,
    totalEarned: 0,
    status: 'Active',
    purchasedAt: serverTimestamp(),
    lastProfitAt: serverTimestamp(),
  });

  batch.update(userRef, {
    balance: nextBalance,
    lastPlanId: userPlanId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `userPlans/${userPlanId}`);
  }
}

async function processUserPlanProfitsIfDue(
  userDoc: FirestoreUserDoc,
  userPlans: PurchasedPlan[]
): Promise<boolean> {
  const nowMs = Date.now();
  let runningBalance = Number(userDoc.balance || 0);
  let runningTotalProfit = Number(userDoc.totalProfitEarned || 0);
  let anyCredited = false;

  for (const plan of userPlans) {
    if (plan.status !== 'Active' || plan.daysCredited >= plan.durationDays) {
      continue;
    }
    const lastMs = toMillis(plan.lastProfitAt);
    if (lastMs <= 0) continue;

    const daysElapsed = Math.floor((nowMs - lastMs) / PROFIT_INTERVAL_MS);
    if (daysElapsed < 1) continue;

    const remainingDays = Math.max(0, plan.durationDays - plan.daysCredited);
    const daysToCredit = Math.min(daysElapsed, remainingDays);
    if (daysToCredit < 1) continue;

    const addedProfit = roundCurrency(plan.dailyProfit * daysToCredit);
    if (addedProfit <= 0) continue;

    const nextDays = plan.daysCredited + daysToCredit;
    const nextPlanEarned = roundCurrency(plan.totalEarned + addedProfit);
    const nextStatus = nextDays >= plan.durationDays ? 'Completed' : 'Active';
    const nextBalance = roundCurrency(runningBalance + addedProfit);
    const nextTotalProfit = roundCurrency(runningTotalProfit + addedProfit);
    const profitId = makeDocId('prf');

    const batch = writeBatch(db);
    batch.update(doc(db, 'userPlans', plan.id), {
      daysCredited: nextDays,
      totalEarned: nextPlanEarned,
      lastProfitAt: serverTimestamp(),
      status: nextStatus,
    });
    batch.update(doc(db, 'users', userDoc.uid), {
      balance: nextBalance,
      totalProfitEarned: nextTotalProfit,
      lastProfitAt: serverTimestamp(),
      lastProfitPlanId: plan.id,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'profits', profitId), {
      id: profitId,
      userId: userDoc.uid,
      userName: userDoc.fullName,
      planName: plan.planName,
      principal: plan.amount,
      rate: plan.dailyRate,
      amount: addedProfit,
      creditedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      runningBalance = nextBalance;
      runningTotalProfit = nextTotalProfit;
      anyCredited = true;
    } catch {
      // Stop claiming further plans if a transient/clock rule rejected this one
      break;
    }
  }

  return anyCredited;
}

async function processAllUsersPlanProfitsIfDue(
  usersList: FirestoreUserDoc[],
  allPlans: PurchasedPlan[]
): Promise<boolean> {
  const usersMap = new Map<string, FirestoreUserDoc>();
  for (const u of usersList) {
    usersMap.set(u.uid, u);
  }

  const nowMs = Date.now();
  let anyCredited = false;

  for (const plan of allPlans) {
    if (plan.status !== 'Active' || plan.daysCredited >= plan.durationDays) {
      continue;
    }
    const owner = usersMap.get(plan.userId);
    if (!owner) continue;

    const lastMs = toMillis(plan.lastProfitAt);
    if (lastMs <= 0) continue;

    const daysElapsed = Math.floor((nowMs - lastMs) / PROFIT_INTERVAL_MS);
    if (daysElapsed < 1) continue;

    const remainingDays = Math.max(0, plan.durationDays - plan.daysCredited);
    const daysToCredit = Math.min(daysElapsed, remainingDays);
    if (daysToCredit < 1) continue;

    const addedProfit = roundCurrency(plan.dailyProfit * daysToCredit);
    if (addedProfit <= 0) continue;

    const nextDays = plan.daysCredited + daysToCredit;
    const nextPlanEarned = roundCurrency(plan.totalEarned + addedProfit);
    const nextStatus = nextDays >= plan.durationDays ? 'Completed' : 'Active';
    const nextBalance = roundCurrency((Number(owner.balance) || 0) + addedProfit);
    const nextTotalProfit = roundCurrency(
      (Number(owner.totalProfitEarned) || 0) + addedProfit
    );
    const profitId = makeDocId('prf');

    const batch = writeBatch(db);
    batch.update(doc(db, 'userPlans', plan.id), {
      daysCredited: nextDays,
      totalEarned: nextPlanEarned,
      lastProfitAt: serverTimestamp(),
      status: nextStatus,
    });
    batch.update(doc(db, 'users', owner.uid), {
      balance: nextBalance,
      totalProfitEarned: nextTotalProfit,
      lastProfitAt: serverTimestamp(),
      lastProfitPlanId: plan.id,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'profits', profitId), {
      id: profitId,
      userId: owner.uid,
      userName: owner.fullName,
      planName: plan.planName,
      principal: plan.amount,
      rate: plan.dailyRate,
      amount: addedProfit,
      creditedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      owner.balance = nextBalance;
      owner.totalProfitEarned = nextTotalProfit;
      anyCredited = true;
    } catch {
      // Skip if clock skew or already credited
    }
  }

  return anyCredited;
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
    hasProof: Boolean(data.hasProof),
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
    planName: data.planName ? String(data.planName) : undefined,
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

    let allPlans: PurchasedPlan[] = [];
    try {
      const plansSnap = await getDocs(
        query(collection(db, 'userPlans'), orderBy('purchasedAt', 'desc'), limit(200))
      );
      allPlans = plansSnap.docs.map((d) => mapUserPlan(d.data(), d.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'userPlans');
    }

    const credited = await processAllUsersPlanProfitsIfDue(usersList, allPlans);
    if (credited) {
      try {
        const [usersSnap, plansSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(200))),
          getDocs(
            query(collection(db, 'userPlans'), orderBy('purchasedAt', 'desc'), limit(200))
          ),
        ]);
        usersList = usersSnap.docs.map((d) => d.data() as FirestoreUserDoc);
        allPlans = plansSnap.docs.map((d) => mapUserPlan(d.data(), d.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'userPlans');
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

    const activePlans = allPlans.filter((p) => p.status === 'Active');
    const totalUserBalances = roundCurrency(
      usersList.reduce((sum, u) => sum + (Number(u.balance) || 0), 0)
    );
    const totalActivePrincipal = roundCurrency(
      activePlans.reduce((sum, p) => sum + p.amount, 0)
    );
    const totalDailyProfit = roundCurrency(
      activePlans.reduce((sum, p) => sum + p.dailyProfit, 0)
    );
    const totalProfitPaid = roundCurrency(
      profits.reduce((sum, p) => sum + p.amount, 0)
    );

    const dashboard: InvestProData = {
      balance: totalUserBalances,
      rate: 8,
      autoProfitEnabled: true,
      activePrincipal: totalActivePrincipal,
      totalProfitEarned: totalProfitPaid,
      dailyAutoProfit: totalDailyProfit,
      nextProfitAt: null,
      purchasedPlans: allPlans,
      profits,
      adminAccounts,
      requests,
      help,
      inviteSummary,
    };

    const adminOverview: AdminOverviewData = {
      rate: 8,
      autoProfitEnabled: true,
      adminAccounts,
      requests,
      help,
      profits,
      userPlans: allPlans,
      usersCount: usersList.length,
      activePlansCount: activePlans.length,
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

  let purchasedPlans: PurchasedPlan[] = [];
  try {
    const plansSnap = await getDocs(
      query(
        collection(db, 'userPlans'),
        where('userId', '==', user.id),
        limit(100)
      )
    );
    purchasedPlans = plansSnap.docs
      .map((d) => mapUserPlan(d.data(), d.id))
      .sort((a, b) => (a.purchasedAt < b.purchasedAt ? 1 : -1));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'userPlans');
  }

  if (userDoc && purchasedPlans.length > 0) {
    const credited = await processUserPlanProfitsIfDue(userDoc, purchasedPlans);
    if (credited) {
      try {
        const [refreshedUser, refreshedPlans] = await Promise.all([
          getDoc(doc(db, 'users', user.id)),
          getDocs(
            query(
              collection(db, 'userPlans'),
              where('userId', '==', user.id),
              limit(100)
            )
          ),
        ]);
        if (refreshedUser.exists()) {
          userDoc = refreshedUser.data() as FirestoreUserDoc;
        }
        purchasedPlans = refreshedPlans.docs
          .map((d) => mapUserPlan(d.data(), d.id))
          .sort((a, b) => (a.purchasedAt < b.purchasedAt ? 1 : -1));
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

  const activePlans = purchasedPlans.filter((p) => p.status === 'Active');
  const balance = userDoc ? Number(userDoc.balance || 0) : 0;
  const activePrincipal = roundCurrency(
    activePlans.reduce((sum, p) => sum + p.amount, 0)
  );
  const dailyAutoProfit = roundCurrency(
    activePlans.reduce((sum, p) => sum + p.dailyProfit, 0)
  );
  const totalProfitEarned = userDoc ? Number(userDoc.totalProfitEarned || 0) : 0;
  const nextProfitAt =
    activePlans
      .map((p) => p.nextProfitAt)
      .filter((t): t is string => Boolean(t))
      .sort()[0] ?? null;

  return {
    dashboard: {
      balance,
      rate: settings.rate,
      autoProfitEnabled: true,
      activePrincipal,
      totalProfitEarned,
      dailyAutoProfit,
      nextProfitAt,
      purchasedPlans,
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
    proofImageDataUrl?: string;
  }
): Promise<void> {
  const id = makeDocId('req');
  const hasProof = Boolean(payload.proofImageDataUrl);
  const requestPayload: Record<string, unknown> = {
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
  };
  if (hasProof) {
    requestPayload.hasProof = true;
  }

  try {
    if (hasProof && payload.proofImageDataUrl) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'requests', id), requestPayload);
      batch.set(doc(db, 'depositProofs', id), {
        requestId: id,
        userId: user.id,
        imageData: payload.proofImageDataUrl,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await setDoc(doc(db, 'requests', id), requestPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `requests/${id}`);
  }
}

export async function fetchDepositProofFirestore(
  requestId: string
): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'depositProofs', requestId));
    if (!snap.exists()) return null;
    const data = snap.data() as { imageData?: unknown };
    return typeof data.imageData === 'string' ? data.imageData : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `depositProofs/${requestId}`);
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
    const infoStr = String(reqData.info || '');
    const matchedPlan = INVESTMENT_PLANS.find(
      (p) =>
        p.amount === amount && infoStr.includes(`Plan: ${p.name}`)
    );

    if (matchedPlan) {
      const userPlanId = makeDocId('pln');
      const nextInvested = roundCurrency(
        Number(owner.investedPrincipal || 0) + matchedPlan.amount
      );
      batch.set(doc(db, 'userPlans', userPlanId), {
        id: userPlanId,
        userId: owner.uid,
        userName: (owner.fullName || String(reqData.userName || 'Member')).slice(0, 120),
        planId: matchedPlan.id,
        planName: matchedPlan.name,
        amount: matchedPlan.amount,
        dailyRate: matchedPlan.dailyRate,
        dailyProfit: matchedPlan.dailyProfit,
        durationDays: PLAN_DURATION_DAYS,
        daysCredited: 0,
        totalEarned: 0,
        status: 'Active',
        purchasedAt: serverTimestamp(),
        lastProfitAt: serverTimestamp(),
      });
      batch.update(ownerRef, {
        investedPrincipal: nextInvested,
        updatedAt: serverTimestamp(),
      });
    } else {
      const nextBalance = roundCurrency(owner.balance + amount);
      batch.update(ownerRef, {
        balance: nextBalance,
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    const nextBalance = roundCurrency(owner.balance - amount);
    batch.update(ownerRef, {
      balance: nextBalance,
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
    'userPlans',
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

  const userProviderMap = new Map<string, AuthProviderType>();
  for (const u of usersList) {
    userProviderMap.set(u.uid, u.provider || 'google');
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
        provider: userProviderMap.get(d.id) || 'google',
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
        userContact: u.email || u.phone || '',
        provider: u.provider || 'google',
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
    isAdmin
      ? targetThread?.userContact || ''
      : sender.email ?? sender.phone ?? ''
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
