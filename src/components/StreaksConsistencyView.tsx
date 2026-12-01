import React, { useState } from 'react';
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
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ThemeMode, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';

interface StreaksConsistencyViewProps {
  mode: 'streaks' | 'consistency';
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  consistencyRulePct: number;
  onConsistencyRuleChange: (pct: number) => void;
  theme?: ThemeMode;
}

export const StreaksConsistencyView: React.FC<StreaksConsistencyViewProps> = ({
  mode,
  account,
  analytics,
  consistencyRulePct,
  onConsistencyRuleChange,
  theme = 'dark',
}) => {
  const [customRuleInput, setCustomRuleInput] = useState(String(consistencyRulePct));
  const ccy = account?.currency || 'USD';
  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#64748B' : '#475569';
  const ttStyle = {
    backgroundColor: isDark ? '#0C0F14' : '#FFFFFF',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#F1F5F9' : '#0F172A',
    fontSize: 12,
  };

  if (mode === 'streaks') {
    const s = analytics.streaks;
    const cards = [
      { label: 'Current Winning Streak', value: String(s.currentWinStreak), tone: 'pos' },
      { label: 'Current Losing Streak', value: String(s.currentLossStreak), tone: 'neg' },
      { label: 'Longest Winning Streak', value: String(s.longestWinStreak), tone: 'pos' },
      { label: 'Longest Losing Streak', value: String(s.longestLossStreak), tone: 'neg' },
      { label: 'Average Winning Streak', value: s.avgWinStreak.toFixed(2) },
      { label: 'Average Losing Streak', value: s.avgLossStreak.toFixed(2) },
      { label: 'Total Winning Streaks', value: String(s.totalWinStreaks) },
      { label: 'Total Losing Streaks', value: String(s.totalLossStreaks) },
      { label: 'Consecutive Profitable Days', value: `${s.consecutiveProfitableDays} days`, tone: 'pos' },
      { label: 'Consecutive Losing Days', value: `${s.consecutiveLosingDays} days`, tone: 'neg' },
      { label: 'Current Break-even Streak', value: String(s.currentBreakevenStreak) },
      { label: 'Longest Break-even Streak', value: String(s.longestBreakevenStreak) },
    ];

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <div key={c.label} className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-1 shadow-xs">
              <p className="text-xs text-slate-500 dark:text-slate-400">{c.label}</p>
              <p
                className={`text-xl font-mono font-bold tabular-nums ${
                  c.tone === 'pos'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : c.tone === 'neg'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {c.value}
              </p>
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Chronological Streak Sequence</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Length and net P&L of consecutive winning, losing, and break-even runs</p>
          </div>
          <div className="h-72 w-full">
            {s.streakHistory.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Record closed trades to generate chronological streak runs.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.streakHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="index" tick={{ fill: tickColor, fontSize: 11 }} tickFormatter={(v) => `Run #${v}`} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={ttStyle}
                    formatter={(value, _name, props) => [
                      `${Number(value || 0)} trades (${formatCurrency(Number(props?.payload?.pnl || 0), ccy, true)})`,
                      String(props?.payload?.type || ''),
                    ]}
                  />
                  <Bar dataKey="length" radius={[4, 4, 0, 0]}>
                    {s.streakHistory.map((item, idx) => (
                      <Cell
                        key={idx}
                        fill={item.type === 'WIN' ? '#10B981' : item.type === 'LOSS' ? '#EF4444' : '#64748B'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Consistency Mode
  const c = analytics.consistency;
  const presets = [10, 15, 20, 25, 30];

  return (
    <div className="space-y-6">
      {/* Rule Configurator */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Configurable Consistency Rule</h3>
            {c.consistencyRulePassed ? (
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> COMPLIANT ({c.bestDayProfitPct.toFixed(1)}% &le; {consistencyRulePct}%)
              </span>
            ) : (
              <span className="text-xs font-mono text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> EXCEEDED ({c.bestDayProfitPct.toFixed(1)}% &gt; {consistencyRulePct}%)
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Formula: (Biggest Winning Day Profit / Total Net Profit) × 100. Must stay at or below your selected threshold.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {presets.map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => { onConsistencyRuleChange(pct); setCustomRuleInput(String(pct)); }}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border ${
                consistencyRulePct === pct
                  ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-950 font-semibold'
                  : 'bg-slate-50 dark:bg-[#090B0E] border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {pct}%
            </button>
          ))}
          <div className="flex items-center gap-1">
            <input
              type="number"
              min="1"
              max="100"
              value={customRuleInput}
              onChange={(e) => setCustomRuleInput(e.target.value)}
              className="w-16 px-2 py-1.5 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={() => onConsistencyRuleChange(Math.min(100, Math.max(1, Number(customRuleInput) || 20)))}
              className="px-2.5 py-1.5 bg-slate-100 dark:bg-[#171B23] border border-slate-300 dark:border-white/10 rounded-lg text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/5"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* Consistency Scorecards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily Consistency (% Green Days)</p>
          <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{c.dailyConsistencyPct.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weekly Consistency</p>
          <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{c.weeklyConsistencyPct.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Consistency</p>
          <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{c.monthlyConsistencyPct.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Profit Consistency Score</p>
          <p className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{c.profitConsistencyPct.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Risk Consistency (Within Cap)</p>
          <p className="text-xl font-mono font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">{c.riskConsistencyPct.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Trading Discipline Score</p>
          <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{c.tradingDisciplineScore.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Strategy Execution Score</p>
          <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{c.strategyExecutionScore.toFixed(1)}%</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Risk Per Trade</p>
          <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{c.averageDailyRiskPct.toFixed(2)}%</p>
        </div>
      </div>

      {/* Distribution Chart & Behavioral Detections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Daily Profit Distribution (% of Total Net Profit)</h3>
          <div className="h-64 w-full">
            {c.dailyDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">No daily distribution data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={c.dailyDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    contentStyle={ttStyle}
                    formatter={(v) => [`${Number(v || 0).toFixed(2)}%`, 'Share of Net Profit']}
                  />
                  <Bar dataKey="pctOfNetProfit" radius={[4, 4, 0, 0]}>
                    {c.dailyDistribution.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.pctOfNetProfit > consistencyRulePct
                            ? '#F59E0B'
                            : entry.pctOfNetProfit >= 0
                            ? '#10B981'
                            : '#EF4444'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Overtrading, Revenge & Risk Violations</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
              <p className="text-slate-500 dark:text-slate-400">Biggest Winning Day</p>
              <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                {c.biggestWinningDay ? `${c.biggestWinningDay.date} · ${formatCurrency(c.biggestWinningDay.pnl, ccy, true)}` : '—'}
              </p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
              <p className="text-slate-500 dark:text-slate-400">Biggest Losing Day</p>
              <p className="font-mono font-semibold text-red-600 dark:text-red-400 mt-1">
                {c.biggestLosingDay ? `${c.biggestLosingDay.date} · ${formatCurrency(c.biggestLosingDay.pnl, ccy, true)}` : '—'}
              </p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
              <p className="text-slate-500 dark:text-slate-400">Overtrading Days</p>
              <p className="font-mono font-semibold text-slate-900 dark:text-white mt-1">{c.overtradingDays.length}</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
              <p className="text-slate-500 dark:text-slate-400">Revenge Trades Flagged</p>
              <p className="font-mono font-semibold text-slate-900 dark:text-white mt-1">{c.revengeTrades.length}</p>
            </div>
          </div>

          <div className="space-y-2 max-h-44 overflow-y-auto">
            {c.violations.length === 0 ? (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">Zero risk or discipline rule violations detected.</p>
            ) : (
              c.violations.map((v) => (
                <div key={v.id} className="p-2.5 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.06] rounded-lg text-xs flex items-start justify-between gap-2">
                  <div>
                    <p className={`font-semibold ${v.severity === 'BREACH' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>{v.rule}</p>
                    <p className="text-slate-500 dark:text-slate-400">{v.detail}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">{v.date}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
