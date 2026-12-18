import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Search, Send } from 'lucide-react';
import {
  apiGetChatMessages,
  apiSendChatMessage,
  ChatMessage,
  ChatThreadSummary,
  formatTimestamp,
} from '../types/investPro';

interface SupportChatViewProps {
  token: string;
  isAdmin: boolean;
  currentUserId: string;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const QUICK_TOPICS = [
  'I need help with my deposit request.',
  'Please check my withdrawal status.',
  'I have a question about my account.',
];

function mergeMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] {
  const map = new Map<string, ChatMessage>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const item of incoming) {
    map.set(item.id, item);
  }
  return Array.from(map.values()).sort((a, b) =>
    a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0
  );
}

export function SupportChatView({
  token,
  isAdmin,
  currentUserId,
  onNotify,
}: SupportChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [threadSearch, setThreadSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const applyServerSnapshot = useCallback(
    (nextMessages: ChatMessage[], nextThreads: ChatThreadSummary[]) => {
      setMessages((prev) => mergeMessages(prev, nextMessages));
      if (isAdmin) {
        setThreads(nextThreads);
        setSelectedUserId((current) => {
          if (current && nextThreads.some((t) => t.userId === current)) {
            return current;
          }
          const withChat = nextThreads.find((t) => t.messageCount > 0);
          return withChat?.userId ?? nextThreads[0]?.userId ?? '';
        });
      }
    },
    [isAdmin]
  );

  // Initial sync via HTTP + real-time WebSocket subscription with auto-reconnect
  useEffect(() => {
    let active = true;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    setLoading(true);
    apiGetChatMessages(token)
      .then((res) => {
        if (!active) return;
        applyServerSnapshot(res.messages, res.threads);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Could not load chat history.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const connectWs = () => {
      if (!active || typeof window === 'undefined') return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/chat`);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (event) => {
        if (!active) return;
        let payload: {
          type?: string;
          messages?: ChatMessage[];
          threads?: ChatThreadSummary[];
          message?: ChatMessage;
          error?: string;
        };
        try {
          payload = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (payload.type === 'chat:init') {
          applyServerSnapshot(payload.messages ?? [], payload.threads ?? []);
          return;
        }

        if (payload.type === 'chat:message' && payload.message) {
          const incoming = payload.message;
          setMessages((prev) => mergeMessages(prev, [incoming]));
          if (isAdmin) {
            setThreads((prev) => {
              const existing = prev.find((t) => t.userId === incoming.userId);
              const updated: ChatThreadSummary = existing
                ? {
                    ...existing,
                    lastMessage: incoming.text,
                    lastAt: incoming.createdAt,
                    messageCount: existing.messageCount + 1,
                  }
                : {
                    userId: incoming.userId,
                    userName: incoming.userName,
                    userContact: incoming.userContact,
                    provider: '',
                    lastMessage: incoming.text,
                    lastAt: incoming.createdAt,
                    messageCount: 1,
                  };
              const others = prev.filter((t) => t.userId !== incoming.userId);
              return [updated, ...others];
            });
            setSelectedUserId((current) => current || incoming.userId);
          }
          return;
        }

        if (payload.type === 'chat:error' && payload.error) {
          setError(payload.error);
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (!active) return;
        const delay = Math.min(8000, 1000 * Math.pow(2, attempt));
        attempt += 1;
        reconnectTimer = window.setTimeout(connectWs, delay);
      };
    };

    connectWs();

    return () => {
      active = false;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [token, isAdmin, applyServerSnapshot]);

  const activeThreadId = isAdmin ? selectedUserId : currentUserId;

  const visibleMessages = useMemo(
    () => messages.filter((m) => m.userId === activeThreadId),
    [messages, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.userName.toLowerCase().includes(q) ||
        t.userContact.toLowerCase().includes(q) ||
        t.lastMessage.toLowerCase().includes(q)
    );
  }, [threads, threadSearch]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.userId === selectedUserId) ?? null,
    [threads, selectedUserId]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length, activeThreadId]);

  const sendText = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setError('Write a message before sending.');
      return;
    }
    if (isAdmin && !selectedUserId) {
      setError('Select a user first to send a reply.');
      return;
    }

    setError(null);
    setSending(true);
    try {
      const res = await apiSendChatMessage(
        token,
        trimmed,
        isAdmin ? selectedUserId : undefined
      );
      setMessages((prev) => mergeMessages(prev, [res.message]));
      setDraft('');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not send message.';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendText(draft);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sending) {
        void sendText(draft);
      }
    }
  };

  const renderMessageList = () => {
    if (loading && visibleMessages.length === 0) {
      return (
        <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">
          Loading conversation...
        </div>
      );
    }

    if (isAdmin && !selectedUserId) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <MessageSquare className="h-7 w-7 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            No user conversations yet
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Registered users and their messages will appear on the left so you
            can reply directly.
          </p>
        </div>
      );
    }

    if (visibleMessages.length === 0) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <MessageSquare className="h-7 w-7 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {isAdmin
              ? `No messages with ${selectedThread?.userName ?? 'this user'} yet`
              : 'Start a conversation with Admin'}
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            {isAdmin
              ? 'Send a direct message below to help this user.'
              : 'Write your issue or question below and Admin will reply directly here.'}
          </p>
          {!isAdmin && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setDraft(topic)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                >
                  {topic}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
        {visibleMessages.map((msg) => {
          const isMine = isAdmin
            ? msg.senderRole === 'admin'
            : msg.senderRole === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isMine ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                  isMine
                    ? 'bg-[#0F294A] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              </div>
              <span className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {msg.senderRole === 'admin' ? 'Super Admin' : msg.senderName} ·{' '}
                {formatTimestamp(msg.createdAt)}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    );
  };

  if (!isAdmin) {
    return (
      <section
        aria-label="Chat with Admin"
        className="mx-auto flex h-[calc(100vh-11rem)] min-h-[480px] max-w-4xl flex-col rounded-xl border border-slate-200 bg-white"
      >
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Chat with Admin
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Message the Super Admin directly for help with deposits,
            withdrawals, or any account issue.
          </p>
        </div>

        {renderMessageList()}

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 bg-slate-50/50 px-5 py-4"
        >
          {error && (
            <p role="alert" className="mb-2 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Write your message to Admin..."
              aria-label="Message to Admin"
              className="flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              {sending ? 'Sending...' : 'Send'}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Pane: User Conversations */}
      <section
        aria-label="User Support Conversations"
        className="flex h-[560px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-4"
      >
        <div className="border-b border-slate-200 px-4 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            User Chats ({threads.length})
          </h2>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Search user name or contact"
              aria-label="Search user chats"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
          </div>
        </div>

        {filteredThreads.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-4 text-center text-xs text-slate-500">
            No registered users match your search.
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-slate-200 overflow-y-auto">
            {filteredThreads.map((thread) => {
              const selected = thread.userId === selectedUserId;
              return (
                <li key={thread.userId}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(thread.userId);
                      setError(null);
                    }}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      selected
                        ? 'bg-[#0F294A] text-white'
                        : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">
                        {thread.userName}
                      </span>
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          selected ? 'text-sky-200' : 'text-slate-400'
                        }`}
                      >
                        {thread.messageCount}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 truncate font-mono text-xs ${
                        selected ? 'text-sky-100' : 'text-slate-500'
                      }`}
                    >
                      {thread.userContact || '—'}
                    </p>
                    {thread.lastMessage && (
                      <p
                        className={`mt-1.5 truncate text-xs ${
                          selected ? 'text-slate-200' : 'text-slate-600'
                        }`}
                      >
                        {thread.lastMessage}
                      </p>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Right Pane: Selected Conversation */}
      <section
        aria-label="Active User Conversation"
        className="flex h-[560px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8"
      >
        <div className="border-b border-slate-200 px-6 py-4">
          {selectedThread ? (
            <>
              <h3 className="font-display text-base font-semibold text-slate-900">
                {selectedThread.userName}
              </h3>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                {selectedThread.userContact || 'User conversation'}
              </p>
            </>
          ) : (
            <h3 className="font-display text-base font-semibold text-slate-900">
              Select a User
            </h3>
          )}
        </div>

        {renderMessageList()}

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 bg-slate-50/50 px-5 py-4"
        >
          {error && (
            <p role="alert" className="mb-2 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={draft}
              disabled={!selectedThread}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                selectedThread
                  ? `Reply to ${selectedThread.userName}...`
                  : 'Select a user from the left first'
              }
              aria-label="Reply to user"
              className="flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20 disabled:bg-slate-100"
            />
            <button
              type="submit"
              disabled={sending || !selectedThread}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              {sending ? 'Sending...' : 'Reply'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
