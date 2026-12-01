import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Plus, Upload } from 'lucide-react';
import { NavPageId, ThemeMode, Trade, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';

interface OverviewViewProps {
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  trades: Trade[];
  onNavigate: (page: NavPageId) => void;
  onSelectTrade: (trade: Trade) => void;
  theme?: ThemeMode;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  account,
  analytics,
  trades,
  onNavigate,
  onSelectTrade,
  theme = 'dark',
}) => {
  const [chartTab, setChartTab] = useState<'equity' | 'profit-loss'>('equity');
  const ccy = account?.currency || 'USD';
  const isDark = theme === 'dark';

  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#64748B' : '#475569';
  const ttStyle = {
    backgroundColor: isDark ? '#0C0F14' : '#FFFFFF',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#F8FAFC' : '#0F172A',
    borderRadius: 8,
    fontSize: 12,
  };

  const financialRows = [
    { label: 'Starting Balance', value: formatCurrency(analytics.startingBalance, ccy) },
    { label: 'Current Balance', value: formatCurrency(analytics.currentBalance, ccy), emphasize: true },
    { label: 'Current Equity', value: formatCurrency(analytics.currentEquity, ccy), emphasize: true },
    { label: 'Net Trading Profit', value: formatCurrency(analytics.netProfit, ccy, true), tone: analytics.netProfit >= 0 ? 'pos' : 'neg' },
    { label: 'Gross Profit', value: formatCurrency(analytics.grossProfit, ccy), tone: 'pos' },
    { label: 'Gross Loss', value: formatCurrency(-analytics.grossLoss, ccy), tone: 'neg' },
    { label: 'Total Profit', value: formatCurrency(analytics.totalProfit, ccy), tone: 'pos' },
    { label: 'Total Loss', value: formatCurrency(-analytics.totalLoss, ccy), tone: 'neg' },
    { label: 'Total Deposits', value: formatCurrency(analytics.totalDeposits, ccy) },
    { label: 'Total Withdrawals', value: formatCurrency(analytics.totalWithdrawals, ccy) },
    { label: 'Trading Fees (Comm.)', value: formatCurrency(analytics.tradingFees, ccy) },
    { label: 'Swap Fees', value: formatCurrency(analytics.swapFees, ccy, true) },
    { label: 'Total Volume (Lots)', value: `${analytics.totalTradingVolume.toFixed(2)} lots` },
    {
      label: 'ROI Percentage',
      value: `${analytics.roiPct >= 0 ? '+' : ''}${analytics.roiPct.toFixed(2)}%`,
      tone: analytics.roiPct >= 0 ? 'pos' : 'neg',
      hint: `Basis: ${formatCurrency(analytics.capitalBasis, ccy)}`,
    },
  ];

  const statsRows = [
    { label: 'Total Trades', value: String(analytics.totalTrades) },
    { label: 'Winning Trades', value: String(analytics.winningTrades), tone: 'pos' },
    { label: 'Losing Trades', value: String(analytics.losingTrades), tone: 'neg' },
    { label: 'Break-even Trades', value: String(analytics.breakevenTrades) },
    { label: 'Win Rate', value: `${analytics.winRate.toFixed(1)}%` },
    { label: 'Loss Rate', value: `${analytics.lossRate.toFixed(1)}%` },
    { label: 'Profit Factor', value: analytics.profitFactor >= 99 ? '99.9+' : analytics.profitFactor.toFixed(2) },
    { label: 'Average Win', value: formatCurrency(analytics.averageWin, ccy), tone: 'pos' },
    { label: 'Average Loss', value: formatCurrency(-analytics.averageLoss, ccy), tone: 'neg' },
    { label: 'Average R:R', value: `${analytics.averageRR >= 0 ? '+' : ''}${analytics.averageRR.toFixed(2)}R` },
    { label: 'Trade Expectancy', value: formatCurrency(analytics.expectancy, ccy, true), tone: analytics.expectancy >= 0 ? 'pos' : 'neg' },
    {
      label: 'Best Trade',
      value: analytics.bestTrade ? `${analytics.bestTrade.pair} (${formatCurrency(analytics.bestTrade.netPnl, ccy, true)})` : '—',
      tone: analytics.bestTrade && analytics.bestTrade.netPnl > 0 ? 'pos' : undefined,
    },
    {
      label: 'Worst Trade',
      value: analytics.worstTrade ? `${analytics.worstTrade.pair} (${formatCurrency(analytics.worstTrade.netPnl, ccy, true)})` : '—',
      tone: analytics.worstTrade && analytics.worstTrade.netPnl < 0 ? 'neg' : undefined,
    },
    {
      label: 'Best Trading Day',
      value: analytics.bestTradingDay ? `${analytics.bestTradingDay.date} (${formatCurrency(analytics.bestTradingDay.pnl, ccy, true)})` : '—',
      tone: analytics.bestTradingDay && analytics.bestTradingDay.pnl > 0 ? 'pos' : undefined,
    },
    {
      label: 'Worst Trading Day',
      value: analytics.worstTradingDay ? `${analytics.worstTradingDay.date} (${formatCurrency(analytics.worstTradingDay.pnl, ccy, true)})` : '—',
      tone: analytics.worstTradingDay && analytics.worstTradingDay.pnl < 0 ? 'neg' : undefined,
    },
  ];

  const cardCls = 'bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl';

  return (
    <div className="space-y-6">
      {/* Top Hero KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${cardCls} p-5 space-y-2`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Trading Profit</p>
          <div className="flex items-baseline justify-between gap-2">
            <p className={`text-2xl font-mono font-bold tabular-nums ${analytics.netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatCurrency(analytics.netProfit, ccy, true)}
            </p>
            <span className={`text-xs font-mono flex items-center gap-0.5 ${analytics.roiPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {analytics.roiPct >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {analytics.roiPct >= 0 ? '+' : ''}{analytics.roiPct.toFixed(2)}% ROI
            </span>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Equity {formatCurrency(analytics.currentEquity, ccy)} · Balance {formatCurrency(analytics.currentBalance, ccy)}
          </p>
        </div>

        <div className={`${cardCls} p-5 space-y-2`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Win Rate & Expectancy</p>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              {analytics.winRate.toFixed(1)}%
            </p>
            <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
              {analytics.winningTrades}W / {analytics.losingTrades}L / {analytics.breakevenTrades}BE
            </span>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Expectancy {formatCurrency(analytics.expectancy, ccy, true)} / trade
          </p>
        </div>

        <div className={`${cardCls} p-5 space-y-2`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Profit Factor & Avg R:R</p>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              {analytics.profitFactor >= 99 ? '99.9+' : analytics.profitFactor.toFixed(2)}
            </p>
            <span className="text-xs font-mono text-sky-600 dark:text-sky-400 tabular-nums">
              {analytics.averageRR >= 0 ? '+' : ''}{analytics.averageRR.toFixed(2)}R Avg
            </span>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Net Pips {analytics.pips.netPips >= 0 ? '+' : ''}{analytics.pips.netPips.toFixed(1)}
          </p>
        </div>

        <div className={`${cardCls} p-5 space-y-2`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Maximum Equity Drawdown</p>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-mono font-bold text-red-600 dark:text-red-400 tabular-nums">
              -{analytics.maxDrawdownPct.toFixed(2)}%
            </p>
            <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
              {formatCurrency(analytics.maxDrawdownDollar, ccy)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Current DD -{analytics.currentDrawdownPct.toFixed(2)}% · Limit {account?.maxOverallDrawdownPct ?? 10}%
          </p>
        </div>
      </div>

      {/* Empty State Banner if 0 Trades */}
      {trades.length === 0 && (
        <div className={`${cardCls} p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}>
          <div className="space-y-1.5">
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Your {account?.name || 'Trading'} ledger is clean and ready
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              No trades have been recorded yet. Log your first execution manually by pips or import historical trades from MetaTrader 5 / broker CSV files.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="px-4 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={() => onNavigate('add-trade')}
              className="px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Trade
            </button>
          </div>
        </div>
      )}

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-7 ${cardCls} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                {chartTab === 'equity' ? 'Account Equity Progression' : 'Cumulative Profit vs Loss Curve'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {chartTab === 'equity'
                  ? 'Realized balance progression across closed executions'
                  : 'Tracks Gross Profit, Gross Loss, and Net Profit curves side-by-side'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg">
                <button
                  type="button"
                  onClick={() => setChartTab('equity')}
                  className={`px-2.5 py-1 text-xs rounded ${chartTab === 'equity' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  Equity
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('profit-loss')}
                  className={`px-2.5 py-1 text-xs rounded ${chartTab === 'profit-loss' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  Profit vs Loss
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(chartTab === 'equity' ? 'equity-balance' : 'pnl')}
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium whitespace-nowrap"
              >
                Full View
              </button>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartTab === 'equity' ? (
                <AreaChart data={analytics.curveSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => `${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                  />
                  <Tooltip
                    contentStyle={ttStyle}
                    formatter={(value) => [formatCurrency(Number(value || 0), ccy), 'Equity']}
                  />
                  <Area type="monotone" dataKey="equity" stroke="#10B981" strokeWidth={2} fill="url(#eqGrad)" />
                </AreaChart>
              ) : (
                <AreaChart data={analytics.curveSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={ttStyle}
                    formatter={(value, name) => [formatCurrency(Number(value || 0), ccy), String(name || '')]}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="cumulativeProfit" name="Total Profit" stroke="#10B981" fill="#10B981" fillOpacity={0.18} strokeWidth={2} />
                  <Area type="monotone" dataKey="cumulativeLoss" name="Total Loss" stroke="#EF4444" fill="#EF4444" fillOpacity={0.18} strokeWidth={2} />
                  <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#0EA5E9" strokeWidth={2} dot={false} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`lg:col-span-5 ${cardCls} p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Daily Net Profit & Loss</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Net realized outcome per trading day</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pnl')}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium whitespace-nowrap"
            >
              All 12 P&L Curves
            </button>
          </div>
          <div className="h-64 w-full">
            {analytics.dailySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Daily P&L bars appear once closed trades are recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="period" tick={{ fill: tickColor, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={ttStyle}
                    formatter={(value) => [formatCurrency(Number(value || 0), ccy, true), 'Daily P&L']}
                  />
                  <Bar dataKey="netPnl" radius={[4, 4, 0, 0]}>
                    {analytics.dailySeries.map((entry, idx) => (
                      <Cell key={idx} fill={entry.netPnl >= 0 ? '#10B981' : '#EF4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Intelligent Trading Insights */}
      <div className={`${cardCls} p-5 space-y-3`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Intelligent Performance Insights</h3>
          <span className="text-[11px] text-slate-500 font-mono">Derived strictly from account history</span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {analytics.insights.map((ins) => (
            <div key={ins.id} className="p-3.5 bg-slate-50 dark:bg-[#0C0F14] border border-slate-200 dark:border-white/[0.06] rounded-lg space-y-1">
              <p
                className={`text-[11px] font-semibold ${
                  ins.tone === 'positive'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : ins.tone === 'negative'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-sky-600 dark:text-sky-400'
                }`}
              >
                {ins.category}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{ins.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Financial Overview & Trading Statistics Ledgers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Financial Overview</h3>
            <span className="text-xs text-slate-500 font-mono">{ccy}</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.05]">
            {financialRows.map((row) => (
              <div key={row.label} className="px-5 py-2.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                  {row.hint && <span className="ml-2 text-[11px] text-slate-500">({row.hint})</span>}
                </div>
                <span
                  className={`font-mono tabular-nums ${
                    row.tone === 'pos'
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : row.tone === 'neg'
                      ? 'text-red-600 dark:text-red-400 font-semibold'
                      : row.emphasize
                      ? 'text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Trading Statistics</h3>
            <span className="text-xs text-slate-500 font-mono">{analytics.closedTradesCount} Closed</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.05]">
            {statsRows.map((row) => (
              <div key={row.label} className="px-5 py-2.5 flex items-center justify-between gap-4 text-xs">
                <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    row.tone === 'pos'
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : row.tone === 'neg'
                      ? 'text-red-600 dark:text-red-400 font-semibold'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Trades Table */}
      <div className={`${cardCls} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Recent Executions</h3>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium"
          >
            View All History
          </button>
        </div>
        {trades.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">No trades recorded in this filter range.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Pair</th>
                  <th className="py-3 px-4 font-medium">Side</th>
                  <th className="py-3 px-4 font-medium">Session</th>
                  <th className="py-3 px-4 font-medium">Strategy</th>
                  <th className="py-3 px-4 font-medium text-right">Lots</th>
                  <th className="py-3 px-4 font-medium text-right">Pips</th>
                  <th className="py-3 px-4 font-medium text-right">R:R</th>
                  <th className="py-3 px-4 font-medium text-right">Net P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05] text-xs">
                {trades.slice(0, 8).map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onSelectTrade(t)}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">{t.exitDate || t.entryDate}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">{t.pair}</td>
                    <td className={`py-2.5 px-4 font-mono font-semibold ${t.direction === 'BUY' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {t.direction}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{t.session}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 truncate max-w-[160px]">{t.strategy || '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-700 dark:text-slate-200 tabular-nums">{t.lotSize.toFixed(2)}</td>
                    <td className={`py-2.5 px-4 font-mono text-right tabular-nums ${t.netPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {t.netPips >= 0 ? '+' : ''}{t.netPips.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-700 dark:text-slate-200 tabular-nums">
                      {t.rMultiple >= 0 ? '+' : ''}{t.rMultiple.toFixed(2)}R
                    </td>
                    <td className={`py-2.5 px-4 font-mono text-right font-semibold tabular-nums ${t.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(t.netPnl, ccy, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
