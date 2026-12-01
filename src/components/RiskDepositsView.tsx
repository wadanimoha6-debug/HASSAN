import React, { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  AccountTransaction,
  DEFAULT_INSTRUMENT_SPECS,
  TradingAccount,
  TransactionType,
} from '../types/trading.ts';
import {
  AccountAnalytics,
  formatCurrency,
  getInstrumentSpec,
} from '../lib/analyticsEngine.ts';
import {
  createTransaction,
  deleteTransaction,
  updateAccount,
} from '../lib/firestoreService.ts';

interface RiskDepositsViewProps {
  mode: 'risk' | 'deposits';
  uid: string;
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  transactions: AccountTransaction[];
}

export const RiskDepositsView: React.FC<RiskDepositsViewProps> = ({
  mode,
  uid,
  account,
  analytics,
  transactions,
}) => {
  const ccy = account?.currency || 'USD';

  // Risk Rules State
  const [riskPerTrade, setRiskPerTrade] = useState(String(account?.defaultRiskPct ?? 1));
  const [dailyLossLimit, setDailyLossLimit] = useState(String(account?.maxDailyLossPct ?? 5));
  const [maxDrawdownLimit, setMaxDrawdownLimit] = useState(String(account?.maxOverallDrawdownPct ?? 10));
  const [maxTradesDay, setMaxTradesDay] = useState(String(account?.maxTradesPerDay ?? 4));
  const [maxConsecLoss, setMaxConsecLoss] = useState(String(account?.maxConsecutiveLosses ?? 3));
  const [dailyTarget, setDailyTarget] = useState(String(account?.dailyProfitTargetPct ?? 2));
  const [savingRules, setSavingRules] = useState(false);

  // Position Size / Lot / SL / R:R Calculator State
  const [calcBalance, setCalcBalance] = useState(String(Math.round(analytics.currentBalance || account?.startingBalance || 100000)));
  const [calcRiskPct, setCalcRiskPct] = useState(String(account?.defaultRiskPct ?? 1));
  const [calcPair, setCalcPair] = useState('EURUSD');
  const [calcEntry, setCalcEntry] = useState('1.0850');
  const [calcSl, setCalcSl] = useState('1.0830');
  const [calcTp, setCalcTp] = useState('1.0910');

  // Cash Flow Form State
  const [txType, setTxType] = useState<TransactionType>('DEPOSIT');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txTime, setTxTime] = useState('09:00');
  const [txNotes, setTxNotes] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setSavingRules(true);
    try {
      await updateAccount(uid, account.id, {
        ...account,
        defaultRiskPct: Number(riskPerTrade) || 1,
        maxDailyLossPct: Number(dailyLossLimit) || 5,
        maxOverallDrawdownPct: Number(maxDrawdownLimit) || 10,
        maxTradesPerDay: Number(maxTradesDay) || 4,
        maxConsecutiveLosses: Number(maxConsecLoss) || 3,
        dailyProfitTargetPct: Number(dailyTarget) || 2,
      });
    } finally {
      setSavingRules(false);
    }
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !txAmount) return;
    setSavingTx(true);
    try {
      await createTransaction(uid, {
        accountId: account.id,
        type: txType,
        amount: Number(txAmount) || 0,
        date: txDate,
        time: txTime,
        notes: txNotes.trim() || undefined,
      });
      setTxAmount('');
      setTxNotes('');
    } finally {
      setSavingTx(false);
    }
  };

  if (mode === 'risk') {
    const spec = getInstrumentSpec(calcPair, account);
    const balNum = Math.max(0, Number(calcBalance) || 0);
    const rPctNum = Math.max(0, Number(calcRiskPct) || 0);
    const entryN = Number(calcEntry) || 0;
    const slN = Number(calcSl) || 0;
    const tpN = Number(calcTp) || 0;
    const riskDollars = (balNum * rPctNum) / 100;
    const slDistPips = entryN > 0 && slN > 0 ? Math.abs(entryN - slN) / spec.pipSize : 0;
    const tpDistPips = entryN > 0 && tpN > 0 ? Math.abs(tpN - entryN) / spec.pipSize : 0;
    const recommendedLots = slDistPips > 0 ? riskDollars / (slDistPips * spec.pipValuePerLotUSD) : 0;
    const units = recommendedLots * spec.contractSize;
    const calcRR = slDistPips > 0 && tpDistPips > 0 ? tpDistPips / slDistPips : 0;
    const potentialProfit = tpDistPips * recommendedLots * spec.pipValuePerLotUSD;

    return (
      <div className="space-y-6">
        {/* Active Violations Warning */}
        {analytics.consistency.violations.length > 0 && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4" />
              <span>{analytics.consistency.violations.length} Risk Rule Warning(s) Detected</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2 text-xs">
              {analytics.consistency.violations.slice(0, 4).map((v) => (
                <div key={v.id} className="text-red-700 dark:text-red-200">
                  {v.date} · <span className="font-semibold">{v.rule}:</span> {v.detail}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Position Size, Lot Size, SL & R:R Calculator */}
          <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Position Size, Lot, SL & R:R Calculator</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Uses your instrument pip specifications for exact sizing</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Account Balance</label>
                <input type="number" value={calcBalance} onChange={(e) => setCalcBalance(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Risk %</label>
                <input type="number" step="0.1" value={calcRiskPct} onChange={(e) => setCalcRiskPct(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Pair</label>
                <select value={calcPair} onChange={(e) => setCalcPair(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white">
                  {Object.keys(DEFAULT_INSTRUMENT_SPECS).map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Entry Price</label>
                <input type="number" step="any" value={calcEntry} onChange={(e) => setCalcEntry(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Stop Loss</label>
                <input type="number" step="any" value={calcSl} onChange={(e) => setCalcSl(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Take Profit</label>
                <input type="number" step="any" value={calcTp} onChange={(e) => setCalcTp(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-white/[0.06]">
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Recommended Lot Size</p>
                <p className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">{recommendedLots.toFixed(2)} lots</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Position Units</p>
                <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{Math.round(units).toLocaleString()}</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Risk Amount</p>
                <p className="text-lg font-mono font-bold text-red-600 dark:text-red-400 mt-0.5 tabular-nums">{formatCurrency(riskDollars, ccy)}</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Stop Loss Distance</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">{slDistPips.toFixed(1)} pips</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Risk-to-Reward</p>
                <p className="text-sm font-mono font-semibold text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums">1 : {calcRR.toFixed(2)}</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] rounded-lg border border-slate-200 dark:border-white/5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Target Profit</p>
                <p className="text-sm font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">{formatCurrency(potentialProfit, ccy)}</p>
              </div>
            </div>
          </div>

          {/* Account Risk Guardrails Form */}
          <form onSubmit={handleSaveRules} className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Risk Guardrails & Rule Limits</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Breaches automatically appear in Consistency and Risk alerts</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Max Risk Per Trade (%)</label>
                <input type="number" step="0.1" value={riskPerTrade} onChange={(e) => setRiskPerTrade(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Daily Loss Limit (%)</label>
                <input type="number" step="0.1" value={dailyLossLimit} onChange={(e) => setDailyLossLimit(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Max Overall Drawdown (%)</label>
                <input type="number" step="0.1" value={maxDrawdownLimit} onChange={(e) => setMaxDrawdownLimit(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Max Trades Per Day</label>
                <input type="number" value={maxTradesDay} onChange={(e) => setMaxTradesDay(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Max Consecutive Losses</label>
                <input type="number" value={maxConsecLoss} onChange={(e) => setMaxConsecLoss(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Daily Profit Target (%)</label>
                <input type="number" step="0.1" value={dailyTarget} onChange={(e) => setDailyTarget(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingRules || !account}
              className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors"
            >
              {savingRules ? 'Updating Rules...' : 'Save Account Risk Limits'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Deposits & Withdrawals Mode
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Deposited Capital</p>
          <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{formatCurrency(analytics.totalDeposits + analytics.startingBalance, ccy)}</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Withdrawn</p>
          <p className="text-lg font-mono font-bold text-slate-800 dark:text-slate-200 mt-1 tabular-nums">{formatCurrency(analytics.totalWithdrawals, ccy)}</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Gross Trading Profit</p>
          <p className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{formatCurrency(analytics.grossProfit, ccy)}</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Gross Trading Loss</p>
          <p className="text-lg font-mono font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">{formatCurrency(-analytics.grossLoss, ccy)}</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Net Cash Flow (Dep - Wdl)</p>
          <p className="text-lg font-mono font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">{formatCurrency(analytics.netCashFlow, ccy, true)}</p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 shadow-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Current Account Balance</p>
          <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{formatCurrency(analytics.currentBalance, ccy)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleAddTransaction} className="lg:col-span-4 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Record Capital Transaction</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">External transfers never distort trading P&L or win rate</p>
          </div>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-600 dark:text-slate-400">Transaction Type</label>
              <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)} className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white">
                <option value="DEPOSIT">Additional Deposit</option>
                <option value="WITHDRAWAL">Withdrawal</option>
                <option value="INITIAL_DEPOSIT">Initial Deposit</option>
                <option value="BROKER_FEE">Broker Fee</option>
                <option value="COMMISSION">Commission Adjustment</option>
                <option value="SWAP">Swap Adjustment</option>
                <option value="ADJUSTMENT">Other Adjustment</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-600 dark:text-slate-400">Amount ({ccy})</label>
              <input type="number" step="any" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="1000.00" className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Date</label>
                <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400">Time</label>
                <input type="time" value={txTime} onChange={(e) => setTxTime(e.target.value)} className="w-full px-2.5 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-600 dark:text-slate-400">Notes</label>
              <input type="text" value={txNotes} onChange={(e) => setTxNotes(e.target.value)} placeholder="Wire transfer / payout" className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white" />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingTx || !account}
            className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-white"
          >
            {savingTx ? 'Recording...' : 'Record Transaction'}
          </button>
        </form>

        <div className="lg:col-span-8 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08]">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Capital Ledger</h3>
          </div>
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No deposits, withdrawals, or adjustments recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">Notes</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">{tx.date} {tx.time}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-white">{tx.type}</td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">{tx.notes || '—'}</td>
                      <td className={`py-2.5 px-4 font-mono text-right font-semibold ${tx.type === 'WITHDRAWAL' || tx.type === 'BROKER_FEE' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {tx.type === 'WITHDRAWAL' || tx.type === 'BROKER_FEE' ? '-' : '+'}
                        {formatCurrency(Math.abs(tx.amount), ccy)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button type="button" onClick={() => deleteTransaction(uid, tx.id)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
