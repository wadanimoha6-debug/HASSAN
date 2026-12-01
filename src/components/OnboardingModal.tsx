import React, { useState } from 'react';
import {
  AccountType,
  CurrencyCode,
  DEFAULT_INSTRUMENT_SPECS,
  TIMEZONE_OPTIONS,
} from '../types/trading.ts';
import {
  createAccount,
  createDemoWorkspaceForUser,
  createTransaction,
  patchProfile,
} from '../lib/firestoreService.ts';

interface OnboardingModalProps {
  uid: string;
  userEmail: string;
  onComplete: (accountId: string) => void;
  onCancel?: () => void;
  isAdditionalAccount?: boolean;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  uid,
  onComplete,
  onCancel,
  isAdditionalAccount = false,
}) => {
  const [name, setName] = useState(isAdditionalAccount ? 'Personal Live Account' : 'FTMO Funded Account');
  const [brokerName, setBrokerName] = useState('FTMO / MetaTrader 5');
  const [accountType, setAccountType] = useState<AccountType>('Prop Firm');
  const [startingBalance, setStartingBalance] = useState('100000');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [leverage, setLeverage] = useState('1:100');
  const [accountNumber, setAccountNumber] = useState('');
  const [defaultRiskPct, setDefaultRiskPct] = useState('1.0');
  const [maxDailyLossPct, setMaxDailyLossPct] = useState('5.0');
  const [maxOverallDrawdownPct, setMaxOverallDrawdownPct] = useState('10.0');
  const [maxTradesPerDay, setMaxTradesPerDay] = useState('4');
  const [timezone, setTimezone] = useState('America/New_York');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !brokerName.trim()) {
      setError('Account name and broker name are required.');
      return;
    }
    const bal = Math.max(0, Number(startingBalance) || 0);
    setSaving(true);
    try {
      const accountId = await createAccount(uid, {
        name: name.trim(),
        brokerName: brokerName.trim(),
        accountType,
        isDemoWorkspace: accountType === 'Demo',
        startingBalance: bal,
        currency,
        leverage: leverage.trim() || '1:100',
        accountNumber: accountNumber.trim() || undefined,
        defaultRiskPct: Math.max(0.05, Number(defaultRiskPct) || 1),
        maxDailyLossPct: Math.max(0.1, Number(maxDailyLossPct) || 5),
        maxOverallDrawdownPct: Math.max(0.1, Number(maxOverallDrawdownPct) || 10),
        maxTradesPerDay: Math.max(1, Number(maxTradesPerDay) || 4),
        maxConsecutiveLosses: 3,
        dailyProfitTargetPct: 2,
        consistencyThresholdPct: 20,
        timezone,
        dstEnabled: true,
        instrumentSpecs: DEFAULT_INSTRUMENT_SPECS,
      });

      if (bal > 0) {
        await createTransaction(uid, {
          accountId,
          type: 'INITIAL_DEPOSIT',
          amount: bal,
          date: new Date().toISOString().slice(0, 10),
          time: '00:00',
          notes: 'Initial account starting capital',
        });
      }

      if (!isAdditionalAccount) {
        await patchProfile(uid, { timezone, onboardingCompleted: true });
      }
      onComplete(accountId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create trading account.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDemoWorkspace = async () => {
    setSaving(true);
    setError(null);
    try {
      const demoId = await createDemoWorkspaceForUser(uid, timezone);
      if (!isAdditionalAccount) {
        await patchProfile(uid, { timezone, onboardingCompleted: true });
      }
      onComplete(demoId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize demo sample account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-xl p-6 sm:p-8 space-y-6 my-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-sky-600 dark:text-sky-400">
              {isAdditionalAccount ? 'MULTI-ACCOUNT CONFIGURATION' : 'TRADER ONBOARDING'}
            </p>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              {isAdditionalAccount ? 'Add New Trading Account' : 'Configure Your First Trading Account'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Each account maintains separate balances, risk limits, drawdown curves, and trading statistics.
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-300 dark:border-white/10 rounded-lg"
            >
              Cancel
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Trading Account Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. FTMO Challenge 100K"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Broker Name</label>
              <input
                type="text"
                required
                value={brokerName}
                onChange={(e) => setBrokerName(e.target.value)}
                placeholder="e.g. IC Markets / FTMO"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Account Type</label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as AccountType)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                <option value="Prop Firm">Prop Firm</option>
                <option value="Live">Live</option>
                <option value="Demo">Demo</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Starting Balance</label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={startingBalance}
                onChange={(e) => setStartingBalance(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Account Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="KES">KES</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Leverage</label>
              <input
                type="text"
                value={leverage}
                onChange={(e) => setLeverage(e.target.value)}
                placeholder="1:100"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Account Number (Optional)</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g. 5049281"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Trading Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-200 dark:border-white/10">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Default Risk / Trade (%)</label>
              <input
                type="number"
                step="0.1"
                min="0.05"
                max="100"
                value={defaultRiskPct}
                onChange={(e) => setDefaultRiskPct(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Max Daily Loss (%)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="100"
                value={maxDailyLossPct}
                onChange={(e) => setMaxDailyLossPct(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Max Drawdown (%)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="100"
                value={maxOverallDrawdownPct}
                onChange={(e) => setMaxOverallDrawdownPct(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Max Trades / Day</label>
              <input
                type="number"
                min="1"
                max="50"
                value={maxTradesPerDay}
                onChange={(e) => setMaxTradesPerDay(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={handleCreateDemoWorkspace}
              disabled={saving}
              className="px-4 py-2.5 bg-slate-100 dark:bg-[#171B23] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-medium rounded-lg hover:bg-slate-200 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              Load Clearly Labeled Demo Sample Account
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-sm rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {saving ? 'Saving Account...' : 'Create Account (Clean Ledger)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
