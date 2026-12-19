export type PaymentMethod = 'JazzCash' | 'Easypaisa';

export type RequestType = 'Deposit' | 'Withdrawal';

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected';

export type NavSection =
  | 'dashboard'
  | 'transfers'
  | 'calculator'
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

export interface ProfitRecord {
  id: string;
  userId: string;
  userName: string;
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
  nextProfitAt: string | null;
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
  usersCount: number;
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
  nextProfitAt: null,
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
