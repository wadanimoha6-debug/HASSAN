import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { ShieldAlert } from 'lucide-react';
import {
  AccountTransaction,
  AuditLog,
  BroadcastNotification,
  DateRangePreset,
  Friendship,
  InfoAccessPermission,
  isAdminEmail,
  NavPageId,
  PublicChatMessage,
  PublicTypingStatus,
  SupportMessage,
  ThemeMode,
  Trade,
  TraderProfile,
  TraderStory,
  TradingAccount,
  UserDirectoryEntry,
  UserProfile,
} from './types/trading.ts';
import { auth, testConnection, verifyTotpCode } from './lib/firebase.ts';
import {
  createOrUpdateProfile,
  patchProfile,
  subscribeAccounts,
  subscribeAllDirectoryUsers,
  subscribeAuditLogs,
  subscribeBroadcastNotifications,
  subscribeFriendships,
  subscribeInfoPermissions,
  subscribeOwnDirectoryStatus,
  subscribeProfile,
  subscribePublicMessages,
  subscribePublicTyping,
  subscribeStories,
  subscribeSupportMessages,
  subscribeTraderProfiles,
  subscribeTrades,
  subscribeTransactions,
  syncTraderProfileAndInfo,
  syncUserDirectoryPresence,
} from './lib/firestoreService.ts';
import { computeAccountAnalytics, filterTradesByDateRange } from './lib/analyticsEngine.ts';
import { triggerDeviceNotification } from './hooks/usePWAInstall.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { OnboardingModal } from './components/OnboardingModal.tsx';
import { SidebarLayout } from './components/SidebarLayout.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { AddTradeView } from './components/AddTradeView.tsx';
import { TradeJournalView } from './components/TradeJournalView.tsx';
import { CurvesView } from './components/CurvesView.tsx';
import { StreaksConsistencyView } from './components/StreaksConsistencyView.tsx';
import { PipsIctSessionsView } from './components/PipsIctSessionsView.tsx';
import { CalendarView } from './components/CalendarView.tsx';
import { StrategiesPsychologyView } from './components/StrategiesPsychologyView.tsx';
import { RiskDepositsView } from './components/RiskDepositsView.tsx';
import { ReportsImportView } from './components/ReportsImportView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { SupportChatView } from './components/SupportChatView.tsx';
import { AdminPanelView } from './components/AdminPanelView.tsx';
import { CommunityHubView } from './components/CommunityHubView.tsx';

function getBrowserDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Mobile';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/Mac OS X/i.test(ua)) return 'macOS Desktop';
  if (/Windows/i.test(ua)) return 'Windows Desktop';
  return 'Linux / Desktop';
}

function MainApp() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    return window.localStorage.getItem('rr_theme') === 'light' ? 'light' : 'dark';
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [verificationTick, setVerificationTick] = useState(0);
  const [suspensionNotice, setSuspensionNotice] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [transactions, setTransactions] = useState<AccountTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [directoryStatus, setDirectoryStatus] = useState<UserDirectoryEntry | null>(null);
  const [directoryUsers, setDirectoryUsers] = useState<UserDirectoryEntry[]>([]);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [broadcastNotifications, setBroadcastNotifications] = useState<BroadcastNotification[]>([]);
  const [lastViewedAlertCount, setLastViewedAlertCount] = useState<number>(0);

  const [traderProfiles, setTraderProfiles] = useState<TraderProfile[]>([]);
  const [publicMessages, setPublicMessages] = useState<PublicChatMessage[]>([]);
  const [publicTyping, setPublicTyping] = useState<PublicTypingStatus[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [infoPermissions, setInfoPermissions] = useState<InfoAccessPermission[]>([]);
  const [stories, setStories] = useState<TraderStory[]>([]);
  const [communityMetaOverride, setCommunityMetaOverride] = useState<{
    bio?: string;
    tradingStyle?: string;
    favoritePairs?: string;
  }>({});

  const [activeAccountId, setActiveAccountId] = useState<string>('');
  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);

  const [dateRange, setDateRange] = useState<DateRangePreset>('ALL');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [consistencyThresholdOverride, setConsistencyThresholdOverride] = useState<number | undefined>(undefined);

  // 2FA session challenge state
  const [totpVerifiedSession, setTotpVerifiedSession] = useState(false);
  const [totpChallengeCode, setTotpChallengeCode] = useState('');
  const [totpChallengeErr, setTotpChallengeErr] = useState<string | null>(null);

  // Refs to detect newly arrived notifications/messages after initial snapshot
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifInitRef = useRef(false);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const msgInitRef = useRef(false);

  const isAdmin = Boolean(
    user?.email && isAdminEmail(user.email) && user.emailVerified
  );

  // Sync Tailwind dark class + localStorage + theme-color meta tag
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('rr_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#090B0E' : '#F8FAFC');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setProfileLoaded(false);
        setAccounts([]);
        setAccountsLoaded(false);
        setTrades([]);
        setTransactions([]);
        setAuditLogs([]);
        setDirectoryStatus(null);
        setDirectoryUsers([]);
        setSupportMessages([]);
        setBroadcastNotifications([]);
        setTraderProfiles([]);
        setPublicMessages([]);
        setPublicTyping([]);
        setFriendships([]);
        setInfoPermissions([]);
        setStories([]);
        setTotpVerifiedSession(false);
        notifInitRef.current = false;
        msgInitRef.current = false;
        seenNotifIdsRef.current.clear();
        seenMsgIdsRef.current.clear();
      } else {
        setSuspensionNotice(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    let cancelled = false;
    const unsubs: Array<() => void> = [];

    const startListeners = async () => {
      try {
        let tokenRes = await user.getIdTokenResult();
        if (tokenRes.claims.email_verified !== true) {
          await user.getIdToken(true);
          tokenRes = await user.getIdTokenResult();
        }
        if (cancelled || tokenRes.claims.email_verified !== true) return;
      } catch {
        return;
      }

      if (cancelled) return;

      unsubs.push(
        subscribeProfile(user.uid, async (prof) => {
          if (!prof) {
            const rawDisplay = user.displayName || '';
            const [fName, uName] = rawDisplay.includes('|')
              ? rawDisplay.split('|')
              : [
                  rawDisplay || user.email?.split('@')[0] || 'Trader',
                  (user.email?.split('@')[0] || 'trader').replace(/[^a-zA-Z0-9_.\-]/g, '_'),
                ];
            await createOrUpdateProfile(
              user.uid,
              {
                fullName: fName,
                username: uName,
                email: user.email || '',
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
                consistencyThresholdPct: 20,
                twoFactorEnabled: false,
                onboardingCompleted: false,
              },
              true
            );
          } else {
            setProfile(prof);
            setProfileLoaded(true);
          }
        })
      );

      unsubs.push(
        subscribeAccounts(user.uid, (accs) => {
          setAccounts(accs);
          setAccountsLoaded(true);
          setActiveAccountId((prev) => (prev && accs.some((a) => a.id === prev) ? prev : accs[0]?.id || ''));
        })
      );

      unsubs.push(subscribeTrades(user.uid, setTrades));
      unsubs.push(subscribeTransactions(user.uid, setTransactions));
      unsubs.push(subscribeAuditLogs(user.uid, setAuditLogs));

      unsubs.push(
        subscribeOwnDirectoryStatus(user.uid, (entry) => {
          setDirectoryStatus(entry);
          if (entry?.status === 'KICKED') {
            setSuspensionNotice(
              entry.kickMessage || 'Your active session was disconnected by the Administrator.'
            );
            signOut(auth);
          }
        })
      );

      unsubs.push(
        subscribeSupportMessages(user.uid, isAdmin, (msgs) => {
          setSupportMessages(msgs);
          if (!msgInitRef.current) {
            msgs.forEach((m) => seenMsgIdsRef.current.add(m.id));
            msgInitRef.current = true;
            return;
          }
          msgs.forEach((m) => {
            if (!seenMsgIdsRef.current.has(m.id)) {
              seenMsgIdsRef.current.add(m.id);
              const shouldAlert = isAdmin ? m.senderRole === 'USER' : m.senderRole === 'ADMIN';
              if (shouldAlert) {
                triggerDeviceNotification(
                  isAdmin ? `Support · ${m.userName}` : 'RISK RAZOR Admin Reply',
                  m.text,
                  `rr-msg-${m.id}`
                );
              }
            }
          });
        })
      );

      unsubs.push(
        subscribeBroadcastNotifications(user.uid, isAdmin, (items) => {
          setBroadcastNotifications(items);
          if (!notifInitRef.current) {
            items.forEach((n) => seenNotifIdsRef.current.add(n.id));
            notifInitRef.current = true;
            return;
          }
          items.forEach((n) => {
            if (!seenNotifIdsRef.current.has(n.id)) {
              seenNotifIdsRef.current.add(n.id);
              if (!isAdmin) {
                triggerDeviceNotification(
                  `RISK RAZOR · ${n.category}: ${n.title}`,
                  n.body,
                  `rr-notif-${n.id}`
                );
              }
            }
          });
        })
      );

      unsubs.push(subscribeTraderProfiles(setTraderProfiles));
      unsubs.push(subscribePublicMessages(setPublicMessages));
      unsubs.push(subscribePublicTyping(setPublicTyping));
      unsubs.push(subscribeFriendships(user.uid, setFriendships));
      unsubs.push(subscribeInfoPermissions(user.uid, setInfoPermissions));
      unsubs.push(subscribeStories(setStories));

      if (isAdmin) {
        unsubs.push(subscribeAllDirectoryUsers(setDirectoryUsers));
      }
    };

    startListeners();

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [user, verificationTick, isAdmin]);

  // Sync user IP, Location, and Device Telemetry to userDirectory
  useEffect(() => {
    if (!user || !user.emailVerified || !profileLoaded || !profile) return;
    let cancelled = false;

    const syncTelemetry = async () => {
      let ipAddress = 'Unknown';
      let location = 'Unknown';
      let deviceInfo = getBrowserDeviceLabel();

      try {
        const resp = await fetch('/api/client-telemetry');
        if (resp.ok) {
          const data = (await resp.json()) as {
            ipAddress?: string;
            location?: string;
            deviceInfo?: string;
          };
          ipAddress = data.ipAddress || ipAddress;
          location = data.location || location;
          deviceInfo = data.deviceInfo || deviceInfo;
        }
      } catch {
        // Offline or telemetry unreachable — continue with local device label
      }

      if (cancelled) return;
      await syncUserDirectoryPresence({
        uid: user.uid,
        email: profile.email || user.email || '',
        fullName: profile.fullName || 'Trader',
        username: profile.username || 'trader',
        photoDataUrl: profile.photoDataUrl,
        ipAddress,
        location,
        deviceInfo,
      });
    };

    syncTelemetry();
    return () => {
      cancelled = true;
    };
  }, [user, profileLoaded, profile?.fullName, profile?.username, profile?.photoDataUrl]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0] || null,
    [accounts, activeAccountId]
  );

  const accountTrades = useMemo(() => {
    if (!activeAccount) return [];
    const perAcc = trades.filter((t) => t.accountId === activeAccount.id);
    return filterTradesByDateRange(perAcc, dateRange, customStart, customEnd);
  }, [trades, activeAccount, dateRange, customStart, customEnd]);

  const accountTransactions = useMemo(() => {
    if (!activeAccount) return [];
    return transactions.filter((tx) => tx.accountId === activeAccount.id);
  }, [transactions, activeAccount]);

  const analytics = useMemo(
    () =>
      computeAccountAnalytics(
        activeAccount,
        accountTrades,
        accountTransactions,
        consistencyThresholdOverride ?? profile?.consistencyThresholdPct
      ),
    [activeAccount, accountTrades, accountTransactions, consistencyThresholdOverride, profile?.consistencyThresholdPct]
  );

  // Sync public-safe trader profile card & friend-gated traderInfo metrics
  useEffect(() => {
    if (!user || !user.emailVerified || !profileLoaded || !profile) return;
    const bestPair = [...analytics.pips.byPair].sort((a, b) => b.netPnl - a.netPnl)[0]?.name;
    const bestSession = [...analytics.sessionStats].sort((a, b) => b.netPnl - a.netPnl)[0]?.name;
    const accTypes = Array.from(new Set(accounts.map((a) => a.accountType))).join(', ');

    const timer = window.setTimeout(() => {
      syncTraderProfileAndInfo({
        uid: user.uid,
        fullName: profile.fullName || 'Trader',
        username: profile.username || 'trader',
        photoDataUrl: profile.photoDataUrl,
        bio: communityMetaOverride.bio,
        tradingStyle: communityMetaOverride.tradingStyle,
        favoritePairs: communityMetaOverride.favoritePairs,
        totalTrades: analytics.totalTrades,
        winRate: analytics.winRate,
        netPnl: analytics.netProfit,
        netPips: analytics.pips.netPips,
        profitFactor: Number.isFinite(analytics.profitFactor) ? analytics.profitFactor : 0,
        bestPair,
        accountTypes: accTypes || undefined,
        favoriteSession: bestSession,
      });
    }, 600);

    return () => window.clearTimeout(timer);
  }, [
    user,
    profileLoaded,
    profile?.fullName,
    profile?.username,
    profile?.photoDataUrl,
    communityMetaOverride.bio,
    communityMetaOverride.tradingStyle,
    communityMetaOverride.favoritePairs,
    analytics.totalTrades,
    analytics.winRate,
    analytics.netProfit,
    analytics.pips.netPips,
    analytics.profitFactor,
    accounts.length,
  ]);

  const unreadAlertsCount = useMemo(() => {
    if (isAdmin) {
      return supportMessages.filter((m) => m.senderRole === 'USER' && !m.readByAdmin).length;
    }
    const unreadAdminReplies = supportMessages.filter((m) => m.senderRole === 'ADMIN' && !m.readByUser).length;
    const unviewedBroadcasts = Math.max(0, broadcastNotifications.length - lastViewedAlertCount);
    return unreadAdminReplies + unviewedBroadcasts;
  }, [isAdmin, supportMessages, broadcastNotifications.length, lastViewedAlertCount]);

  const communityBadgeCount = useMemo(() => {
    if (!user) return 0;
    const pendingFriendReqs = friendships.filter(
      (f) => f.status === 'PENDING' && f.recipientId === user.uid
    ).length;
    const pendingFasaxReqs = infoPermissions.filter(
      (p) => p.ownerUid === user.uid && p.status === 'PENDING'
    ).length;
    return pendingFriendReqs + pendingFasaxReqs;
  }, [user, friendships, infoPermissions]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-600 dark:text-slate-300 flex items-center justify-center text-sm font-mono">
        Initializing RISK RAZOR workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        pendingVerificationUser={null}
        onVerificationComplete={() => setVerificationTick((v) => v + 1)}
        theme={theme}
        onToggleTheme={toggleTheme}
        suspensionNotice={suspensionNotice}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <AuthScreen
        pendingVerificationUser={user}
        onVerificationComplete={() => setVerificationTick((v) => v + 1)}
        theme={theme}
        onToggleTheme={toggleTheme}
        suspensionNotice={suspensionNotice}
      />
    );
  }

  if (!profileLoaded || !accountsLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-600 dark:text-slate-300 flex items-center justify-center text-sm font-mono">
        Loading private trader ledger...
      </div>
    );
  }

  // Enforce Real-Time Admin Ban Gate
  if (directoryStatus?.status === 'BANNED' && !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#11141A] border border-red-500/30 rounded-xl p-6 space-y-4 shadow-lg text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-red-500/10 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-red-500" />
          </div>
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
            Account Access Suspended
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {directoryStatus.kickMessage || 'Your account has been suspended by the RISK RAZOR Administrator.'}
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (profile?.twoFactorEnabled && profile.twoFactorSecret && !totpVerifiedSession) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-xl p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">Two-Factor Verification</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Enter the 6-digit code from your authenticator app to unlock your trading journal.
          </p>
          {totpChallengeErr && <p className="text-xs text-red-500">{totpChallengeErr}</p>}
          <input
            type="text"
            maxLength={6}
            value={totpChallengeCode}
            onChange={(e) => setTotpChallengeCode(e.target.value)}
            placeholder="000000"
            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-center font-mono text-lg tracking-widest text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={async () => {
              const ok = await verifyTotpCode(profile.twoFactorSecret!, totpChallengeCode);
              if (ok) {
                setTotpVerifiedSession(true);
                setTotpChallengeErr(null);
              } else {
                setTotpChallengeErr('Invalid 6-digit verification code.');
              }
            }}
            className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg hover:bg-slate-800 dark:hover:bg-white"
          >
            Verify & Enter Workspace
          </button>
          <button type="button" onClick={() => signOut(auth)} className="w-full text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const needsOnboarding = accounts.length === 0;
  const resolvedPage: NavPageId = activePage === 'admin' && !isAdmin ? 'overview' : activePage;

  return (
    <>
      <OfflineIndicator />

      {(needsOnboarding || showAddAccountModal) && (
        <OnboardingModal
          uid={user.uid}
          userEmail={user.email || ''}
          isAdditionalAccount={!needsOnboarding}
          onCancel={!needsOnboarding ? () => setShowAddAccountModal(false) : undefined}
          onComplete={(newAccId) => {
            setActiveAccountId(newAccId);
            setShowAddAccountModal(false);
          }}
        />
      )}

      <SidebarLayout
        activePage={resolvedPage}
        onNavigate={(page) => {
          if (page !== 'add-trade') setEditingTrade(null);
          if (page === 'support') {
            setLastViewedAlertCount(broadcastNotifications.length);
          }
          setActivePage(page);
        }}
        accounts={accounts}
        activeAccount={activeAccount}
        onSelectAccount={setActiveAccountId}
        onAddAccount={() => setShowAddAccountModal(true)}
        profile={profile}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        customStart={customStart}
        customEnd={customEnd}
        onCustomDateChange={(s, e) => { setCustomStart(s); setCustomEnd(e); }}
        onLogout={() => signOut(auth)}
        theme={theme}
        onToggleTheme={toggleTheme}
        isAdmin={isAdmin}
        unreadAlertsCount={unreadAlertsCount}
        communityBadgeCount={communityBadgeCount}
      >
        {resolvedPage === 'overview' && (
          <OverviewView
            account={activeAccount}
            analytics={analytics}
            trades={accountTrades}
            onNavigate={setActivePage}
            onSelectTrade={(t) => { setSelectedTrade(t); setActivePage('journal'); }}
            theme={theme}
          />
        )}

        {(resolvedPage === 'journal' || resolvedPage === 'history') && (
          <TradeJournalView
            uid={user.uid}
            mode={resolvedPage}
            account={activeAccount}
            trades={accountTrades}
            selectedTrade={selectedTrade}
            onSelectTrade={setSelectedTrade}
            onEditTrade={(t) => { setEditingTrade(t); setActivePage('add-trade'); }}
          />
        )}

        {resolvedPage === 'add-trade' && (
          <AddTradeView
            uid={user.uid}
            account={activeAccount}
            currentBalance={analytics.currentBalance}
            editingTrade={editingTrade}
            onSaved={() => { setEditingTrade(null); setActivePage('journal'); }}
            onCancelEdit={() => { setEditingTrade(null); setActivePage('journal'); }}
          />
        )}

        {(resolvedPage === 'pnl' || resolvedPage === 'equity-balance' || resolvedPage === 'drawdown') && (
          <CurvesView mode={resolvedPage} account={activeAccount} analytics={analytics} theme={theme} />
        )}

        {(resolvedPage === 'streaks' || resolvedPage === 'consistency') && (
          <StreaksConsistencyView
            mode={resolvedPage}
            account={activeAccount}
            analytics={analytics}
            consistencyRulePct={consistencyThresholdOverride ?? profile?.consistencyThresholdPct ?? 20}
            onConsistencyRuleChange={(pct) => {
              setConsistencyThresholdOverride(pct);
              patchProfile(user.uid, { consistencyThresholdPct: pct });
            }}
            theme={theme}
          />
        )}

        {(resolvedPage === 'pips' || resolvedPage === 'ict' || resolvedPage === 'sessions') && (
          <PipsIctSessionsView
            mode={resolvedPage}
            uid={user.uid}
            account={activeAccount}
            analytics={analytics}
            theme={theme}
          />
        )}

        {resolvedPage === 'calendar' && (
          <CalendarView
            account={activeAccount}
            analytics={analytics}
            onSelectTrade={(t) => { setSelectedTrade(t); setActivePage('journal'); }}
          />
        )}

        {(resolvedPage === 'strategies' || resolvedPage === 'psychology') && (
          <StrategiesPsychologyView
            mode={resolvedPage}
            account={activeAccount}
            analytics={analytics}
            theme={theme}
          />
        )}

        {(resolvedPage === 'risk' || resolvedPage === 'deposits') && (
          <RiskDepositsView
            mode={resolvedPage}
            uid={user.uid}
            account={activeAccount}
            analytics={analytics}
            transactions={accountTransactions}
          />
        )}

        {resolvedPage === 'reports' && (
          <ReportsImportView
            uid={user.uid}
            account={activeAccount}
            analytics={analytics}
            trades={accountTrades}
            transactions={accountTransactions}
          />
        )}

        {resolvedPage === 'community' && (
          <CommunityHubView
            uid={user.uid}
            isAdmin={isAdmin}
            profile={profile}
            traderProfiles={traderProfiles}
            publicMessages={publicMessages}
            publicTyping={publicTyping}
            friendships={friendships}
            infoPermissions={infoPermissions}
            stories={stories}
            onSaveCommunityBio={async (meta) => {
              setCommunityMetaOverride(meta);
              const bestPair = [...analytics.pips.byPair].sort((a, b) => b.netPnl - a.netPnl)[0]?.name;
              const bestSession = [...analytics.sessionStats].sort((a, b) => b.netPnl - a.netPnl)[0]?.name;
              const accTypes = Array.from(new Set(accounts.map((a) => a.accountType))).join(', ');
              await syncTraderProfileAndInfo({
                uid: user.uid,
                fullName: profile?.fullName || 'Trader',
                username: profile?.username || 'trader',
                photoDataUrl: profile?.photoDataUrl,
                bio: meta.bio,
                tradingStyle: meta.tradingStyle,
                favoritePairs: meta.favoritePairs,
                totalTrades: analytics.totalTrades,
                winRate: analytics.winRate,
                netPnl: analytics.netProfit,
                netPips: analytics.pips.netPips,
                profitFactor: Number.isFinite(analytics.profitFactor) ? analytics.profitFactor : 0,
                bestPair,
                accountTypes: accTypes || undefined,
                favoriteSession: bestSession,
              });
            }}
          />
        )}

        {resolvedPage === 'support' && (
          <SupportChatView
            uid={user.uid}
            userEmail={user.email || ''}
            profile={profile}
            messages={supportMessages}
            notifications={broadcastNotifications}
          />
        )}

        {resolvedPage === 'admin' && isAdmin && (
          <AdminPanelView
            directoryUsers={directoryUsers}
            supportMessages={supportMessages}
            notifications={broadcastNotifications}
          />
        )}

        {resolvedPage === 'settings' && (
          <SettingsView
            user={user}
            profile={profile}
            accounts={accounts}
            activeAccount={activeAccount}
            trades={accountTrades}
            auditLogs={auditLogs}
            onAddAccount={() => setShowAddAccountModal(true)}
            onSelectAccount={setActiveAccountId}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        )}
      </SidebarLayout>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
