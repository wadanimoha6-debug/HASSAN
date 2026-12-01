import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Trade, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';

interface CalendarViewProps {
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  onSelectTrade: (trade: Trade) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  account,
  analytics,
  onSelectTrade,
}) => {
  // Default month to most recent trading month if data exists, else current month
  const initialDate = useMemo(() => {
    const dates = Object.keys(analytics.calendarMap).sort();
    if (dates.length > 0) {
      const last = dates[dates.length - 1];
      return new Date(`${last.slice(0, 7)}-01T00:00:00`);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [analytics.calendarMap]);

  const [viewMonth, setViewMonth] = useState<Date>(initialDate);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const ccy = account?.currency || 'USD';

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthStats = useMemo(() => {
    let pnl = 0;
    let trades = 0;
    let greenDays = 0;
    let redDays = 0;
    for (const [date, d] of Object.entries(analytics.calendarMap)) {
      if (date.startsWith(monthPrefix)) {
        pnl += d.netPnl;
        trades += d.tradesCount;
        if (d.netPnl > 0.005) greenDays += 1;
        else if (d.netPnl < -0.005) redDays += 1;
      }
    }
    return { pnl, trades, greenDays, redDays };
  }, [analytics.calendarMap, monthPrefix]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selectedDayData = selectedDay ? analytics.calendarMap[selectedDay] : null;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setViewMonth(new Date(year, month - 1, 1))}
            className="p-2 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white min-w-[160px] text-center">
            {viewMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
          </h2>
          <button
            type="button"
            onClick={() => setViewMonth(new Date(year, month + 1, 1))}
            className="p-2 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-mono">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Month Net: </span>
            <span className={`font-bold ${monthStats.pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatCurrency(monthStats.pnl, ccy, true)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Trades: </span>
            <span className="text-slate-900 dark:text-white font-semibold">{monthStats.trades}</span>
          </div>
          <div>
            <span className="text-emerald-600 dark:text-emerald-400">{monthStats.greenDays} Green</span>
            <span className="text-slate-400 dark:text-slate-500"> / </span>
            <span className="text-red-600 dark:text-red-400">{monthStats.redDays} Red</span>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0C0F14] text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 py-2.5">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            if (!day) {
              return <div key={idx} className="min-h-[84px] sm:min-h-[104px] border-r border-b border-slate-100 dark:border-white/[0.05] bg-slate-50/70 dark:bg-[#090B0E]/40" />;
            }
            const dateStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
            const data = analytics.calendarMap[dateStr];
            const isWin = data && data.netPnl > 0.005;
            const isLoss = data && data.netPnl < -0.005;
            const isBe = data && Math.abs(data.netPnl) <= 0.005;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDay(dateStr)}
                className={`min-h-[84px] sm:min-h-[104px] p-1.5 sm:p-2.5 border-r border-b border-slate-100 dark:border-white/[0.05] text-left flex flex-col justify-between transition-colors ${
                  isWin
                    ? 'bg-emerald-500/10 dark:bg-emerald-500/[0.08] hover:bg-emerald-500/15 dark:hover:bg-emerald-500/[0.14]'
                    : isLoss
                    ? 'bg-red-500/10 dark:bg-red-500/[0.08] hover:bg-red-500/15 dark:hover:bg-red-500/[0.14]'
                    : isBe
                    ? 'bg-amber-500/10 dark:bg-amber-500/[0.06] hover:bg-amber-500/15 dark:hover:bg-amber-500/[0.12]'
                    : 'bg-white dark:bg-[#11141A] hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-xs font-mono text-slate-600 dark:text-slate-400">{day}</span>
                  {data && (
                    <span className="hidden sm:inline text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {data.tradesCount}T · {data.winRate.toFixed(0)}%
                    </span>
                  )}
                </div>
                {data ? (
                  <div className="space-y-0.5">
                    <p className={`text-[11px] sm:text-sm font-mono font-bold tabular-nums ${isWin ? 'text-emerald-600 dark:text-emerald-400' : isLoss ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-300'}`}>
                      {formatCurrency(data.netPnl, ccy, true)}
                    </p>
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {data.wins}W/{data.losses}L · {data.netPips >= 0 ? '+' : ''}{data.netPips.toFixed(1)}p
                    </p>
                  </div>
                ) : (
                  <span className="text-[10px] text-slate-400 dark:text-slate-600 hidden sm:inline">No trades</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day History Drawer */}
      {selectedDay && (
        <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/15 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
            <div>
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">Trading History · {selectedDay}</h3>
              {selectedDayData ? (
                <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                  {selectedDayData.tradesCount} Trades · Net {formatCurrency(selectedDayData.netPnl, ccy, true)} · {selectedDayData.netPips.toFixed(1)} Pips · {selectedDayData.winRate.toFixed(1)}% Win Rate
                </p>
              ) : (
                <p className="text-xs text-slate-500">No trading activity recorded on this date.</p>
              )}
            </div>
            <button type="button" onClick={() => setSelectedDay(null)} className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedDayData && selectedDayData.trades.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {selectedDayData.trades.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onSelectTrade(t)}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/[0.03] px-2 rounded cursor-pointer text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{t.pair}</span>
                    <span className={`ml-2 font-mono font-semibold ${t.direction === 'BUY' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{t.direction}</span>
                    <span className="ml-2 text-slate-500 dark:text-slate-400">{t.entryTime} · {t.session} · {t.strategy || '—'}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className={t.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-red-600 dark:text-red-400 font-semibold'}>
                      {formatCurrency(t.netPnl, ccy, true)}
                    </span>
                    <span className="ml-3 text-slate-500 dark:text-slate-400">{t.netPips.toFixed(1)}p</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
