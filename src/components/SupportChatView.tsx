import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCircle2, Megaphone, Send } from 'lucide-react';
import { BroadcastNotification, SupportMessage, UserProfile } from '../types/trading.ts';
import { markSupportMessageRead, sendSupportMessage } from '../lib/firestoreService.ts';
import { triggerDeviceNotification } from '../hooks/usePWAInstall.ts';

interface SupportChatViewProps {
  uid: string;
  userEmail: string;
  profile: UserProfile | null;
  messages: SupportMessage[];
  notifications: BroadcastNotification[];
}

export const SupportChatView: React.FC<SupportChatViewProps> = ({
  uid,
  userEmail,
  profile,
  messages,
  notifications,
}) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [permMessage, setPermMessage] = useState<string | null>(null);

  useEffect(() => {
    messages
      .filter((m) => m.senderRole === 'ADMIN' && !m.readByUser)
      .forEach((m) => markSupportMessageRead(m.id, 'USER'));
  }, [messages]);

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermState('unsupported');
      setPermMessage('This browser does not support system push notifications.');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setPermState(res);
      if (res === 'granted') {
        setPermMessage('Notifications enabled! You will receive Admin news & alerts on your screen.');
        await triggerDeviceNotification(
          'RISK RAZOR Alerts Active',
          'Hambalyo! Hadda waxaad heli doontaa news-ka Admin-ka iyo fariimaha xitaa markii aad app-ka ka maqan tahay.',
          'rr-perm-test'
        );
      } else {
        setPermMessage('Permission not granted. Enable notifications in browser/iOS Settings so you never miss Admin alerts.');
      }
    } catch {
      setPermMessage('Could not prompt for notification permission in this context.');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await sendSupportMessage({
        userId: uid,
        userEmail,
        userName: profile?.fullName || profile?.username || 'Trader',
        senderRole: 'USER',
        text: text.trim(),
      });
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mobile & Desktop Push Notification Permission Card */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {permState === 'granted' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            ) : (
              <BellRing className="w-5 h-5 text-sky-500" />
            )}
            <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
              Mobile & Desktop Push Notifications
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Fadlan fasax (Allow) ogolaanshaha Notifications-ka taleefankaaga ama kumbuyuutarkaaga si Admin-ku markuu soo diro News ama Digniin muhiim ah aad shaashadda kore uga aragto xitaa adigoo App-ka ka maqan.
          </p>
          {permMessage && <p className="text-xs text-sky-600 dark:text-sky-400 pt-1">{permMessage}</p>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {permState === 'granted' ? (
            <button
              type="button"
              onClick={() =>
                triggerDeviceNotification(
                  'RISK RAZOR Test Alert',
                  'Device notifications are working properly.',
                  `rr-test-${Date.now()}`
                )
              }
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Test Device Alert</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={requestNotifPermission}
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Allow Notifications (Fasax)</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Direct Support Chat */}
        <div className="lg:col-span-7 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl flex flex-col h-[520px]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08]">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Direct Support Chat with Admin
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Send questions, account requests, or issue reports directly to the RISK RAZOR administrator
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                No support messages yet. Write below to start a conversation with Admin.
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.senderRole === 'USER';
                return (
                  <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-xl px-4 py-2.5 text-xs space-y-1 ${
                        isUser
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-[#1A202C] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <p className="text-[10px] font-mono opacity-70">
                        {isUser ? 'You' : 'RISK RAZOR Admin'}
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a support message..."
              className="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>

        {/* Admin News & Alerts Feed */}
        <div className="lg:col-span-5 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 flex flex-col h-[520px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                Admin News & Market Alerts ({notifications.length})
              </h3>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pt-3 space-y-3">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No Admin announcements yet.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span
                      className={
                        n.category === 'ALERT'
                          ? 'text-red-600 dark:text-red-400 font-semibold'
                          : n.category === 'NEWS'
                          ? 'text-sky-600 dark:text-sky-400 font-semibold'
                          : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      }
                    >
                      {n.category}
                    </span>
                    <span className="text-slate-400">
                      {n.targetUserId === 'ALL' ? 'Broadcast' : 'Direct'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {n.body}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
