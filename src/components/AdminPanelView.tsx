import React, { useMemo, useState } from 'react';
import { Ban, Globe, Megaphone, MessageSquare, Search, Send, Shield, Trash2, UserCheck, UserX } from 'lucide-react';
import {
  BroadcastNotification,
  SupportMessage,
  UserDirectoryEntry,
} from '../types/trading.ts';
import {
  adminSetUserStatus,
  createBroadcastNotification,
  deleteBroadcastNotification,
  markSupportMessageRead,
  sendSupportMessage,
} from '../lib/firestoreService.ts';

interface AdminPanelViewProps {
  directoryUsers: UserDirectoryEntry[];
  supportMessages: SupportMessage[];
  notifications: BroadcastNotification[];
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  directoryUsers,
  supportMessages,
  notifications,
}) => {
  const [tab, setTab] = useState<'users' | 'support' | 'broadcast'>('users');
  const [search, setSearch] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Support inbox state
  const [selectedChatUid, setSelectedChatUid] = useState<string>('');
  const [replyText, setReplyText] = useState('');

  // Broadcast form state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifCategory, setNotifCategory] = useState<'NEWS' | 'ALERT' | 'SYSTEM'>('NEWS');
  const [notifTarget, setNotifTarget] = useState<string>('ALL');
  const [sendingNotif, setSendingNotif] = useState(false);

  const filteredUsers = useMemo(() => {
    if (!search.trim()) return directoryUsers;
    const q = search.toLowerCase();
    return directoryUsers.filter((u) =>
      `${u.fullName} ${u.username} ${u.email} ${u.ipAddress} ${u.location} ${u.deviceInfo}`.toLowerCase().includes(q)
    );
  }, [directoryUsers, search]);

  const chatThreads = useMemo(() => {
    const map = new Map<string, { uid: string; email: string; name: string; unread: number; lastText: string }>();
    supportMessages.forEach((m) => {
      const prev = map.get(m.userId);
      const unreadInc = m.senderRole === 'USER' && !m.readByAdmin ? 1 : 0;
      map.set(m.userId, {
        uid: m.userId,
        email: m.userEmail,
        name: m.userName,
        unread: (prev?.unread || 0) + unreadInc,
        lastText: m.text,
      });
    });
    return Array.from(map.values());
  }, [supportMessages]);

  const activeThreadUid = selectedChatUid || chatThreads[0]?.uid || '';
  const activeThreadMessages = useMemo(
    () => supportMessages.filter((m) => m.userId === activeThreadUid),
    [supportMessages, activeThreadUid]
  );

  const handleSelectThread = (uid: string) => {
    setSelectedChatUid(uid);
    supportMessages
      .filter((m) => m.userId === uid && m.senderRole === 'USER' && !m.readByAdmin)
      .forEach((m) => markSupportMessageRead(m.id, 'ADMIN'));
  };

  const handleAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadUid || !replyText.trim()) return;
    const target = chatThreads.find((t) => t.uid === activeThreadUid);
    await sendSupportMessage({
      userId: activeThreadUid,
      userEmail: target?.email || '',
      userName: target?.name || 'Trader',
      senderRole: 'ADMIN',
      text: replyText.trim(),
    });
    setReplyText('');
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifBody.trim()) return;
    setSendingNotif(true);
    try {
      await createBroadcastNotification({
        title: notifTitle.trim(),
        body: notifBody.trim(),
        category: notifCategory,
        targetUserId: notifTarget,
      });
      setNotifTitle('');
      setNotifBody('');
      setStatusFeedback('Broadcast notification dispatched to users.');
    } finally {
      setSendingNotif(false);
    }
  };

  const handleUserAction = async (u: UserDirectoryEntry, newStatus: 'ACTIVE' | 'BANNED' | 'KICKED') => {
    const defaultMsg =
      newStatus === 'BANNED'
        ? actionNote.trim() || 'Account suspended by RISK RAZOR Administrator.'
        : newStatus === 'KICKED'
        ? actionNote.trim() || 'Your active session was disconnected by Administrator.'
        : '';
    await adminSetUserStatus(u.uid, newStatus, defaultMsg);
    setStatusFeedback(`Updated ${u.email} status to ${newStatus}.`);
    setActionNote('');
  };

  const totalUnread = chatThreads.reduce((s, t) => s + t.unread, 0);

  return (
    <div className="space-y-6">
      {/* Header KPI Strip */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Shield className="w-6 h-6 text-sky-500 shrink-0" />
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Full-Access Administrator Console
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live user directory, IP & geolocation tracking, Ban/Kick enforcement, Support inbox, and Push News broadcast
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg">
          {(
            [
              ['users', `Users & IP (${directoryUsers.length})`],
              ['support', `Support Chat (${totalUnread})`],
              ['broadcast', 'Send News / Alerts'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusFeedback && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{statusFeedback}</span>
          <button type="button" onClick={() => setStatusFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search user name, email, IP address, or location..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
              />
            </div>
            <input
              type="text"
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              placeholder="Optional Ban / Kick reason message..."
              className="px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white md:w-72"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Trader</th>
                  <th className="py-3 px-4 font-medium">IP Address</th>
                  <th className="py-3 px-4 font-medium">Location</th>
                  <th className="py-3 px-4 font-medium">Device</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] text-xs">
                {filteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.email} · @{u.username}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {u.ipAddress || 'Unknown'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-sky-500" />
                        {u.location || 'Unknown'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{u.deviceInfo}</td>
                    <td className="py-3 px-4 font-mono">
                      <span
                        className={
                          u.status === 'BANNED'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : u.status === 'KICKED'
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        }
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChatUid(u.uid);
                          setTab('support');
                        }}
                        className="px-2.5 py-1 text-[11px] bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" /> Chat
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUserAction(u, 'KICKED')}
                        className="px-2.5 py-1 text-[11px] bg-amber-500/15 border border-amber-500/30 rounded text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 inline-flex items-center gap-1"
                      >
                        <UserX className="w-3 h-3" /> Kick
                      </button>
                      {u.status === 'BANNED' ? (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u, 'ACTIVE')}
                          className="px-2.5 py-1 text-[11px] bg-emerald-500/15 border border-emerald-500/30 rounded text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3 h-3" /> Unban
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u, 'BANNED')}
                          className="px-2.5 py-1 text-[11px] bg-red-500/15 border border-red-500/30 rounded text-red-700 dark:text-red-300 hover:bg-red-500/25 inline-flex items-center gap-1"
                        >
                          <Ban className="w-3 h-3" /> Ban
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-2 h-[500px] overflow-y-auto">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1 pb-2 border-b border-slate-200 dark:border-white/[0.08]">
              Trader Support Threads ({chatThreads.length})
            </h3>
            {chatThreads.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No support threads yet.</p>
            ) : (
              chatThreads.map((t) => (
                <button
                  key={t.uid}
                  type="button"
                  onClick={() => handleSelectThread(t.uid)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1 ${
                    activeThreadUid === t.uid
                      ? 'bg-slate-100 dark:bg-white/[0.08] border-sky-500/40'
                      : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white truncate">{t.name}</span>
                    {t.unread > 0 && (
                      <span className="text-[11px] font-mono text-red-500 font-bold">{t.unread} new</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{t.email}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{t.lastText}</p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl flex flex-col h-[500px]">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08]">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {chatThreads.find((t) => t.uid === activeThreadUid)?.name || 'Select a thread'}
              </p>
              <p className="text-xs text-slate-500">
                {chatThreads.find((t) => t.uid === activeThreadUid)?.email || 'Choose a trader from the left'}
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {activeThreadMessages.map((m) => (
                <div key={m.id} className={`flex ${m.senderRole === 'ADMIN' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-xl px-4 py-2.5 text-xs space-y-1 ${
                      m.senderRole === 'ADMIN'
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-[#1A202C] text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <p className="text-[10px] font-mono opacity-75">
                      {m.senderRole === 'ADMIN' ? 'Admin' : m.userName}
                    </p>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                </div>
              ))}
            </div>
            {activeThreadUid && (
              <form
                onSubmit={handleAdminReply}
                className="p-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply as RISK RAZOR Admin..."
                  className="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Reply
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {tab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSendBroadcast}
            className="lg:col-span-6 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                Send News / Mobile Push Notification
              </h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-slate-500 dark:text-slate-400">Category</label>
                <select
                  value={notifCategory}
                  onChange={(e) => setNotifCategory(e.target.value as 'NEWS' | 'ALERT' | 'SYSTEM')}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                >
                  <option value="NEWS">NEWS (Market / Platform News)</option>
                  <option value="ALERT">ALERT (Urgent Risk Warning)</option>
                  <option value="SYSTEM">SYSTEM (Update Notice)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-500 dark:text-slate-400">Target Audience</label>
                <select
                  value={notifTarget}
                  onChange={(e) => setNotifTarget(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                >
                  <option value="ALL">All Users (Broadcast)</option>
                  {directoryUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.fullName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Headline / Title</label>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="e.g. FOMC High Impact News Today · Protect Capital"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Message Body</label>
              <textarea
                rows={4}
                required
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Write the news or alert that will pop up on users' mobile & desktop notifications..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={sendingNotif}
              className="px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sendingNotif ? 'Sending...' : 'Broadcast Notification Now'}</span>
            </button>
          </form>

          <div className="lg:col-span-6 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Sent Broadcasts ({notifications.length})
            </h3>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.06] flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      [{n.category}] {n.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                    <p className="text-[11px] font-mono text-slate-400">
                      Target: {n.targetUserId === 'ALL' ? 'All Users' : n.targetUserId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBroadcastNotification(n.id)}
                    className="p-1.5 text-slate-400 hover:text-red-500 shrink-0"
                    title="Delete broadcast"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
