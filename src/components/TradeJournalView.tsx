import React, { useMemo, useState } from 'react';
import { Copy, Edit3, Eye, Search, Trash2, X } from 'lucide-react';
import { Trade, TradingAccount, TRADING_SESSIONS } from '../types/trading.ts';
import { formatCurrency } from '../lib/analyticsEngine.ts';
import { deleteTrade, duplicateTrade } from '../lib/firestoreService.ts';

interface TradeJournalViewProps {
  uid: string;
  mode: 'journal' | 'history';
  account: TradingAccount | null;
  trades: Trade[];
  selectedTrade: Trade | null;
  onSelectTrade: (trade: Trade | null) => void;
  onEditTrade: (trade: Trade) => void;
}

export const TradeJournalView: React.FC<TradeJournalViewProps> = ({
  uid,
  mode,
  account,
  trades,
  selectedTrade,
  onSelectTrade,
  onEditTrade,
}) => {
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS' | 'BE' | 'OPEN'>('ALL');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [pairFilter, setPairFilter] = useState('ALL');

  const ccy = account?.currency || 'USD';
  const pairs = useMemo(() => Array.from(new Set(trades.map((t) => t.pair))).sort(), [trades]);

  const filtered = useMemo(() => {
    return trades.filter((t) => {
      if (pairFilter !== 'ALL' && t.pair !== pairFilter) return false;
      if (sessionFilter !== 'ALL' && t.session !== sessionFilter) return false;
      if (outcomeFilter === 'OPEN' && t.status !== 'OPEN') return false;
      if (outcomeFilter === 'WIN' && (t.status !== 'CLOSED' || t.netPnl <= 0.005)) return false;
      if (outcomeFilter === 'LOSS' && (t.status !== 'CLOSED' || t.netPnl >= -0.005)) return false;
      if (outcomeFilter === 'BE' && (t.status !== 'CLOSED' || Math.abs(t.netPnl) > 0.005)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const customText = Object.entries(t.customFields || {}).map(([k, v]) => `${k} ${v}`).join(' ');
        const hay = `${t.pair} ${t.strategy || ''} ${t.setupType || ''} ${t.notes || ''} ${(t.ictTags || []).join(' ')} ${(t.customTags || []).join(' ')} ${customText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trades, pairFilter, sessionFilter, outcomeFilter, search]);

  const handleDuplicate = async (t: Trade) => {
    await duplicateTrade(uid, t);
  };

  const handleDelete = async (t: Trade) => {
    await deleteTrade(uid, t.id, `${t.direction} ${t.pair}`);
    if (selectedTrade?.id === t.id) onSelectTrade(null);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pair, strategy, custom tags, or notes..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={pairFilter} onChange={(e) => setPairFilter(e.target.value)} className="px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-800 dark:text-slate-200">
            <option value="ALL">All Pairs</option>
            {pairs.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)} className="px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-800 dark:text-slate-200">
            <option value="ALL">All Sessions</option>
            {TRADING_SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg">
            {(['ALL', 'WIN', 'LOSS', 'BE', 'OPEN'] as const).map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOutcomeFilter(o)}
                className={`px-2.5 py-1 text-xs font-mono rounded ${
                  outcomeFilter === o
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No trades match the current filters.
        </div>
      ) : mode === 'journal' ? (
        /* Detailed Journal Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((t) => (
            <div key={t.id} className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-3 hover:border-slate-300 dark:hover:border-white/20 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{t.pair}</span>
                    <span className="text-slate-400">·</span>
                    <span className={`font-mono font-semibold text-xs ${t.direction === 'BUY' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {t.direction}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{t.lotSize.toFixed(2)} lots</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.entryDate} {t.entryTime} · {t.session} · {t.timeframe}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`text-base font-mono font-bold tabular-nums ${t.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatCurrency(t.netPnl, ccy, true)}
                  </p>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {t.netPips >= 0 ? '+' : ''}{t.netPips.toFixed(1)} pips · {t.rMultiple >= 0 ? '+' : ''}{t.rMultiple.toFixed(2)}R
                  </p>
                </div>
              </div>

              {(t.strategy || t.ictTags?.length || t.customTags?.length) && (
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Setup:</span> {t.strategy || '—'}
                  {t.ictTags?.length ? ` · ${t.ictTags.slice(0, 3).join(' / ')}` : ''}
                  {t.customTags?.length ? ` · ${t.customTags.join(' / ')}` : ''}
                </p>
              )}

              {t.customFields && Object.keys(t.customFields).length > 0 && (
                <p className="text-[11px] text-sky-600 dark:text-sky-400 font-mono truncate">
                  {Object.entries(t.customFields).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                </p>
              )}

              {t.notes && (
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">{t.notes}</p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/[0.06]">
                <span className="text-[11px] text-slate-500">
                  {t.emotionalCondition || 'Neutral'} {(t.psychologyTags || []).length > 0 ? `· ${t.psychologyTags?.slice(0, 3).join(', ')}` : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onSelectTrade(t)} title="View details" className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-white/5">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => onEditTrade(t)} title="Edit trade" className="p-1.5 text-slate-400 hover:text-sky-500 rounded hover:bg-slate-100 dark:hover:bg-white/5">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => handleDuplicate(t)} title="Duplicate trade" className="p-1.5 text-slate-400 hover:text-emerald-500 rounded hover:bg-slate-100 dark:hover:bg-white/5">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => handleDelete(t)} title="Delete trade" className="p-1.5 text-slate-400 hover:text-red-500 rounded hover:bg-slate-100 dark:hover:bg-white/5">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* High-Density Institutional History Table */
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Entry</th>
                  <th className="py-3 px-4 font-medium">Pair</th>
                  <th className="py-3 px-4 font-medium">Side</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Entry Px</th>
                  <th className="py-3 px-4 font-medium text-right">Exit Px</th>
                  <th className="py-3 px-4 font-medium text-right">Lots</th>
                  <th className="py-3 px-4 font-medium text-right">Pips</th>
                  <th className="py-3 px-4 font-medium text-right">R:R</th>
                  <th className="py-3 px-4 font-medium text-right">Comm / Swap</th>
                  <th className="py-3 px-4 font-medium text-right">Net P&L</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05] text-xs">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">{t.entryDate} {t.entryTime}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">{t.pair}</td>
                    <td className={`py-2.5 px-4 font-mono font-semibold ${t.direction === 'BUY' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{t.direction}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">{t.status}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-700 dark:text-slate-200 tabular-nums">{t.entryPrice ?? '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-700 dark:text-slate-200 tabular-nums">{t.exitPrice ?? '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-700 dark:text-slate-200 tabular-nums">{t.lotSize.toFixed(2)}</td>
                    <td className={`py-2.5 px-4 font-mono text-right tabular-nums ${t.netPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {t.netPips >= 0 ? '+' : ''}{t.netPips.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-700 dark:text-slate-200 tabular-nums">{t.rMultiple.toFixed(2)}R</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-500 dark:text-slate-400 tabular-nums">
                      {(t.commission || 0).toFixed(1)} / {(t.swap || 0).toFixed(1)}
                    </td>
                    <td className={`py-2.5 px-4 font-mono text-right font-semibold tabular-nums ${t.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(t.netPnl, ccy, true)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => onSelectTrade(t)} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"><Eye className="w-3.5 h-3.5 inline" /></button>
                      <button type="button" onClick={() => onEditTrade(t)} className="p-1 text-slate-400 hover:text-sky-500 ml-1"><Edit3 className="w-3.5 h-3.5 inline" /></button>
                      <button type="button" onClick={() => handleDuplicate(t)} className="p-1 text-slate-400 hover:text-emerald-500 ml-1"><Copy className="w-3.5 h-3.5 inline" /></button>
                      <button type="button" onClick={() => handleDelete(t)} className="p-1 text-slate-400 hover:text-red-500 ml-1"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Trade Detail Modal */}
      {selectedTrade && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/15 rounded-xl p-6 space-y-5 my-8">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">{selectedTrade.pair}</h3>
                  <span className={`text-xs font-mono font-semibold ${selectedTrade.direction === 'BUY' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {selectedTrade.direction}
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{selectedTrade.status}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {selectedTrade.entryDate} {selectedTrade.entryTime} → {selectedTrade.exitDate || 'Open'} {selectedTrade.exitTime || ''} · {selectedTrade.session} · {selectedTrade.timeframe}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { onEditTrade(selectedTrade); onSelectTrade(null); }}
                  className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/5"
                >
                  Edit Trade
                </button>
                <button type="button" onClick={() => onSelectTrade(null)} className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-slate-500 dark:text-slate-400">Net P&L</p>
                <p className={`text-base font-mono font-bold mt-0.5 ${selectedTrade.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatCurrency(selectedTrade.netPnl, ccy, true)}
                </p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-slate-500 dark:text-slate-400">Net Pips / R-Multiple</p>
                <p className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedTrade.netPips >= 0 ? '+' : ''}{selectedTrade.netPips.toFixed(1)} · {selectedTrade.rMultiple.toFixed(2)}R
                </p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-slate-500 dark:text-slate-400">Entry / Exit</p>
                <p className="text-sm font-mono text-slate-900 dark:text-white mt-0.5">{selectedTrade.entryPrice ?? '—'} → {selectedTrade.exitPrice ?? '—'}</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-slate-500 dark:text-slate-400">SL / TP / Lots</p>
                <p className="text-sm font-mono text-slate-900 dark:text-white mt-0.5">{selectedTrade.stopLoss ?? '—'} / {selectedTrade.takeProfit ?? '—'} / {selectedTrade.lotSize}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">Strategy, ICT & Custom Fields</p>
                <p className="text-slate-700 dark:text-slate-300">Strategy: {selectedTrade.strategy || '—'} · Setup: {selectedTrade.setupType || '—'}</p>
                <p className="text-slate-700 dark:text-slate-300">Structure: {selectedTrade.marketStructure || '—'} · Confirmation: {selectedTrade.entryConfirmation || '—'}</p>
                <p className="text-sky-600 dark:text-sky-400">{(selectedTrade.ictTags || []).join(' · ') || 'No ICT tags'}</p>
                {selectedTrade.customTags && selectedTrade.customTags.length > 0 && (
                  <p className="text-emerald-600 dark:text-emerald-400">Custom Tags: {selectedTrade.customTags.join(' · ')}</p>
                )}
                {selectedTrade.customFields && Object.entries(selectedTrade.customFields).map(([k, v]) => (
                  <p key={k} className="text-slate-700 dark:text-slate-300 font-mono">
                    {k}: {v}
                  </p>
                ))}
              </div>
              <div className="space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">Psychology & Review</p>
                <p className="text-slate-700 dark:text-slate-300">State: {selectedTrade.emotionalCondition || '—'} · Tags: {(selectedTrade.psychologyTags || []).join(', ') || '—'}</p>
                {selectedTrade.tradingMistakes && <p className="text-red-600 dark:text-red-300">Mistake: {selectedTrade.tradingMistakes}</p>}
                {selectedTrade.lessonsLearned && <p className="text-emerald-600 dark:text-emerald-300">Lesson: {selectedTrade.lessonsLearned}</p>}
                {selectedTrade.notes && <p className="text-slate-600 dark:text-slate-400">{selectedTrade.notes}</p>}
              </div>
            </div>

            {(selectedTrade.screenshotBefore || selectedTrade.screenshotEntry || selectedTrade.screenshotExit || selectedTrade.screenshotPost) && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-white/10">
                {[
                  ['Before Entry', selectedTrade.screenshotBefore],
                  ['Entry', selectedTrade.screenshotEntry],
                  ['Exit', selectedTrade.screenshotExit],
                  ['Post Analysis', selectedTrade.screenshotPost],
                ]
                  .filter(([, src]) => Boolean(src))
                  .map(([lbl, src]) => (
                    <div key={lbl} className="space-y-1">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{lbl}</p>
                      <img src={src} alt={lbl} className="w-full h-44 object-cover rounded-lg border border-slate-200 dark:border-white/10" />
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
