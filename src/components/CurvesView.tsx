import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThemeMode, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';

interface CurvesViewProps {
  mode: 'pnl' | 'equity-balance' | 'drawdown';
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  theme?: ThemeMode;
}

type CurveId =
  | 'profit_loss_dual'
  | 'cum_profit'
  | 'cum_loss'
  | 'net_profit'
  | 'equity'
  | 'balance'
  | 'drawdown'
  | 'trade_pnl'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'profit_vs_loss';

const CURVE_LIST: { id: CurveId; label: string }[] = [
  { id: 'profit_loss_dual', label: '00. Profit vs Loss Curve' },
  { id: 'net_profit', label: '03. Net Profit Curve' },
  { id: 'cum_profit', label: '01. Cumulative Profit Curve' },
  { id: 'cum_loss', label: '02. Cumulative Loss Curve' },
  { id: 'equity', label: '04. Equity Curve' },
  { id: 'balance', label: '05. Balance Curve' },
  { id: 'drawdown', label: '06. Drawdown Curve' },
  { id: 'trade_pnl', label: '07. Trade-by-Trade P&L' },
  { id: 'daily', label: '08. Daily Profit & Loss' },
  { id: 'weekly', label: '09. Weekly Profit & Loss' },
  { id: 'monthly', label: '10. Monthly Profit & Loss' },
  { id: 'yearly', label: '11. Yearly Performance' },
  { id: 'profit_vs_loss', label: '12. Profit vs Loss Comparison' },
];

export const CurvesView: React.FC<CurvesViewProps> = ({ mode, account, analytics, theme = 'dark' }) => {
  const [selectedCurve, setSelectedCurve] = useState<CurveId>('profit_loss_dual');
  const [ddUnit, setDdUnit] = useState<'pct' | 'dollar'>('pct');
  const ccy = account?.currency || 'USD';
  const isDark = theme === 'dark';

  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#64748B' : '#475569';
  const brushFill = isDark ? '#090B0E' : '#F1F5F9';
  const ttStyle = {
    backgroundColor: isDark ? '#0C0F14' : '#FFFFFF',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#F8FAFC' : '#0F172A',
    borderRadius: 8,
    fontSize: 12,
  };

  const renderCurveChart = (curveId: CurveId, heightClass = 'h-80') => {
    if (curveId === 'profit_loss_dual') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.curveSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v, name) => [formatCurrency(Number(v || 0), ccy), String(name || '')]} />
              <Legend />
              <Area type="monotone" dataKey="cumulativeProfit" name="Total Profit (Faa'iido)" stroke="#10B981" fill="#10B981" fillOpacity={0.18} strokeWidth={2.5} />
              <Area type="monotone" dataKey="cumulativeLoss" name="Total Loss (Qasaaro)" stroke="#EF4444" fill="#EF4444" fillOpacity={0.18} strokeWidth={2.5} />
              <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#0EA5E9" strokeWidth={2} dot={false} />
              <Brush dataKey="label" height={22} stroke="#334155" fill={brushFill} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'cum_profit') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.curveSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => [formatCurrency(Number(v || 0), ccy), 'Cumulative Profit']} />
              <Legend />
              <Area type="monotone" dataKey="cumulativeProfit" name="Cumulative Profit" stroke="#10B981" fill="#10B981" fillOpacity={0.2} strokeWidth={2} />
              <Brush dataKey="label" height={22} stroke="#334155" fill={brushFill} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'cum_loss') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.curveSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => [formatCurrency(-Number(v || 0), ccy), 'Cumulative Loss']} />
              <Legend />
              <Area type="monotone" dataKey="cumulativeLoss" name="Cumulative Loss" stroke="#EF4444" fill="#EF4444" fillOpacity={0.2} strokeWidth={2} />
              <Brush dataKey="label" height={22} stroke="#334155" fill={brushFill} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'net_profit') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.curveSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => [formatCurrency(Number(v || 0), ccy, true), 'Net Profit']} />
              <Legend />
              <Area type="monotone" dataKey="netProfit" name="Net P&L" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.18} strokeWidth={2} />
              <Brush dataKey="label" height={22} stroke="#334155" fill={brushFill} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'equity' || curveId === 'balance') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.curveSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} domain={['auto', 'auto']} />
              <Tooltip contentStyle={ttStyle} formatter={(v, name) => [formatCurrency(Number(v || 0), ccy), String(name || '')]} />
              <Legend />
              <Line type="monotone" dataKey="equity" name="Equity" stroke="#10B981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="peakEquity" name="High-Water Peak" stroke="#64748B" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="balance" name="Balance" stroke="#0EA5E9" strokeWidth={1.5} dot={false} />
              <Brush dataKey="label" height={22} stroke="#334155" fill={brushFill} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'drawdown') {
      const key = ddUnit === 'pct' ? 'drawdownPct' : 'drawdownDollar';
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.curveSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} reversed />
              <Tooltip
                contentStyle={ttStyle}
                formatter={(v) => [ddUnit === 'pct' ? `-${Number(v || 0).toFixed(2)}%` : formatCurrency(-Number(v || 0), ccy), 'Drawdown']}
              />
              <Legend />
              <Area type="monotone" dataKey={key} name={ddUnit === 'pct' ? 'Drawdown %' : `Drawdown (${ccy})`} stroke="#EF4444" fill="#EF4444" fillOpacity={0.25} strokeWidth={2} />
              <Brush dataKey="label" height={22} stroke="#334155" fill={brushFill} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'trade_pnl') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.curveSeries.slice(1)}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => [formatCurrency(Number(v || 0), ccy, true), 'Trade P&L']} />
              <Bar dataKey="tradePnl" name="Trade P&L">
                {analytics.curveSeries.slice(1).map((pt, i) => (
                  <Cell key={i} fill={pt.tradePnl >= 0 ? '#10B981' : '#EF4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (curveId === 'profit_vs_loss') {
      const compData = [
        { metric: 'Gross Profit vs Loss', profit: Number(analytics.grossProfit.toFixed(2)), loss: Number(analytics.grossLoss.toFixed(2)) },
        { metric: 'Avg Win vs Avg Loss', profit: Number(analytics.averageWin.toFixed(2)), loss: Number(analytics.averageLoss.toFixed(2)) },
      ];
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={compData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="metric" tick={{ fill: tickColor, fontSize: 12 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => formatCurrency(Number(v || 0), ccy)} />
              <Legend />
              <Bar dataKey="profit" name="Profit" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="loss" name="Loss" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    const periodData =
      curveId === 'daily'
        ? analytics.dailySeries
        : curveId === 'weekly'
        ? analytics.weeklySeries
        : curveId === 'monthly'
        ? analytics.monthlySeries
        : analytics.yearlySeries;

    return (
      <div className={`${heightClass} w-full`}>
        {periodData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500">
            No closed trade periods in range.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={periodData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="period" tick={{ fill: tickColor, fontSize: 11 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => [formatCurrency(Number(v || 0), ccy, true), 'Net P&L']} />
              <Legend />
              <Bar dataKey="netPnl" name="Net P&L" radius={[4, 4, 0, 0]}>
                {periodData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.netPnl >= 0 ? '#10B981' : '#EF4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    );
  };

  const cardCls = 'bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5';

  if (mode === 'equity-balance') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Starting Capital</p>
            <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{formatCurrency(analytics.startingBalance, ccy)}</p>
          </div>
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Current Balance (Realized + Cash Flows)</p>
            <p className="text-xl font-mono font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">{formatCurrency(analytics.currentBalance, ccy)}</p>
          </div>
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Current Equity (Incl. Open P&L)</p>
            <p className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{formatCurrency(analytics.currentEquity, ccy)}</p>
          </div>
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">All-Time Equity Peak</p>
            <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{formatCurrency(analytics.peakEquity, ccy)}</p>
          </div>
        </div>

        <div className={`${cardCls} space-y-4`}>
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Equity, Balance & High-Water Mark Curve</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Tracks equity peaks, declines, recoveries, deposits, withdrawals, and trading fees chronologically</p>
          </div>
          {renderCurveChart('equity', 'h-96')}
        </div>
      </div>
    );
  }

  if (mode === 'drawdown') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Current Drawdown</p>
            <p className="text-xl font-mono font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">
              -{analytics.currentDrawdownPct.toFixed(2)}% ({formatCurrency(analytics.currentDrawdownDollar, ccy)})
            </p>
          </div>
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Maximum Peak-to-Trough Drawdown</p>
            <p className="text-xl font-mono font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">
              -{analytics.maxDrawdownPct.toFixed(2)}% ({formatCurrency(analytics.maxDrawdownDollar, ccy)})
            </p>
          </div>
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Daily Drawdown (Today)</p>
            <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              -{analytics.dailyDrawdownPct.toFixed(2)}% ({formatCurrency(analytics.dailyDrawdownDollar, ccy)})
            </p>
          </div>
          <div className={cardCls}>
            <p className="text-xs text-slate-500 dark:text-slate-400">Recovery Speed</p>
            <p className="text-xl font-mono font-bold text-slate-800 dark:text-slate-200 mt-1 tabular-nums">
              {analytics.recoveryTradesAvg} trades avg · {analytics.longestRecoveryDays}d max
            </p>
          </div>
        </div>

        <div className={`${cardCls} space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Historical Drawdown Curve</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Calculated chronologically from historical equity peaks (High-Water Mark)</p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setDdUnit('pct')}
                className={`px-3 py-1 text-xs font-mono rounded ${ddUnit === 'pct' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold' : 'text-slate-500 dark:text-slate-400'}`}
              >
                Percentage (%)
              </button>
              <button
                type="button"
                onClick={() => setDdUnit('dollar')}
                className={`px-3 py-1 text-xs font-mono rounded ${ddUnit === 'dollar' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold' : 'text-slate-500 dark:text-slate-400'}`}
              >
                Currency ({ccy})
              </button>
            </div>
          </div>
          {renderCurveChart('drawdown', 'h-96')}
        </div>
      </div>
    );
  }

  // Full 12+ P&L Curves View
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4">
        <div className="flex flex-wrap gap-1.5">
          {CURVE_LIST.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCurve(c.id)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
                selectedCurve === c.id
                  ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-950 font-semibold'
                  : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`${cardCls} space-y-4`}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">
            {CURVE_LIST.find((c) => c.id === selectedCurve)?.label}
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Interactive Zoom Brush Enabled</span>
        </div>
        {renderCurveChart(selectedCurve, 'h-96')}
      </div>

      {/* Multi-Curve Quick Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardCls} space-y-3`}>
          <h4 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Cumulative Profit vs Cumulative Loss</h4>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.curveSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={ttStyle} formatter={(v) => formatCurrency(Number(v || 0), ccy)} />
                <Legend />
                <Line type="monotone" dataKey="cumulativeProfit" name="Cum. Profit" stroke="#10B981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="cumulativeLoss" name="Cum. Loss" stroke="#EF4444" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardCls} space-y-3`}>
          <h4 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Profit vs Loss Comparison</h4>
          {renderCurveChart('profit_vs_loss', 'h-64')}
        </div>
      </div>
    </div>
  );
};
