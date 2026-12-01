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
import {
  DEFAULT_INSTRUMENT_SPECS,
  InstrumentSpec,
  ThemeMode,
  TIMEZONE_OPTIONS,
  TradingAccount,
} from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';
import { updateAccount } from '../lib/firestoreService.ts';

interface PipsIctSessionsViewProps {
  mode: 'pips' | 'ict' | 'sessions';
  uid: string;
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  theme?: ThemeMode;
}

export const PipsIctSessionsView: React.FC<PipsIctSessionsViewProps> = ({
  mode,
  uid,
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

  const [editingSymbol, setEditingSymbol] = useState('XAUUSD');
  const currentSpecs = account?.instrumentSpecs || DEFAULT_INSTRUMENT_SPECS;
  const activeSpec: InstrumentSpec = currentSpecs[editingSymbol] || {
    symbol: editingSymbol,
    pipSize: 0.0001,
    tickSize: 0.00001,
    contractSize: 100000,
    pipValuePerLotUSD: 10,
  };

  const [pipSize, setPipSize] = useState(String(activeSpec.pipSize));
  const [tickSize, setTickSize] = useState(String(activeSpec.tickSize));
  const [contractSize, setContractSize] = useState(String(activeSpec.contractSize));
  const [pipValue, setPipValue] = useState(String(activeSpec.pipValuePerLotUSD));
  const [savingSpec, setSavingSpec] = useState(false);

  const handleSelectSymbol = (sym: string) => {
    setEditingSymbol(sym);
    const s = currentSpecs[sym] || DEFAULT_INSTRUMENT_SPECS[sym] || activeSpec;
    setPipSize(String(s.pipSize));
    setTickSize(String(s.tickSize));
    setContractSize(String(s.contractSize));
    setPipValue(String(s.pipValuePerLotUSD));
  };

  const handleSaveSpec = async () => {
    if (!account) return;
    setSavingSpec(true);
    try {
      const updated: Record<string, InstrumentSpec> = {
        ...currentSpecs,
        [editingSymbol]: {
          symbol: editingSymbol,
          pipSize: Number(pipSize) || 0.0001,
          tickSize: Number(tickSize) || 0.00001,
          contractSize: Number(contractSize) || 100000,
          pipValuePerLotUSD: Number(pipValue) || 10,
        },
      };
      await updateAccount(uid, account.id, { ...account, instrumentSpecs: updated });
    } finally {
      setSavingSpec(false);
    }
  };

  if (mode === 'pips') {
    const p = analytics.pips;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
            <p className="text-xs text-slate-500 dark:text-slate-400">Net Pips</p>
            <p className={`text-xl font-mono font-bold mt-1 tabular-nums ${p.netPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {p.netPips >= 0 ? '+' : ''}{p.netPips.toFixed(1)}
            </p>
          </div>
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Pips Earned / Lost</p>
            <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">+{p.totalEarned.toFixed(1)}</span> / <span className="text-red-600 dark:text-red-400">-{p.totalLost.toFixed(1)}</span>
            </p>
          </div>
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
            <p className="text-xs text-slate-500 dark:text-slate-400">Avg Pips Per Trade</p>
            <p className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{p.avgPerTrade.toFixed(1)}</p>
          </div>
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
            <p className="text-xs text-slate-500 dark:text-slate-400">Best / Worst Pips Trade</p>
            <p className="text-sm font-mono font-semibold mt-1 tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">+{p.highestWinPips.toFixed(1)}</span> / <span className="text-red-600 dark:text-red-400">-{p.highestLossPips.toFixed(1)}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Net Pips by Trading Pair</h3>
            <div className="h-64 w-full">
              {p.byPair.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">No pair pip data yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={p.byPair}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} />
                    <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
                    <Tooltip contentStyle={ttStyle} />
                    <Bar dataKey="netPips" name="Net Pips" radius={[4, 4, 0, 0]}>
                      {p.byPair.map((entry, idx) => (
                        <Cell key={idx} fill={entry.netPips >= 0 ? '#10B981' : '#EF4444'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Instrument Pip Specification Configurator */}
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
            <div>
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Configurable Instrument Pip Specifications</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Customize pip size, tick size, and contract size for XAUUSD, Forex, Indices, and Crypto</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Symbol</label>
                <select value={editingSymbol} onChange={(e) => handleSelectSymbol(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white">
                  {Object.keys(DEFAULT_INSTRUMENT_SPECS).map((sym) => <option key={sym} value={sym}>{sym}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Pip Size</label>
                <input type="number" step="any" value={pipSize} onChange={(e) => setPipSize(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Tick Size</label>
                <input type="number" step="any" value={tickSize} onChange={(e) => setTickSize(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Contract Size</label>
                <input type="number" step="any" value={contractSize} onChange={(e) => setContractSize(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Pip Value / 1.0 Lot ($)</label>
                <input type="number" step="any" value={pipValue} onChange={(e) => setPipValue(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleSaveSpec}
                  disabled={savingSpec || !account}
                  className="w-full py-2 px-3 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-white"
                >
                  {savingSpec ? 'Saving...' : 'Save Spec'}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                    <th className="py-2">Period</th>
                    <th className="py-2 text-right">Trades</th>
                    <th className="py-2 text-right">Net Pips</th>
                    <th className="py-2 text-right">Net P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {analytics.monthlySeries.slice(-4).map((m) => (
                    <tr key={m.period}>
                      <td className="py-2 font-mono text-slate-700 dark:text-slate-300">{m.period}</td>
                      <td className="py-2 font-mono text-right text-slate-700 dark:text-slate-300">{m.trades}</td>
                      <td className={`py-2 font-mono text-right ${m.pips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {m.pips >= 0 ? '+' : ''}{m.pips.toFixed(1)}
                      </td>
                      <td className={`py-2 font-mono text-right ${m.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {formatCurrency(m.netPnl, ccy, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'ict') {
    const activeIct = analytics.ictStats.filter((i) => i.trades > 0);
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">ICT & Smart Money Concept Profitability</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ranked breakdown of all 17 institutional price action concepts and Multi-Timeframe alignment</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3">ICT Concept</th>
                  <th className="py-2.5 px-3 text-right">Trades</th>
                  <th className="py-2.5 px-3 text-right">Win Rate</th>
                  <th className="py-2.5 px-3 text-right">Avg R:R</th>
                  <th className="py-2.5 px-3 text-right">Profit Factor</th>
                  <th className="py-2.5 px-3 text-right">Net Pips</th>
                  <th className="py-2.5 px-3 text-right">Net P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {(activeIct.length > 0 ? activeIct : analytics.ictStats).map((c) => (
                  <tr key={c.name} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{c.name}</td>
                    <td className="py-2.5 px-3 font-mono text-right text-slate-600 dark:text-slate-300">{c.trades}</td>
                    <td className="py-2.5 px-3 font-mono text-right text-slate-800 dark:text-slate-200">{c.winRate.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-mono text-right text-slate-800 dark:text-slate-200">{c.avgRR.toFixed(2)}R</td>
                    <td className="py-2.5 px-3 font-mono text-right text-slate-800 dark:text-slate-200">{c.profitFactor >= 99 ? '99.9+' : c.profitFactor.toFixed(2)}</td>
                    <td className={`py-2.5 px-3 font-mono text-right ${c.netPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {c.netPips >= 0 ? '+' : ''}{c.netPips.toFixed(1)}
                    </td>
                    <td className={`py-2.5 px-3 font-mono text-right font-semibold ${c.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(c.netPnl, ccy, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Multi-Timeframe (MTF) Alignment Breakdown</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {analytics.mtfStats.map((m) => (
              <div key={m.name} className="p-3 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.06] rounded-lg space-y-1">
                <p className="text-xs font-mono font-bold text-slate-900 dark:text-white">{m.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.trades} trades · {m.winRate.toFixed(0)}% WR</p>
                <p className={`text-xs font-mono font-semibold ${m.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatCurrency(m.netPnl, ccy, true)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Sessions Mode
  const sortedByProfit = [...analytics.sessionStats].filter((s) => s.trades > 0).sort((a, b) => b.netPnl - a.netPnl);
  const bestSes = sortedByProfit[0];
  const worstSes = sortedByProfit[sortedByProfit.length - 1];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Best Performing Session</p>
          <p className="text-base font-display font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {bestSes ? `${bestSes.name} (${formatCurrency(bestSes.netPnl, ccy, true)})` : 'Insufficient data'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Worst Performing Session</p>
          <p className="text-base font-display font-bold text-red-600 dark:text-red-400 mt-1">
            {worstSes ? `${worstSes.name} (${formatCurrency(worstSes.netPnl, ccy, true)})` : 'Insufficient data'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-2 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400">Session Timezone & DST</p>
          <div className="flex items-center gap-2">
            <select
              value={account?.timezone || 'America/New_York'}
              onChange={(e) => account && updateAccount(uid, account.id, { ...account, timezone: e.target.value })}
              className="flex-1 px-2.5 py-1.5 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
            >
              {TIMEZONE_OPTIONS.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
            <button
              type="button"
              onClick={() => account && updateAccount(uid, account.id, { ...account, dstEnabled: !(account.dstEnabled ?? true) })}
              className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border ${
                account?.dstEnabled ?? true
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold border-slate-900 dark:border-slate-100'
                  : 'bg-slate-50 dark:bg-[#090B0E] text-slate-600 dark:text-slate-400 border-slate-300 dark:border-white/10'
              }`}
            >
              DST {(account?.dstEnabled ?? true) ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
        <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Session Performance Matrix</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3">Session / Kill Zone</th>
                <th className="py-2.5 px-3 text-right">Trades</th>
                <th className="py-2.5 px-3 text-right">Win Rate</th>
                <th className="py-2.5 px-3 text-right">Avg Pips</th>
                <th className="py-2.5 px-3 text-right">Gross Profit</th>
                <th className="py-2.5 px-3 text-right">Total Loss</th>
                <th className="py-2.5 px-3 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {analytics.sessionStats.map((s) => (
                <tr key={s.name} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{s.name}</td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-600 dark:text-slate-300">{s.trades}</td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-800 dark:text-slate-200">{s.winRate.toFixed(1)}%</td>
                  <td className={`py-2.5 px-3 font-mono text-right ${s.avgPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {s.avgPips >= 0 ? '+' : ''}{s.avgPips.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right text-emerald-600 dark:text-emerald-400">{formatCurrency(s.grossProfit, ccy)}</td>
                  <td className="py-2.5 px-3 font-mono text-right text-red-600 dark:text-red-400">{formatCurrency(-s.grossLoss, ccy)}</td>
                  <td className={`py-2.5 px-3 font-mono text-right font-semibold ${s.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatCurrency(s.netPnl, ccy, true)}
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
