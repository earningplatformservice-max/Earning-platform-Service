export type AuthProviderType = 'google' | 'email' | 'phone' | 'facebook';
export type UserRole = 'admin' | 'user';

export interface UserAccount {
  id: string;
  fullName: string;
  avatarId?: string;
  provider: AuthProviderType;
  email?: string;
  phone?: string;
  inviteCode?: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: UserAccount;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

export async function apiGetAdminStatus(): Promise<{
  needsClaim: boolean;
  managedByEnv: boolean;
}> {
  const res = await fetch('/api/auth/admin-status');
  return parseJson<{ needsClaim: boolean; managedByEnv: boolean }>(res);
}

export async function apiResolveInvite(
  code: string
): Promise<{ valid: boolean; inviterName: string | null }> {
  const res = await fetch(
    `/api/invite/info?code=${encodeURIComponent(code)}`
  );
  return parseJson<{ valid: boolean; inviterName: string | null }>(res);
}

export async function apiChangeAdminPassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean }> {
  const res = await fetch('/api/auth/admin-change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJson<{ ok: boolean }>(res);
}

export async function apiClaimAdmin(
  email: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/admin-claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJson<AuthResponse>(res);
}

export async function apiLoginAdmin(
  email: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/admin-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJson<AuthResponse>(res);
}

export async function apiEmailSignUp(
  fullName: string,
  email: string,
  password: string,
  inviteCode?: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/email/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, email, password, inviteCode }),
  });
  return parseJson<AuthResponse>(res);
}

export async function apiEmailLogin(
  email: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJson<AuthResponse>(res);
}

export async function apiPhoneSignUp(
  fullName: string,
  phone: string,
  password: string,
  inviteCode?: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/phone/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, phone, password, inviteCode }),
  });
  return parseJson<AuthResponse>(res);
}

export async function apiPhoneLogin(
  phone: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/phone/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
  });
  return parseJson<AuthResponse>(res);
}

export async function apiGoogleAuth(
  fullName: string,
  email: string,
  inviteCode?: string
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, email, inviteCode }),
  });
  return parseJson<AuthResponse>(res);
}
