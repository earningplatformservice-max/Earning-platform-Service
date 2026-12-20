export type PaymentMethod = 'JazzCash' | 'Easypaisa';

export type RequestType = 'Deposit' | 'Withdrawal';

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected';

export type NavSection =
  | 'dashboard'
  | 'plans'
  | 'wallet'
  | 'profile'
  | 'transfers'
  | 'share'
  | 'drive'
  | 'chat'
  | 'help'
  | 'admin';

export interface AdminAccount {
  id: string;
  method: PaymentMethod;
  accountName: string;
  accountNumber: string;
}

export interface InvestRequest {
  id: string;
  userId?: string;
  userName?: string;
  userContact?: string;
  type: RequestType;
  amount: number;
  method: PaymentMethod;
  accountName: string;
  accountNumber: string;
  info: string;
  hasProof?: boolean;
  status: RequestStatus;
  createdAt: string;
  processedAt?: string;
}

export interface HelpMessage {
  id: string;
  userId?: string;
  userName?: string;
  userContact?: string;
  message: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userContact: string;
  senderRole: 'admin' | 'user';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface ChatThreadSummary {
  userId: string;
  userName: string;
  userContact: string;
  provider: string;
  lastMessage: string;
  lastAt: string;
  messageCount: number;
}

export interface InvitedMember {
  id: string;
  fullName: string;
  joinedAt: string;
}

export interface InviteSummary {
  inviteCode: string;
  invitedCount: number;
  invitedUsers: InvitedMember[];
}

export const PLAN_DURATION_DAYS = 90;

export interface InvestmentPlan {
  id: string;
  order: number;
  name: string;
  amount: number;
  dailyRate: number;
  dailyProfit: number;
  durationDays: number;
  totalReturn: number;
  tagline: string;
}

export const INVESTMENT_PLANS: readonly InvestmentPlan[] = [
  {
    id: 'plan-100',
    order: 1,
    name: 'Starter 100',
    amount: 100,
    dailyRate: 8,
    dailyProfit: 8,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 720,
    tagline: 'Entry plan to begin automatic daily profit.',
  },
  {
    id: 'plan-250',
    order: 2,
    name: 'Basic 250',
    amount: 250,
    dailyRate: 8,
    dailyProfit: 20,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 1800,
    tagline: 'Steady daily credits over 90 days.',
  },
  {
    id: 'plan-500',
    order: 3,
    name: 'Silver 500',
    amount: 500,
    dailyRate: 8.5,
    dailyProfit: 42.5,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 3825,
    tagline: 'Higher daily profit rate for consistent growth.',
  },
  {
    id: 'plan-1000',
    order: 4,
    name: 'Plus 1,000',
    amount: 1000,
    dailyRate: 9,
    dailyProfit: 90,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 8100,
    tagline: 'Popular mid-tier plan with 9% daily return.',
  },
  {
    id: 'plan-2000',
    order: 5,
    name: 'Gold 2,000',
    amount: 2000,
    dailyRate: 9.5,
    dailyProfit: 190,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 17100,
    tagline: 'Enhanced 9.5% daily profit across 90 days.',
  },
  {
    id: 'plan-3000',
    order: 6,
    name: 'Platinum 3,000',
    amount: 3000,
    dailyRate: 10,
    dailyProfit: 300,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 27000,
    tagline: 'Strong daily payout at 10% every 24 hours.',
  },
  {
    id: 'plan-4000',
    order: 7,
    name: 'Diamond 4,000',
    amount: 4000,
    dailyRate: 10.5,
    dailyProfit: 420,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 37800,
    tagline: 'High-value plan with 10.5% daily profit.',
  },
  {
    id: 'plan-5000',
    order: 8,
    name: 'VIP 5,000',
    amount: 5000,
    dailyRate: 11,
    dailyProfit: 550,
    durationDays: PLAN_DURATION_DAYS,
    totalReturn: 49500,
    tagline: 'Top-tier 90-day plan with maximum 11% daily return.',
  },
];

export type PlanStatus = 'Active' | 'Completed';

export interface PurchasedPlan {
  id: string;
  userId: string;
  userName: string;
  planId: string;
  planName: string;
  amount: number;
  dailyRate: number;
  dailyProfit: number;
  durationDays: number;
  daysCredited: number;
  totalEarned: number;
  status: PlanStatus;
  purchasedAt: string;
  lastProfitAt: string;
  nextProfitAt: string | null;
}

export interface ProfitRecord {
  id: string;
  userId: string;
  userName: string;
  planName?: string;
  principal: number;
  rate: number;
  amount: number;
  creditedAt: string;
}

export interface InvestProData {
  balance: number;
  rate: number;
  autoProfitEnabled: boolean;
  activePrincipal: number;
  totalProfitEarned: number;
  dailyAutoProfit: number;
  nextProfitAt: string | null;
  purchasedPlans: PurchasedPlan[];
  profits: ProfitRecord[];
  adminAccounts: AdminAccount[];
  requests: InvestRequest[];
  help: HelpMessage[];
  inviteSummary?: InviteSummary;
}

export interface AdminOverviewData {
  rate: number;
  autoProfitEnabled: boolean;
  adminAccounts: AdminAccount[];
  requests: InvestRequest[];
  help: HelpMessage[];
  profits: ProfitRecord[];
  userPlans: PurchasedPlan[];
  usersCount: number;
  activePlansCount: number;
  totalUserBalances: number;
  totalActivePrincipal: number;
  totalProfitPaid: number;
}

export const DEFAULT_INVEST_DATA: InvestProData = {
  balance: 0,
  rate: 8,
  autoProfitEnabled: true,
  activePrincipal: 0,
  totalProfitEarned: 0,
  dailyAutoProfit: 0,
  nextProfitAt: null,
  purchasedPlans: [],
  profits: [],
  adminAccounts: [],
  requests: [],
  help: [],
  inviteSummary: {
    inviteCode: '',
    invitedCount: 0,
    invitedUsers: [],
  },
};

async function authFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

export function apiGetDashboard(token: string): Promise<InvestProData> {
  return authFetch<InvestProData>('/api/dashboard', token);
}

export function apiSubmitDeposit(
  token: string,
  payload: {
    amount: number;
    method: PaymentMethod;
    accountName: string;
    accountNumber: string;
    trx: string;
  }
): Promise<{ request: InvestRequest }> {
  return authFetch<{ request: InvestRequest }>(
    '/api/requests/deposit',
    token,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function apiSubmitWithdrawal(
  token: string,
  payload: {
    amount: number;
    method: PaymentMethod;
    accountName: string;
    accountNumber: string;
    note: string;
  }
): Promise<{ request: InvestRequest }> {
  return authFetch<{ request: InvestRequest }>(
    '/api/requests/withdrawal',
    token,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function apiSubmitHelp(
  token: string,
  message: string
): Promise<{ help: HelpMessage }> {
  return authFetch<{ help: HelpMessage }>('/api/help', token, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

export function apiGetAdminOverview(token: string): Promise<AdminOverviewData> {
  return authFetch<AdminOverviewData>('/api/admin/overview', token);
}

export function apiSaveRate(
  token: string,
  rate: number
): Promise<{ rate: number }> {
  return authFetch<{ rate: number }>('/api/admin/rate', token, {
    method: 'PUT',
    body: JSON.stringify({ rate }),
  });
}

export function apiToggleAutoProfit(
  token: string,
  enabled: boolean
): Promise<{ autoProfitEnabled: boolean }> {
  return authFetch<{ autoProfitEnabled: boolean }>(
    '/api/admin/auto-profit',
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }
  );
}

export function apiAddAdminAccount(
  token: string,
  payload: {
    method: PaymentMethod;
    accountName: string;
    accountNumber: string;
  }
): Promise<{ account: AdminAccount }> {
  return authFetch<{ account: AdminAccount }>('/api/admin/accounts', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiRemoveAdminAccount(
  token: string,
  id: string
): Promise<{ ok: boolean }> {
  return authFetch<{ ok: boolean }>(
    `/api/admin/accounts/${encodeURIComponent(id)}`,
    token,
    { method: 'DELETE' }
  );
}

export function apiApproveRequest(
  token: string,
  id: string
): Promise<{ request: InvestRequest }> {
  return authFetch<{ request: InvestRequest }>(
    `/api/admin/requests/${encodeURIComponent(id)}/approve`,
    token,
    { method: 'POST' }
  );
}

export function apiRejectRequest(
  token: string,
  id: string
): Promise<{ request: InvestRequest }> {
  return authFetch<{ request: InvestRequest }>(
    `/api/admin/requests/${encodeURIComponent(id)}/reject`,
    token,
    { method: 'POST' }
  );
}

export function apiResetLedger(token: string): Promise<{ ok: boolean }> {
  return authFetch<{ ok: boolean }>('/api/admin/reset', token, {
    method: 'POST',
  });
}

export function apiGetChatMessages(token: string): Promise<{
  threads: ChatThreadSummary[];
  messages: ChatMessage[];
}> {
  return authFetch<{ threads: ChatThreadSummary[]; messages: ChatMessage[] }>(
    '/api/chat/messages',
    token
  );
}

export function apiSendChatMessage(
  token: string,
  text: string,
  targetUserId?: string
): Promise<{ message: ChatMessage }> {
  return authFetch<{ message: ChatMessage }>('/api/chat/messages', token, {
    method: 'POST',
    body: JSON.stringify({ text, targetUserId }),
  });
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPlanUnlockDate(
  purchasedAtIso: string,
  durationDays: number = PLAN_DURATION_DAYS
): string {
  const date = new Date(purchasedAtIso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  const unlock = new Date(date.getTime() + durationDays * 24 * 60 * 60 * 1000);
  return unlock.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

