import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThemeMode, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';

interface StrategiesPsychologyViewProps {
  mode: 'strategies' | 'psychology';
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  theme?: ThemeMode;
}

export const StrategiesPsychologyView: React.FC<StrategiesPsychologyViewProps> = ({
  mode,
  account,
  analytics,
  theme = 'dark',
}) => {
  const ccy = account?.currency || 'USD';
  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const ttStyle = {
    backgroundColor: isDark ? '#0C0F14' : '#FFFFFF',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#F1F5F9' : '#0F172A',
    fontSize: 12,
  };

  if (mode === 'strategies') {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Strategy Profitability Ranking</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Automatically ranked by net realized performance across your closed trades</p>
          </div>

          <div className="h-64 w-full">
            {analytics.strategyStats.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Record trades with Strategy tags to compare strategy expectancy and drawdown.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.strategyStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
                  <Tooltip contentStyle={ttStyle} formatter={(v) => formatCurrency(Number(v || 0), ccy, true)} />
                  <Bar dataKey="netPnl" name="Net P&L" radius={[4, 4, 0, 0]}>
                    {analytics.strategyStats.map((s, idx) => (
                      <Cell key={idx} fill={s.netPnl >= 0 ? '#10B981' : '#EF4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Strategy Name</th>
                  <th className="py-3 px-4 text-right">Trades</th>
                  <th className="py-3 px-4 text-right">Win Rate</th>
                  <th className="py-3 px-4 text-right">Net Profit</th>
                  <th className="py-3 px-4 text-right">Gross Loss</th>
                  <th className="py-3 px-4 text-right">Avg R:R</th>
                  <th className="py-3 px-4 text-right">Avg Pips</th>
                  <th className="py-3 px-4 text-right">Expectancy</th>
                  <th className="py-3 px-4 text-right">Profit Factor</th>
                  <th className="py-3 px-4 text-right">Max DD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {analytics.strategyStats.map((s, i) => (
                  <tr key={s.name} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">#{i + 1}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-600 dark:text-slate-300">{s.trades}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-800 dark:text-slate-200">{s.winRate.toFixed(1)}%</td>
                    <td className={`py-2.5 px-4 font-mono text-right font-semibold ${s.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(s.netPnl, ccy, true)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-red-600 dark:text-red-400">{formatCurrency(-s.grossLoss, ccy)}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-800 dark:text-slate-200">{s.avgRR.toFixed(2)}R</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-800 dark:text-slate-200">{s.avgPips.toFixed(1)}</td>
                    <td className={`py-2.5 px-4 font-mono text-right ${s.expectancy >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(s.expectancy, ccy, true)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-800 dark:text-slate-200">
                      {s.profitFactor >= 99 ? '99.9+' : s.profitFactor.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-red-600 dark:text-red-400">{formatCurrency(s.maxDrawdown, ccy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Psychology & Discipline Mode
  const activePsych = analytics.psychologyStats.filter((p) => p.trades > 0);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Trading Discipline Score</p>
          <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {analytics.consistency.tradingDisciplineScore.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Share of trades executed without recorded mistakes or rule breaks</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Strategy Plan Adherence</p>
          <p className="text-2xl font-mono font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {analytics.consistency.strategyExecutionScore.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Trades with documented strategy & entry confirmation</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Revenge / Rapid Re-Entry Flags</p>
          <p className="text-2xl font-mono font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">
            {analytics.consistency.revengeTrades.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Trades tagged Revenge Trading or opened &le;15m after a loss</p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
        <div>
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Emotional & Behavioral Impact Matrix</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Correlates psychological state and execution mistakes against realized P&L</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3">Emotion / Behavior Tag</th>
                <th className="py-2.5 px-3 text-right">Occurrences</th>
                <th className="py-2.5 px-3 text-right">Win Rate</th>
                <th className="py-2.5 px-3 text-right">Avg R:R</th>
                <th className="py-2.5 px-3 text-right">Net Pips</th>
                <th className="py-2.5 px-3 text-right">Net P&L Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {(activePsych.length > 0 ? activePsych : analytics.psychologyStats).map((p) => (
                <tr key={p.name} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{p.name}</td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-600 dark:text-slate-300">{p.trades}</td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-800 dark:text-slate-200">{p.winRate.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-800 dark:text-slate-200">{p.avgRR.toFixed(2)}R</td>
                  <td className={`py-2.5 px-3 font-mono text-right ${p.netPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {p.netPips >= 0 ? '+' : ''}{p.netPips.toFixed(1)}
                  </td>
                  <td className={`py-2.5 px-3 font-mono text-right font-semibold ${p.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatCurrency(p.netPnl, ccy, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
