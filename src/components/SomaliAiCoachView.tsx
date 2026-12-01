import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Flame, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import { AiCoachLog, Trade, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';
import { saveAiCoachLog } from '../lib/firestoreService.ts';

interface SomaliAiCoachViewProps {
  user: User;
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  trades: Trade[];
  logs: AiCoachLog[];
}

interface CoachStatsInput {
  accountName: string;
  currency: string;
  netProfit: number;
  winRate: number;
  profitFactor: number;
  maxDrawdownPct: number;
  currentLossStreak: number;
  totalTrades: number;
  mistakes: string[];
  negativePsychTags: string[];
  recentTradesSummary: string[];
}

function generateLocalSomaliCoaching(
  mode: 'audit' | 'chat',
  stats: CoachStatsInput,
  userMessage?: string
): string {
  const ccy = stats.currency || 'USD';
  const msg = (userMessage || '').toLowerCase();
  const hasFomo =
    msg.includes('fomo') || stats.negativePsychTags.includes('FOMO') || stats.negativePsychTags.includes('Early Entry');
  const hasRevenge =
    msg.includes('revenge') || stats.negativePsychTags.includes('Revenge Trading') || stats.negativePsychTags.includes('Overtrading');
  const hasSlMove =
    msg.includes('sl') || msg.includes('stop') || stats.negativePsychTags.includes('Moving Stop Loss') || stats.negativePsychTags.includes('Closing Early');
  const hasPlanBreak =
    msg.includes('qorsh') || msg.includes('plan') || msg.includes('khalad') || stats.negativePsychTags.includes('Ignoring Trading Plan');
  const asksMotivation =
    msg.includes('dhiirrigelin') || msg.includes('motivation') || msg.includes('london') || msg.includes('ny');

  const isLosingOrTrouble =
    stats.netProfit < 0 ||
    stats.currentLossStreak >= 2 ||
    stats.negativePsychTags.length > 0 ||
    stats.mistakes.length > 0 ||
    hasFomo ||
    hasRevenge ||
    hasSlMove ||
    hasPlanBreak;

  const diagnosticLines = [
    `1. QIIMEYNTA XISAABTA (${stats.accountName})`,
    `• Tirada Trades: ${stats.totalTrades} | Win Rate: ${stats.winRate.toFixed(1)}% | Profit Factor: ${stats.profitFactor.toFixed(2)}`,
    `• Net P&L: ${formatCurrency(stats.netProfit, ccy, true)} | Max Drawdown: -${stats.maxDrawdownPct.toFixed(2)}% | Khasaaro isdaba-joog ah: ${stats.currentLossStreak}`,
  ];

  if (stats.negativePsychTags.length > 0) {
    diagnosticLines.push(`• Dhibaatooyinka Maskaxda ee la diiwaangeliyay: ${stats.negativePsychTags.join(', ')}`);
  }
  if (stats.mistakes.length > 0) {
    diagnosticLines.push(`• Khaladaadkii u dambeeyay: ${stats.mistakes.slice(0, 3).join(' | ')}`);
  }

  const punishmentPoints: string[] = [];
  if (hasRevenge || stats.currentLossStreak >= 2) {
    punishmentPoints.push(
      '• CIQAAB 1 (24-Saac Joogsi): Xir chart-ka isla hadda. Ka dib khasaaro isdaba-joog ah ama Revenge Trading, 24 saacadood ha furin wax trade live ah.'
    );
  }
  if (hasFomo) {
    punishmentPoints.push(
      '• CIQAAB 2 (Backtest Edbin ah): Samee 20 chart screenshot oo Backtest ah ka hor inta aadan gelin trade cusub, adigoo sugaya candle close iyo Kill Zone confirmation.'
    );
  }
  if (hasSlMove) {
    punishmentPoints.push(
      '• CIQAAB 3 (Halbeegga Lot Size): Hoos u dhig khatarta (Risk per Trade) 50% saddexda trade ee soo socda ilaa aad ka caddayso inaadan marna taaban Stop Loss-kaaga.'
    );
  }
  if (hasPlanBreak || stats.mistakes.length > 0) {
    punishmentPoints.push(
      '• CIQAAB 4 (Qoraalka Sababta): Ku qor buuggaaga sababta aad u jebisay qorshahaaga iyo saddex sharci oo aadan mar dambe dhaafi karin.'
    );
  }

  if (punishmentPoints.length === 0 && isLosingOrTrouble) {
    punishmentPoints.push(
      '• CIQAAB SHAQO: Dib u eeg 5-tii trade ee u dambeeyay mid mid, hoos u dhig Lot Size-kaaga 50%, oo ha gelin suuqa ilaa aad ka hesho A+ setup leh 1:2+ R:R.'
    );
  }

  const sectionTwo: string[] = [];
  if (isLosingOrTrouble) {
    sectionTwo.push('2. CIQAABTA EDBINTA (ACCOUNTABILITY PUNISHMENT)');
    if (mode === 'chat' && userMessage) {
      sectionTwo.push(`Waxaad tiri: "${userMessage.trim()}"`);
    }
    sectionTwo.push(
      'Runta qadhaadh waa tan: Suuqu ma cafiyo degdeg, cabsi, iyo sharci-jebis. Lacagtaada waxaa ilaaliya edbintaada, ma aha dareenkaaga.'
    );
    sectionTwo.push(...punishmentPoints);
  } else if (stats.totalTrades === 0) {
    sectionTwo.push('2. DIYAARGAROWGA GANACSIGA (PRE-SESSION PROTOCOL)');
    sectionTwo.push(
      'Weli lama gelin wax trades ah akoonkan. Taasi waa fursad dahabi ah oo aad ku bilaabi karto diiwaan nadiif ah oo aan lahayn FOMO iyo Overtrading.'
    );
    sectionTwo.push('• Xaqiiji in khatarta trade-kiiba aysan ka badnayn 0.5% - 1.0%.');
    sectionTwo.push('• Sug London ama New York Kill Zone ka hor inta aadan gujin BUY ama SELL.');
  } else {
    sectionTwo.push('2. XUSUUSINTA EDBINTA (ANTI-OVERCONFIDENCE CHECK)');
    sectionTwo.push(
      `Shaqo wacan! Xisaabtaadu waa togan tahay (${formatCurrency(stats.netProfit, ccy, true)}), laakiin guushu waa imtixaanka kibirka (Overconfidence).`
    );
    sectionTwo.push('• Ha kordhin Lot Size-kaaga si kadis ah sababtoo ah guul ayaad ku jirtaa.');
    sectionTwo.push('• Haddii aad maanta gaarto bartilmaameedka faa’iidada, xir laptop-ka oo ilaali guushaada.');
  }

  const sectionThree = [
    '3. DHIIRRIGELIN & QORSHE CUSUB (MOTIVATION & ACTION PLAN)',
    asksMotivation
      ? 'Xasuusnow: Ganacsade xirfad leh laguma cabbiro hal maalin oo faa’iido ah ama hal khasaaro — waxaa lagu cabbiraa sida uu u ilaaliyo raasamaalkiisa 100 trade oo isku xiga. Xasilloonida maskaxdaadu waa hubkaaga ugu weyn.'
      : isLosingOrTrouble
      ? 'Ha niyad-jabin: khasaaro kasta oo edbin kugu bara waa maalgashi aad u hurtay mustaqbalkaaga trading-ka. Ilaali raasamaalka, yaree lot size-ka, kuna soo noqo suuqa adigoo deggan.'
      : 'Sii wad anshaxaaga! Joogteynta (Consistency) iyo ilaalinta khatarta ayaa kaa dhigaya ganacsade muddo dheer ka macaasha suuqa Forex.',
    '• Qorshaha Xiga: Kaliya qaado setup-yada leh confirmation buuxa, SL sugan, iyo diiwaan-gelin isla markiiba ah.',
  ];

  return [...diagnosticLines, '', ...sectionTwo, '', ...sectionThree].join('\n');
}

export const SomaliAiCoachView: React.FC<SomaliAiCoachViewProps> = ({
  user,
  account,
  analytics,
  trades,
  logs,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestReply, setLatestReply] = useState<string | null>(logs[0]?.reply || null);

  const statsPayload = useMemo<CoachStatsInput>(() => {
    const mistakes = trades
      .map((t) => t.tradingMistakes)
      .filter((m): m is string => Boolean(m && m.trim()))
      .slice(0, 8);

    const negativeTagsSet = new Set<string>();
    const badTags = [
      'Fear',
      'Greed',
      'Stress',
      'FOMO',
      'Revenge Trading',
      'Overtrading',
      'Early Entry',
      'Late Entry',
      'Moving Stop Loss',
      'Closing Early',
      'Ignoring Trading Plan',
    ];
    trades.forEach((t) => {
      (t.psychologyTags || []).forEach((tag) => {
        if (badTags.includes(tag)) negativeTagsSet.add(tag);
      });
    });

    const recentTradesSummary = trades.slice(0, 8).map(
      (t) => `${t.entryDate} ${t.pair} ${t.direction} (${t.netPips >= 0 ? '+' : ''}${t.netPips.toFixed(1)} pips, ${t.netPnl >= 0 ? '+' : ''}${t.netPnl.toFixed(2)})`
    );

    return {
      accountName: account?.name || 'Trading Account',
      currency: account?.currency || 'USD',
      netProfit: analytics.netProfit,
      winRate: analytics.winRate,
      profitFactor: analytics.profitFactor,
      maxDrawdownPct: analytics.maxDrawdownPct,
      currentLossStreak: analytics.streaks.currentLossStreak,
      totalTrades: analytics.totalTrades,
      mistakes,
      negativePsychTags: Array.from(negativeTagsSet),
      recentTradesSummary,
    };
  }, [account, analytics, trades]);

  const callCoach = async (mode: 'audit' | 'chat', customMsg?: string) => {
    setError(null);
    setLoading(true);
    try {
      const reply = generateLocalSomaliCoaching(mode, statsPayload, customMsg);
      setLatestReply(reply);
      const summary =
        mode === 'chat' && customMsg
          ? customMsg.slice(0, 200)
          : `Audit · ${statsPayload.totalTrades} trades · WinRate ${statsPayload.winRate.toFixed(1)}%`;
      await saveAiCoachLog(user.uid, mode, summary, reply);
      if (mode === 'chat') setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save coaching note.');
    } finally {
      setLoading(false);
    }
  };

  const ccy = account?.currency || 'USD';

  return (
    <div className="space-y-6">
      {/* Header & Quick Audit Trigger */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Macallinka Edbinta & Dhiirrigelinta (Somali Coach)
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Falanqayn adag oo Af-Soomaali ah (100% bilaash ah, API la&apos;aan): wixii khalad ah ciqaab shaqo & edbin ayuu kugu qabanayaa, wixii saxan na dhiirrigelin iyo qorshe cusub.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => callCoach('audit')}
          className="px-4 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg hover:opacity-90 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Falanqaynayaa...' : 'Qiimee Xisaabtaada (Somali Audit)'}</span>
        </button>
      </div>

      {/* Live Context Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net P&L</p>
          <p className={`text-lg font-mono font-bold tabular-nums mt-1 ${analytics.netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {formatCurrency(analytics.netProfit, ccy, true)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Win Rate / Trades</p>
          <p className="text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {analytics.winRate.toFixed(1)}% · {analytics.totalTrades}
          </p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Loss Streak</p>
          <p className={`text-lg font-mono font-bold tabular-nums mt-1 ${analytics.streaks.currentLossStreak >= 2 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>
            {analytics.streaks.currentLossStreak} isdaba-joog
          </p>
        </div>
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Negative Psych Tags</p>
          <p className="text-sm font-mono font-semibold text-amber-600 dark:text-amber-400 mt-1 truncate">
            {statsPayload.negativePsychTags.length > 0 ? statsPayload.negativePsychTags.join(', ') : 'Nadiif (0)'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Coaching Output + Direct Somali Prompting */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
            Jawaabta Macallinka & Ciqaabta / Dhiirrigelinta
          </h3>

          {latestReply ? (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.08] text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {latestReply}
            </div>
          ) : (
            <div className="p-8 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.08] text-center text-xs text-slate-500 dark:text-slate-400">
              Guji &ldquo;Qiimee Xisaabtaada (Somali Audit)&rdquo; ama qor su&apos;aal hoose si Macallinka Soomaaliga ah kuu siiyo ciqaab edbin ah ama dhiirrigelin.
            </div>
          )}

          {/* Quick prompts + custom chat */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
            <div className="flex flex-wrap gap-2">
              {[
                'Maanta FOMO ayaan ku galay trade khasaaray, ciqaab iyo edbin i sii!',
                'Revenge trading ayaan sameeyay, sideen u joojiyaa?',
                'Waxaan u baahanahay dhiirrigelin ka hor London Session.',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={loading}
                  onClick={() => callCoach('chat', preset)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 text-left"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim() || loading) return;
                callCoach('chat', question);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Qor waxa aad khaladday (FOMO, Revenge, SL) ama weydii dhiirrigelin..."
                className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Dir</span>
              </button>
            </form>
          </div>
        </div>

        {/* History */}
        <div className="lg:col-span-4 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
            Diiwaanka Tababarka ({logs.length})
          </h3>
          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {logs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Weli lama kaydin fariimo edbin ah.</p>
            ) : (
              logs.map((log) => (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => setLatestReply(log.reply)}
                  className="w-full text-left p-3 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.06] hover:border-sky-500/40 transition-colors space-y-1"
                >
                  <p className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                    {log.mode === 'audit' ? 'Account Audit' : 'Somali Q&A'}
                  </p>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                    {log.promptSummary}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
