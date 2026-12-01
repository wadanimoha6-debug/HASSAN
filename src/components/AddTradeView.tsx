import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Tag, Trash2, Upload, X } from 'lucide-react';
import {
  ICT_CONCEPTS,
  MTF_TIMEFRAMES,
  PartialClose,
  PSYCHOLOGY_TAGS,
  Trade,
  TradeDirection,
  TradeStatus,
  TradingAccount,
  TRADING_SESSIONS,
} from '../types/trading.ts';
import {
  calculateDurationMinutes,
  calculatePips,
  formatCurrency,
  getInstrumentSpec,
} from '../lib/analyticsEngine.ts';
import { compressImageToDataUrl } from '../lib/firebase.ts';
import { createTrade, makeId, updateTrade } from '../lib/firestoreService.ts';

interface AddTradeViewProps {
  uid: string;
  account: TradingAccount | null;
  currentBalance: number;
  editingTrade: Trade | null;
  onSaved: () => void;
  onCancelEdit: () => void;
}

const PAIR_SUGGESTIONS = [
  'XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'GBPJPY', 'EURJPY',
  'USDCAD', 'AUDUSD', 'NZDUSD', 'USDCHF', 'US30', 'NAS100', 'SPX500', 'BTCUSD',
];

export const AddTradeView: React.FC<AddTradeViewProps> = ({
  uid,
  account,
  currentBalance,
  editingTrade,
  onSaved,
  onCancelEdit,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const [pair, setPair] = useState(editingTrade?.pair || 'XAUUSD');
  const [direction, setDirection] = useState<TradeDirection>(editingTrade?.direction || 'BUY');
  const [status, setStatus] = useState<TradeStatus>(editingTrade?.status || 'CLOSED');

  // Direct Pips entry (Primary / Fast)
  const [pipsOutcome, setPipsOutcome] = useState<'WON' | 'LOST'>(
    editingTrade && editingTrade.netPips < 0 ? 'LOST' : 'WON'
  );
  const [manualPipsAbs, setManualPipsAbs] = useState(
    editingTrade ? String(Math.abs(editingTrade.netPips || 0)) : ''
  );

  // Optional Exact Prices (Collapsed by default unless editing a trade with prices)
  const [showExactPrices, setShowExactPrices] = useState(
    Boolean(editingTrade && (editingTrade.entryPrice || editingTrade.stopLoss || editingTrade.takeProfit || editingTrade.exitPrice))
  );
  const [entryPrice, setEntryPrice] = useState(editingTrade?.entryPrice ? String(editingTrade.entryPrice) : '');
  const [stopLoss, setStopLoss] = useState(editingTrade?.stopLoss !== undefined ? String(editingTrade.stopLoss) : '');
  const [takeProfit, setTakeProfit] = useState(editingTrade?.takeProfit !== undefined ? String(editingTrade.takeProfit) : '');
  const [exitPrice, setExitPrice] = useState(editingTrade?.exitPrice !== undefined ? String(editingTrade.exitPrice) : '');

  const [lotSize, setLotSize] = useState(editingTrade ? String(editingTrade.lotSize) : '1.00');
  const [entryDate, setEntryDate] = useState(editingTrade?.entryDate || today);
  const [entryTime, setEntryTime] = useState(editingTrade?.entryTime || '08:30');
  const [exitDate, setExitDate] = useState(editingTrade?.exitDate || today);
  const [exitTime, setExitTime] = useState(editingTrade?.exitTime || '11:15');
  const [session, setSession] = useState(editingTrade?.session || 'London Kill Zone');
  const [timeframe, setTimeframe] = useState(editingTrade?.timeframe || '15M');

  const [commission, setCommission] = useState(editingTrade?.commission !== undefined ? String(editingTrade.commission) : '0');
  const [swap, setSwap] = useState(editingTrade?.swap !== undefined ? String(editingTrade.swap) : '0');
  const [manualGrossPnl, setManualGrossPnl] = useState(
    editingTrade ? String((editingTrade.netPnl || 0) + (editingTrade.commission || 0) - (editingTrade.swap || 0)) : ''
  );
  const [riskPctInput, setRiskPctInput] = useState(
    editingTrade?.riskPct !== undefined ? String(editingTrade.riskPct) : String(account?.defaultRiskPct ?? 1)
  );

  const [strategy, setStrategy] = useState(editingTrade?.strategy || 'ICT Silver Bullet');
  const [setupType, setSetupType] = useState(editingTrade?.setupType || '');
  const [marketDirection, setMarketDirection] = useState(editingTrade?.marketDirection || 'Bullish');
  const [marketStructure, setMarketStructure] = useState(editingTrade?.marketStructure || '');
  const [entryConfirmation, setEntryConfirmation] = useState(editingTrade?.entryConfirmation || '');
  const [emotionalCondition, setEmotionalCondition] = useState(editingTrade?.emotionalCondition || 'Focused');
  const [psychologyTags, setPsychologyTags] = useState<string[]>(editingTrade?.psychologyTags || ['Patience', 'Focus']);
  const [ictTags, setIctTags] = useState<string[]>(editingTrade?.ictTags || []);
  const [mtfAnalysis, setMtfAnalysis] = useState<string[]>(editingTrade?.mtfAnalysis || ['Daily', '4H', '15M']);
  const [partialCloses, setPartialCloses] = useState<PartialClose[]>(editingTrade?.partialCloses || []);

  // Flexible Custom Journaling (User can add anything they want)
  const [customTags, setCustomTags] = useState<string[]>(editingTrade?.customTags || []);
  const [newCustomTag, setNewCustomTag] = useState('');
  const [customFieldsList, setCustomFieldsList] = useState<{ key: string; value: string }[]>(() => {
    if (!editingTrade?.customFields) return [];
    return Object.entries(editingTrade.customFields).map(([key, value]) => ({ key, value }));
  });

  const [tradingMistakes, setTradingMistakes] = useState(editingTrade?.tradingMistakes || '');
  const [lessonsLearned, setLessonsLearned] = useState(editingTrade?.lessonsLearned || '');
  const [notes, setNotes] = useState(editingTrade?.notes || '');

  const [screenshotBefore, setScreenshotBefore] = useState(editingTrade?.screenshotBefore || '');
  const [screenshotEntry, setScreenshotEntry] = useState(editingTrade?.screenshotEntry || '');
  const [screenshotExit, setScreenshotExit] = useState(editingTrade?.screenshotExit || '');
  const [screenshotPost, setScreenshotPost] = useState(editingTrade?.screenshotPost || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editingTrade) return;
    setPair(editingTrade.pair);
    setDirection(editingTrade.direction);
    setStatus(editingTrade.status);
    setPipsOutcome(editingTrade.netPips < 0 ? 'LOST' : 'WON');
    setManualPipsAbs(String(Math.abs(editingTrade.netPips || 0)));
    setShowExactPrices(Boolean(editingTrade.entryPrice || editingTrade.stopLoss || editingTrade.takeProfit || editingTrade.exitPrice));
    setEntryPrice(editingTrade.entryPrice ? String(editingTrade.entryPrice) : '');
    setStopLoss(editingTrade.stopLoss !== undefined ? String(editingTrade.stopLoss) : '');
    setTakeProfit(editingTrade.takeProfit !== undefined ? String(editingTrade.takeProfit) : '');
    setExitPrice(editingTrade.exitPrice !== undefined ? String(editingTrade.exitPrice) : '');
    setLotSize(String(editingTrade.lotSize));
    setEntryDate(editingTrade.entryDate);
    setEntryTime(editingTrade.entryTime);
    setExitDate(editingTrade.exitDate || editingTrade.entryDate);
    setExitTime(editingTrade.exitTime || editingTrade.entryTime);
    setSession(editingTrade.session);
    setTimeframe(editingTrade.timeframe);
    setCommission(String(editingTrade.commission ?? 0));
    setSwap(String(editingTrade.swap ?? 0));
    setManualGrossPnl(String((editingTrade.netPnl || 0) + Math.abs(editingTrade.commission || 0) - (editingTrade.swap || 0)));
    setRiskPctInput(editingTrade.riskPct !== undefined ? String(editingTrade.riskPct) : String(account?.defaultRiskPct ?? 1));
    setStrategy(editingTrade.strategy || '');
    setSetupType(editingTrade.setupType || '');
    setMarketDirection(editingTrade.marketDirection || 'Bullish');
    setMarketStructure(editingTrade.marketStructure || '');
    setEntryConfirmation(editingTrade.entryConfirmation || '');
    setEmotionalCondition(editingTrade.emotionalCondition || 'Focused');
    setPsychologyTags(editingTrade.psychologyTags || []);
    setIctTags(editingTrade.ictTags || []);
    setMtfAnalysis(editingTrade.mtfAnalysis || []);
    setPartialCloses(editingTrade.partialCloses || []);
    setCustomTags(editingTrade.customTags || []);
    setCustomFieldsList(
      editingTrade.customFields
        ? Object.entries(editingTrade.customFields).map(([key, value]) => ({ key, value }))
        : []
    );
    setTradingMistakes(editingTrade.tradingMistakes || '');
    setLessonsLearned(editingTrade.lessonsLearned || '');
    setNotes(editingTrade.notes || '');
    setScreenshotBefore(editingTrade.screenshotBefore || '');
    setScreenshotEntry(editingTrade.screenshotEntry || '');
    setScreenshotExit(editingTrade.screenshotExit || '');
    setScreenshotPost(editingTrade.screenshotPost || '');
  }, [editingTrade, account]);

  // Live Automated Calculations
  const spec = getInstrumentSpec(pair, account);
  const entryNum = Number(entryPrice) || 0;
  const slNum = Number(stopLoss) || 0;
  const tpNum = Number(takeProfit) || 0;
  const exitNum = Number(exitPrice) || 0;
  const lotsNum = Math.max(0, Number(lotSize) || 0);
  const commNum = Math.abs(Number(commission) || 0);
  const swapNum = Number(swap) || 0;
  const positionSize = Number((lotsNum * spec.contractSize).toFixed(2));
  const durationMinutes = calculateDurationMinutes(entryDate, entryTime, exitDate, exitTime);

  const slPips = entryNum && slNum ? Math.abs(calculatePips(pair, direction, entryNum, slNum, account)) : 0;
  const tpPips = entryNum && tpNum ? Math.abs(calculatePips(pair, direction, entryNum, tpNum, account)) : 0;
  const plannedRR = slPips > 0 && tpPips > 0 ? Number((tpPips / slPips).toFixed(2)) : 0;

  const hasManualPips = manualPipsAbs.trim() !== '' && Number.isFinite(Number(manualPipsAbs));
  const signedManualPips = hasManualPips
    ? (pipsOutcome === 'LOST' ? -Math.abs(Number(manualPipsAbs)) : Math.abs(Number(manualPipsAbs)))
    : 0;

  const computedNetPips = hasManualPips
    ? Number(signedManualPips.toFixed(2))
    : partialCloses.length > 0
    ? Number(partialCloses.reduce((s, p) => s + p.pips * (p.lotSize / Math.max(0.01, lotsNum)), 0).toFixed(2))
    : entryNum && exitNum
    ? calculatePips(pair, direction, entryNum, exitNum, account)
    : 0;

  const autoGrossPnl =
    partialCloses.length > 0 && !hasManualPips
      ? Number(partialCloses.reduce((s, p) => s + p.pnl, 0).toFixed(2))
      : Number((computedNetPips * lotsNum * spec.pipValuePerLotUSD).toFixed(2));

  const effectiveGrossPnl =
    manualGrossPnl !== '' && Number.isFinite(Number(manualGrossPnl)) ? Number(manualGrossPnl) : autoGrossPnl;
  const netPnl = Number((effectiveGrossPnl - commNum + swapNum).toFixed(2));

  const baseEquity = Math.max(1, currentBalance || account?.startingBalance || 10000);
  const autoRiskAmount =
    slPips > 0
      ? Number((slPips * lotsNum * spec.pipValuePerLotUSD).toFixed(2))
      : Number(((baseEquity * (Number(riskPctInput) || 1)) / 100).toFixed(2));
  const riskPct = Number(((autoRiskAmount / baseEquity) * 100).toFixed(2));
  const potentialProfit = Number((tpPips * lotsNum * spec.pipValuePerLotUSD).toFixed(2));
  const rMultiple = autoRiskAmount > 0 ? Number((netPnl / autoRiskAmount).toFixed(2)) : 0;

  const toggleItem = (list: string[], item: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleAddCustomTag = () => {
    const t = newCustomTag.trim();
    if (!t || customTags.includes(t)) return;
    setCustomTags([...customTags, t]);
    setNewCustomTag('');
  };

  const handleAddPartial = () => {
    const pExit = exitNum || entryNum;
    const pLots = Number((lotsNum / 2).toFixed(2)) || 0.5;
    const pPips = entryNum && pExit ? calculatePips(pair, direction, entryNum, pExit, account) : 0;
    const pPnl = Number((pPips * pLots * spec.pipValuePerLotUSD).toFixed(2));
    setPartialCloses([
      ...partialCloses,
      { id: makeId('pc'), date: exitDate, time: exitTime, exitPrice: pExit, lotSize: pLots, pips: pPips, pnl: pPnl },
    ]);
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setter(compressed);
    } catch {
      setError('Failed to process screenshot image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) {
      setError('Select or create a trading account first.');
      return;
    }
    if (pair.trim().length < 2 || lotsNum <= 0) {
      setError('Trading pair (at least 2 characters) and valid lot size are required.');
      return;
    }
    setError(null);
    setSaving(true);

    const customFieldsRecord: Record<string, string> = {};
    customFieldsList.forEach(({ key, value }) => {
      if (key.trim() && value.trim()) {
        customFieldsRecord[key.trim()] = value.trim();
      }
    });

    const safeEntryDate = entryDate || today;
    const safeEntryTime = entryTime || '08:30';
    const safeExitDate = exitDate || safeEntryDate;
    const safeExitTime = exitTime || safeEntryTime;

    const payload: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
      accountId: account.id,
      pair: pair.trim().toUpperCase(),
      direction,
      status,
      entryPrice: entryNum > 0 ? entryNum : undefined,
      stopLoss: slNum > 0 ? slNum : undefined,
      takeProfit: tpNum > 0 ? tpNum : undefined,
      exitPrice: exitNum > 0 ? exitNum : undefined,
      lotSize: lotsNum,
      positionSize,
      entryDate: safeEntryDate,
      entryTime: safeEntryTime,
      exitDate: status === 'CLOSED' ? safeExitDate : undefined,
      exitTime: status === 'CLOSED' ? safeExitTime : undefined,
      session,
      timeframe,
      durationMinutes,
      riskPct,
      riskAmount: autoRiskAmount,
      potentialProfit,
      actualProfit: effectiveGrossPnl > 0 ? effectiveGrossPnl : 0,
      actualLoss: effectiveGrossPnl < 0 ? Math.abs(effectiveGrossPnl) : 0,
      commission: commNum,
      swap: swapNum,
      netPnl,
      pipsGained: computedNetPips > 0 ? computedNetPips : 0,
      pipsLost: computedNetPips < 0 ? Math.abs(computedNetPips) : 0,
      netPips: computedNetPips,
      rMultiple,
      plannedRR,
      strategy: strategy.trim() || undefined,
      setupType: setupType.trim() || undefined,
      marketDirection,
      marketStructure: marketStructure.trim() || undefined,
      entryConfirmation: entryConfirmation.trim() || undefined,
      emotionalCondition: emotionalCondition.trim() || undefined,
      psychologyTags,
      tradingMistakes: tradingMistakes.trim() || undefined,
      lessonsLearned: lessonsLearned.trim() || undefined,
      notes: notes.trim() || undefined,
      customTags: customTags.length > 0 ? customTags : undefined,
      customFields: Object.keys(customFieldsRecord).length > 0 ? customFieldsRecord : undefined,
      ictTags,
      mtfAnalysis,
      partialCloses,
      screenshotBefore: screenshotBefore || undefined,
      screenshotEntry: screenshotEntry || undefined,
      screenshotExit: screenshotExit || undefined,
      screenshotPost: screenshotPost || undefined,
    };

    try {
      if (editingTrade) {
        await updateTrade(uid, editingTrade.id, payload);
      } else {
        await createTrade(uid, payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save trade.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white';
  const cardClass =
    'bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5';

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
            {editingTrade ? `Edit Trade · ${editingTrade.pair}` : 'Record New Execution'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account: {account?.name || 'None'} · Log directly by Pips Won/Lost or P&L (exact price levels optional)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {editingTrade && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingTrade ? 'Update Trade' : 'Save Trade to Journal'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Live Financial Preview Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Net P&L</p>
          <p className={`text-base font-mono font-bold tabular-nums ${netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {formatCurrency(netPnl, account?.currency, true)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Net Pips</p>
          <p className={`text-base font-mono font-bold tabular-nums ${computedNetPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {computedNetPips >= 0 ? '+' : ''}{computedNetPips.toFixed(1)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">R-Multiple</p>
          <p className="text-base font-mono font-bold text-slate-900 dark:text-white tabular-nums">
            {rMultiple >= 0 ? '+' : ''}{rMultiple.toFixed(2)}R
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Planned R:R</p>
          <p className="text-base font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">1 : {plannedRR.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Risk Amount (%)</p>
          <p className="text-base font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            {formatCurrency(autoRiskAmount, account?.currency)} ({riskPct.toFixed(2)}%)
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Position Size</p>
          <p className="text-base font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            {positionSize.toLocaleString()} units
          </p>
        </div>
      </div>

      {/* Section 1: Trade Information */}
      <div className={`${cardClass} space-y-4`}>
        <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">01. Execution & Pips Result</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Trading Pair</label>
            <input
              list="pair-suggestions"
              value={pair}
              onChange={(e) => setPair(e.target.value.toUpperCase())}
              className={`${inputClass} font-mono`}
              required
            />
            <datalist id="pair-suggestions">
              {PAIR_SUGGESTIONS.map((p) => <option key={p} value={p} />)}
            </datalist>
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Direction</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg">
              {(['BUY', 'SELL'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDirection(d)}
                  className={`py-1.5 text-xs font-mono font-semibold rounded-md transition-colors ${
                    direction === d
                      ? d === 'BUY' ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TradeStatus)}
              className={inputClass}
            >
              <option value="CLOSED">CLOSED</option>
              <option value="OPEN">OPEN</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Lot Size</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={lotSize}
              onChange={(e) => setLotSize(e.target.value)}
              className={`${inputClass} font-mono`}
              required
            />
          </div>
        </div>

        {/* Direct Pips Won / Lost Input */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Outcome (Pips Won / Lost)
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => setPipsOutcome('WON')}
                className={`py-1.5 text-xs font-mono font-semibold rounded-md transition-colors ${
                  pipsOutcome === 'WON'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                + Pips Won
              </button>
              <button
                type="button"
                onClick={() => setPipsOutcome('LOST')}
                className={`py-1.5 text-xs font-mono font-semibold rounded-md transition-colors ${
                  pipsOutcome === 'LOST'
                    ? 'bg-red-500 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                - Pips Lost
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Pips ({pipsOutcome === 'LOST' ? 'Qasaaraha' : 'Faa’iidada'})
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={manualPipsAbs}
              onChange={(e) => setManualPipsAbs(e.target.value)}
              placeholder={pipsOutcome === 'LOST' ? 'e.g. 25' : 'e.g. 45'}
              className="w-full px-3 py-2 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Risk % Per Trade
            </label>
            <input
              type="number"
              step="0.1"
              min="0.01"
              value={riskPctInput}
              onChange={(e) => setRiskPctInput(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Optional Collapsible Exact Prices */}
        <div>
          <button
            type="button"
            onClick={() => setShowExactPrices(!showExactPrices)}
            className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
          >
            {showExactPrices ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {showExactPrices ? 'Hide Optional Price Fields' : 'Add Optional Exact Prices (Entry / SL / TP / Exit)'}
            </span>
          </button>

          {showExactPrices && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3">
              <div className="space-y-1">
                <label className="block text-xs text-slate-500 dark:text-slate-400">Entry Price (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  placeholder="1.08500"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-500 dark:text-slate-400">Stop Loss (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="1.08300"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-500 dark:text-slate-400">Take Profit (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="1.09100"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-500 dark:text-slate-400">Exit Price (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={exitPrice}
                  onChange={(e) => setExitPrice(e.target.value)}
                  placeholder="1.09050"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-4">
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Entry Date</label>
            <input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Entry Time</label>
            <input type="time" value={entryTime} onChange={(e) => setEntryTime(e.target.value)} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Exit Date</label>
            <input type="date" value={exitDate} onChange={(e) => setExitDate(e.target.value)} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Exit Time</label>
            <input type="time" value={exitTime} onChange={(e) => setExitTime(e.target.value)} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Trading Session</label>
            <select value={session} onChange={(e) => setSession(e.target.value)} className={`${inputClass} text-xs`}>
              {TRADING_SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Entry Timeframe</label>
            <select value={timeframe} onChange={(e) => setTimeframe(e.target.value)} className={`${inputClass} text-xs font-mono`}>
              {MTF_TIMEFRAMES.map((tf) => <option key={tf} value={tf}>{tf}</option>)}
            </select>
          </div>
        </div>

        {/* Financial overrides + Partial Closes */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-200 dark:border-white/[0.06]">
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Gross P&L Override (Optional)</label>
            <input
              type="number"
              step="any"
              value={manualGrossPnl}
              onChange={(e) => setManualGrossPnl(e.target.value)}
              placeholder={`Auto: ${autoGrossPnl.toFixed(2)}`}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Commission ($)</label>
            <input
              type="number"
              step="any"
              min="0"
              value={commission}
              onChange={(e) => setCommission(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Swap ($)</label>
            <input
              type="number"
              step="any"
              value={swap}
              onChange={(e) => setSwap(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Duration</label>
            <div className="px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-sm font-mono text-slate-700 dark:text-slate-300">
              {durationMinutes >= 60 ? `${Math.floor(durationMinutes / 60)}h ${durationMinutes % 60}m` : `${durationMinutes}m`}
            </div>
          </div>
        </div>

        {/* Partial Closes */}
        <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Partial Closes ({partialCloses.length})</span>
            <button
              type="button"
              onClick={handleAddPartial}
              className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 rounded-md text-sky-600 dark:text-sky-400 hover:bg-slate-200 dark:hover:bg-white/5 flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Partial Leg
            </button>
          </div>
          {partialCloses.map((pc, i) => (
            <div key={pc.id} className="grid grid-cols-5 gap-2 items-center bg-slate-50 dark:bg-[#090B0E] p-2 rounded-lg border border-slate-200 dark:border-white/5">
              <input
                type="number"
                step="any"
                value={pc.exitPrice}
                onChange={(e) => {
                  const ep = Number(e.target.value) || 0;
                  const pips = calculatePips(pair, direction, entryNum, ep, account);
                  const pnl = Number((pips * pc.lotSize * spec.pipValuePerLotUSD).toFixed(2));
                  setPartialCloses(partialCloses.map((x, idx) => (idx === i ? { ...x, exitPrice: ep, pips, pnl } : x)));
                }}
                placeholder="Exit Price"
                className="px-2 py-1 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded text-xs font-mono text-slate-900 dark:text-white"
              />
              <input
                type="number"
                step="0.01"
                value={pc.lotSize}
                onChange={(e) => {
                  const l = Number(e.target.value) || 0;
                  const pnl = Number((pc.pips * l * spec.pipValuePerLotUSD).toFixed(2));
                  setPartialCloses(partialCloses.map((x, idx) => (idx === i ? { ...x, lotSize: l, pnl } : x)));
                }}
                placeholder="Lots"
                className="px-2 py-1 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded text-xs font-mono text-slate-900 dark:text-white"
              />
              <span className="text-xs font-mono text-slate-700 dark:text-slate-300">{pc.pips.toFixed(1)} pips</span>
              <input
                type="number"
                step="any"
                value={pc.pnl}
                onChange={(e) =>
                  setPartialCloses(partialCloses.map((x, idx) => (idx === i ? { ...x, pnl: Number(e.target.value) || 0 } : x)))
                }
                className="px-2 py-1 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded text-xs font-mono text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setPartialCloses(partialCloses.filter((_, idx) => idx !== i))}
                className="p-1 text-red-500 hover:text-red-400 justify-self-end"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Trade Analysis & ICT / Smart Money */}
      <div className={`${cardClass} space-y-5`}>
        <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">02. Strategy, Structure & ICT Confluence</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Strategy</label>
            <input type="text" value={strategy} onChange={(e) => setStrategy(e.target.value)} className={`${inputClass} text-xs`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Setup Type</label>
            <input type="text" value={setupType} onChange={(e) => setSetupType(e.target.value)} placeholder="e.g. FVG Continuation" className={`${inputClass} text-xs`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Market Direction</label>
            <select value={marketDirection} onChange={(e) => setMarketDirection(e.target.value)} className={`${inputClass} text-xs`}>
              <option value="Bullish">Bullish</option>
              <option value="Bearish">Bearish</option>
              <option value="Ranging">Ranging</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Market Structure</label>
            <input type="text" value={marketStructure} onChange={(e) => setMarketStructure(e.target.value)} placeholder="e.g. Bullish BOS" className={`${inputClass} text-xs`} />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Entry Confirmation</label>
            <input type="text" value={entryConfirmation} onChange={(e) => setEntryConfirmation(e.target.value)} placeholder="e.g. MSS + FVG" className={`${inputClass} text-xs`} />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs text-slate-500 dark:text-slate-400">ICT & Smart Money Concepts</label>
          <div className="flex flex-wrap gap-1.5">
            {ICT_CONCEPTS.map((tag) => {
              const active = ictTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleItem(ictTags, tag, setIctTags)}
                  className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors ${
                    active
                      ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300 font-medium'
                      : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs text-slate-500 dark:text-slate-400">Multi-Timeframe Alignment</label>
          <div className="flex flex-wrap gap-1.5">
            {MTF_TIMEFRAMES.map((tf) => {
              const active = mtfAnalysis.includes(tf);
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => toggleItem(mtfAnalysis, tf, setMtfAnalysis)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-950 font-semibold'
                      : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tf}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 3: Flexible Custom Journaling, Psychology & Notes */}
      <div className={`${cardClass} space-y-5`}>
        <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
          03. Psychology, Notes & Custom Journal Fields
        </h3>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Primary Emotional Condition</label>
            <input
              type="text"
              value={emotionalCondition}
              onChange={(e) => setEmotionalCondition(e.target.value)}
              placeholder="Focused, Calm, Anxious, Frustrated"
              className={`${inputClass} text-xs`}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Behavioral & Discipline Tags</label>
            <div className="flex flex-wrap gap-1.5">
              {PSYCHOLOGY_TAGS.map((tag) => {
                const active = psychologyTags.includes(tag);
                const isNegative = ['Fear', 'Greed', 'Stress', 'FOMO', 'Revenge Trading', 'Overtrading', 'Early Entry', 'Late Entry', 'Moving Stop Loss', 'Closing Early', 'Ignoring Trading Plan'].includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleItem(psychologyTags, tag, setPsychologyTags)}
                    className={`px-2 py-1 text-[11px] rounded border transition-colors ${
                      active
                        ? isNegative
                          ? 'bg-red-500/15 border-red-500 text-red-700 dark:text-red-300'
                          : 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* User-Defined Custom Journal Tags & Custom Fields */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-sky-500" />
                Flexible Custom Journal (Add Any Tag or Custom Field You Want)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Kudar wax kasta oo aad rabto inaad ku diiwaangeliso trade-kan (e.g. Rule Followed, News Catalyst, Score)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCustomFieldsList([...customFieldsList, { key: '', value: '' }])}
              className="px-3 py-1.5 text-xs bg-white dark:bg-[#171B23] border border-slate-200 dark:border-white/10 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-1 whitespace-nowrap self-start"
            >
              <Plus className="w-3.5 h-3.5" /> Add Custom Field
            </button>
          </div>

          {/* Custom Tags */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCustomTag}
                onChange={(e) => setNewCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="Type custom tag (e.g. A+ Setup, News Event) & press Add..."
                className="flex-1 px-3 py-1.5 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="px-3 py-1.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg"
              >
                Add Tag
              </button>
            </div>
            {customTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {customTags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-500/15 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-300"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => setCustomTags(customTags.filter((x) => x !== t))}
                      className="hover:text-red-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Custom Key-Value Fields */}
          {customFieldsList.length > 0 && (
            <div className="space-y-2">
              {customFieldsList.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) =>
                      setCustomFieldsList(customFieldsList.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)))
                    }
                    placeholder="Field Name (e.g. Rule Score)"
                    className="sm:col-span-5 px-3 py-1.5 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={row.value}
                    onChange={(e) =>
                      setCustomFieldsList(customFieldsList.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))
                    }
                    placeholder="Value (e.g. 10/10 Followed plan)"
                    className="sm:col-span-6 px-3 py-1.5 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setCustomFieldsList(customFieldsList.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 p-1.5 text-red-500 hover:text-red-400 justify-self-end"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Trading Mistakes</label>
            <textarea rows={3} value={tradingMistakes} onChange={(e) => setTradingMistakes(e.target.value)} className={`${inputClass} text-xs`} placeholder="Describe any rule violations or execution errors..." />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Lessons Learned</label>
            <textarea rows={3} value={lessonsLearned} onChange={(e) => setLessonsLearned(e.target.value)} className={`${inputClass} text-xs`} placeholder="Key takeaway for future sessions..." />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-slate-400">Trade Notes</label>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} text-xs`} placeholder="Narrative, HTF bias, liquidity draw..." />
          </div>
        </div>
      </div>

      {/* Section 4: 4 Chart Screenshots */}
      <div className={`${cardClass} space-y-4`}>
        <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">04. Chart Screenshots</h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              ['Before Entry Screenshot', screenshotBefore, setScreenshotBefore],
              ['Entry Screenshot', screenshotEntry, setScreenshotEntry],
              ['Exit Screenshot', screenshotExit, setScreenshotExit],
              ['Post-Trade Analysis', screenshotPost, setScreenshotPost],
            ] as const
          ).map(([label, val, setter]) => (
            <div key={label} className="bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
                {val && (
                  <button type="button" onClick={() => setter('')} className="text-slate-400 hover:text-red-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {val ? (
                <img src={val} alt={label} className="w-full h-32 object-cover rounded border border-slate-200 dark:border-white/10" />
              ) : (
                <label className="h-32 border border-dashed border-slate-300 dark:border-white/15 rounded-lg flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-sky-500 transition-colors">
                  <Upload className="w-4 h-4 text-slate-400" />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Upload Chart Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, setter)}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};
