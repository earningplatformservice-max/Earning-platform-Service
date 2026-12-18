/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminView } from './components/AdminView';
import { AuthGate } from './components/AuthGate';
import { CalculatorView } from './components/CalculatorView';
import { DashboardView } from './components/DashboardView';
import { HelpCenterView } from './components/HelpCenterView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShareView } from './components/ShareView';
import { Sidebar } from './components/Sidebar';
import { SupportChatView } from './components/SupportChatView';
import { ToastBanner, ToastMessage } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { TransfersView } from './components/TransfersView';
import {
  apiChangeAdminPassword,
  apiGetAdminStatus,
  AuthResponse,
} from './types/auth';
import {
  AdminOverviewData,
  apiAddAdminAccount,
  apiApproveRequest,
  apiGetAdminOverview,
  apiGetDashboard,
  apiRejectRequest,
  apiRemoveAdminAccount,
  apiResetLedger,
  apiSaveRate,
  apiSubmitDeposit,
  apiSubmitHelp,
  apiSubmitWithdrawal,
  apiToggleAutoProfit,
  DEFAULT_INVEST_DATA,
  InvestProData,
  NavSection,
  PaymentMethod,
} from './types/investPro';

export default function App() {
  const [authSession, setAuthSession] = useState<AuthResponse | null>(null);
  const [data, setData] = useState<InvestProData>(DEFAULT_INVEST_DATA);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewData | null>(
    null
  );
  const [managedByEnv, setManagedByEnv] = useState(false);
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

  const refreshWorkspace = useCallback(async (session: AuthResponse) => {
    setLoadingData(true);
    try {
      const dash = await apiGetDashboard(session.token);
      setData(dash);
      if (session.user.role === 'admin') {
        const overview = await apiGetAdminOverview(session.token);
        setAdminOverview(overview);
      } else {
        setAdminOverview(null);
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not load account data.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    apiGetAdminStatus()
      .then((res) => {
        if (active) {
          setManagedByEnv(res.managedByEnv);
        }
      })
      .catch(() => {
        // Ignore transient status fetch issues
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authSession) return;
    refreshWorkspace(authSession);
  }, [authSession, refreshWorkspace]);

  const handleAuthenticated = useCallback(
    (auth: AuthResponse) => {
      setAuthSession(auth);
      setActiveSection(auth.user.role === 'admin' ? 'admin' : 'dashboard');
      showToast('success', `Welcome, ${auth.user.fullName}.`);
    },
    [showToast]
  );

  const handleSignOut = useCallback(() => {
    setAuthSession(null);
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
      if (!authSession) return 'Please sign in first.';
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
        await apiSubmitDeposit(authSession.token, {
          amount,
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
          trx: trimmedTrx,
        });
        await refreshWorkspace(authSession);
        showToast('success', 'Deposit request sent to admin for approval.');
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not submit deposit request.';
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleSubmitWithdrawal = useCallback(
    async (
      amount: number,
      method: PaymentMethod,
      accountName: string,
      accountNumber: string,
      note: string
    ): Promise<string | null> => {
      if (!authSession) return 'Please sign in first.';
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
        await apiSubmitWithdrawal(authSession.token, {
          amount,
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
          note: note.trim(),
        });
        await refreshWorkspace(authSession);
        showToast('success', 'Withdrawal request sent to admin for approval.');
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not submit withdrawal request.';
      }
    },
    [authSession, data.balance, refreshWorkspace, showToast]
  );

  const handleSubmitHelp = useCallback(
    async (message: string): Promise<string | null> => {
      if (!authSession) return 'Please sign in first.';
      const trimmed = message.trim();
      if (!trimmed) {
        return 'Write a message before submitting.';
      }
      try {
        await apiSubmitHelp(authSession.token, trimmed);
        await refreshWorkspace(authSession);
        showToast('success', 'Help request sent to admin.');
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not submit help request.';
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleSaveRate = useCallback(
    async (newRate: number): Promise<string | null> => {
      if (!authSession) return 'Authentication required.';
      if (!Number.isFinite(newRate) || newRate < 0 || newRate > 100) {
        return 'Enter percentage from 0 to 100.';
      }
      try {
        await apiSaveRate(authSession.token, newRate);
        await refreshWorkspace(authSession);
        showToast(
          'success',
          `Daily profit percentage updated to ${newRate}%. Automatic payouts continue at this rate.`
        );
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Could not update rate.';
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleToggleAutoProfit = useCallback(
    async (enabled: boolean) => {
      if (!authSession) return;
      try {
        await apiToggleAutoProfit(authSession.token, enabled);
        await refreshWorkspace(authSession);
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
    [authSession, refreshWorkspace, showToast]
  );

  const handleChangeAdminPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<string | null> => {
      if (!authSession) return 'Authentication required.';
      try {
        await apiChangeAdminPassword(
          authSession.token,
          currentPassword,
          newPassword
        );
        showToast('success', 'Admin password updated.');
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not update admin password.';
      }
    },
    [authSession, showToast]
  );

  const handleAddAdminAccount = useCallback(
    async (
      method: PaymentMethod,
      accountName: string,
      accountNumber: string
    ): Promise<string | null> => {
      if (!authSession) return 'Authentication required.';
      const trimmedName = accountName.trim();
      if (!trimmedName) {
        return 'Enter the account holder name.';
      }
      const trimmedNumber = accountNumber.trim();
      if (trimmedNumber.replace(/\D/g, '').length < 10) {
        return 'Enter a valid full account or mobile number (at least 10 digits).';
      }
      try {
        await apiAddAdminAccount(authSession.token, {
          method,
          accountName: trimmedName,
          accountNumber: trimmedNumber,
        });
        await refreshWorkspace(authSession);
        showToast('success', `${method} account number added.`);
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message
          : 'Could not add account number.';
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleRemoveAdminAccount = useCallback(
    async (id: string) => {
      if (!authSession) return;
      try {
        await apiRemoveAdminAccount(authSession.token, id);
        await refreshWorkspace(authSession);
        showToast('success', 'Account number removed.');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not remove account.'
        );
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleApproveRequest = useCallback(
    async (id: string) => {
      if (!authSession) return;
      try {
        const res = await apiApproveRequest(authSession.token, id);
        await refreshWorkspace(authSession);
        showToast(
          'success',
          `${res.request.type} request approved and recorded in Transaction History.`
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not approve request.'
        );
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleRejectRequest = useCallback(
    async (id: string) => {
      if (!authSession) return;
      try {
        const res = await apiRejectRequest(authSession.token, id);
        await refreshWorkspace(authSession);
        showToast('success', `${res.request.type} request rejected.`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not reject request.'
        );
      }
    },
    [authSession, refreshWorkspace, showToast]
  );

  const handleResetAll = useCallback(async () => {
    if (!authSession) return;
    try {
      await apiResetLedger(authSession.token);
      await refreshWorkspace(authSession);
      showToast('success', 'Ledger data reset to defaults.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not reset ledger.'
      );
    }
  }, [authSession, refreshWorkspace, showToast]);

  if (!authSession) {
    return (
      <>
        <AuthGate onAuthenticated={handleAuthenticated} />
        <OfflineIndicator />
      </>
    );
  }

  const isAdmin = authSession.user.role === 'admin';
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
        currentUser={authSession.user}
        onSignOut={handleSignOut}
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
              Loading account workspace...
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
              fullName={authSession.user.fullName}
              inviteCode={authSession.user.inviteCode ?? ''}
              inviteSummary={data.inviteSummary}
              onNotify={showToast}
            />
          )}

          {effectiveSection === 'chat' && (
            <SupportChatView
              token={authSession.token}
              isAdmin={isAdmin}
              currentUserId={authSession.user.id}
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
              adminEmail={authSession.user.email ?? ''}
              managedByEnv={managedByEnv}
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
              onChangeAdminPassword={handleChangeAdminPassword}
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
