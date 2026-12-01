export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'KES';
export type AccountType = 'Demo' | 'Live' | 'Prop Firm';
export type TradeDirection = 'BUY' | 'SELL';
export type TradeStatus = 'OPEN' | 'CLOSED';
export type TransactionType =
  | 'INITIAL_DEPOSIT'
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'BROKER_FEE'
  | 'COMMISSION'
  | 'SWAP'
  | 'ADJUSTMENT';

export type DateRangePreset = '7D' | '30D' | '90D' | '6M' | '1Y' | 'ALL' | 'CUSTOM';
export type ThemeMode = 'dark' | 'light';

export const ADMIN_EMAIL = 'wadanmoha6@gmail.com';
export const ADMIN_EMAILS = ['wadanmoha6@gmail.com', 'wadanimoha6@gmail.com'] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export type NavPageId =
  | 'overview'
  | 'journal'
  | 'add-trade'
  | 'history'
  | 'pnl'
  | 'equity-balance'
  | 'drawdown'
  | 'streaks'
  | 'consistency'
  | 'pips'
  | 'ict'
  | 'calendar'
  | 'sessions'
  | 'strategies'
  | 'psychology'
  | 'risk'
  | 'deposits'
  | 'reports'
  | 'community'
  | 'support'
  | 'admin'
  | 'settings';

export interface InstrumentSpec {
  symbol: string;
  pipSize: number;
  tickSize: number;
  contractSize: number;
  pipValuePerLotUSD: number;
}

export interface PartialClose {
  id: string;
  date: string;
  time: string;
  exitPrice: number;
  lotSize: number;
  pnl: number;
  pips: number;
}

export type ProfileVisibility = 'PUBLIC' | 'PRIVATE';

export interface UserProfile {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  photoDataUrl?: string;
  timezone: string;
  consistencyThresholdPct: number;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  onboardingCompleted: boolean;
  profileVisibility?: ProfileVisibility;
  bio?: string;
  tradingStyle?: string;
  favoritePairs?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserDirectoryStatus = 'ACTIVE' | 'BANNED' | 'KICKED';

export interface UserDirectoryEntry {
  uid: string;
  email: string;
  fullName: string;
  username: string;
  photoDataUrl?: string;
  ipAddress: string;
  location: string;
  deviceInfo: string;
  status: UserDirectoryStatus;
  kickMessage?: string;
  bannedBy?: string;
  lastSeenAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  senderRole: 'USER' | 'ADMIN';
  text: string;
  readByAdmin: boolean;
  readByUser: boolean;
  createdAt?: unknown;
}

export interface BroadcastNotification {
  id: string;
  title: string;
  body: string;
  category: 'NEWS' | 'ALERT' | 'SYSTEM';
  targetUserId: string;
  createdByEmail: string;
  createdAt?: unknown;
}

export interface TraderProfile {
  uid: string;
  fullName: string;
  username: string;
  usernameLower?: string;
  photoDataUrl?: string;
  bio?: string;
  tradingStyle?: string;
  favoritePairs?: string;
  visibility: ProfileVisibility;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsernameLookup {
  uid: string;
  username: string;
  usernameKey: string;
  visibility: ProfileVisibility;
  updatedAt?: unknown;
}

export interface UsernameSearchResult {
  lookup: UsernameLookup;
  profile: TraderProfile | null;
  canViewProfile: boolean;
}

export interface TraderSharedInfo {
  uid: string;
  totalTrades: number;
  winRate: number;
  netPnl: number;
  netPips: number;
  profitFactor: number;
  bestPair?: string;
  accountTypes?: string;
  favoriteSession?: string;
  tradingBio?: string;
  updatedAt?: unknown;
}

export type InfoPermissionStatus = 'PENDING' | 'APPROVED' | 'DENIED';

export interface InfoAccessPermission {
  id: string;
  friendshipId: string;
  ownerUid: string;
  viewerUid: string;
  viewerName: string;
  viewerUsername: string;
  viewerPhoto?: string;
  ownerName?: string;
  ownerUsername?: string;
  status: InfoPermissionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicChatMessage {
  id: string;
  userId: string;
  userName: string;
  username: string;
  photoDataUrl?: string;
  msgType: 'TEXT' | 'VOICE';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  room: 'GLOBAL';
  createdAt?: unknown;
}

export interface PublicTypingStatus {
  uid: string;
  username: string;
  fullName: string;
  room: 'GLOBAL';
  isTyping: boolean;
  updatedAtMs: number;
  updatedAt?: unknown;
}

export type FriendshipStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface Friendship {
  id: string;
  users: [string, string];
  requesterId: string;
  recipientId: string;
  requesterName: string;
  requesterUsername: string;
  requesterPhoto?: string;
  recipientName: string;
  recipientUsername: string;
  recipientPhoto?: string;
  status: FriendshipStatus;
  streakCount: number;
  lastStreakDate: string;
  activeTodayUsers: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FriendChatMessage {
  id: string;
  pairId: string;
  participantIds: [string, string];
  senderId: string;
  recipientId: string;
  senderName: string;
  msgType: 'TEXT' | 'VOICE';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  readByRecipient: boolean;
  seenAtMs?: number;
  createdAt?: unknown;
}

export interface FriendMemberState {
  uid: string;
  pairId: string;
  participantIds: [string, string];
  isTyping: boolean;
  typingUpdatedAtMs: number;
  lastSeenAtMs?: number;
  updatedAt?: unknown;
}

export interface TraderStory {
  id: string;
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
  visibility: 'PUBLIC';
  createdAtMs: number;
  expiresAtMs: number;
  viewerIds: string[];
  createdAt?: unknown;
}

export interface TradingAccount {
  id: string;
  userId: string;
  name: string;
  brokerName: string;
  accountType: AccountType;
  isDemoWorkspace: boolean;
  startingBalance: number;
  currency: CurrencyCode;
  leverage: string;
  accountNumber?: string;
  defaultRiskPct: number;
  maxDailyLossPct: number;
  maxOverallDrawdownPct: number;
  maxTradesPerDay?: number;
  maxConsecutiveLosses?: number;
  dailyProfitTargetPct?: number;
  consistencyThresholdPct?: number;
  timezone: string;
  dstEnabled?: boolean;
  instrumentSpecs?: Record<string, InstrumentSpec>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Trade {
  id: string;
  userId: string;
  accountId: string;
  pair: string;
  direction: TradeDirection;
  status: TradeStatus;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  exitPrice?: number;
  lotSize: number;
  positionSize?: number;
  entryDate: string;
  entryTime: string;
  exitDate?: string;
  exitTime?: string;
  session: string;
  timeframe: string;
  durationMinutes?: number;
  riskPct?: number;
  riskAmount?: number;
  potentialProfit?: number;
  actualProfit?: number;
  actualLoss?: number;
  commission?: number;
  swap?: number;
  netPnl: number;
  pipsGained?: number;
  pipsLost?: number;
  netPips: number;
  rMultiple: number;
  plannedRR?: number;
  strategy?: string;
  setupType?: string;
  marketDirection?: string;
  marketStructure?: string;
  entryConfirmation?: string;
  emotionalCondition?: string;
  psychologyTags?: string[];
  tradingMistakes?: string;
  lessonsLearned?: string;
  notes?: string;
  customTags?: string[];
  customFields?: Record<string, string>;
  ictTags?: string[];
  mtfAnalysis?: string[];
  partialCloses?: PartialClose[];
  screenshotBefore?: string;
  screenshotEntry?: string;
  screenshotExit?: string;
  screenshotPost?: string;
  importHash?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AccountTransaction {
  id: string;
  userId: string;
  accountId: string;
  type: TransactionType;
  amount: number;
  date: string;
  time: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

export const SIDEBAR_NAV_ITEMS: { id: NavPageId; label: string; group: string; adminOnly?: boolean }[] = [
  { id: 'overview', label: 'Overview', group: 'Core' },
  { id: 'journal', label: 'Trade Journal', group: 'Core' },
  { id: 'add-trade', label: 'Add Trade', group: 'Core' },
  { id: 'history', label: 'Trading History', group: 'Core' },
  { id: 'pnl', label: 'Profit & Loss', group: 'Performance' },
  { id: 'equity-balance', label: 'Equity & Balance', group: 'Performance' },
  { id: 'drawdown', label: 'Drawdown Analytics', group: 'Performance' },
  { id: 'streaks', label: 'Streak Tracker', group: 'Performance' },
  { id: 'consistency', label: 'Consistency', group: 'Performance' },
  { id: 'pips', label: 'Pips Analytics', group: 'Execution' },
  { id: 'ict', label: 'ICT Analysis', group: 'Execution' },
  { id: 'calendar', label: 'Trading Calendar', group: 'Execution' },
  { id: 'sessions', label: 'Sessions', group: 'Execution' },
  { id: 'strategies', label: 'Strategy Analysis', group: 'Execution' },
  { id: 'psychology', label: 'Psychology', group: 'Discipline' },
  { id: 'risk', label: 'Risk Management', group: 'Discipline' },
  { id: 'deposits', label: 'Deposits & Withdrawals', group: 'Capital' },
  { id: 'reports', label: 'Reports', group: 'Capital' },
  { id: 'community', label: 'Community & Friends', group: 'Social' },
  { id: 'support', label: 'Support & Alerts', group: 'System' },
  { id: 'admin', label: 'Admin Panel', group: 'System', adminOnly: true },
  { id: 'settings', label: 'Settings', group: 'System' },
];

export const ICT_CONCEPTS = [
  'Order Block (OB)',
  'Breaker Block (BB)',
  'Fair Value Gap (FVG)',
  'Inverse Fair Value Gap (IFVG)',
  'Liquidity Sweep',
  'Buy Side Liquidity (BSL)',
  'Sell Side Liquidity (SSL)',
  'Market Structure Shift (MSS)',
  'Change of Character (CHoCH)',
  'Break of Structure (BOS)',
  'Displacement',
  'Premium & Discount',
  'Equilibrium',
  'SMT Divergence',
  'Judas Swing',
  'Kill Zones',
  'Power of Three (PO3)',
] as const;

export const MTF_TIMEFRAMES = [
  'Monthly',
  'Weekly',
  'Daily',
  '4H',
  '1H',
  '15M',
  '5M',
  '1M',
] as const;

export const TRADING_SESSIONS = [
  'Asian Session',
  'London Session',
  'New York Session',
  'London Kill Zone',
  'New York Kill Zone',
  'London-New York Overlap',
] as const;

export const PSYCHOLOGY_TAGS = [
  'Confidence',
  'Fear',
  'Greed',
  'Patience',
  'Focus',
  'Stress',
  'FOMO',
  'Revenge Trading',
  'Overtrading',
  'Early Entry',
  'Late Entry',
  'Moving Stop Loss',
  'Closing Early',
  'Ignoring Trading Plan',
] as const;

export const DEFAULT_INSTRUMENT_SPECS: Record<string, InstrumentSpec> = {
  EURUSD: { symbol: 'EURUSD', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 10 },
  GBPUSD: { symbol: 'GBPUSD', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 10 },
  AUDUSD: { symbol: 'AUDUSD', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 10 },
  NZDUSD: { symbol: 'NZDUSD', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 10 },
  USDCAD: { symbol: 'USDCAD', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 7.4 },
  USDCHF: { symbol: 'USDCHF', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 11.2 },
  USDJPY: { symbol: 'USDJPY', pipSize: 0.01, tickSize: 0.001, contractSize: 100000, pipValuePerLotUSD: 6.7 },
  EURJPY: { symbol: 'EURJPY', pipSize: 0.01, tickSize: 0.001, contractSize: 100000, pipValuePerLotUSD: 6.7 },
  GBPJPY: { symbol: 'GBPJPY', pipSize: 0.01, tickSize: 0.001, contractSize: 100000, pipValuePerLotUSD: 6.7 },
  XAUUSD: { symbol: 'XAUUSD', pipSize: 0.1, tickSize: 0.01, contractSize: 100, pipValuePerLotUSD: 10 },
  XAGUSD: { symbol: 'XAGUSD', pipSize: 0.01, tickSize: 0.001, contractSize: 5000, pipValuePerLotUSD: 50 },
  US30: { symbol: 'US30', pipSize: 1, tickSize: 0.1, contractSize: 1, pipValuePerLotUSD: 1 },
  NAS100: { symbol: 'NAS100', pipSize: 1, tickSize: 0.1, contractSize: 1, pipValuePerLotUSD: 1 },
  SPX500: { symbol: 'SPX500', pipSize: 1, tickSize: 0.1, contractSize: 1, pipValuePerLotUSD: 1 },
  BTCUSD: { symbol: 'BTCUSD', pipSize: 1, tickSize: 0.1, contractSize: 1, pipValuePerLotUSD: 1 },
};

export const TIMEZONE_OPTIONS = [
  'America/New_York',
  'Europe/London',
  'UTC',
  'Africa/Nairobi',
  'Africa/Mogadishu',
  'Europe/Frankfurt',
  'Asia/Tokyo',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
] as const;
