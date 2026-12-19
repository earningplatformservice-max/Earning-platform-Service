/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AdminView } from './components/AdminView';
import { AuthGate } from './components/AuthGate';
import { CalculatorView } from './components/CalculatorView';
import { DashboardView } from './components/DashboardView';
import { GoogleDriveView } from './components/GoogleDriveView';
import { HelpCenterView } from './components/HelpCenterView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShareView } from './components/ShareView';
import { Sidebar } from './components/Sidebar';
import { SupportChatView } from './components/SupportChatView';
import { ToastBanner, ToastMessage } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { TransfersView } from './components/TransfersView';
import { auth } from './lib/firebase';
import {
  addAdminAccountFirestore,
  approveRequestFirestore,
  fetchWorkspaceData,
  rejectRequestFirestore,
  removeAdminAccountFirestore,
  resetLedgerFirestore,
  saveRateFirestore,
  submitDepositFirestore,
  submitHelpFirestore,
  submitWithdrawalFirestore,
  syncFirebaseUserAccount,
  toggleAutoProfitFirestore,
} from './lib/firestoreService';
import { clearDriveAccessToken } from './lib/googleDriveAuth';
import { UserAccount } from './types/auth';
import {
  AdminOverviewData,
  DEFAULT_INVEST_DATA,
  InvestProData,
  NavSection,
  PaymentMethod,
} from './types/investPro';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [data, setData] = useState<InvestProData>(DEFAULT_INVEST_DATA);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewData | null>(
    null
  );
  const [loadingData, setLoadingData] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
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
        setCurrentUser(null);
        setData(DEFAULT_INVEST_DATA);
        setAdminOverview(null);
        setAuthReady(true);
        return;
      }

      try {
        const refParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
                .get('ref')
                ?.trim()
                .toUpperCase()
            : undefined;
        const account = await syncFirebaseUserAccount(firebaseUser, refParam);
        if (!active) return;
        setCurrentUser(account);
        setActiveSection((prev) =>
          account.role === 'admin' && prev === 'dashboard' ? 'admin' : prev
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
      setCurrentUser(user);
      setActiveSection(user.role === 'admin' ? 'admin' : 'dashboard');
      showToast('success', `Welcome, ${user.fullName}.`);
    },
    [showToast]
  );

  const handleSignOut = useCallback(async () => {
    clearDriveAccessToken();
    try {
      await signOut(auth);
    } catch {
      // Ignore transient sign-out issues
    }
    setCurrentUser(null);
    setData(DEFAULT_INVEST_DATA);
    setAdminOverview(null);
    setActiveSection('dashboard');
    setMobileOpen(false);
    setToast(null);
  }, []);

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
      trx: string
    ): Promise<string | null> => {
      if (!currentUser) return 'Please sign in first.';
      if (!Number.isFinite(amount) || amount < 100 || amount > 5000) {
        return 'Enter a deposit amount between Rs. 100 and Rs. 5,000.';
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
      if (!trimmedTrx) {
        return 'Enter the transaction ID or reference.';
      }
      try {
        await submitDepositFirestore(currentUser, {
          amount,
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
          trx: trimmedTrx,
        });
        await refreshWorkspace(currentUser);
        showToast('success', 'Deposit request sent to admin for approval.');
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

  const handleSaveRate = useCallback(
    async (newRate: number): Promise<string | null> => {
      if (!currentUser) return 'Authentication required.';
      if (!Number.isFinite(newRate) || newRate < 0 || newRate > 100) {
        return 'Enter percentage from 0 to 100.';
      }
      try {
        await saveRateFirestore(newRate);
        await refreshWorkspace(currentUser);
        showToast(
          'success',
          `Daily profit percentage updated to ${newRate}%. Automatic payouts continue at this rate.`
        );
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Could not update rate.';
      }
    },
    [currentUser, refreshWorkspace, showToast]
  );

  const handleToggleAutoProfit = useCallback(
    async (enabled: boolean) => {
      if (!currentUser) return;
      try {
        await toggleAutoProfitFirestore(enabled);
        await refreshWorkspace(currentUser);
        showToast(
          'success',
          enabled
            ? 'Automatic daily profit enabled.'
            : 'Automatic daily profit paused.'
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Could not update automatic profit setting.'
        );
      }
    },
    [currentUser, refreshWorkspace, showToast]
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
          `${type} request approved and recorded in Transaction History.`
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
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 text-xs text-slate-500">
        Connecting to Invest Pro cloud database...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthGate onAuthenticated={handleAuthenticated} />
        <OfflineIndicator />
      </>
    );
  }

  const isAdmin = currentUser.role === 'admin';
  const effectiveSection: NavSection =
    !isAdmin && activeSection === 'admin' ? 'dashboard' : activeSection;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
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
          onNewDeposit={() => setActiveSection('transfers')}
          onOpenShare={() => setActiveSection('share')}
          onOpenAdmin={() => setActiveSection('admin')}
          isAdmin={isAdmin}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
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
              rate={data.rate}
              autoProfitEnabled={data.autoProfitEnabled}
              adminAccounts={data.adminAccounts}
              pendingRequests={pendingRequests}
              isAdmin={isAdmin}
              onSubmitDeposit={handleSubmitDeposit}
              onSubmitWithdrawal={handleSubmitWithdrawal}
              onOpenAdmin={() => setActiveSection('admin')}
            />
          )}

          {effectiveSection === 'calculator' && (
            <CalculatorView rate={data.rate} balance={data.balance} />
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
              adminEmail={currentUser.email ?? ''}
              usersCount={adminOverview?.usersCount ?? 0}
              rate={adminOverview?.rate ?? data.rate}
              autoProfitEnabled={
                adminOverview?.autoProfitEnabled ?? data.autoProfitEnabled
              }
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
              onSaveRate={handleSaveRate}
              onToggleAutoProfit={handleToggleAutoProfit}
              onAddAdminAccount={handleAddAdminAccount}
              onRemoveAdminAccount={handleRemoveAdminAccount}
              onApproveRequest={handleApproveRequest}
              onRejectRequest={handleRejectRequest}
              onResetAll={handleResetAll}
            />
          )}
        </main>
      </div>
      <OfflineIndicator />
    </div>
  );
}
