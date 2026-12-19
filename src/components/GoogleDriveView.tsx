import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Download,
  Edit3,
  ExternalLink,
  FileJson,
  FileText,
  FolderOpen,
  HardDriveUpload,
  LogOut,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteDriveFile,
  downloadDriveFileBlob,
  DriveAuthExpiredError,
  DriveFileItem,
  listDriveFiles,
  overwriteDriveJsonFile,
  renameDriveFile,
  uploadBlobFileToDrive,
  uploadJsonToDrive,
} from '../lib/googleDriveApi';
import {
  clearDriveAccessToken,
  googleDriveSignIn,
  initDriveAuth,
  logoutDrive,
} from '../lib/googleDriveAuth';
import {
  AdminOverviewData,
  formatTimestamp,
  InvestProData,
} from '../types/investPro';

interface GoogleDriveViewProps {
  accountName: string;
  accountContact: string;
  isAdmin: boolean;
  dashboardData: InvestProData;
  adminOverview: AdminOverviewData | null;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

type PendingConfirmAction =
  | {
      kind: 'delete';
      file: DriveFileItem;
    }
  | {
      kind: 'overwrite';
      file: DriveFileItem;
    }
  | {
      kind: 'rename';
      file: DriveFileItem;
      newName: string;
    };

function formatBytes(raw?: string): string {
  if (!raw) return '—';
  const bytes = Number(raw);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function GoogleDriveView({
  accountName,
  accountContact,
  isAdmin,
  dashboardData,
  adminOverview,
  onNotify,
}: GoogleDriveViewProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [busyAction, setBusyAction] = useState(false);
  const [renameTarget, setRenameTarget] = useState<DriveFileItem | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [confirmAction, setConfirmAction] =
    useState<PendingConfirmAction | null>(null);

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, token) => {
        setDriveUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setDriveUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const buildBackupPayload = useCallback(() => {
    return {
      app: 'Invest Pro',
      exportedAt: new Date().toISOString(),
      account: {
        name: accountName,
        contact: accountContact,
        role: isAdmin ? 'admin' : 'user',
      },
      ledger: dashboardData,
      adminOverview: isAdmin ? adminOverview : undefined,
    };
  }, [accountName, accountContact, isAdmin, dashboardData, adminOverview]);

  const loadFiles = useCallback(
    async (token: string, query = '') => {
      setLoadingFiles(true);
      setFetchError(null);
      try {
        const items = await listDriveFiles(token, query);
        setFiles(items);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          clearDriveAccessToken();
          setAccessToken(null);
          setNeedsAuth(true);
          setAuthNotice(err.message);
          return;
        }
        setFetchError(
          err instanceof Error
            ? err.message
            : 'Could not load files from Google Drive.'
        );
      } finally {
        setLoadingFiles(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!needsAuth && accessToken) {
      loadFiles(accessToken, '');
    }
  }, [needsAuth, accessToken, loadFiles]);

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const res = await googleDriveSignIn();
      if (res) {
        setDriveUser(res.user);
        setAccessToken(res.accessToken);
        setNeedsAuth(false);
        onNotify('success', 'Connected to Google Drive.');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Sign-in could not be completed.';
      setAuthNotice(
        message.includes('popup')
          ? 'Sign-in pop-up was closed or blocked. Please allow pop-ups and try again.'
          : message
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDisconnect = async () => {
    await logoutDrive();
    setDriveUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setFiles([]);
    setFetchError(null);
    setAuthNotice(null);
    onNotify('success', 'Disconnected from Google Drive.');
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    await loadFiles(accessToken, searchTerm);
  };

  const handleSaveBackup = async () => {
    if (!accessToken) return;
    setBusyAction(true);
    try {
      const dateTag = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const fileName = `invest-pro-backup-${dateTag}.json`;
      await uploadJsonToDrive(accessToken, fileName, buildBackupPayload());
      onNotify('success', `Saved "${fileName}" to Google Drive.`);
      await loadFiles(accessToken, searchTerm);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        onNotify(
          'error',
          err instanceof Error
            ? err.message
            : 'Could not save backup to Google Drive.'
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken) return;
    setBusyAction(true);
    try {
      const uploaded = await uploadBlobFileToDrive(accessToken, file);
      onNotify('success', `Uploaded "${uploaded.name}" to Google Drive.`);
      await loadFiles(accessToken, searchTerm);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        onNotify(
          'error',
          err instanceof Error
            ? err.message
            : 'Could not upload file to Google Drive.'
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setBusyAction(true);
    try {
      const blob = await downloadDriveFileBlob(accessToken, file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify('success', `Downloaded "${file.name}".`);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        onNotify(
          'error',
          err instanceof Error ? err.message : 'Could not download file.'
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  const submitRenameDraft = (e: FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameInput.trim();
    if (!trimmed) {
      onNotify('error', 'Enter a file name.');
      return;
    }
    if (trimmed === renameTarget.name) {
      setRenameTarget(null);
      return;
    }
    setConfirmAction({
      kind: 'rename',
      file: renameTarget,
      newName: trimmed,
    });
    setRenameTarget(null);
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction || !accessToken) return;
    setBusyAction(true);
    try {
      if (confirmAction.kind === 'delete') {
        await deleteDriveFile(accessToken, confirmAction.file.id);
        onNotify(
          'success',
          `Deleted "${confirmAction.file.name}" from Google Drive.`
        );
      } else if (confirmAction.kind === 'overwrite') {
        await overwriteDriveJsonFile(
          accessToken,
          confirmAction.file.id,
          buildBackupPayload()
        );
        onNotify(
          'success',
          `Updated "${confirmAction.file.name}" in Google Drive with your latest Invest Pro data.`
        );
      } else if (confirmAction.kind === 'rename') {
        await renameDriveFile(
          accessToken,
          confirmAction.file.id,
          confirmAction.newName
        );
        onNotify(
          'success',
          `Renamed "${confirmAction.file.name}" to "${confirmAction.newName}".`
        );
      }
      setConfirmAction(null);
      await loadFiles(accessToken, searchTerm);
    } catch (err) {
      setConfirmAction(null);
      if (err instanceof DriveAuthExpiredError) {
        clearDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        onNotify(
          'error',
          err instanceof Error
            ? err.message
            : 'Could not complete Google Drive update.'
        );
      }
    } finally {
      setBusyAction(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-80 animate-pulse rounded bg-slate-100" />
        <div className="h-24 w-full animate-pulse rounded-lg bg-slate-100" />
      </div>
    );
  }

  if (needsAuth) {
    return (
      <section
        aria-label="Connect Google Drive"
        className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <div className="mx-auto max-w-lg text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F294A]/10 text-[#0F294A]">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
            Connect Google Drive
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sign in with Google to save your Invest Pro backups, upload payment receipts or documents, and download or manage files stored by Invest Pro in your Google Drive.
          </p>

          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-600 space-y-1">
            <p className="font-medium text-slate-800">
              What connecting Google Drive unlocks:
            </p>
            <p>• One-click JSON backups of your balances, requests, and profits</p>
            <p>• Upload receipts and documents directly to your Google Drive</p>
            <p>• Download, update, or remove files created with Invest Pro</p>
          </div>

          {authNotice && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]"
            >
              {authNotice}
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSigningIn}
              className="inline-flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 shadow-xs hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
            >
              <svg
                className="h-5 w-5 shrink-0"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{isSigningIn ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connected Header & Actions */}
      <section
        aria-label="Google Drive Workspace"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Google Drive Backup & Files
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Connected as{' '}
              <strong className="font-medium text-slate-800">
                {driveUser?.email || driveUser?.displayName || 'Google Account'}
              </strong>
              . Files saved or uploaded through Invest Pro appear below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveBackup}
              disabled={busyAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              Save Ledger Backup
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#126BBA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F5A9E] transition-colors cursor-pointer whitespace-nowrap">
              <HardDriveUpload className="h-3.5 w-3.5" />
              <span>Upload File</span>
              <input
                type="file"
                onChange={handleFileUpload}
                disabled={busyAction}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Disconnect
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50/60 px-6 py-3.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search your Invest Pro Drive files by name..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loadingFiles}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => accessToken && loadFiles(accessToken, searchTerm)}
              disabled={loadingFiles}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </form>

        {/* Inline Error State */}
        {fetchError && (
          <div className="flex flex-col gap-2 border-b border-red-200 bg-red-50 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-[#DC2626]">{fetchError}</p>
            <button
              type="button"
              onClick={() => accessToken && loadFiles(accessToken, searchTerm)}
              className="self-start rounded-md bg-white px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Files List */}
        {loadingFiles ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-11 w-full animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <FolderOpen className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-900">
              No Google Drive files found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {searchTerm.trim()
                ? 'Try clearing your search filter or save a new backup above.'
                : 'Click "Save Ledger Backup" or "Upload File" above to store files in your Google Drive.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-4 font-medium">File Name</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                  <th className="px-4 py-2.5 font-medium">Size</th>
                  <th className="py-2.5 pl-4 pr-6 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {files.map((file) => {
                  const isJson =
                    file.mimeType === 'application/json' ||
                    file.name.toLowerCase().endsWith('.json');
                  return (
                    <tr key={file.id} className="h-12 hover:bg-slate-50/80">
                      <td className="py-2.5 pl-6 pr-4">
                        <div className="flex items-center gap-2.5">
                          {isJson ? (
                            <FileJson className="h-4 w-4 shrink-0 text-[#126BBA]" />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                          )}
                          <span className="font-medium text-slate-900 truncate max-w-xs">
                            {file.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {file.modifiedTime
                          ? formatTimestamp(file.modifiedTime)
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatBytes(file.size)}
                      </td>
                      <td className="py-2.5 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadFile(file)}
                            disabled={busyAction}
                            title="Download file"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </button>

                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open in Google Drive"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open
                            </a>
                          )}

                          {isJson && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({ kind: 'overwrite', file })
                              }
                              disabled={busyAction}
                              title="Overwrite with current backup"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#126BBA] hover:bg-sky-50 cursor-pointer"
                            >
                              <Save className="h-3.5 w-3.5" />
                              Update
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setRenameTarget(file);
                              setRenameInput(file.name);
                            }}
                            disabled={busyAction}
                            title="Rename file"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Rename
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({ kind: 'delete', file })
                            }
                            disabled={busyAction}
                            title="Delete file from Google Drive"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Rename Input Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-rename-title"
        >
          <form
            onSubmit={submitRenameDraft}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3
                id="drive-rename-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                Rename Google Drive File
              </h3>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cancel rename"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Current name: <strong className="text-slate-800">{renameTarget.name}</strong>
            </p>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#126BBA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F5A9E] cursor-pointer"
              >
                Review Change
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mandatory Confirmation Modal for Delete / Overwrite / Rename */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  confirmAction.kind === 'delete'
                    ? 'bg-red-50 text-[#DC2626]'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="drive-confirm-title"
                  className="font-display text-base font-semibold text-slate-900"
                >
                  {confirmAction.kind === 'delete'
                    ? 'Delete file from Google Drive?'
                    : confirmAction.kind === 'overwrite'
                    ? 'Overwrite backup in Google Drive?'
                    : 'Rename file in Google Drive?'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {confirmAction.kind === 'delete' && (
                    <>
                      This will permanently delete{' '}
                      <strong className="text-slate-900">
                        {confirmAction.file.name}
                      </strong>{' '}
                      from your Google Drive. This action cannot be undone.
                    </>
                  )}
                  {confirmAction.kind === 'overwrite' && (
                    <>
                      This will overwrite the contents of{' '}
                      <strong className="text-slate-900">
                        {confirmAction.file.name}
                      </strong>{' '}
                      with your latest Invest Pro ledger data.
                    </>
                  )}
                  {confirmAction.kind === 'rename' && (
                    <>
                      Rename{' '}
                      <strong className="text-slate-900">
                        {confirmAction.file.name}
                      </strong>{' '}
                      to{' '}
                      <strong className="text-slate-900">
                        {confirmAction.newName}
                      </strong>{' '}
                      in your Google Drive?
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={busyAction}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                disabled={busyAction}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer ${
                  confirmAction.kind === 'delete'
                    ? 'bg-[#DC2626] hover:bg-red-700'
                    : 'bg-[#0F294A] hover:bg-[#183C6B]'
                }`}
              >
                {busyAction
                  ? 'Processing...'
                  : confirmAction.kind === 'delete'
                  ? 'Confirm Delete'
                  : 'Confirm Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
