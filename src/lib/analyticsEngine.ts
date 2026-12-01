import {
  AccountTransaction,
  DateRangePreset,
  DEFAULT_INSTRUMENT_SPECS,
  ICT_CONCEPTS,
  InstrumentSpec,
  MTF_TIMEFRAMES,
  PSYCHOLOGY_TAGS,
  Trade,
  TradeDirection,
  TradingAccount,
  TRADING_SESSIONS,
} from '../types/trading.ts';

export function getInstrumentSpec(
  pair: string,
  account?: TradingAccount | null
): InstrumentSpec {
  const normalized = pair.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (account?.instrumentSpecs && account.instrumentSpecs[normalized]) {
    return account.instrumentSpecs[normalized];
  }
  if (DEFAULT_INSTRUMENT_SPECS[normalized]) {
    return DEFAULT_INSTRUMENT_SPECS[normalized];
  }
  if (normalized.includes('JPY')) {
    return { symbol: normalized, pipSize: 0.01, tickSize: 0.001, contractSize: 100000, pipValuePerLotUSD: 6.7 };
  }
  if (normalized.includes('XAU') || normalized.includes('GOLD')) {
    return { symbol: normalized, pipSize: 0.1, tickSize: 0.01, contractSize: 100, pipValuePerLotUSD: 10 };
  }
  if (normalized.includes('US30') || normalized.includes('NAS') || normalized.includes('SPX') || normalized.includes('BTC')) {
    return { symbol: normalized, pipSize: 1, tickSize: 0.1, contractSize: 1, pipValuePerLotUSD: 1 };
  }
  return { symbol: normalized || 'EURUSD', pipSize: 0.0001, tickSize: 0.00001, contractSize: 100000, pipValuePerLotUSD: 10 };
}

export function calculatePips(
  pair: string,
  direction: TradeDirection,
  entryPrice: number,
  exitPrice: number,
  account?: TradingAccount | null
): number {
  if (!entryPrice || !exitPrice) return 0;
  const spec = getInstrumentSpec(pair, account);
  const diff = direction === 'BUY' ? exitPrice - entryPrice : entryPrice - exitPrice;
  return Number((diff / spec.pipSize).toFixed(2));
}

export function calculateDurationMinutes(
  entryDate: string,
  entryTime: string,
  exitDate?: string,
  exitTime?: string
): number {
  if (!exitDate || !exitTime) return 0;
  const start = new Date(`${entryDate}T${entryTime || '00:00'}:00`);
  const end = new Date(`${exitDate}T${exitTime || '00:00'}:00`);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export function formatCurrency(value: number, currency = 'USD', showSign = false): string {
  const symbolMap: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    KES: 'KES ',
  };
  const sym = symbolMap[currency] || '$';
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (value < 0) return `-${sym}${formatted}`;
  if (showSign && value > 0) return `+${sym}${formatted}`;
  return `${sym}${formatted}`;
}

export function filterTradesByDateRange(
  trades: Trade[],
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): Trade[] {
  if (preset === 'ALL') return trades;
  const now = new Date();
  let startDate: Date | null = null;
  let endDate: Date | null = null;

  if (preset === '7D') {
    startDate = new Date(now.getTime() - 7 * 86400000);
  } else if (preset === '30D') {
    startDate = new Date(now.getTime() - 30 * 86400000);
  } else if (preset === '90D') {
    startDate = new Date(now.getTime() - 90 * 86400000);
  } else if (preset === '6M') {
    startDate = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
  } else if (preset === '1Y') {
    startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  } else if (preset === 'CUSTOM') {
    startDate = customStart ? new Date(`${customStart}T00:00:00`) : null;
    endDate = customEnd ? new Date(`${customEnd}T23:59:59`) : null;
  }

  return trades.filter((t) => {
    const dt = new Date(`${t.exitDate || t.entryDate}T${t.exitTime || t.entryTime || '00:00'}:00`);
    if (isNaN(dt.getTime())) return true;
    if (startDate && dt < startDate) return false;
    if (endDate && dt > endDate) return false;
    return true;
  });
}

export interface CurvePoint {
  index: number;
  label: string;
  date: string;
  tradePnl: number;
  cumulativeProfit: number;
  cumulativeLoss: number;
  netProfit: number;
  balance: number;
  equity: number;
  peakEquity: number;
  drawdownDollar: number;
  drawdownPct: number;
  pair?: string;
}

export interface PeriodPnlPoint {
  period: string;
  profit: number;
  loss: number;
  netPnl: number;
  pips: number;
  trades: number;
  wins: number;
  winRate: number;
}

export interface StreakStats {
  currentWinStreak: number;
  currentLossStreak: number;
  longestWinStreak: number;
  longestLossStreak: number;
  avgWinStreak: number;
  avgLossStreak: number;
  totalWinStreaks: number;
  totalLossStreaks: number;
  consecutiveProfitableDays: number;
  consecutiveLosingDays: number;
  currentBreakevenStreak: number;
  longestBreakevenStreak: number;
  streakHistory: { index: number; type: 'WIN' | 'LOSS' | 'BE'; length: number; pnl: number }[];
}

export interface RuleViolation {
  id: string;
  date: string;
  tradeId?: string;
  rule: string;
  severity: 'WARNING' | 'BREACH';
  detail: string;
}

export interface ConsistencyAnalytics {
  thresholdPct: number;
  dailyConsistencyPct: number;
  weeklyConsistencyPct: number;
  monthlyConsistencyPct: number;
  profitConsistencyPct: number;
  bestDayProfitPct: number;
  consistencyRulePassed: boolean;
  riskConsistencyPct: number;
  tradingDisciplineScore: number;
  strategyExecutionScore: number;
  biggestWinningDay: { date: string; pnl: number } | null;
  biggestLosingDay: { date: string; pnl: number } | null;
  averageDailyRiskPct: number;
  overtradingDays: { date: string; count: number; limit: number }[];
  revengeTrades: Trade[];
  violations: RuleViolation[];
  dailyDistribution: { date: string; netPnl: number; pctOfNetProfit: number }[];
}

export interface BucketStats {
  name: string;
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  grossProfit: number;
  grossLoss: number;
  netPnl: number;
  avgRR: number;
  avgPips: number;
  netPips: number;
  expectancy: number;
  profitFactor: number;
  maxDrawdown: number;
}

export interface CalendarDayData {
  date: string;
  netPnl: number;
  tradesCount: number;
  wins: number;
  losses: number;
  breakeven: number;
  netPips: number;
  winRate: number;
  trades: Trade[];
}

export interface AccountAnalytics {
  // Financial Overview
  startingBalance: number;
  currentBalance: number;
  currentEquity: number;
  unrealizedPnl: number;
  totalProfit: number;
  totalLoss: number;
  netProfit: number;
  grossProfit: number;
  grossLoss: number;
  totalDeposits: number;
  totalWithdrawals: number;
  tradingFees: number;
  swapFees: number;
  brokerFeesAndAdjustments: number;
  netCashFlow: number;
  totalTradingVolume: number;
  capitalBasis: number;
  roiPct: number;

  // Trading Statistics
  totalTrades: number;
  openTradesCount: number;
  closedTradesCount: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number;
  lossRate: number;
  profitFactor: number;
  averageWin: number;
  averageLoss: number;
  averageRR: number;
  expectancy: number;
  bestTrade: Trade | null;
  worstTrade: Trade | null;
  bestTradingDay: { date: string; pnl: number } | null;
  worstTradingDay: { date: string; pnl: number } | null;

  // Drawdown
  currentDrawdownDollar: number;
  currentDrawdownPct: number;
  maxDrawdownDollar: number;
  maxDrawdownPct: number;
  dailyDrawdownDollar: number;
  dailyDrawdownPct: number;
  peakEquity: number;
  recoveryTradesAvg: number;
  longestRecoveryDays: number;

  // Curves & Time Series
  curveSeries: CurvePoint[];
  dailySeries: PeriodPnlPoint[];
  weeklySeries: PeriodPnlPoint[];
  monthlySeries: PeriodPnlPoint[];
  yearlySeries: PeriodPnlPoint[];

  // Streaks & Consistency
  streaks: StreakStats;
  consistency: ConsistencyAnalytics;

  // Pips
  pips: {
    totalEarned: number;
    totalLost: number;
    netPips: number;
    avgPerTrade: number;
    avgWinPips: number;
    avgLossPips: number;
    highestWinPips: number;
    highestLossPips: number;
    byPair: BucketStats[];
    byStrategy: BucketStats[];
    bySession: BucketStats[];
  };

  // Breakdowns
  ictStats: BucketStats[];
  mtfStats: BucketStats[];
  sessionStats: BucketStats[];
  strategyStats: BucketStats[];
  psychologyStats: BucketStats[];
  calendarMap: Record<string, CalendarDayData>;
  insights: { id: string; category: string; text: string; tone: 'positive' | 'negative' | 'neutral' }[];
}

function getIsoWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (isNaN(d.getTime())) return dateStr.slice(0, 7);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function buildBucketStats(
  name: string,
  trades: Trade[]
): BucketStats {
  const closed = trades.filter((t) => t.status === 'CLOSED');
  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let netPnl = 0;
  let rrSum = 0;
  let netPips = 0;
  let running = 0;
  let peak = 0;
  let maxDrawdown = 0;

  const chrono = [...closed].sort((a, b) =>
    `${a.exitDate || a.entryDate}T${a.exitTime || a.entryTime}`.localeCompare(
      `${b.exitDate || b.entryDate}T${b.exitTime || b.entryTime}`
    )
  );

  for (const t of chrono) {
    const pnl = Number(t.netPnl) || 0;
    netPnl += pnl;
    netPips += Number(t.netPips) || 0;
    rrSum += Number(t.rMultiple) || 0;
    if (pnl > 0.005) {
      wins += 1;
      grossProfit += pnl;
    } else if (pnl < -0.005) {
      losses += 1;
      grossLoss += Math.abs(pnl);
    } else {
      breakeven += 1;
    }
    running += pnl;
    if (running > peak) peak = running;
    const dd = peak - running;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  const count = closed.length;
  const winRate = count > 0 ? (wins / count) * 100 : 0;
  const avgWin = wins > 0 ? grossProfit / wins : 0;
  const avgLoss = losses > 0 ? grossLoss / losses : 0;
  const lossRate = count > 0 ? losses / count : 0;
  const expectancy = count > 0 ? (winRate / 100) * avgWin - lossRate * avgLoss : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.99 : 0;

  return {
    name,
    trades: count,
    wins,
    losses,
    breakeven,
    winRate,
    grossProfit,
    grossLoss,
    netPnl,
    avgRR: count > 0 ? rrSum / count : 0,
    avgPips: count > 0 ? netPips / count : 0,
    netPips,
    expectancy,
    profitFactor,
    maxDrawdown,
  };
}

export function computeAccountAnalytics(
  account: TradingAccount | null,
  allTradesForAccount: Trade[],
  transactionsForAccount: AccountTransaction[],
  consistencyOverridePct?: number
): AccountAnalytics {
  const startingBalance = Number(account?.startingBalance) || 0;

  // Chronological closed trades
  const closedTrades = [...allTradesForAccount]
    .filter((t) => t.status === 'CLOSED')
    .sort((a, b) =>
      `${a.exitDate || a.entryDate}T${a.exitTime || a.entryTime}`.localeCompare(
        `${b.exitDate || b.entryDate}T${b.exitTime || b.entryTime}`
      )
    );
  const openTrades = allTradesForAccount.filter((t) => t.status === 'OPEN');

  // Transactions breakdown (STRICTLY separated from trading P&L)
  let totalDeposits = 0;
  let totalWithdrawals = 0;
  let txBrokerFees = 0;
  let txSwaps = 0;
  let txAdjustments = 0;
  let hasInitialDepositTx = false;

  const sortedTxs = [...transactionsForAccount].sort((a, b) =>
    `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)
  );

  for (const tx of sortedTxs) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'INITIAL_DEPOSIT') {
      hasInitialDepositTx = true;
      // Initial deposit represents startingBalance if logged, avoid double counting if equal
      if (startingBalance === 0) totalDeposits += amt;
    } else if (tx.type === 'DEPOSIT') {
      totalDeposits += amt;
    } else if (tx.type === 'WITHDRAWAL') {
      totalWithdrawals += Math.abs(amt);
    } else if (tx.type === 'BROKER_FEE' || tx.type === 'COMMISSION') {
      txBrokerFees += Math.abs(amt);
    } else if (tx.type === 'SWAP') {
      txSwaps += amt;
    } else if (tx.type === 'ADJUSTMENT') {
      txAdjustments += amt;
    }
  }
  void hasInitialDepositTx;

  // Trading P&L & Metrics
  let grossProfit = 0;
  let grossLoss = 0;
  let netProfit = 0;
  let tradingCommissions = 0;
  let tradeSwaps = 0;
  let totalTradingVolume = 0;
  let winningTrades = 0;
  let losingTrades = 0;
  let breakevenTrades = 0;
  let rrSum = 0;
  let bestTrade: Trade | null = null;
  let worstTrade: Trade | null = null;

  let totalPipsEarned = 0;
  let totalPipsLost = 0;
  let netPips = 0;
  let highestWinPips = 0;
  let highestLossPips = 0;
  let winPipsSum = 0;
  let lossPipsSum = 0;

  // Curve builders (merge chronological cashflow events + closed trades for Balance Curve)
  const curveSeries: CurvePoint[] = [];
  let cumProfit = 0;
  let cumLoss = 0;
  let cumNet = 0;
  const nonInitialCashFlow = totalDeposits - totalWithdrawals - txBrokerFees + txSwaps + txAdjustments;

  // Pre-build cumulative cash flow map by timestamp so Balance Curve includes deposits/withdrawals chronologically
  type TimelineEvent =
    | { kind: 'TX'; dt: string; date: string; tx: AccountTransaction }
    | { kind: 'TRADE'; dt: string; date: string; trade: Trade };

  const timeline: TimelineEvent[] = [
    ...sortedTxs
      .filter((tx) => tx.type !== 'INITIAL_DEPOSIT' || startingBalance === 0)
      .map((tx) => ({
        kind: 'TX' as const,
        dt: `${tx.date}T${tx.time || '00:00'}`,
        date: tx.date,
        tx,
      })),
    ...closedTrades.map((trade) => ({
      kind: 'TRADE' as const,
      dt: `${trade.exitDate || trade.entryDate}T${trade.exitTime || trade.entryTime || '00:00'}`,
      date: trade.exitDate || trade.entryDate,
      trade,
    })),
  ].sort((a, b) => a.dt.localeCompare(b.dt));

  let runningBalance = startingBalance;
  let peakEquity = startingBalance;
  let maxDrawdownDollar = 0;
  let maxDrawdownPct = 0;
  let recoveryStartDate: string | null = null;
  let recoveryTradesCounter = 0;
  const recoveryTradesList: number[] = [];
  let longestRecoveryDays = 0;

  curveSeries.push({
    index: 0,
    label: 'Start',
    date: timeline[0]?.date || new Date().toISOString().slice(0, 10),
    tradePnl: 0,
    cumulativeProfit: 0,
    cumulativeLoss: 0,
    netProfit: 0,
    balance: startingBalance,
    equity: startingBalance,
    peakEquity: startingBalance,
    drawdownDollar: 0,
    drawdownPct: 0,
  });

  let tradeSeq = 0;
  for (const ev of timeline) {
    if (ev.kind === 'TX') {
      const amt = Number(ev.tx.amount) || 0;
      if (ev.tx.type === 'INITIAL_DEPOSIT' || ev.tx.type === 'DEPOSIT') {
        runningBalance += amt;
        // Adjust peak on external deposit so deposits don't artificially mask or inflate drawdown
        peakEquity += amt;
      } else if (ev.tx.type === 'WITHDRAWAL' || ev.tx.type === 'BROKER_FEE' || ev.tx.type === 'COMMISSION') {
        runningBalance -= Math.abs(amt);
        peakEquity = Math.max(runningBalance, peakEquity - Math.abs(amt));
      } else {
        runningBalance += amt;
      }
      continue;
    }

    const t = ev.trade;
    tradeSeq += 1;
    const pnl = Number(t.netPnl) || 0;
    const comm = Math.abs(Number(t.commission) || 0);
    const swp = Number(t.swap) || 0;
    const pips = Number(t.netPips) || 0;

    tradingCommissions += comm;
    tradeSwaps += swp;
    totalTradingVolume += Number(t.lotSize) || 0;
    netProfit += pnl;
    netPips += pips;
    rrSum += Number(t.rMultiple) || 0;

    if (pnl > 0.005) {
      winningTrades += 1;
      const gp = t.actualProfit && t.actualProfit > 0 ? t.actualProfit : pnl + comm;
      grossProfit += gp;
      cumProfit += pnl;
    } else if (pnl < -0.005) {
      losingTrades += 1;
      const gl = t.actualLoss && t.actualLoss > 0 ? t.actualLoss : Math.abs(pnl);
      grossLoss += gl;
      cumLoss += Math.abs(pnl);
    } else {
      breakevenTrades += 1;
    }

    if (pips > 0) {
      totalPipsEarned += pips;
      winPipsSum += pips;
      if (pips > highestWinPips) highestWinPips = pips;
    } else if (pips < 0) {
      const absP = Math.abs(pips);
      totalPipsLost += absP;
      lossPipsSum += absP;
      if (absP > highestLossPips) highestLossPips = absP;
    }

    if (!bestTrade || pnl > bestTrade.netPnl) bestTrade = t;
    if (!worstTrade || pnl < worstTrade.netPnl) worstTrade = t;

    cumNet += pnl;
    runningBalance += pnl;
    const eq = runningBalance;

    if (eq >= peakEquity) {
      if (recoveryStartDate) {
        const d1 = new Date(`${recoveryStartDate}T00:00:00`).getTime();
        const d2 = new Date(`${ev.date}T00:00:00`).getTime();
        const days = Math.max(0, Math.round((d2 - d1) / 86400000));
        if (days > longestRecoveryDays) longestRecoveryDays = days;
        recoveryTradesList.push(recoveryTradesCounter);
        recoveryStartDate = null;
        recoveryTradesCounter = 0;
      }
      peakEquity = eq;
    } else {
      if (!recoveryStartDate) recoveryStartDate = ev.date;
      recoveryTradesCounter += 1;
    }

    const ddDollar = Math.max(0, peakEquity - eq);
    const ddPct = peakEquity > 0 ? (ddDollar / peakEquity) * 100 : 0;
    if (ddDollar > maxDrawdownDollar) maxDrawdownDollar = ddDollar;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

    curveSeries.push({
      index: tradeSeq,
      label: `#${tradeSeq} ${t.pair}`,
      date: ev.date,
      tradePnl: pnl,
      cumulativeProfit: Number(cumProfit.toFixed(2)),
      cumulativeLoss: Number(cumLoss.toFixed(2)),
      netProfit: Number(cumNet.toFixed(2)),
      balance: Number(runningBalance.toFixed(2)),
      equity: Number(eq.toFixed(2)),
      peakEquity: Number(peakEquity.toFixed(2)),
      drawdownDollar: Number(ddDollar.toFixed(2)),
      drawdownPct: Number(ddPct.toFixed(2)),
      pair: t.pair,
    });
  }

  const unrealizedPnl = openTrades.reduce((acc, t) => acc + (Number(t.netPnl) || 0), 0);
  const currentBalance = startingBalance + nonInitialCashFlow + netProfit;
  const currentEquity = currentBalance + unrealizedPnl;
  if (currentEquity > peakEquity) peakEquity = currentEquity;

  const currentDrawdownDollar = Math.max(0, peakEquity - currentEquity);
  const currentDrawdownPct = peakEquity > 0 ? (currentDrawdownDollar / peakEquity) * 100 : 0;

  const capitalBasis = Math.max(1, startingBalance + totalDeposits);
  const roiPct = startingBalance + totalDeposits > 0 ? (netProfit / capitalBasis) * 100 : 0;

  // Calendar & Period Aggregations (Daily / Weekly / Monthly / Yearly)
  const calendarMap: Record<string, CalendarDayData> = {};
  const weeklyMap: Record<string, { profit: number; loss: number; net: number; pips: number; trades: number; wins: number }> = {};
  const monthlyMap: Record<string, { profit: number; loss: number; net: number; pips: number; trades: number; wins: number }> = {};
  const yearlyMap: Record<string, { profit: number; loss: number; net: number; pips: number; trades: number; wins: number }> = {};

  for (const t of closedTrades) {
    const d = t.exitDate || t.entryDate;
    const pnl = Number(t.netPnl) || 0;
    const pips = Number(t.netPips) || 0;

    if (!calendarMap[d]) {
      calendarMap[d] = {
        date: d,
        netPnl: 0,
        tradesCount: 0,
        wins: 0,
        losses: 0,
        breakeven: 0,
        netPips: 0,
        winRate: 0,
        trades: [],
      };
    }
    const cd = calendarMap[d];
    cd.netPnl += pnl;
    cd.netPips += pips;
    cd.tradesCount += 1;
    if (pnl > 0.005) cd.wins += 1;
    else if (pnl < -0.005) cd.losses += 1;
    else cd.breakeven += 1;
    cd.trades.push(t);
    cd.winRate = cd.tradesCount > 0 ? (cd.wins / cd.tradesCount) * 100 : 0;

    const wk = getIsoWeekKey(d);
    const mo = d.slice(0, 7);
    const yr = d.slice(0, 4);
    for (const [key, map] of [
      [wk, weeklyMap],
      [mo, monthlyMap],
      [yr, yearlyMap],
    ] as const) {
      if (!map[key]) map[key] = { profit: 0, loss: 0, net: 0, pips: 0, trades: 0, wins: 0 };
      map[key].net += pnl;
      map[key].pips += pips;
      map[key].trades += 1;
      if (pnl > 0.005) {
        map[key].profit += pnl;
        map[key].wins += 1;
      } else if (pnl < -0.005) {
        map[key].loss += Math.abs(pnl);
      }
    }
  }

  const dailyDates = Object.keys(calendarMap).sort();
  const dailySeries: PeriodPnlPoint[] = dailyDates.map((d) => {
    const item = calendarMap[d];
    const profit = item.trades.filter((x) => x.netPnl > 0).reduce((s, x) => s + x.netPnl, 0);
    const loss = item.trades.filter((x) => x.netPnl < 0).reduce((s, x) => s + Math.abs(x.netPnl), 0);
    return {
      period: d,
      profit: Number(profit.toFixed(2)),
      loss: Number(loss.toFixed(2)),
      netPnl: Number(item.netPnl.toFixed(2)),
      pips: Number(item.netPips.toFixed(2)),
      trades: item.tradesCount,
      wins: item.wins,
      winRate: Number(item.winRate.toFixed(1)),
    };
  });

  const mapToSeries = (m: typeof weeklyMap): PeriodPnlPoint[] =>
    Object.keys(m)
      .sort()
      .map((k) => ({
        period: k,
        profit: Number(m[k].profit.toFixed(2)),
        loss: Number(m[k].loss.toFixed(2)),
        netPnl: Number(m[k].net.toFixed(2)),
        pips: Number(m[k].pips.toFixed(2)),
        trades: m[k].trades,
        wins: m[k].wins,
        winRate: m[k].trades > 0 ? Number(((m[k].wins / m[k].trades) * 100).toFixed(1)) : 0,
      }));

  const weeklySeries = mapToSeries(weeklyMap);
  const monthlySeries = mapToSeries(monthlyMap);
  const yearlySeries = mapToSeries(yearlyMap);

  let bestTradingDay: { date: string; pnl: number } | null = null;
  let worstTradingDay: { date: string; pnl: number } | null = null;
  for (const ds of dailySeries) {
    if (!bestTradingDay || ds.netPnl > bestTradingDay.pnl) {
      bestTradingDay = { date: ds.period, pnl: ds.netPnl };
    }
    if (!worstTradingDay || ds.netPnl < worstTradingDay.pnl) {
      worstTradingDay = { date: ds.period, pnl: ds.netPnl };
    }
  }

  // Daily drawdown (today or worst single-day drop vs balance)
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayPnl = calendarMap[todayStr]?.netPnl || 0;
  const dailyDrawdownDollar = todayPnl < 0 ? Math.abs(todayPnl) : 0;
  const dailyDrawdownPct = currentBalance > 0 ? (dailyDrawdownDollar / currentBalance) * 100 : 0;

  // Streaks Calculation (Chronological)
  let currentWinStreak = 0;
  let currentLossStreak = 0;
  let currentBreakevenStreak = 0;
  let longestWinStreak = 0;
  let longestLossStreak = 0;
  let longestBreakevenStreak = 0;
  const winStreakLengths: number[] = [];
  const lossStreakLengths: number[] = [];
  const streakHistory: StreakStats['streakHistory'] = [];

  let activeType: 'WIN' | 'LOSS' | 'BE' | null = null;
  let activeLen = 0;
  let activePnl = 0;

  const flushStreak = () => {
    if (!activeType || activeLen === 0) return;
    streakHistory.push({
      index: streakHistory.length + 1,
      type: activeType,
      length: activeLen,
      pnl: Number(activePnl.toFixed(2)),
    });
    if (activeType === 'WIN') {
      winStreakLengths.push(activeLen);
      if (activeLen > longestWinStreak) longestWinStreak = activeLen;
    } else if (activeType === 'LOSS') {
      lossStreakLengths.push(activeLen);
      if (activeLen > longestLossStreak) longestLossStreak = activeLen;
    } else {
      if (activeLen > longestBreakevenStreak) longestBreakevenStreak = activeLen;
    }
  };

  for (const t of closedTrades) {
    const kind: 'WIN' | 'LOSS' | 'BE' = t.netPnl > 0.005 ? 'WIN' : t.netPnl < -0.005 ? 'LOSS' : 'BE';
    if (kind === activeType) {
      activeLen += 1;
      activePnl += t.netPnl;
    } else {
      flushStreak();
      activeType = kind;
      activeLen = 1;
      activePnl = t.netPnl;
    }
  }
  flushStreak();

  if (activeType === 'WIN') currentWinStreak = activeLen;
  else if (activeType === 'LOSS') currentLossStreak = activeLen;
  else if (activeType === 'BE') currentBreakevenStreak = activeLen;

  let maxConsecProfitDays = 0;
  let maxConsecLossDays = 0;
  let curPDays = 0;
  let curLDays = 0;
  for (const d of dailySeries) {
    if (d.netPnl > 0.005) {
      curPDays += 1;
      curLDays = 0;
      if (curPDays > maxConsecProfitDays) maxConsecProfitDays = curPDays;
    } else if (d.netPnl < -0.005) {
      curLDays += 1;
      curPDays = 0;
      if (curLDays > maxConsecLossDays) maxConsecLossDays = curLDays;
    } else {
      curPDays = 0;
      curLDays = 0;
    }
  }

  const streaks: StreakStats = {
    currentWinStreak,
    currentLossStreak,
    longestWinStreak,
    longestLossStreak,
    avgWinStreak:
      winStreakLengths.length > 0
        ? Number((winStreakLengths.reduce((a, b) => a + b, 0) / winStreakLengths.length).toFixed(2))
        : 0,
    avgLossStreak:
      lossStreakLengths.length > 0
        ? Number((lossStreakLengths.reduce((a, b) => a + b, 0) / lossStreakLengths.length).toFixed(2))
        : 0,
    totalWinStreaks: winStreakLengths.length,
    totalLossStreaks: lossStreakLengths.length,
    consecutiveProfitableDays: maxConsecProfitDays,
    consecutiveLosingDays: maxConsecLossDays,
    currentBreakevenStreak,
    longestBreakevenStreak,
    streakHistory,
  };

  // Consistency & Risk Rule Violations
  const thresholdPct =
    consistencyOverridePct ??
    account?.consistencyThresholdPct ??
    20;
  const profitableDays = dailySeries.filter((d) => d.netPnl > 0).length;
  const profitableWeeks = weeklySeries.filter((w) => w.netPnl > 0).length;
  const profitableMonths = monthlySeries.filter((m) => m.netPnl > 0).length;
  const dailyConsistencyPct = dailySeries.length > 0 ? (profitableDays / dailySeries.length) * 100 : 0;
  const weeklyConsistencyPct = weeklySeries.length > 0 ? (profitableWeeks / weeklySeries.length) * 100 : 0;
  const monthlyConsistencyPct = monthlySeries.length > 0 ? (profitableMonths / monthlySeries.length) * 100 : 0;

  const bestDayProfitPct =
    netProfit > 0 && bestTradingDay && bestTradingDay.pnl > 0
      ? (bestTradingDay.pnl / netProfit) * 100
      : 0;
  const consistencyRulePassed = netProfit > 0 ? bestDayProfitPct <= thresholdPct : true;
  const profitConsistencyPct =
    netProfit > 0 ? Math.max(0, Math.min(100, 100 - Math.max(0, bestDayProfitPct - thresholdPct))) : 0;

  const maxRiskLimit = account?.defaultRiskPct ?? 1;
  const maxTradesLimit = account?.maxTradesPerDay ?? 5;
  const maxDailyLossLimit = account?.maxDailyLossPct ?? 5;
  const maxOverallDdLimit = account?.maxOverallDrawdownPct ?? 10;

  const violations: RuleViolation[] = [];
  let compliantRiskTrades = 0;
  let totalRiskPctSum = 0;
  let riskTaggedCount = 0;
  let mistakeFreeTrades = 0;
  let structuredTrades = 0;
  const revengeTrades: Trade[] = [];

  for (let i = 0; i < closedTrades.length; i++) {
    const t = closedTrades[i];
    const rPct = t.riskPct ?? (t.riskAmount && startingBalance > 0 ? (t.riskAmount / startingBalance) * 100 : undefined);
    if (rPct !== undefined) {
      riskTaggedCount += 1;
      totalRiskPctSum += rPct;
      if (rPct <= maxRiskLimit + 0.05) {
        compliantRiskTrades += 1;
      } else {
        violations.push({
          id: `risk_${t.id}`,
          date: t.entryDate,
          tradeId: t.id,
          rule: 'Risk Per Trade Exceeded',
          severity: 'BREACH',
          detail: `${t.pair} risked ${rPct.toFixed(2)}% (limit ${maxRiskLimit}%)`,
        });
      }
    }

    const hasMistake =
      Boolean(t.tradingMistakes?.trim()) ||
      Boolean(
        t.psychologyTags?.some((tag) =>
          ['FOMO', 'Revenge Trading', 'Overtrading', 'Moving Stop Loss', 'Ignoring Trading Plan'].includes(tag)
        )
      );
    if (!hasMistake) mistakeFreeTrades += 1;
    if (t.strategy && (t.entryConfirmation || (t.ictTags && t.ictTags.length > 0))) {
      structuredTrades += 1;
    }

    // Revenge trade detection: tagged explicitly OR opened within 15 mins of a prior loss
    if (t.psychologyTags?.includes('Revenge Trading')) {
      revengeTrades.push(t);
      violations.push({
        id: `rev_${t.id}`,
        date: t.entryDate,
        tradeId: t.id,
        rule: 'Revenge Trading Flagged',
        severity: 'WARNING',
        detail: `${t.pair} (${t.entryDate} ${t.entryTime}) tagged as Revenge Trading`,
      });
    } else if (i > 0) {
      const prev = closedTrades[i - 1];
      if (prev.netPnl < 0 && prev.exitDate === t.entryDate) {
        const prevExit = new Date(`${prev.exitDate}T${prev.exitTime || '00:00'}:00`).getTime();
        const curEntry = new Date(`${t.entryDate}T${t.entryTime || '00:00'}:00`).getTime();
        const gapMins = (curEntry - prevExit) / 60000;
        if (gapMins >= 0 && gapMins <= 15) {
          revengeTrades.push(t);
          violations.push({
            id: `rev_gap_${t.id}`,
            date: t.entryDate,
            tradeId: t.id,
            rule: 'Rapid Re-Entry After Loss',
            severity: 'WARNING',
            detail: `${t.pair} opened ${Math.round(gapMins)}m after losing ${prev.pair} trade`,
          });
        }
      }
    }
  }

  const overtradingDays: { date: string; count: number; limit: number }[] = [];
  for (const ds of dailySeries) {
    if (ds.trades > maxTradesLimit) {
      overtradingDays.push({ date: ds.period, count: ds.trades, limit: maxTradesLimit });
      violations.push({
        id: `ot_${ds.period}`,
        date: ds.period,
        rule: 'Daily Trade Cap Exceeded',
        severity: 'WARNING',
        detail: `${ds.trades} trades taken on ${ds.period} (limit ${maxTradesLimit})`,
      });
    }
    if (ds.netPnl < 0 && startingBalance > 0 && (Math.abs(ds.netPnl) / startingBalance) * 100 > maxDailyLossLimit) {
      violations.push({
        id: `mdl_${ds.period}`,
        date: ds.period,
        rule: 'Max Daily Loss Breached',
        severity: 'BREACH',
        detail: `Daily loss ${formatCurrency(Math.abs(ds.netPnl), account?.currency)} exceeded ${maxDailyLossLimit}% limit`,
      });
    }
  }

  if (maxDrawdownPct > maxOverallDdLimit) {
    violations.push({
      id: 'mdd_overall',
      date: todayStr,
      rule: 'Max Overall Drawdown Breached',
      severity: 'BREACH',
      detail: `Peak-to-trough drawdown ${maxDrawdownPct.toFixed(2)}% exceeded ${maxOverallDdLimit}% limit`,
    });
  }

  const riskConsistencyPct = riskTaggedCount > 0 ? (compliantRiskTrades / riskTaggedCount) * 100 : 0;
  const tradingDisciplineScore = closedTrades.length > 0 ? (mistakeFreeTrades / closedTrades.length) * 100 : 0;
  const strategyExecutionScore = closedTrades.length > 0 ? (structuredTrades / closedTrades.length) * 100 : 0;

  const dailyDistribution = dailySeries.map((d) => ({
    date: d.period,
    netPnl: d.netPnl,
    pctOfNetProfit: netProfit > 0 ? Number(((d.netPnl / netProfit) * 100).toFixed(2)) : 0,
  }));

  // Grouped Analytics (Pairs, Strategies, Sessions, ICT, MTF, Psychology)
  const pairNames = Array.from(new Set(closedTrades.map((t) => t.pair)));
  const strategyNames = Array.from(new Set(closedTrades.map((t) => t.strategy || 'Unspecified')));

  const pipsByPair = pairNames.map((p) => buildBucketStats(p, closedTrades.filter((t) => t.pair === p))).sort((a, b) => b.netPips - a.netPips);
  const strategyStats = strategyNames.map((s) => buildBucketStats(s, closedTrades.filter((t) => (t.strategy || 'Unspecified') === s))).sort((a, b) => b.netPnl - a.netPnl);
  const sessionStats = TRADING_SESSIONS.map((ses) => buildBucketStats(ses, closedTrades.filter((t) => t.session === ses)));
  const ictStats = ICT_CONCEPTS.map((tag) => buildBucketStats(tag, closedTrades.filter((t) => t.ictTags?.includes(tag)))).sort((a, b) => b.netPnl - a.netPnl);
  const mtfStats = MTF_TIMEFRAMES.map((tf) => buildBucketStats(tf, closedTrades.filter((t) => t.mtfAnalysis?.includes(tf))));
  const psychologyStats = PSYCHOLOGY_TAGS.map((tag) =>
    buildBucketStats(tag, closedTrades.filter((t) => t.psychologyTags?.includes(tag) || t.emotionalCondition === tag))
  ).sort((a, b) => b.trades - a.trades);

  // Intelligent Trading Insights (strictly data-backed, never fabricated when insufficient data)
  const insights: AccountAnalytics['insights'] = [];
  if (closedTrades.length < 3) {
    insights.push({
      id: 'insufficient_data',
      category: 'Data Threshold',
      text: `Log at least 5 closed trades (${closedTrades.length}/5 recorded) to unlock statistically grounded session, instrument, and behavioral insights.`,
      tone: 'neutral',
    });
  } else {
    const activeSessions = sessionStats.filter((s) => s.trades >= 2).sort((a, b) => b.netPnl - a.netPnl);
    if (activeSessions.length > 0) {
      const topS = activeSessions[0];
      insights.push({
        id: 'best_session',
        category: 'Session Edge',
        text: `Your strongest session is ${topS.name} with ${topS.winRate.toFixed(1)}% win rate and ${formatCurrency(topS.netPnl, account?.currency, true)} net P&L across ${topS.trades} trades.`,
        tone: topS.netPnl >= 0 ? 'positive' : 'negative',
      });
    }

    const activePairs = pipsByPair.filter((p) => p.trades >= 2).sort((a, b) => b.netPnl - a.netPnl);
    if (activePairs.length > 0) {
      const topP = activePairs[0];
      insights.push({
        id: 'top_pair',
        category: 'Instrument Alpha',
        text: `${topP.name} generates your highest net P&L (${formatCurrency(topP.netPnl, account?.currency, true)}, ${topP.netPips >= 0 ? '+' : ''}${topP.netPips.toFixed(1)} pips).`,
        tone: topP.netPnl >= 0 ? 'positive' : 'negative',
      });
    }

    const avgWinVal = winningTrades > 0 ? grossProfit / winningTrades : 0;
    const avgLossVal = losingTrades > 0 ? grossLoss / losingTrades : 0;
    if (losingTrades >= 2 && winningTrades >= 2) {
      if (avgLossVal > avgWinVal) {
        insights.push({
          id: 'avg_loss_gt_win',
          category: 'Payoff Ratio',
          text: `Your average loss (${formatCurrency(avgLossVal, account?.currency)}) exceeds your average win (${formatCurrency(avgWinVal, account?.currency)}). Tighten invalidation or let winners reach target.`,
          tone: 'negative',
        });
      } else {
        insights.push({
          id: 'payoff_healthy',
          category: 'Payoff Ratio',
          text: `Positive asymmetry: average win (${formatCurrency(avgWinVal, account?.currency)}) is ${(avgWinVal / Math.max(1, avgLossVal)).toFixed(2)}x your average loss.`,
          tone: 'positive',
        });
      }
    }

    const activeIct = ictStats.filter((c) => c.trades >= 2).sort((a, b) => b.winRate - a.winRate);
    if (activeIct.length > 0) {
      const topIct = activeIct[0];
      insights.push({
        id: 'top_ict',
        category: 'ICT Confluence',
        text: `Setups tagged with ${topIct.name} achieve a ${topIct.winRate.toFixed(1)}% win rate (${formatCurrency(topIct.netPnl, account?.currency, true)} net) across ${topIct.trades} trades.`,
        tone: topIct.netPnl >= 0 ? 'positive' : 'neutral',
      });
    }

    if (riskTaggedCount >= 3) {
      const lowRisk = closedTrades.filter((t) => (t.riskPct ?? 99) <= 1.0);
      const highRisk = closedTrades.filter((t) => (t.riskPct ?? 0) > 1.0);
      if (lowRisk.length >= 2 && highRisk.length >= 1) {
        const lowPnl = lowRisk.reduce((s, t) => s + t.netPnl, 0);
        const highPnl = highRisk.reduce((s, t) => s + t.netPnl, 0);
        if (lowPnl > highPnl) {
          insights.push({
            id: 'risk_sizing',
            category: 'Position Sizing',
            text: `Trades risking 1.0% or less produced ${formatCurrency(lowPnl, account?.currency, true)} vs ${formatCurrency(highPnl, account?.currency, true)} when risking above 1.0%.`,
            tone: 'positive',
          });
        }
      }
    }

    if (revengeTrades.length > 0) {
      const revPnl = revengeTrades.reduce((s, t) => s + t.netPnl, 0);
      insights.push({
        id: 'revenge_pattern',
        category: 'Behavioral Risk',
        text: `${revengeTrades.length} rapid/revenge trades detected, contributing ${formatCurrency(revPnl, account?.currency, true)} to P&L.`,
        tone: revPnl < 0 ? 'negative' : 'neutral',
      });
    }
  }

  const closedCount = closedTrades.length;
  const winRate = closedCount > 0 ? (winningTrades / closedCount) * 100 : 0;
  const lossRate = closedCount > 0 ? (losingTrades / closedCount) * 100 : 0;
  const averageWin = winningTrades > 0 ? grossProfit / winningTrades : 0;
  const averageLoss = losingTrades > 0 ? grossLoss / losingTrades : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.99 : 0;
  const expectancy = closedCount > 0 ? (winRate / 100) * averageWin - (lossRate / 100) * averageLoss : 0;

  return {
    startingBalance,
    currentBalance,
    currentEquity,
    unrealizedPnl,
    totalProfit: grossProfit,
    totalLoss: grossLoss,
    netProfit,
    grossProfit,
    grossLoss,
    totalDeposits,
    totalWithdrawals,
    tradingFees: tradingCommissions + txBrokerFees,
    swapFees: tradeSwaps + txSwaps,
    brokerFeesAndAdjustments: txAdjustments - txBrokerFees,
    netCashFlow: totalDeposits - totalWithdrawals,
    totalTradingVolume,
    capitalBasis,
    roiPct,
    totalTrades: allTradesForAccount.length,
    openTradesCount: openTrades.length,
    closedTradesCount: closedCount,
    winningTrades,
    losingTrades,
    breakevenTrades,
    winRate,
    lossRate,
    profitFactor,
    averageWin,
    averageLoss,
    averageRR: closedCount > 0 ? rrSum / closedCount : 0,
    expectancy,
    bestTrade,
    worstTrade,
    bestTradingDay,
    worstTradingDay,
    currentDrawdownDollar,
    currentDrawdownPct,
    maxDrawdownDollar,
    maxDrawdownPct,
    dailyDrawdownDollar,
    dailyDrawdownPct,
    peakEquity,
    recoveryTradesAvg:
      recoveryTradesList.length > 0
        ? Number((recoveryTradesList.reduce((a, b) => a + b, 0) / recoveryTradesList.length).toFixed(1))
        : 0,
    longestRecoveryDays,
    curveSeries,
    dailySeries,
    weeklySeries,
    monthlySeries,
    yearlySeries,
    streaks,
    consistency: {
      thresholdPct,
      dailyConsistencyPct,
      weeklyConsistencyPct,
      monthlyConsistencyPct,
      profitConsistencyPct,
      bestDayProfitPct,
      consistencyRulePassed,
      riskConsistencyPct,
      tradingDisciplineScore,
      strategyExecutionScore,
      biggestWinningDay: bestTradingDay,
      biggestLosingDay: worstTradingDay,
      averageDailyRiskPct: riskTaggedCount > 0 ? totalRiskPctSum / riskTaggedCount : 0,
      overtradingDays,
      revengeTrades,
      violations,
      dailyDistribution,
    },
    pips: {
      totalEarned: totalPipsEarned,
      totalLost: totalPipsLost,
      netPips,
      avgPerTrade: closedCount > 0 ? netPips / closedCount : 0,
      avgWinPips: winningTrades > 0 ? winPipsSum / winningTrades : 0,
      avgLossPips: losingTrades > 0 ? lossPipsSum / losingTrades : 0,
      highestWinPips,
      highestLossPips,
      byPair: pipsByPair,
      byStrategy: strategyStats,
      bySession: sessionStats,
    },
    ictStats,
    mtfStats,
    sessionStats,
    strategyStats,
    psychologyStats,
    calendarMap,
    insights,
  };
}
