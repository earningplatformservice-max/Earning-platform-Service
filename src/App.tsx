/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { AdminView } from './components/AdminView';
import { AuthGate } from './components/AuthGate';
import { BottomNav } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { GoogleDriveView } from './components/GoogleDriveView';
import { HelpCenterView } from './components/HelpCenterView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PlansView } from './components/PlansView';
import { ProfileView } from './components/ProfileView';
import { ShareView } from './components/ShareView';
import { Sidebar } from './components/Sidebar';
import { SupportChatView } from './components/SupportChatView';
import { ToastBanner, ToastMessage } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { TransfersView } from './components/TransfersView';
import { WalletView } from './components/WalletView';
import { auth } from './lib/firebase';
import {
  addAdminAccountFirestore,
  approveRequestFirestore,
  fetchWorkspaceData,
  isPasswordOnlyUnverifiedUser,
  purchasePlanFirestore,
  rejectRequestFirestore,
  removeAdminAccountFirestore,
  resetLedgerFirestore,
  submitDepositFirestore,
  submitHelpFirestore,
  submitWithdrawalFirestore,
  syncFirebaseUserAccount,
  updateUserProfileFirestore,
} from './lib/firestoreService';
import { clearDriveAccessToken } from './lib/googleDriveAuth';
import { UserAccount } from './types/auth';
import {
  AdminOverviewData,
  DEFAULT_INVEST_DATA,
  INVESTMENT_PLANS,
  InvestProData,
  NavSection,
  PaymentMethod,
} from './types/investPro';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [data, setData] = useState<InvestProData>(DEFAULT_INVEST_DATA);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewData | null>(
    null
  );
  const [loadingData, setLoadingData] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('plans');
  const [depositPlanId, setDepositPlanId] = useState<string | undefined>(
    undefined
  );
  const [transferMode, setTransferMode] = useState<'deposit' | 'withdraw'>(
    'deposit'
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshWorkspace = useCallback(
    async (user: UserAccount) => {
      setLoadingData(true);
      try {
        const res = await fetchWorkspaceData(user);
        setData(res.dashboard);
        setAdminOverview(res.adminOverview);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not load account data.'
        );
      } finally {
        setLoadingData(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      if (!firebaseUser) {
        setUnverifiedUser(null);
        setCurrentUser(null);
        setData(DEFAULT_INVEST_DATA);
        setAdminOverview(null);
        setAuthReady(true);
        return;
      }

      if (isPasswordOnlyUnverifiedUser(firebaseUser)) {
        setUnverifiedUser(firebaseUser);
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      setUnverifiedUser(null);
      try {
        const refParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
                .get('ref')
                ?.trim()
                .toUpperCase()
            : undefined;
        const account = await syncFirebaseUserAccount(firebaseUser, refParam);
        if (!active || auth.currentUser?.uid !== firebaseUser.uid) return;
        setCurrentUser(account);
        setActiveSection((prev) =>
          account.role === 'admin' && (prev === 'plans' || prev === 'dashboard')
            ? 'admin'
            : prev
        );
        setAuthReady(true);
      } catch (err) {
        if (!active) return;
        setAuthReady(true);
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Could not sync your cloud account.'
        );
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [showToast]);

  useEffect(() => {
    if (!authReady || !currentUser) return;
    void refreshWorkspace(currentUser);
  }, [authReady, currentUser, refreshWorkspace]);

  const handleAuthenticated = useCallback(
    (user: UserAccount) => {
      setUnverifiedUser(null);
      setCurrentUser(user);
      setActiveSection(user.role === 'admin' ? 'admin' : 'plans');
      showToast('success', `Welcome, ${user.fullName}.`);
    },
    [showToast]
  );

  const handleVerifiedRefresh = useCallback(async (): Promise<string | null> => {
    const user = auth.currentUser;
    if (!user) {
      setUnverifiedUser(null);
      return 'Please sign in again.';
    }
    try {
      await user.reload();
      await user.getIdToken(true);
      const refreshed = auth.currentUser;
      if (!refreshed || !refreshed.emailVerified) {
        return 'Your email is not verified yet. Please click the verification link in your inbox (or spam folder) and try again.';
      }
      const refParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
              .get('ref')
              ?.trim()
              .toUpperCase()
          : undefined;
      const account = await syncFirebaseUserAccount(refreshed, refParam);
      setUnverifiedUser(null);
      setCurrentUser(account);
      setActiveSection(account.role === 'admin' ? 'admin' : 'plans');
      showToast('success', `Email verified! Welcome, ${account.fullName}.`);
      return null;
    } catch (err) {
      return err instanceof Error
        ? err.message
        : 'Could not confirm email verification.';
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    clearDriveAccessToken();
    try {
      await signOut(auth);
    } catch {
      // Ignore transient sign-out issues
    }
    setUnverifiedUser(null);
    setCurrentUser(null);
    setData(DEFAULT_INVEST_DATA);
    setAdminOverview(null);
    setActiveSection('plans');
    setMobileOpen(false);
    setToast(null);
  }, []);

  const handleUpdateProfile = useCallback(
    async (payload: {
      fullName?: string;
      avatarId?: string;
    }): Promise<string | null> => {
      if (!currentUser) return 'Please sign in first.';
      try {
        await updateUserProfileFirestore(currentUser.id, payload);
        setCurrentUser((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            ...(payload.fullName !== undefined
              ? { fullName: payload.fullName.trim() }
              : {}),
            ...(payload.avatarId !== undefined
              ? { avatarId: payload.avatarId }
              : {}),
          };
        });
        showToast(
          'success',
          payload.avatarId
            ? 'Profile cartoon updated.'
            : 'Profile name updated.'
        );
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not update profile.';
      }
    },
    [currentUser, showToast]
  );

  const pendingRequests = useMemo(
    () =>
      data.requests
        .filter((r) => r.status === 'Pending')
        .slice()
        .reverse(),
    [data.requests]
  );

  const handleSubmitDeposit = useCallback(
    async (
      amount: number,
      method: PaymentMethod,
      accountName: string,
      accountNumber: string,
      trx: string,
      planId: string,
      proofImageDataUrl?: string
    ): Promise<string | null> => {
      if (!currentUser) return 'Please sign in first.';
      const plan = INVESTMENT_PLANS.find((p) => p.id === planId);
      if (!plan || plan.amount !== amount) {
        return 'Select a valid investment plan (Rs. 100 – Rs. 5,000) to deposit.';
      }
      const trimmedName = accountName.trim();
      if (!trimmedName) {
        return 'Enter your full sender name.';
      }
      const trimmedNumber = accountNumber.trim();
      if (trimmedNumber.replace(/\D/g, '').length < 10) {
        return 'Enter a valid full account or mobile number (at least 10 digits).';
      }
      const trimmedTrx = trx.trim();
      const infoText = (
        trimmedTrx
          ? `Plan: ${plan.name} | TRX: ${trimmedTrx}`
          : `Plan: ${plan.name}`
      ).slice(0, 200);
      try {
        await submitDepositFirestore(currentUser, {
          amount: plan.amount,
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
          trx: infoText,
          proofImageDataUrl,
        });
        await refreshWorkspace(currentUser);
        showToast(
          'success',
          proofImageDataUrl
            ? `Deposit request and payment screenshot for ${plan.name} (Rs. ${plan.amount.toLocaleString('en-PK')}) sent to admin.`
            : `Deposit request for ${plan.name} (Rs. ${plan.amount.toLocaleString('en-PK')}) sent to admin for approval.`
        );
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not submit deposit request.';
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handleSubmitWithdrawal = useCallback(
    async (
      amount: number,
      method: PaymentMethod,
      accountName: string,
      accountNumber: string,
      note: string
    ): Promise<string | null> => {
      if (!currentUser) return 'Please sign in first.';
      if (!Number.isFinite(amount) || amount <= 0 || amount > data.balance) {
        return 'Invalid amount or insufficient available balance.';
      }
      const trimmedName = accountName.trim();
      if (!trimmedName) {
        return 'Enter the account holder full name.';
      }
      const trimmedNumber = accountNumber.trim();
      if (trimmedNumber.replace(/\D/g, '').length < 10) {
        return 'Enter a valid full account or mobile number (at least 10 digits).';
      }
      try {
        await submitWithdrawalFirestore(currentUser, {
          amount,
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
          note: note.trim(),
        });
        await refreshWorkspace(currentUser);
        showToast('success', 'Withdrawal request sent to admin for approval.');
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not submit withdrawal request.';
      }
    },
    [currentUser, data.balance, refreshWorkspace, showToast]
  );

  const handleSubmitHelp = useCallback(
    async (message: string): Promise<string | null> => {
      if (!currentUser) return 'Please sign in first.';
      const trimmed = message.trim();
      if (!trimmed) {
        return 'Write a message before submitting.';
      }
      try {
        await submitHelpFirestore(currentUser, trimmed);
        await refreshWorkspace(currentUser);
        showToast('success', 'Help request sent to admin.');
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not submit help request.';
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handlePurchasePlan = useCallback(
    async (planId: string): Promise<string | null> => {
      if (!currentUser) return 'Please sign in first.';
      const plan = INVESTMENT_PLANS.find((p) => p.id === planId);
      if (!plan) {
        return 'Selected plan is not available.';
      }
      if (data.balance < plan.amount) {
        return `Insufficient balance. Deposit at least Rs. ${(plan.amount - data.balance).toFixed(2)} more to buy ${plan.name}.`;
      }
      try {
        await purchasePlanFirestore(currentUser, planId);
        await refreshWorkspace(currentUser);
        showToast(
          'success',
          `${plan.name} purchased! Automatic ${plan.dailyRate}% daily profit (Rs. ${plan.dailyProfit.toFixed(2)}/day) runs for 90 days.`
        );
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Could not purchase plan.';
      }
    },
    [currentUser, data.balance, refreshWorkspace, showToast]
  );

  const handleAddAdminAccount = useCallback(
    async (
      method: PaymentMethod,
      accountName: string,
      accountNumber: string
    ): Promise<string | null> => {
      if (!currentUser) return 'Authentication required.';
      const trimmedName = accountName.trim();
      if (!trimmedName) {
        return 'Enter the account holder name.';
      }
      const trimmedNumber = accountNumber.trim();
      if (trimmedNumber.replace(/\D/g, '').length < 10) {
        return 'Enter a valid full account or mobile number (at least 10 digits).';
      }
      try {
        await addAdminAccountFirestore({
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
        });
        await refreshWorkspace(currentUser);
        showToast('success', `${method} account number added.`);
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not add account number.';
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handleRemoveAdminAccount = useCallback(
    async (id: string) => {
      if (!currentUser) return;
      try {
        await removeAdminAccountFirestore(id);
        await refreshWorkspace(currentUser);
        showToast('success', 'Account number removed.');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not remove account.'
        );
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handleApproveRequest = useCallback(
    async (id: string) => {
      if (!currentUser) return;
      try {
        const type = await approveRequestFirestore(id);
        await refreshWorkspace(currentUser);
        showToast(
          'success',
          type === 'Deposit'
            ? 'Deposit approved! Plan-wise deposits automatically activate and lock for 90 days.'
            : 'Withdrawal request approved and recorded in Transaction History.'
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not approve request.'
        );
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handleRejectRequest = useCallback(
    async (id: string) => {
      if (!currentUser) return;
      try {
        const type = await rejectRequestFirestore(id);
        await refreshWorkspace(currentUser);
        showToast('success', `${type} request rejected.`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not reject request.'
        );
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handleResetAll = useCallback(async () => {
    if (!currentUser) return;
    try {
      await resetLedgerFirestore();
      await refreshWorkspace(currentUser);
      showToast('success', 'Ledger data reset to defaults.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not reset ledger.'
      );
    }
  }, [currentUser, refreshWorkspace, showToast]);

  if (!authReady) {
    return (
      <div className="auth-backdrop flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center text-white">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#126BBA] to-[#087C52] font-display text-base font-bold text-white shadow-md"
        >
          IP
        </span>
        <p className="font-display text-base font-semibold tracking-tight">
          Invest Pro
        </p>
        <p className="text-xs text-sky-100/80">
          Opening your account workspace...
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthGate
          onAuthenticated={handleAuthenticated}
          unverifiedUser={unverifiedUser}
          onPendingVerification={(user) => setUnverifiedUser(user)}
          onVerifiedRefresh={handleVerifiedRefresh}
        />
        <OfflineIndicator />
      </>
    );
  }

  const isAdmin = currentUser.role === 'admin';
  const effectiveSection: NavSection =
    !isAdmin && activeSection === 'admin' ? 'plans' : activeSection;

  return (
    <div className="app-canvas-bg flex min-h-screen text-slate-900">
      <Sidebar
        activeSection={effectiveSection}
        onSelectSection={setActiveSection}
        pendingCount={pendingRequests.length}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        currentUser={currentUser}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={effectiveSection}
          onOpenMobile={() => setMobileOpen(true)}
          onNewDeposit={() => {
            setTransferMode('deposit');
            setActiveSection('transfers');
          }}
          onOpenShare={() => setActiveSection('share')}
          onOpenAdmin={() => setActiveSection('admin')}
          isAdmin={isAdmin}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-8">
          <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

          {loadingData && data.requests.length === 0 && (
            <div className="mb-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
              Loading cloud account workspace...
            </div>
          )}

          {effectiveSection === 'dashboard' && (
            <DashboardView
              data={data}
              isAdmin={isAdmin}
              onNavigate={setActiveSection}
              onOpenAdmin={() => setActiveSection('admin')}
            />
          )}

          {effectiveSection === 'transfers' && (
            <TransfersView
              balance={data.balance}
              lockedPrincipal={data.activePrincipal}
              adminAccounts={data.adminAccounts}
              pendingRequests={pendingRequests}
              isAdmin={isAdmin}
              initialPlanId={depositPlanId}
              initialMode={transferMode}
              onModeChange={setTransferMode}
              onSubmitDeposit={handleSubmitDeposit}
              onSubmitWithdrawal={handleSubmitWithdrawal}
              onOpenAdmin={() => setActiveSection('admin')}
            />
          )}

          {effectiveSection === 'plans' && (
            <PlansView
              balance={data.balance}
              purchasedPlans={data.purchasedPlans}
              isAdmin={isAdmin}
              onPurchasePlan={handlePurchasePlan}
              onGoToDeposit={(planId) => {
                setDepositPlanId(planId);
                setTransferMode('deposit');
                setActiveSection('transfers');
              }}
              onGoToWithdraw={() => {
                setTransferMode('withdraw');
                setActiveSection('transfers');
              }}
            />
          )}

          {effectiveSection === 'wallet' && (
            <WalletView
              data={data}
              isAdmin={isAdmin}
              onPurchasePlan={handlePurchasePlan}
              onGoToDeposit={(planId) => {
                setDepositPlanId(planId);
                setTransferMode('deposit');
                setActiveSection('transfers');
              }}
              onGoToWithdraw={() => {
                setTransferMode('withdraw');
                setActiveSection('transfers');
              }}
              onGoToPlans={() => setActiveSection('plans')}
            />
          )}

          {effectiveSection === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              balance={data.balance}
              lockedPrincipal={data.activePrincipal}
              onNavigate={setActiveSection}
              onUpdateProfile={handleUpdateProfile}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {effectiveSection === 'share' && (
            <ShareView
              fullName={currentUser.fullName}
              inviteCode={currentUser.inviteCode ?? ''}
              inviteSummary={data.inviteSummary}
              onNotify={showToast}
            />
          )}

          {effectiveSection === 'drive' && (
            <GoogleDriveView
              accountName={currentUser.fullName}
              accountContact={
                currentUser.email ?? currentUser.phone ?? ''
              }
              isAdmin={isAdmin}
              dashboardData={data}
              adminOverview={adminOverview}
              onNotify={showToast}
            />
          )}

          {effectiveSection === 'chat' && (
            <SupportChatView
              currentUser={currentUser}
              isAdmin={isAdmin}
              onNotify={showToast}
            />
          )}

          {effectiveSection === 'help' && (
            <HelpCenterView
              helpMessages={data.help}
              onSubmitHelp={handleSubmitHelp}
              onOpenChat={() => setActiveSection('chat')}
            />
          )}

          {effectiveSection === 'admin' && isAdmin && (
            <AdminView
              adminEmail={currentUser.email ?? currentUser.phone ?? ''}
              usersCount={adminOverview?.usersCount ?? 0}
              activePlansCount={adminOverview?.activePlansCount ?? 0}
              totalUserBalances={
                adminOverview?.totalUserBalances ?? data.balance
              }
              totalActivePrincipal={
                adminOverview?.totalActivePrincipal ?? data.activePrincipal
              }
              totalProfitPaid={
                adminOverview?.totalProfitPaid ?? data.totalProfitEarned
              }
              adminAccounts={adminOverview?.adminAccounts ?? data.adminAccounts}
              requests={adminOverview?.requests ?? data.requests}
              helpMessages={adminOverview?.help ?? data.help}
              profits={adminOverview?.profits ?? data.profits}
              userPlans={adminOverview?.userPlans ?? data.purchasedPlans}
              onAddAdminAccount={handleAddAdminAccount}
              onRemoveAdminAccount={handleRemoveAdminAccount}
              onApproveRequest={handleApproveRequest}
              onRejectRequest={handleRejectRequest}
              onResetAll={handleResetAll}
            />
          )}
        </main>
      </div>
      <BottomNav
        activeSection={effectiveSection}
        onSelectSection={setActiveSection}
      />
      <OfflineIndicator />
    </div>
  );
}
