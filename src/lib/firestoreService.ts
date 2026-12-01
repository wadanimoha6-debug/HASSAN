import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import {
  AccountTransaction,
  ADMIN_EMAIL,
  AuditLog,
  BroadcastNotification,
  DEFAULT_INSTRUMENT_SPECS,
  FriendChatMessage,
  FriendMemberState,
  Friendship,
  InfoAccessPermission,
  InfoPermissionStatus,
  ProfileVisibility,
  PublicChatMessage,
  PublicTypingStatus,
  SupportMessage,
  Trade,
  TraderProfile,
  TraderSharedInfo,
  TraderStory,
  TradingAccount,
  UserDirectoryEntry,
  UserDirectoryStatus,
  UsernameLookup,
  UsernameSearchResult,
  UserProfile,
} from '../types/trading.ts';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';

export function normalizeUsernameKey(username: string): string {
  const cleaned = String(username || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_\-]/g, '_')
    .slice(0, 40);
  return cleaned || 'trader';
}

export function makeId(prefix = 'rec'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
}

function clampStr(val: string | undefined | null, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val);
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function cleanObj<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[k] = v;
  }
  return out;
}

export async function writeAuditLog(
  uid: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): Promise<void> {
  const id = makeId('log');
  const path = `users/${uid}/auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'auditLogs', id), {
      id,
      userId: uid,
      action: clampStr(action, 64) || 'ACTION',
      entityType: clampStr(entityType, 64) || 'SYSTEM',
      entityId: clampStr(entityId, 128) || 'system',
      summary: clampStr(summary, 300) || 'Action recorded',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}/private/profile`;
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'profile'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as UserProfile);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export async function createOrUpdateProfile(
  uid: string,
  data: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  const sanitized = cleanObj({
    fullName: clampStr(data.fullName, 120) || 'Trader',
    username: (clampStr(data.username, 40) || 'trader').replace(/[^a-zA-Z0-9_.\-]/g, '_'),
    email: clampStr(data.email, 200) || '',
    photoDataUrl: data.photoDataUrl ? clampStr(data.photoDataUrl, 120000) : undefined,
    timezone: clampStr(data.timezone, 64) || 'America/New_York',
    consistencyThresholdPct: Math.min(100, Math.max(1, Number(data.consistencyThresholdPct) || 20)),
    twoFactorEnabled: Boolean(data.twoFactorEnabled),
    twoFactorSecret: data.twoFactorSecret ? clampStr(data.twoFactorSecret, 64) : undefined,
    onboardingCompleted: Boolean(data.onboardingCompleted),
    profileVisibility: data.profileVisibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
    bio: data.bio !== undefined ? clampStr(data.bio, 300) : undefined,
    tradingStyle: data.tradingStyle !== undefined ? clampStr(data.tradingStyle, 64) : undefined,
    favoritePairs: data.favoritePairs !== undefined ? clampStr(data.favoritePairs, 120) : undefined,
  });

  try {
    if (isNew) {
      await setDoc(ref, {
        ...sanitized,
        uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function patchProfile(
  uid: string,
  partial: Partial<Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  const sanitized = cleanObj({
    ...(partial.fullName !== undefined ? { fullName: clampStr(partial.fullName, 120) } : {}),
    ...(partial.username !== undefined
      ? { username: clampStr(partial.username, 40)?.replace(/[^a-zA-Z0-9_.\-]/g, '_') }
      : {}),
    ...(partial.email !== undefined ? { email: clampStr(partial.email, 200) } : {}),
    ...(partial.photoDataUrl !== undefined ? { photoDataUrl: clampStr(partial.photoDataUrl, 120000) } : {}),
    ...(partial.timezone !== undefined ? { timezone: clampStr(partial.timezone, 64) } : {}),
    ...(partial.consistencyThresholdPct !== undefined
      ? { consistencyThresholdPct: Math.min(100, Math.max(1, Number(inputOrVal(partial.consistencyThresholdPct)) || 20)) }
      : {}),
    ...(partial.twoFactorEnabled !== undefined ? { twoFactorEnabled: Boolean(partial.twoFactorEnabled) } : {}),
    ...(partial.twoFactorSecret !== undefined ? { twoFactorSecret: clampStr(partial.twoFactorSecret, 64) } : {}),
    ...(partial.onboardingCompleted !== undefined ? { onboardingCompleted: Boolean(partial.onboardingCompleted) } : {}),
    ...(partial.profileVisibility !== undefined
      ? { profileVisibility: partial.profileVisibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC' }
      : {}),
    ...(partial.bio !== undefined ? { bio: clampStr(partial.bio, 300) } : {}),
    ...(partial.tradingStyle !== undefined ? { tradingStyle: clampStr(partial.tradingStyle, 64) } : {}),
    ...(partial.favoritePairs !== undefined ? { favoritePairs: clampStr(partial.favoritePairs, 120) } : {}),
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(ref, sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function inputOrVal(n: number | undefined): number {
  return Number(n) || 20;
}

// ==========================================
// User Directory, IP/Geo Telemetry & Admin Ban/Kick
// ==========================================

export async function syncUserDirectoryPresence(params: {
  uid: string;
  email: string;
  fullName: string;
  username: string;
  photoDataUrl?: string;
  ipAddress: string;
  location: string;
  deviceInfo: string;
}): Promise<void> {
  const path = `userDirectory/${params.uid}`;
  const ref = doc(db, 'userDirectory', params.uid);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(
        ref,
        cleanObj({
          uid: params.uid,
          email: clampStr(params.email, 200) || '',
          fullName: clampStr(params.fullName, 120) || 'Trader',
          username: clampStr(params.username, 40) || 'trader',
          photoDataUrl: params.photoDataUrl ? clampStr(params.photoDataUrl, 120000) : undefined,
          ipAddress: clampStr(params.ipAddress, 80) || 'Unknown',
          location: clampStr(params.location, 160) || 'Unknown',
          deviceInfo: clampStr(params.deviceInfo, 120) || 'Browser',
          status: 'ACTIVE',
          lastSeenAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return;
    }

    const existing = existingSnap.data() as UserDirectoryEntry;
    if (existing.status === 'BANNED') {
      // Do not overwrite banned records
      return;
    }

    await updateDoc(
      ref,
      cleanObj({
        email: clampStr(params.email, 200) || existing.email,
        fullName: clampStr(params.fullName, 120) || existing.fullName,
        username: clampStr(params.username, 40) || existing.username,
        ...(params.photoDataUrl !== undefined
          ? { photoDataUrl: clampStr(params.photoDataUrl, 120000) }
          : {}),
        ipAddress: clampStr(params.ipAddress, 80) || existing.ipAddress,
        location: clampStr(params.location, 160) || existing.location,
        deviceInfo: clampStr(params.deviceInfo, 120) || existing.deviceInfo,
        status: 'ACTIVE',
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    // Do not crash app if directory sync hits transient offline error, log cleanly
    console.warn('Directory presence sync notice:', path, err);
  }
}

export function subscribeOwnDirectoryStatus(
  uid: string,
  onData: (entry: UserDirectoryEntry | null) => void
): Unsubscribe {
  const ref = doc(db, 'userDirectory', uid);
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserDirectoryEntry) : null);
    },
    (err) => {
      console.warn('Own directory listener error:', err);
    }
  );
}

export function subscribeAllDirectoryUsers(
  onData: (users: UserDirectoryEntry[]) => void
): Unsubscribe {
  const path = 'userDirectory';
  return onSnapshot(
    collection(db, 'userDirectory'),
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as UserDirectoryEntry);
      rows.sort((a, b) => a.email.localeCompare(b.email));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function adminSetUserStatus(
  targetUid: string,
  status: UserDirectoryStatus,
  kickMessage?: string
): Promise<void> {
  const path = `userDirectory/${targetUid}`;
  try {
    await updateDoc(
      doc(db, 'userDirectory', targetUid),
      cleanObj({
        status,
        kickMessage: kickMessage ? clampStr(kickMessage, 300) : '',
        bannedBy: (auth.currentUser?.email || ADMIN_EMAIL).toLowerCase(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ==========================================
// Support Chat & Admin Broadcast Notifications
// ==========================================

export function subscribeSupportMessages(
  uid: string,
  isAdminUser: boolean,
  onData: (messages: SupportMessage[]) => void
): Unsubscribe {
  const path = 'supportMessages';
  const q = isAdminUser
    ? collection(db, 'supportMessages')
    : query(collection(db, 'supportMessages'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as SupportMessage);
      rows.sort((a, b) => a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function sendSupportMessage(params: {
  userId: string;
  userEmail: string;
  userName: string;
  senderRole: 'USER' | 'ADMIN';
  text: string;
}): Promise<void> {
  const id = makeId('msg');
  const path = `supportMessages/${id}`;
  try {
    await setDoc(doc(db, 'supportMessages', id), {
      id,
      userId: params.userId,
      userEmail: clampStr(params.userEmail, 200) || '',
      userName: clampStr(params.userName, 120) || 'Trader',
      senderRole: params.senderRole,
      text: clampStr(params.text, 2000) || '',
      readByAdmin: params.senderRole === 'ADMIN',
      readByUser: params.senderRole === 'USER',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markSupportMessageRead(
  messageId: string,
  viewerRole: 'USER' | 'ADMIN'
): Promise<void> {
  const path = `supportMessages/${messageId}`;
  try {
    await updateDoc(
      doc(db, 'supportMessages', messageId),
      viewerRole === 'ADMIN' ? { readByAdmin: true } : { readByUser: true }
    );
  } catch {
    // Non-fatal
  }
}

export function subscribeBroadcastNotifications(
  uid: string,
  isAdminUser: boolean,
  onData: (items: BroadcastNotification[]) => void
): Unsubscribe {
  const path = 'broadcastNotifications';
  const q = isAdminUser
    ? collection(db, 'broadcastNotifications')
    : query(collection(db, 'broadcastNotifications'), where('targetUserId', 'in', ['ALL', uid]));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as BroadcastNotification);
      rows.sort((a, b) => b.id.localeCompare(a.id));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createBroadcastNotification(params: {
  title: string;
  body: string;
  category: 'NEWS' | 'ALERT' | 'SYSTEM';
  targetUserId: string;
}): Promise<string> {
  const id = makeId('notif');
  const path = `broadcastNotifications/${id}`;
  try {
    await setDoc(doc(db, 'broadcastNotifications', id), {
      id,
      title: clampStr(params.title, 140) || 'RISK RAZOR Alert',
      body: clampStr(params.body, 1200) || '',
      category: params.category,
      targetUserId: clampStr(params.targetUserId, 128) || 'ALL',
      createdByEmail: (auth.currentUser?.email || ADMIN_EMAIL).toLowerCase(),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteBroadcastNotification(notifId: string): Promise<void> {
  const path = `broadcastNotifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'broadcastNotifications', notifId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==========================================
// Accounts, Trades, Transactions, Audit Logs
// ==========================================

export function subscribeAccounts(
  uid: string,
  onData: (accounts: TradingAccount[]) => void
): Unsubscribe {
  const path = `users/${uid}/accounts`;
  const q = query(collection(db, 'users', uid, 'accounts'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id } as TradingAccount));
      rows.sort((a, b) => a.name.localeCompare(b.name));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

function sanitizeAccountFields(
  input: Omit<TradingAccount, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Record<string, unknown> {
  return cleanObj({
    name: clampStr(input.name, 100) || 'Trading Account',
    brokerName: clampStr(input.brokerName, 100) || 'Broker',
    accountType: input.accountType,
    isDemoWorkspace: Boolean(input.isDemoWorkspace),
    startingBalance: Math.max(0, Number(input.startingBalance) || 0),
    currency: input.currency || 'USD',
    leverage: clampStr(input.leverage, 20) || '1:100',
    accountNumber: input.accountNumber ? clampStr(input.accountNumber, 60) : undefined,
    defaultRiskPct: Math.min(100, Math.max(0.01, Number(input.defaultRiskPct) || 1)),
    maxDailyLossPct: Math.min(100, Math.max(0.1, Number(input.maxDailyLossPct) || 5)),
    maxOverallDrawdownPct: Math.min(100, Math.max(0.1, Number(input.maxOverallDrawdownPct) || 10)),
    maxTradesPerDay:
      input.maxTradesPerDay !== undefined ? Math.max(1, Number(input.maxTradesPerDay) || 5) : undefined,
    maxConsecutiveLosses:
      input.maxConsecutiveLosses !== undefined ? Math.max(1, Number(input.maxConsecutiveLosses) || 3) : undefined,
    dailyProfitTargetPct:
      input.dailyProfitTargetPct !== undefined ? Math.max(0.1, Number(input.dailyProfitTargetPct) || 2) : undefined,
    consistencyThresholdPct:
      input.consistencyThresholdPct !== undefined
        ? Math.min(100, Math.max(1, Number(input.consistencyThresholdPct) || 20))
        : undefined,
    timezone: clampStr(input.timezone, 64) || 'America/New_York',
    dstEnabled: input.dstEnabled ?? true,
    instrumentSpecs: input.instrumentSpecs || DEFAULT_INSTRUMENT_SPECS,
  });
}

export async function createAccount(
  uid: string,
  input: Omit<TradingAccount, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeId('acc');
  const path = `users/${uid}/accounts/${id}`;
  const payload = {
    ...sanitizeAccountFields(input),
    id,
    userId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'accounts', id), payload);
    await writeAuditLog(uid, 'CREATE_ACCOUNT', 'TradingAccount', id, `Created account "${input.name}" (${input.accountType})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAccount(
  uid: string,
  accountId: string,
  input: Omit<TradingAccount, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'accounts', accountId), {
      ...sanitizeAccountFields(input),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(uid, 'UPDATE_ACCOUNT', 'TradingAccount', accountId, `Updated account "${input.name}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAccountWithData(uid: string, accountId: string, accountName: string): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    const tradesSnap = await getDocs(
      query(collection(db, 'users', uid, 'trades'), where('userId', '==', uid), where('accountId', '==', accountId))
    );
    const txSnap = await getDocs(
      query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid), where('accountId', '==', accountId))
    );
    const docsToDelete = [...tradesSnap.docs, ...txSnap.docs];
    for (let i = 0; i < docsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      docsToDelete.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
    await writeAuditLog(uid, 'DELETE_ACCOUNT', 'TradingAccount', accountId, `Deleted account "${accountName}" and linked records`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeTrades(uid: string, onData: (trades: Trade[]) => void): Unsubscribe {
  const path = `users/${uid}/trades`;
  const q = query(collection(db, 'users', uid, 'trades'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as Trade);
      rows.sort((a, b) => {
        const dtA = `${a.exitDate || a.entryDate}T${a.exitTime || a.entryTime}`;
        const dtB = `${b.exitDate || b.entryDate}T${b.exitTime || b.entryTime}`;
        return dtB.localeCompare(dtA);
      });
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

function sanitizeCustomFields(fields?: Record<string, string>): Record<string, string> | undefined {
  if (!fields || typeof fields !== 'object') return undefined;
  const out: Record<string, string> = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(fields)) {
    if (count >= 20) break;
    const k = rawKey.trim().slice(0, 60);
    const v = String(rawVal ?? '').trim().slice(0, 300);
    if (k && v) {
      out[k] = v;
      count++;
    }
  }
  return count > 0 ? out : undefined;
}

function finiteNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function finiteOptNum(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function sanitizeTradeFields(input: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Record<string, unknown> {
  const rawPair = (clampStr(input.pair, 32) || 'EURUSD').trim().toUpperCase();
  const safePair = rawPair.length >= 1 ? rawPair : 'EURUSD';

  const safePartialCloses =
    Array.isArray(input.partialCloses) && input.partialCloses.length > 0
      ? input.partialCloses.slice(0, 10).map((pc) => ({
          id: clampStr(pc.id, 64) || makeId('pc'),
          date: clampStr(pc.date, 16) || new Date().toISOString().slice(0, 10),
          time: clampStr(pc.time, 16) || '00:00',
          exitPrice: finiteNum(pc.exitPrice, 0),
          lotSize: Math.max(0.001, finiteNum(pc.lotSize, 0.01)),
          pnl: finiteNum(pc.pnl, 0),
          pips: finiteNum(pc.pips, 0),
        }))
      : undefined;

  const psychList = Array.isArray(input.psychologyTags)
    ? input.psychologyTags.slice(0, 16).map((t) => String(t).slice(0, 40)).filter(Boolean)
    : [];
  const customTagList = Array.isArray(input.customTags)
    ? input.customTags.slice(0, 20).map((t) => String(t).trim().slice(0, 40)).filter(Boolean)
    : [];
  const ictList = Array.isArray(input.ictTags)
    ? input.ictTags.slice(0, 20).map((t) => String(t).slice(0, 48)).filter(Boolean)
    : [];
  const mtfList = Array.isArray(input.mtfAnalysis)
    ? input.mtfAnalysis.slice(0, 10).map((t) => String(t).slice(0, 16)).filter(Boolean)
    : [];

  return cleanObj({
    accountId: String(input.accountId || '').trim(),
    pair: safePair,
    direction: input.direction === 'SELL' ? 'SELL' : 'BUY',
    status: input.status === 'OPEN' ? 'OPEN' : 'CLOSED',
    entryPrice: finiteOptNum(input.entryPrice),
    stopLoss: finiteOptNum(input.stopLoss),
    takeProfit: finiteOptNum(input.takeProfit),
    exitPrice: finiteOptNum(input.exitPrice),
    lotSize: Math.max(0.001, finiteNum(input.lotSize, 0.01)),
    positionSize: finiteOptNum(input.positionSize),
    entryDate: clampStr(input.entryDate, 16) || new Date().toISOString().slice(0, 10),
    entryTime: clampStr(input.entryTime, 16) || '09:00',
    exitDate: input.exitDate ? clampStr(input.exitDate, 16) : undefined,
    exitTime: input.exitTime ? clampStr(input.exitTime, 16) : undefined,
    session: clampStr(input.session, 64) || 'London Session',
    timeframe: clampStr(input.timeframe, 24) || '15M',
    durationMinutes: finiteOptNum(input.durationMinutes),
    riskPct: finiteOptNum(input.riskPct),
    riskAmount: finiteOptNum(input.riskAmount),
    potentialProfit: finiteOptNum(input.potentialProfit),
    actualProfit: finiteOptNum(input.actualProfit),
    actualLoss: finiteOptNum(input.actualLoss),
    commission: finiteNum(input.commission, 0),
    swap: finiteNum(input.swap, 0),
    netPnl: finiteNum(input.netPnl, 0),
    pipsGained: finiteNum(input.pipsGained, 0),
    pipsLost: finiteNum(input.pipsLost, 0),
    netPips: finiteNum(input.netPips, 0),
    rMultiple: finiteNum(input.rMultiple, 0),
    plannedRR: finiteOptNum(input.plannedRR),
    strategy: input.strategy ? clampStr(input.strategy, 80) : undefined,
    setupType: input.setupType ? clampStr(input.setupType, 80) : undefined,
    marketDirection: input.marketDirection ? clampStr(input.marketDirection, 32) : undefined,
    marketStructure: input.marketStructure ? clampStr(input.marketStructure, 64) : undefined,
    entryConfirmation: input.entryConfirmation ? clampStr(input.entryConfirmation, 120) : undefined,
    emotionalCondition: input.emotionalCondition ? clampStr(input.emotionalCondition, 64) : undefined,
    psychologyTags: psychList.length > 0 ? psychList : undefined,
    tradingMistakes: input.tradingMistakes ? clampStr(input.tradingMistakes, 600) : undefined,
    lessonsLearned: input.lessonsLearned ? clampStr(input.lessonsLearned, 600) : undefined,
    notes: input.notes ? clampStr(input.notes, 2000) : undefined,
    customTags: customTagList.length > 0 ? customTagList : undefined,
    customFields: sanitizeCustomFields(input.customFields),
    ictTags: ictList.length > 0 ? ictList : undefined,
    mtfAnalysis: mtfList.length > 0 ? mtfList : undefined,
    partialCloses: safePartialCloses,
    screenshotBefore: input.screenshotBefore ? clampStr(input.screenshotBefore, 120000) : undefined,
    screenshotEntry: input.screenshotEntry ? clampStr(input.screenshotEntry, 120000) : undefined,
    screenshotExit: input.screenshotExit ? clampStr(input.screenshotExit, 120000) : undefined,
    screenshotPost: input.screenshotPost ? clampStr(input.screenshotPost, 120000) : undefined,
    importHash: input.importHash ? clampStr(input.importHash, 128) : undefined,
  });
}

export async function createTrade(
  uid: string,
  input: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Authentication session mismatch. Please sign in again.');
  }
  if (!input.accountId || !/^[a-zA-Z0-9_\-]+$/.test(input.accountId)) {
    throw new Error('Select or create a valid trading account before saving a trade.');
  }
  const id = makeId('trd');
  const path = `users/${uid}/trades/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'trades', id), {
      ...sanitizeTradeFields(input),
      id,
      userId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      uid,
      'CREATE_TRADE',
      'Trade',
      id,
      `Logged ${input.direction} ${input.pair} (${input.netPnl >= 0 ? '+' : ''}${input.netPnl.toFixed(2)})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTrade(
  uid: string,
  tradeId: string,
  input: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/trades/${tradeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'trades', tradeId), {
      ...sanitizeTradeFields(input),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(uid, 'UPDATE_TRADE', 'Trade', tradeId, `Updated ${input.direction} ${input.pair}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTrade(uid: string, tradeId: string, label: string): Promise<void> {
  const path = `users/${uid}/trades/${tradeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'trades', tradeId));
    await writeAuditLog(uid, 'DELETE_TRADE', 'Trade', tradeId, `Deleted trade ${label}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function duplicateTrade(uid: string, trade: Trade): Promise<string> {
  const { id: _id, userId: _uid, createdAt: _c, updatedAt: _u, importHash: _h, ...rest } = trade;
  return createTrade(uid, {
    ...rest,
    notes: rest.notes ? `${rest.notes} (Duplicated)` : 'Duplicated trade entry',
  });
}

export async function batchImportTrades(
  uid: string,
  trades: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]
): Promise<number> {
  if (trades.length === 0) return 0;
  const path = `users/${uid}/trades`;
  try {
    let imported = 0;
    for (let i = 0; i < trades.length; i += 350) {
      const batch = writeBatch(db);
      const chunk = trades.slice(i, i + 350);
      chunk.forEach((t) => {
        const id = makeId('imp');
        batch.set(doc(db, 'users', uid, 'trades', id), {
          ...sanitizeTradeFields(t),
          id,
          userId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        imported += 1;
      });
      await batch.commit();
    }
    await writeAuditLog(uid, 'IMPORT_TRADES', 'Trade', 'batch', `Imported ${imported} trades via CSV`);
    return imported;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeTransactions(
  uid: string,
  onData: (txs: AccountTransaction[]) => void
): Unsubscribe {
  const path = `users/${uid}/transactions`;
  const q = query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as AccountTransaction);
      rows.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createTransaction(
  uid: string,
  input: Omit<AccountTransaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeId('tx');
  const path = `users/${uid}/transactions/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'transactions', id), {
      id,
      userId: uid,
      accountId: input.accountId,
      type: input.type,
      amount: Number(input.amount) || 0,
      date: clampStr(input.date, 10) || new Date().toISOString().slice(0, 10),
      time: clampStr(input.time, 8) || '09:00',
      ...(input.notes ? { notes: clampStr(input.notes, 400) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      uid,
      'CREATE_TRANSACTION',
      'AccountTransaction',
      id,
      `Recorded ${input.type} of ${input.amount}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteTransaction(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
    await writeAuditLog(uid, 'DELETE_TRANSACTION', 'AccountTransaction', txId, 'Deleted capital transaction');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeAuditLogs(uid: string, onData: (logs: AuditLog[]) => void): Unsubscribe {
  const path = `users/${uid}/auditLogs`;
  const q = query(collection(db, 'users', uid, 'auditLogs'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as AuditLog);
      rows.sort((a, b) => b.id.localeCompare(a.id));
      onData(rows.slice(0, 100));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createDemoWorkspaceForUser(uid: string, timezone = 'America/New_York'): Promise<string> {
  const accId = await createAccount(uid, {
    name: 'FTMO Challenge (Demo Sample)',
    brokerName: 'FTMO Global Markets',
    accountType: 'Demo',
    isDemoWorkspace: true,
    startingBalance: 100000,
    currency: 'USD',
    leverage: '1:100',
    accountNumber: 'DEMO-100K-SAMPLE',
    defaultRiskPct: 1,
    maxDailyLossPct: 5,
    maxOverallDrawdownPct: 10,
    maxTradesPerDay: 4,
    maxConsecutiveLosses: 3,
    dailyProfitTargetPct: 2.5,
    consistencyThresholdPct: 20,
    timezone,
    dstEnabled: true,
    instrumentSpecs: DEFAULT_INSTRUMENT_SPECS,
  });

  const sampleTrades: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[] = [
    {
      accountId: accId, pair: 'XAUUSD', direction: 'BUY', status: 'CLOSED',
      entryPrice: 2612.4, stopLoss: 2607.4, takeProfit: 2627.4, exitPrice: 2626.8,
      lotSize: 2.0, positionSize: 200, entryDate: '2026-11-02', entryTime: '08:45', exitDate: '2026-11-02', exitTime: '11:20',
      session: 'London Kill Zone', timeframe: '15M', durationMinutes: 155,
      riskPct: 1.0, riskAmount: 1000, potentialProfit: 3000, actualProfit: 2880, actualLoss: 0, commission: 14, swap: 0, netPnl: 2866,
      pipsGained: 144, pipsLost: 0, netPips: 144, rMultiple: 2.87, plannedRR: 3.0,
      strategy: 'ICT Silver Bullet', setupType: 'FVG Continuation', marketDirection: 'Bullish', marketStructure: 'Bullish BOS',
      entryConfirmation: '15M Sweep + 5M MSS + FVG', emotionalCondition: 'Focused',
      psychologyTags: ['Confidence', 'Patience', 'Focus'],
      ictTags: ['Fair Value Gap (FVG)', 'Liquidity Sweep', 'Market Structure Shift (MSS)', 'Kill Zones'],
      mtfAnalysis: ['Daily', '4H', '15M', '5M'],
      notes: 'Clean London session sweep of Asian low followed by impulsive displacement into 15M FVG.',
    },
    {
      accountId: accId, pair: 'EURUSD', direction: 'SELL', status: 'CLOSED',
      entryPrice: 1.0885, stopLoss: 1.0905, takeProfit: 1.0835, exitPrice: 1.0840,
      lotSize: 5.0, positionSize: 500000, entryDate: '2026-11-03', entryTime: '09:10', exitDate: '2026-11-03', exitTime: '13:05',
      session: 'New York Kill Zone', timeframe: '15M', durationMinutes: 235,
      riskPct: 1.0, riskAmount: 1000, potentialProfit: 2500, actualProfit: 2250, actualLoss: 0, commission: 35, swap: 0, netPnl: 2215,
      pipsGained: 45, pipsLost: 0, netPips: 45, rMultiple: 2.22, plannedRR: 2.5,
      strategy: 'London-NY Liquidity Model', setupType: 'BSL Judas Swing', marketDirection: 'Bearish', marketStructure: 'Bearish CHoCH',
      entryConfirmation: 'BSL sweep + Bearish OB rejection', emotionalCondition: 'Calm',
      psychologyTags: ['Confidence', 'Patience'],
      ictTags: ['Buy Side Liquidity (BSL)', 'Order Block (OB)', 'Judas Swing', 'Change of Character (CHoCH)'],
      mtfAnalysis: ['Weekly', 'Daily', '1H', '15M'],
      notes: 'Judas swing above London high into daily premium Order Block.',
    },
    {
      accountId: accId, pair: 'GBPUSD', direction: 'BUY', status: 'CLOSED',
      entryPrice: 1.2940, stopLoss: 1.2915, takeProfit: 1.3015, exitPrice: 1.2915,
      lotSize: 4.0, positionSize: 400000, entryDate: '2026-11-04', entryTime: '14:15', exitDate: '2026-11-04', exitTime: '15:02',
      session: 'London-New York Overlap', timeframe: '5M', durationMinutes: 47,
      riskPct: 1.0, riskAmount: 1000, potentialProfit: 3000, actualProfit: 0, actualLoss: 1000, commission: 28, swap: 0, netPnl: -1028,
      pipsGained: 0, pipsLost: 25, netPips: -25, rMultiple: -1.03, plannedRR: 3.0,
      strategy: 'ICT Silver Bullet', setupType: 'IFVG Reversal', marketDirection: 'Bullish', marketStructure: 'Range',
      entryConfirmation: '5M IFVG break', emotionalCondition: 'Impatient',
      psychologyTags: ['Early Entry', 'FOMO'],
      tradingMistakes: 'Entered before 15M candle closure confirmed displacement.',
      lessonsLearned: 'Wait for full 15M displacement close prior to entry.',
      ictTags: ['Inverse Fair Value Gap (IFVG)', 'Displacement'],
      mtfAnalysis: ['4H', '15M', '5M'],
      notes: 'Stopped out cleanly at invalidation level.',
    },
    {
      accountId: accId, pair: 'XAUUSD', direction: 'SELL', status: 'CLOSED',
      entryPrice: 2635.0, stopLoss: 2641.0, takeProfit: 2617.0, exitPrice: 2618.5,
      lotSize: 1.65, positionSize: 165, entryDate: '2026-11-06', entryTime: '08:30', exitDate: '2026-11-06', exitTime: '12:40',
      session: 'London Session', timeframe: '15M', durationMinutes: 250,
      riskPct: 0.99, riskAmount: 990, potentialProfit: 2970, actualProfit: 2722.5, actualLoss: 0, commission: 12, swap: 0, netPnl: 2710.5,
      pipsGained: 165, pipsLost: 0, netPips: 165, rMultiple: 2.74, plannedRR: 3.0,
      strategy: 'Breaker + FVG', setupType: 'Bearish Breaker', marketDirection: 'Bearish', marketStructure: 'Bearish BOS',
      entryConfirmation: 'Breaker retest + SMT with XAGUSD', emotionalCondition: 'Focused',
      psychologyTags: ['Patience', 'Focus', 'Confidence'],
      ictTags: ['Breaker Block (BB)', 'SMT Divergence', 'Fair Value Gap (FVG)', 'Break of Structure (BOS)'],
      mtfAnalysis: ['Daily', '4H', '1H', '15M'],
      notes: 'Silver failed to make higher high while gold swept BSL.',
    },
    {
      accountId: accId, pair: 'USDJPY', direction: 'BUY', status: 'CLOSED',
      entryPrice: 152.20, stopLoss: 151.80, takeProfit: 153.20, exitPrice: 151.80,
      lotSize: 3.5, positionSize: 350000, entryDate: '2026-11-07', entryTime: '02:15', exitDate: '2026-11-07', exitTime: '04:05',
      session: 'Asian Session', timeframe: '1H', durationMinutes: 110,
      riskPct: 0.94, riskAmount: 938, potentialProfit: 2345, actualProfit: 0, actualLoss: 938, commission: 24, swap: -12, netPnl: -974,
      pipsGained: 0, pipsLost: 40, netPips: -40, rMultiple: -1.04, plannedRR: 2.5,
      strategy: 'Asian Range Breakout', setupType: 'Trend Continuation', marketDirection: 'Bullish', marketStructure: 'Consolidation',
      entryConfirmation: '1H candle close', emotionalCondition: 'Bored',
      psychologyTags: ['Overtrading', 'Ignoring Trading Plan'],
      tradingMistakes: 'Traded outside core London/NY sessions during thin Asian liquidity.',
      lessonsLearned: 'Avoid low-volume Asian setups on USDJPY.',
      ictTags: ['Equilibrium'],
      mtfAnalysis: ['4H', '1H'],
      notes: 'Out-of-plan trade during Tokyo open.',
    },
    {
      accountId: accId, pair: 'EURUSD', direction: 'BUY', status: 'CLOSED',
      entryPrice: 1.0790, stopLoss: 1.0770, takeProfit: 1.0840, exitPrice: 1.0835,
      lotSize: 5.0, positionSize: 500000, entryDate: '2026-11-10', entryTime: '08:20', exitDate: '2026-11-10', exitTime: '11:45',
      session: 'London Kill Zone', timeframe: '15M', durationMinutes: 205,
      riskPct: 1.0, riskAmount: 1000, potentialProfit: 2500, actualProfit: 2250, actualLoss: 0, commission: 35, swap: 0, netPnl: 2215,
      pipsGained: 45, pipsLost: 0, netPips: 45, rMultiple: 2.22, plannedRR: 2.5,
      strategy: 'London-NY Liquidity Model', setupType: 'SSL Sweep + OB', marketDirection: 'Bullish', marketStructure: 'Bullish MSS',
      entryConfirmation: 'SSL sweep + Discount OB + FVG', emotionalCondition: 'Focused',
      psychologyTags: ['Confidence', 'Patience', 'Focus'],
      ictTags: ['Sell Side Liquidity (SSL)', 'Order Block (OB)', 'Premium & Discount', 'Power of Three (PO3)'],
      mtfAnalysis: ['Daily', '4H', '15M', '5M'],
      notes: 'Textbook PO3 accumulation-manipulation-distribution during London.',
    },
  ];

  await batchImportTrades(uid, sampleTrades);
  await createTransaction(uid, {
    accountId: accId,
    type: 'INITIAL_DEPOSIT',
    amount: 100000,
    date: '2026-11-01',
    time: '00:00',
    notes: 'Demo challenge starting evaluation capital',
  });
  return accId;
}

// ==========================================
// Community, Public Chat, Voice Notes, Friends, Streaks, Stories & Fasax
// ==========================================

function extractIdTs(id: string): number {
  const parts = id.split('_');
  const ts = Number(parts[1]);
  return Number.isFinite(ts) ? ts : 0;
}

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateStr(): string {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
}

export function getFriendPairId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export async function syncTraderProfileAndInfo(params: {
  uid: string;
  fullName: string;
  username: string;
  visibility?: ProfileVisibility;
  photoDataUrl?: string;
  bio?: string;
  tradingStyle?: string;
  favoritePairs?: string;
  totalTrades: number;
  winRate: number;
  netPnl: number;
  netPips: number;
  profitFactor: number;
  bestPair?: string;
  accountTypes?: string;
  favoriteSession?: string;
}): Promise<void> {
  const profileRef = doc(db, 'traderProfiles', params.uid);
  const infoRef = doc(db, 'traderInfo', params.uid);

  const safeUsername = (clampStr(params.username, 40) || 'trader').replace(/[^a-zA-Z0-9_.\-]/g, '_');
  const usernameKey = normalizeUsernameKey(safeUsername);
  const visibility: ProfileVisibility = params.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';

  const safeProfileFields = cleanObj({
    fullName: clampStr(params.fullName, 120) || 'Trader',
    username: safeUsername,
    usernameLower: usernameKey,
    photoDataUrl: params.photoDataUrl ? clampStr(params.photoDataUrl, 120000) : undefined,
    bio: params.bio !== undefined ? clampStr(params.bio, 300) : undefined,
    tradingStyle: params.tradingStyle !== undefined ? clampStr(params.tradingStyle, 64) : undefined,
    favoritePairs: params.favoritePairs !== undefined ? clampStr(params.favoritePairs, 120) : undefined,
    visibility,
  });

  try {
    const existingProf = await getDoc(profileRef);
    if (!existingProf.exists()) {
      await setDoc(profileRef, {
        ...safeProfileFields,
        uid: params.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        ...safeProfileFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('TraderProfile sync notice:', err);
  }

  // Sync exact-match username lookup stub (/usernames/{usernameKey})
  try {
    const lookupRef = doc(db, 'usernames', usernameKey);
    const existingLookup = await getDoc(lookupRef);
    if (!existingLookup.exists()) {
      await setDoc(lookupRef, {
        uid: params.uid,
        username: safeUsername,
        usernameKey,
        visibility,
        updatedAt: serverTimestamp(),
      });
    } else if ((existingLookup.data() as UsernameLookup).uid === params.uid) {
      await updateDoc(lookupRef, {
        username: safeUsername,
        visibility,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('UsernameLookup sync notice:', err);
  }

  const safeInfoFields = cleanObj({
    totalTrades: Math.max(0, finiteNum(params.totalTrades, 0)),
    winRate: finiteNum(params.winRate, 0),
    netPnl: finiteNum(params.netPnl, 0),
    netPips: finiteNum(params.netPips, 0),
    profitFactor: finiteNum(params.profitFactor, 0),
    bestPair: params.bestPair ? clampStr(params.bestPair, 32) : undefined,
    accountTypes: params.accountTypes ? clampStr(params.accountTypes, 120) : undefined,
    favoriteSession: params.favoriteSession ? clampStr(params.favoriteSession, 64) : undefined,
    tradingBio: params.bio ? clampStr(params.bio, 400) : undefined,
  });

  try {
    const existingInfo = await getDoc(infoRef);
    if (!existingInfo.exists()) {
      await setDoc(infoRef, {
        ...safeInfoFields,
        uid: params.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(infoRef, {
        ...safeInfoFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('TraderInfo sync notice:', err);
  }
}

export async function getTraderProfileByUid(targetUid: string): Promise<TraderProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'traderProfiles', targetUid));
    return snap.exists() ? (snap.data() as TraderProfile) : null;
  } catch {
    return null;
  }
}

export async function getUsernameLookup(rawUsername: string): Promise<UsernameLookup | null> {
  const key = normalizeUsernameKey(rawUsername);
  if (!key) return null;
  try {
    const snap = await getDoc(doc(db, 'usernames', key));
    return snap.exists() ? (snap.data() as UsernameLookup) : null;
  } catch {
    return null;
  }
}

export async function searchTraderByUsername(
  rawQuery: string,
  myUid: string,
  isAcceptedFriendFn: (targetUid: string) => boolean
): Promise<UsernameSearchResult | null> {
  const cleaned = String(rawQuery || '').trim().replace(/^@+/, '');
  if (!cleaned) return null;
  const lookup = await getUsernameLookup(cleaned);
  if (!lookup) return null;

  const canViewProfile =
    lookup.uid === myUid ||
    lookup.visibility === 'PUBLIC' ||
    isAcceptedFriendFn(lookup.uid);

  const profile = canViewProfile ? await getTraderProfileByUid(lookup.uid) : null;
  return { lookup, profile, canViewProfile };
}

export async function fetchFriendProfiles(friendUids: string[]): Promise<Record<string, TraderProfile>> {
  const map: Record<string, TraderProfile> = {};
  await Promise.all(
    friendUids.map(async (fUid) => {
      const prof = await getTraderProfileByUid(fUid);
      if (prof) map[fUid] = prof;
    })
  );
  return map;
}

export async function getTraderSharedInfo(targetUid: string): Promise<TraderSharedInfo | null> {
  try {
    const snap = await getDoc(doc(db, 'traderInfo', targetUid));
    return snap.exists() ? (snap.data() as TraderSharedInfo) : null;
  } catch {
    return null;
  }
}

export function subscribeInfoPermissions(
  uid: string,
  onData: (perms: InfoAccessPermission[]) => void
): Unsubscribe {
  const map = new Map<string, InfoAccessPermission>();
  const emit = () => {
    onData(Array.from(map.values()));
  };

  const qOwner = query(collection(db, 'infoPermissions'), where('ownerUid', '==', uid));
  const qViewer = query(collection(db, 'infoPermissions'), where('viewerUid', '==', uid));

  const u1 = onSnapshot(
    qOwner,
    (snap) => {
      for (const [k, v] of map.entries()) {
        if (v.ownerUid === uid && v.viewerUid !== uid) map.delete(k);
      }
      snap.docs.forEach((d) => map.set(d.id, d.data() as InfoAccessPermission));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'infoPermissions')
  );

  const u2 = onSnapshot(
    qViewer,
    (snap) => {
      for (const [k, v] of map.entries()) {
        if (v.viewerUid === uid && v.ownerUid !== uid) map.delete(k);
      }
      snap.docs.forEach((d) => map.set(d.id, d.data() as InfoAccessPermission));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'infoPermissions')
  );

  return () => {
    u1();
    u2();
  };
}

export async function requestInfoAccess(params: {
  friendshipId: string;
  ownerUid: string;
  ownerName?: string;
  ownerUsername?: string;
  viewerUid: string;
  viewerName: string;
  viewerUsername: string;
  viewerPhoto?: string;
}): Promise<void> {
  const permId = `${params.ownerUid}__${params.viewerUid}`;
  const path = `infoPermissions/${permId}`;
  const ref = doc(db, 'infoPermissions', permId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const cur = snap.data() as InfoAccessPermission;
      if (cur.status === 'DENIED') {
        await updateDoc(
          ref,
          cleanObj({
            status: 'PENDING',
            viewerName: clampStr(params.viewerName, 120) || 'Trader',
            viewerUsername: clampStr(params.viewerUsername, 40) || 'trader',
            viewerPhoto: params.viewerPhoto ? clampStr(params.viewerPhoto, 120000) : undefined,
            updatedAt: serverTimestamp(),
          })
        );
      }
      return;
    }

    await setDoc(
      ref,
      cleanObj({
        id: permId,
        friendshipId: params.friendshipId,
        ownerUid: params.ownerUid,
        viewerUid: params.viewerUid,
        viewerName: clampStr(params.viewerName, 120) || 'Trader',
        viewerUsername: clampStr(params.viewerUsername, 40) || 'trader',
        viewerPhoto: params.viewerPhoto ? clampStr(params.viewerPhoto, 120000) : undefined,
        ownerName: params.ownerName ? clampStr(params.ownerName, 120) : undefined,
        ownerUsername: params.ownerUsername ? clampStr(params.ownerUsername, 40) : undefined,
        status: 'PENDING' as InfoPermissionStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function respondInfoAccess(
  permId: string,
  status: 'APPROVED' | 'DENIED',
  ownerName: string,
  ownerUsername: string
): Promise<void> {
  const path = `infoPermissions/${permId}`;
  try {
    await updateDoc(doc(db, 'infoPermissions', permId), {
      status,
      ownerName: clampStr(ownerName, 120) || 'Trader',
      ownerUsername: clampStr(ownerUsername, 40) || 'trader',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribePublicMessages(onData: (messages: PublicChatMessage[]) => void): Unsubscribe {
  const path = 'publicMessages';
  const q = query(collection(db, 'publicMessages'), where('room', '==', 'GLOBAL'));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as PublicChatMessage);
      rows.sort((a, b) => extractIdTs(a.id) - extractIdTs(b.id));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function sendPublicMessage(params: {
  userId: string;
  userName: string;
  username: string;
  photoDataUrl?: string;
  msgType: 'TEXT' | 'VOICE';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
}): Promise<void> {
  const id = makeId('pub');
  const path = `publicMessages/${id}`;
  try {
    await setDoc(
      doc(db, 'publicMessages', id),
      cleanObj({
        id,
        userId: params.userId,
        userName: clampStr(params.userName, 120) || 'Trader',
        username: clampStr(params.username, 40) || 'trader',
        photoDataUrl: params.photoDataUrl ? clampStr(params.photoDataUrl, 120000) : undefined,
        msgType: params.msgType,
        text: params.text ? clampStr(params.text, 2000) : undefined,
        audioDataUrl: params.audioDataUrl ? clampStr(params.audioDataUrl, 350000) : undefined,
        audioDurationSec: finiteOptNum(params.audioDurationSec),
        room: 'GLOBAL',
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePublicMessage(messageId: string): Promise<void> {
  const path = `publicMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'publicMessages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribePublicTyping(onData: (rows: PublicTypingStatus[]) => void): Unsubscribe {
  const path = 'publicTyping';
  const q = query(collection(db, 'publicTyping'), where('room', '==', 'GLOBAL'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as PublicTypingStatus));
    },
    (err) => console.warn('Public typing listener notice:', path, err)
  );
}

export async function setPublicTypingState(
  uid: string,
  fullName: string,
  username: string,
  isTyping: boolean
): Promise<void> {
  const ref = doc(db, 'publicTyping', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        username: clampStr(username, 40) || 'trader',
        fullName: clampStr(fullName, 120) || 'Trader',
        room: 'GLOBAL',
        isTyping,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        username: clampStr(username, 40) || 'trader',
        fullName: clampStr(fullName, 120) || 'Trader',
        isTyping,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-fatal typing indicator error
  }
}

export function subscribeFriendships(uid: string, onData: (rows: Friendship[]) => void): Unsubscribe {
  const path = 'friendships';
  const q = query(collection(db, 'friendships'), where('users', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as Friendship);
      rows.sort((a, b) => (b.streakCount || 0) - (a.streakCount || 0));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function sendFriendRequest(params: {
  requesterId: string;
  requesterName: string;
  requesterUsername: string;
  requesterPhoto?: string;
  recipientId: string;
  recipientName: string;
  recipientUsername: string;
  recipientPhoto?: string;
}): Promise<string> {
  const users = [params.requesterId, params.recipientId].sort() as [string, string];
  const pairId = users.join('__');
  const path = `friendships/${pairId}`;
  const ref = doc(db, 'friendships', pairId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as Friendship;
      if (existing.status === 'DECLINED' && existing.requesterId === params.requesterId) {
        await updateDoc(
          ref,
          cleanObj({
            status: 'PENDING',
            requesterName: clampStr(params.requesterName, 120) || 'Trader',
            requesterUsername: clampStr(params.requesterUsername, 40) || 'trader',
            requesterPhoto: params.requesterPhoto ? clampStr(params.requesterPhoto, 120000) : undefined,
            updatedAt: serverTimestamp(),
          })
        );
      }
      return pairId;
    }

    await setDoc(
      ref,
      cleanObj({
        id: pairId,
        users,
        requesterId: params.requesterId,
        recipientId: params.recipientId,
        requesterName: clampStr(params.requesterName, 120) || 'Trader',
        requesterUsername: clampStr(params.requesterUsername, 40) || 'trader',
        requesterPhoto: params.requesterPhoto ? clampStr(params.requesterPhoto, 120000) : undefined,
        recipientName: clampStr(params.recipientName, 120) || 'Trader',
        recipientUsername: clampStr(params.recipientUsername, 40) || 'trader',
        recipientPhoto: params.recipientPhoto ? clampStr(params.recipientPhoto, 120000) : undefined,
        status: 'PENDING',
        streakCount: 0,
        lastStreakDate: '',
        activeTodayUsers: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return pairId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function respondFriendRequest(params: {
  pairId: string;
  status: 'ACCEPTED' | 'DECLINED';
  recipientName: string;
  recipientUsername: string;
  recipientPhoto?: string;
}): Promise<void> {
  const path = `friendships/${params.pairId}`;
  try {
    await updateDoc(
      doc(db, 'friendships', params.pairId),
      cleanObj({
        status: params.status,
        recipientName: clampStr(params.recipientName, 120) || 'Trader',
        recipientUsername: clampStr(params.recipientUsername, 40) || 'trader',
        recipientPhoto: params.recipientPhoto ? clampStr(params.recipientPhoto, 120000) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeFriendMessages(
  pairId: string,
  uid: string,
  onData: (messages: FriendChatMessage[]) => void
): Unsubscribe {
  const path = `friendships/${pairId}/messages`;
  const q = query(collection(db, 'friendships', pairId, 'messages'), where('participantIds', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as FriendChatMessage);
      rows.sort((a, b) => extractIdTs(a.id) - extractIdTs(b.id));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function sendFriendMessage(params: {
  friendship: Friendship;
  senderId: string;
  senderName: string;
  msgType: 'TEXT' | 'VOICE';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
}): Promise<void> {
  const { friendship, senderId } = params;
  const recipientId = friendship.users.find((u) => u !== senderId) || '';
  if (!recipientId) return;

  const id = makeId('dm');
  const path = `friendships/${friendship.id}/messages/${id}`;

  try {
    await setDoc(
      doc(db, 'friendships', friendship.id, 'messages', id),
      cleanObj({
        id,
        pairId: friendship.id,
        participantIds: friendship.users,
        senderId,
        recipientId,
        senderName: clampStr(params.senderName, 120) || 'Trader',
        msgType: params.msgType,
        text: params.text ? clampStr(params.text, 2000) : undefined,
        audioDataUrl: params.audioDataUrl ? clampStr(params.audioDataUrl, 350000) : undefined,
        audioDurationSec: finiteOptNum(params.audioDurationSec),
        readByRecipient: false,
        createdAt: serverTimestamp(),
      })
    );

    // Update mutual daily chat streak
    const today = getTodayDateStr();
    const yesterday = getYesterdayDateStr();
    const prevDate = friendship.lastStreakDate || '';
    const prevActive = Array.isArray(friendship.activeTodayUsers) ? friendship.activeTodayUsers : [];
    let nextStreak = friendship.streakCount || 0;
    let nextActive: string[] = [senderId];

    if (prevDate === today) {
      nextActive = prevActive.includes(senderId) ? prevActive : [...prevActive, senderId].slice(0, 2);
      if (!prevActive.includes(senderId) && nextActive.length === 2) {
        nextStreak = nextStreak + 1;
      }
    } else if (prevDate === yesterday && prevActive.length === 2) {
      // Streak from yesterday carried forward; waiting for friend's reply today to increment
      nextActive = [senderId];
    } else {
      // Fresh streak start
      nextStreak = 0;
      nextActive = [senderId];
    }

    await updateDoc(doc(db, 'friendships', friendship.id), {
      streakCount: nextStreak,
      lastStreakDate: today,
      activeTodayUsers: nextActive,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markFriendMessageSeen(pairId: string, messageId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendships', pairId, 'messages', messageId), {
      readByRecipient: true,
      seenAtMs: Date.now(),
    });
  } catch {
    // Non-fatal
  }
}

export function subscribeFriendMemberStates(
  pairId: string,
  uid: string,
  onData: (states: FriendMemberState[]) => void
): Unsubscribe {
  const q = query(collection(db, 'friendships', pairId, 'memberState'), where('participantIds', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as FriendMemberState));
    },
    (err) => console.warn('Friend memberState listener notice:', err)
  );
}

export async function setFriendMemberState(params: {
  pairId: string;
  uid: string;
  participantIds: [string, string];
  isTyping: boolean;
  lastSeenAtMs?: number;
}): Promise<void> {
  const ref = doc(db, 'friendships', params.pairId, 'memberState', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(
        ref,
        cleanObj({
          uid: params.uid,
          pairId: params.pairId,
          participantIds: params.participantIds,
          isTyping: params.isTyping,
          typingUpdatedAtMs: Date.now(),
          lastSeenAtMs: params.lastSeenAtMs ?? Date.now(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await updateDoc(
        ref,
        cleanObj({
          isTyping: params.isTyping,
          typingUpdatedAtMs: Date.now(),
          ...(params.lastSeenAtMs !== undefined ? { lastSeenAtMs: params.lastSeenAtMs } : {}),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch {
    // Non-fatal
  }
}

export function subscribeStories(onData: (stories: TraderStory[]) => void): Unsubscribe {
  const path = 'stories';
  const q = query(collection(db, 'stories'), where('visibility', '==', 'PUBLIC'));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const rows = snap.docs
        .map((d) => d.data() as TraderStory)
        .filter((s) => s.expiresAtMs > now);
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createStory(params: {
  userId: string;
  userName: string;
  username: string;
  userPhoto?: string;
  mediaType: 'TEXT' | 'IMAGE' | 'VOICE';
  caption?: string;
  bgStyle?: string;
  imageDataUrl?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  pairTag?: string;
}): Promise<string> {
  const id = makeId('str');
  const path = `stories/${id}`;
  const createdAtMs = Date.now();
  const expiresAtMs = createdAtMs + 24 * 60 * 60 * 1000;
  try {
    await setDoc(
      doc(db, 'stories', id),
      cleanObj({
        id,
        userId: params.userId,
        userName: clampStr(params.userName, 120) || 'Trader',
        username: clampStr(params.username, 40) || 'trader',
        userPhoto: params.userPhoto ? clampStr(params.userPhoto, 120000) : undefined,
        mediaType: params.mediaType,
        caption: params.caption ? clampStr(params.caption, 400) : undefined,
        bgStyle: params.bgStyle ? clampStr(params.bgStyle, 64) : undefined,
        imageDataUrl: params.imageDataUrl ? clampStr(params.imageDataUrl, 150000) : undefined,
        audioDataUrl: params.audioDataUrl ? clampStr(params.audioDataUrl, 350000) : undefined,
        audioDurationSec: finiteOptNum(params.audioDurationSec),
        pairTag: params.pairTag ? clampStr(params.pairTag, 32) : undefined,
        visibility: 'PUBLIC',
        createdAtMs,
        expiresAtMs,
        viewerIds: [],
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markStoryViewed(story: TraderStory, viewerUid: string): Promise<void> {
  if (story.viewerIds.includes(viewerUid) || story.viewerIds.length >= 500) return;
  try {
    await updateDoc(doc(db, 'stories', story.id), {
      viewerIds: [...story.viewerIds, viewerUid],
    });
  } catch {
    // Non-fatal
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
