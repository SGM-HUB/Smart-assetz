import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  FileCheck2,
  MapPin,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { ChatMessage, ChatThread } from '../types/marketplace';

function formatShortTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const ChatInboxDrawer: React.FC = () => {
  const {
    user,
    openAuthModal,
    navigate,
    chatThreads,
    activeChatThreadId,
    isChatDrawerOpen,
    chatMessagesByThread,
    unreadChatCount,
    closeChatDrawer,
    selectChatThread,
    sendChatMessage,
    markChatThreadRead,
  } = useMarketplace();

  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread: ChatThread | null = useMemo(
    () => chatThreads.find((t) => t.id === activeChatThreadId) || chatThreads[0] || null,
    [chatThreads, activeChatThreadId]
  );

  const activeMessages: ChatMessage[] = useMemo(
    () => (activeThread ? chatMessagesByThread[activeThread.id] || [] : []),
    [activeThread, chatMessagesByThread]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chatThreads;
    return chatThreads.filter(
      (t) =>
        t.listingTitle.toLowerCase().includes(q) ||
        t.partnerCompany.toLowerCase().includes(q) ||
        t.partnerName.toLowerCase().includes(q) ||
        t.buyerName.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q)
    );
  }, [chatThreads, searchQuery]);

  // When opened directly with a specific threadId (e.g. "Live Chat" on a listing), focus the conversation on mobile
  useEffect(() => {
    if (isChatDrawerOpen && activeChatThreadId) {
      setMobileShowThread(true);
    } else if (!isChatDrawerOpen) {
      setMobileShowThread(false);
    }
  }, [isChatDrawerOpen, activeChatThreadId]);

  useEffect(() => {
    if (isChatDrawerOpen && activeThread) {
      markChatThreadRead(activeThread.id);
    }
  }, [isChatDrawerOpen, activeThread?.id, markChatThreadRead]);

  useEffect(() => {
    if (isChatDrawerOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isChatDrawerOpen, activeThread?.id, activeMessages.length]);

  useEffect(() => {
    if (!isChatDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeChatDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isChatDrawerOpen, closeChatDrawer]);

  if (!isChatDrawerOpen) return null;

  const handleSend = async (
    textToSend: string,
    kind: ChatMessage['kind'] = 'text'
  ) => {
    if (!activeThread || !textToSend.trim() || sending) return;
    setSending(true);
    try {
      await sendChatMessage(activeThread.id, textToSend.trim(), kind);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend(draft, 'text');
  };

  const getThreadUnread = (thread: ChatThread): number => {
    if (!user.isAuthenticated) return 0;
    return thread.buyerUid === user.id ? thread.buyerUnreadCount : thread.partnerUnreadCount;
  };

  const getCounterpartLabel = (thread: ChatThread): { name: string; sub: string } => {
    if (user.isAuthenticated && thread.partnerUid === user.id) {
      return { name: thread.buyerName, sub: 'Buyer / Guest' };
    }
    return { name: thread.partnerName, sub: thread.partnerCompany };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SMART ASSETZ Live Messaging Inbox"
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-950/65 backdrop-blur-xs md:items-center md:p-5"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl md:h-[84vh] md:max-h-[740px] md:max-w-5xl md:rounded-2xl md:border md:border-slate-200 dark:bg-slate-950 md:dark:border-slate-800">
        {/* Top Modal Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            {mobileShowThread && activeThread && (
              <button
                type="button"
                onClick={() => setMobileShowThread(false)}
                aria-label="Back to conversations"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[#5B21B6] dark:bg-violet-950/70 dark:text-violet-300">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-sm font-extrabold text-slate-900 sm:text-base dark:text-white">
                  SMART ASSETZ Live Inbox
                </h2>
                {unreadChatCount > 0 && (
                  <span className="rounded-full bg-[#5B21B6] px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                    {unreadChatCount} unread
                  </span>
                )}
              </div>
              <p className="hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
                Real-time Firestore messaging between buyers, guests, and verified partners
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeChatDrawer}
            aria-label="Close live inbox"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Unauthenticated Gate */}
        {!user.isAuthenticated ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-[#5B21B6] dark:bg-violet-950/60 dark:text-violet-300">
              <MessageSquare className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Sign in to message partners securely
            </h3>
            <p className="mt-1.5 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Your conversations are synced in real time across devices and protected by SMART ASSETZ anti-fraud records.
            </p>
            <button
              type="button"
              onClick={() => {
                closeChatDrawer();
                openAuthModal();
              }}
              className="mt-5 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#7C3AED]"
            >
              Sign In / Create Account
            </button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* LEFT PANE: Thread List */}
            <aside
              className={`${
                mobileShowThread ? 'hidden md:flex' : 'flex'
              } w-full shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 md:w-80 dark:border-slate-800 dark:bg-slate-900/60`}
            >
              <div className="border-b border-slate-200 p-3 dark:border-slate-800">
                <div className="flex h-9 items-center rounded-xl border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by property or partner..."
                    aria-label="Filter conversations"
                    className="min-w-0 flex-1 bg-transparent px-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
                  />
                </div>
              </div>

              <div className="flex-1 divide-y divide-slate-200/70 overflow-y-auto dark:divide-slate-800">
                {filteredThreads.length === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      No conversations yet
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Tap &ldquo;Live Chat&rdquo; on any land, property, hostel, shortlet, or hotel listing to start messaging.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        closeChatDrawer();
                        navigate('/search');
                      }}
                      className="mt-4 rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]"
                    >
                      Explore Listings
                    </button>
                  </div>
                ) : (
                  filteredThreads.map((thread) => {
                    const isSelected = activeThread?.id === thread.id;
                    const unread = getThreadUnread(thread);
                    const counterpart = getCounterpartLabel(thread);
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => {
                          selectChatThread(thread.id);
                          setMobileShowThread(true);
                        }}
                        className={`flex w-full items-start gap-3 p-3 text-left transition-colors ${
                          isSelected
                            ? 'bg-violet-50/90 dark:bg-violet-950/35'
                            : 'hover:bg-white dark:hover:bg-slate-900'
                        }`}
                      >
                        {thread.listingImage ? (
                          <img
                            src={thread.listingImage}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-xl object-cover bg-slate-200 dark:bg-slate-800"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[#5B21B6] dark:bg-violet-950 dark:text-violet-300">
                            <Building2 className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {counterpart.name}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-slate-400">
                              {formatShortTime(thread.lastMessageAt)}
                            </span>
                          </div>
                          <div className="truncate text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                            {thread.listingTitle}
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {thread.lastMessageText || 'Start the conversation...'}
                            </p>
                            {unread > 0 && (
                              <span className="flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#5B21B6] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                                {unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* RIGHT PANE: Active Conversation */}
            <section
              className={`${
                mobileShowThread ? 'flex' : 'hidden md:flex'
              } min-w-0 flex-1 flex-col bg-white dark:bg-slate-950`}
            >
              {!activeThread ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <MessageSquare className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                  <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-200">
                    Select a conversation
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                    Choose an active property chat from the left or tap &ldquo;Live Chat&rdquo; on any verified listing.
                  </p>
                </div>
              ) : (
                <>
                  {/* Active Listing Context Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {activeThread.listingTitle}
                        </span>
                        <span className="shrink-0 rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {activeThread.sector}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {getCounterpartLabel(activeThread).name} · {activeThread.partnerCompany} · {activeThread.city}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          closeChatDrawer();
                          navigate(`/listing/${activeThread.listingId}`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Listing
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          closeChatDrawer();
                          navigate(`/search?view=map&focus=${encodeURIComponent(activeThread.listingId)}`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-violet-700 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-950 dark:text-violet-300 dark:hover:bg-violet-950/40"
                      >
                        <MapPin className="h-3 w-3" />
                        Map
                      </button>
                    </div>
                  </div>

                  {/* Anti-Scam Safety Reminder */}
                  <div className="flex items-center gap-2 border-b border-emerald-200/70 bg-emerald-50/70 px-4 py-2 text-[11px] font-medium text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    <span>
                      Anti-Scam Guard: Inspect coordinates on the map and keep payments inside SMART ASSETZ Escrow — never transfer to personal accounts.
                    </span>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 space-y-3 overflow-y-auto p-4">
                    {activeMessages.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        Start chatting with <strong className="text-slate-800 dark:text-white">{activeThread.partnerName}</strong> about availability, title documents, or scheduling a physical inspection.
                      </div>
                    ) : (
                      activeMessages.map((msg) => {
                        const isMine = msg.senderUid === user.id;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="mb-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                {isMine ? 'You' : msg.senderName}
                              </span>
                              <span>·</span>
                              <span className="font-mono">{formatShortTime(msg.createdAt)}</span>
                            </div>
                            <div
                              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs sm:max-w-[75%] ${
                                isMine
                                  ? 'rounded-tr-sm bg-[#5B21B6] text-white'
                                  : 'rounded-tl-sm border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {msg.kind === 'inspection_ping' && (
                                <div
                                  className={`mb-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                    isMine
                                      ? 'bg-white/20 text-white'
                                      : 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300'
                                  }`}
                                >
                                  <Calendar className="h-3 w-3" />
                                  Inspection Request
                                </div>
                              )}
                              {msg.kind === 'offer_note' && (
                                <div
                                  className={`mb-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                    isMine
                                      ? 'bg-white/20 text-white'
                                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  }`}
                                >
                                  <FileCheck2 className="h-3 w-3" />
                                  Document / Offer Inquiry
                                </div>
                              )}
                              <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick-Action Prompts + Composer */}
                  <div className="shrink-0 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <div className="no-scrollbar mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          void handleSend(
                            `Hi ${activeThread.partnerName}, I would like to schedule a physical inspection for ${activeThread.listingTitle}. What days are available?`,
                            'inspection_ping'
                          )
                        }
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-violet-300"
                      >
                        Request Site Inspection
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          void handleSend(
                            `Hello, please confirm the verified title / compliance documents currently available for ${activeThread.listingTitle}.`,
                            'offer_note'
                          )
                        }
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-violet-300"
                      >
                        Ask for Title Docs
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          void handleSend(
                            `Is ${activeThread.listingTitle} currently available for immediate booking or reservation?`,
                            'text'
                          )
                        }
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-violet-300"
                      >
                        Confirm Availability
                      </button>
                    </div>

                    <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="Write a message..."
                        aria-label="Chat message input"
                        maxLength={2000}
                        className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#5B21B6] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={sending || !draft.trim()}
                        aria-label="Send message"
                        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#5B21B6] px-4 text-xs font-bold text-white transition-colors hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </form>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
