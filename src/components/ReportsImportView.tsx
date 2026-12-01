import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import { AccountTransaction, Trade, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, formatCurrency } from '../lib/analyticsEngine.ts';
import {
  CsvColumnMapping,
  exportReportToExcel,
  exportReportToPDF,
  exportTradesToCSV,
  ImportValidationRow,
  mapAndValidateCsvRows,
  parseCsvFile,
  ParsedCsvResult,
  ReportType,
} from '../lib/exportService.ts';
import { batchImportTrades } from '../lib/firestoreService.ts';

interface ReportsImportViewProps {
  uid: string;
  account: TradingAccount | null;
  analytics: AccountAnalytics;
  trades: Trade[];
  transactions: AccountTransaction[];
}

const REPORT_TYPES: ReportType[] = [
  'All-Time Performance Report',
  'Daily Report',
  'Weekly Report',
  'Monthly Report',
  'Yearly Report',
  'Strategy Report',
  'Risk Report',
  'Psychology Report',
  'Drawdown Report',
  'Consistency Report',
];

export const ReportsImportView: React.FC<ReportsImportViewProps> = ({
  uid,
  account,
  analytics,
  trades,
  transactions,
}) => {
  const [reportType, setReportType] = useState<ReportType>('All-Time Performance Report');
  const [parsedCsv, setParsedCsv] = useState<ParsedCsvResult | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const ccy = account?.currency || 'USD';

  const validationRows: ImportValidationRow[] = useMemo(() => {
    if (!parsedCsv || !mapping || !account) return [];
    return mapAndValidateCsvRows(parsedCsv.rows, mapping, account, trades);
  }, [parsedCsv, mapping, account, trades]);

  const validNewTrades = useMemo(
    () =>
      validationRows
        .filter((r) => r.trade !== null && (!skipDuplicates || !r.isDuplicate))
        .map((r) => r.trade!),
    [validationRows, skipDuplicates]
  );

  const duplicateCount = validationRows.filter((r) => r.isDuplicate).length;
  const errorCount = validationRows.filter((r) => r.error !== null).length;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(null);
    const res = await parseCsvFile(file);
    setParsedCsv(res);
    setMapping(res.suggestedMapping);
  };

  const handleConfirmImport = async () => {
    if (!account || validNewTrades.length === 0) return;
    setImporting(true);
    setImportStatus(null);
    try {
      const count = await batchImportTrades(uid, validNewTrades);
      setImportStatus(`Successfully imported ${count} trades into ${account.name}. All analytics updated.`);
      setParsedCsv(null);
      setMapping(null);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadSampleTemplate = () => {
    const csv = [
      'Symbol,Type,Open Time,Close Time,Open Price,Close Price,SL,TP,Volume,Commission,Swap,Profit,Strategy,Comment',
      'XAUUSD,BUY,2026-11-28 08:30,2026-11-28 11:15,2640.5,2652.0,2635.5,2655.0,1.0,-7.0,0,1150.0,ICT Silver Bullet,London sweep FVG',
      'EURUSD,SELL,2026-11-29 13:45,2026-11-29 15:10,1.0585,1.0545,1.0605,1.0535,2.0,-14.0,0,800.0,London-NY Liquidity Model,NY killzone short',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'risk_razor_mt5_sample_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Performance Reports Generator */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/[0.08] pb-4">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Institutional Performance Reports</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Export real audited account reports to PDF, Excel (.xlsx), or CSV</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!account}
              onClick={() => account && exportReportToPDF(account, analytics, trades, reportType)}
              className="px-3.5 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-white flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" /> Export PDF
            </button>
            <button
              type="button"
              disabled={!account}
              onClick={() => account && exportReportToExcel(account, analytics, trades, transactions, reportType)}
              className="px-3.5 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-medium rounded-lg hover:bg-slate-200 dark:hover:bg-white/5 flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
            </button>
            <button
              type="button"
              disabled={!account}
              onClick={() => account && exportTradesToCSV(account, trades, reportType)}
              className="px-3.5 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-medium rounded-lg hover:bg-slate-200 dark:hover:bg-white/5 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt}
              type="button"
              onClick={() => setReportType(rt)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                reportType === rt
                  ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300 font-medium'
                  : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {rt}
            </button>
          ))}
        </div>

        {/* Live Report Preview Table */}
        <div className="bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.06] rounded-lg p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">{reportType} Preview · {account?.name}</p>
          {reportType === 'Daily Report' && (
            <div className="overflow-x-auto max-h-60">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400"><th className="py-2">Date</th><th className="py-2 text-right">Trades</th><th className="py-2 text-right">Win %</th><th className="py-2 text-right">Pips</th><th className="py-2 text-right">Net P&L</th></tr></thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  {analytics.dailySeries.map((d) => (
                    <tr key={d.period}><td className="py-2 font-mono">{d.period}</td><td className="py-2 font-mono text-right">{d.trades}</td><td className="py-2 font-mono text-right">{d.winRate}%</td><td className="py-2 font-mono text-right">{d.pips}</td><td className={`py-2 font-mono text-right ${d.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{formatCurrency(d.netPnl, ccy, true)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {reportType === 'Weekly Report' && (
            <div className="overflow-x-auto max-h-60">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400"><th className="py-2">Week</th><th className="py-2 text-right">Trades</th><th className="py-2 text-right">Win %</th><th className="py-2 text-right">Pips</th><th className="py-2 text-right">Net P&L</th></tr></thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  {analytics.weeklySeries.map((d) => (
                    <tr key={d.period}><td className="py-2 font-mono">{d.period}</td><td className="py-2 font-mono text-right">{d.trades}</td><td className="py-2 font-mono text-right">{d.winRate}%</td><td className="py-2 font-mono text-right">{d.pips}</td><td className={`py-2 font-mono text-right ${d.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{formatCurrency(d.netPnl, ccy, true)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(reportType === 'Monthly Report' || reportType === 'Yearly Report') && (
            <div className="overflow-x-auto max-h-60">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400"><th className="py-2">Period</th><th className="py-2 text-right">Trades</th><th className="py-2 text-right">Win %</th><th className="py-2 text-right">Pips</th><th className="py-2 text-right">Net P&L</th></tr></thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  {(reportType === 'Monthly Report' ? analytics.monthlySeries : analytics.yearlySeries).map((d) => (
                    <tr key={d.period}><td className="py-2 font-mono">{d.period}</td><td className="py-2 font-mono text-right">{d.trades}</td><td className="py-2 font-mono text-right">{d.winRate}%</td><td className="py-2 font-mono text-right">{d.pips}</td><td className={`py-2 font-mono text-right ${d.netPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{formatCurrency(d.netPnl, ccy, true)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!['Daily Report', 'Weekly Report', 'Monthly Report', 'Yearly Report'].includes(reportType) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div><p className="text-slate-500 dark:text-slate-400">Net Profit</p><p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">{formatCurrency(analytics.netProfit, ccy, true)}</p></div>
              <div><p className="text-slate-500 dark:text-slate-400">Win Rate</p><p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">{analytics.winRate.toFixed(1)}%</p></div>
              <div><p className="text-slate-500 dark:text-slate-400">Max Drawdown</p><p className="font-mono font-bold text-red-600 dark:text-red-400 mt-0.5">-{analytics.maxDrawdownPct.toFixed(2)}%</p></div>
              <div><p className="text-slate-500 dark:text-slate-400">Consistency Best Day %</p><p className="font-mono font-bold text-sky-600 dark:text-sky-400 mt-0.5">{analytics.consistency.bestDayProfitPct.toFixed(1)}%</p></div>
            </div>
          )}
        </div>
      </div>

      {/* MT5 / Broker CSV Import Engine */}
      <div className="bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] pb-4">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">MT5 & Broker CSV Import</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatic column mapping, duplicate detection, row validation, and instant statistics recalculation
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSampleTemplate}
              className="px-3 py-2 text-xs bg-slate-100 dark:bg-[#171B23] border border-slate-300 dark:border-white/10 rounded-lg text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              Download MT5 CSV Sample
            </button>
            <label className="px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-white cursor-pointer flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Select CSV File
              <input type="file" accept=".csv,text/csv" onChange={handleFileSelect} className="hidden" />
            </label>
          </div>
        </div>

        {importStatus && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
            {importStatus}
          </div>
        )}

        {parsedCsv && mapping && (
          <div className="space-y-5">
            {/* Column Mapping Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {(Object.keys(mapping) as (keyof CsvColumnMapping)[]).map((field) => (
                <div key={field} className="space-y-1">
                  <label className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{field}</label>
                  <select
                    value={mapping[field]}
                    onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                    className="w-full px-2 py-1.5 bg-slate-50 dark:bg-[#090B0E] border border-slate-300 dark:border-white/10 rounded text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">-- Unmapped --</option>
                    {parsedCsv.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>

            {/* Validation Summary & Import Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg">
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <span className="text-slate-900 dark:text-white">Rows: {validationRows.length}</span>
                <span className="text-emerald-600 dark:text-emerald-400">Ready to Import: {validNewTrades.length}</span>
                <span className="text-amber-600 dark:text-amber-400">Duplicates: {duplicateCount}</span>
                <span className="text-red-600 dark:text-red-400">Errors: {errorCount}</span>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
                  Skip Duplicates
                </label>
                <button
                  type="button"
                  disabled={importing || validNewTrades.length === 0}
                  onClick={handleConfirmImport}
                  className="px-4 py-2 bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold text-xs rounded-lg hover:bg-emerald-700 dark:hover:bg-emerald-400 disabled:opacity-50"
                >
                  {importing ? 'Importing...' : `Import ${validNewTrades.length} Trades`}
                </button>
              </div>
            </div>

            {/* Preview Table */}
            <div className="overflow-x-auto max-h-64 border border-slate-200 dark:border-white/[0.06] rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#090B0E] border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Pair</th>
                    <th className="py-2 px-3">Side</th>
                    <th className="py-2 px-3">Lots</th>
                    <th className="py-2 px-3">Pips</th>
                    <th className="py-2 px-3">Net P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {validationRows.slice(0, 50).map((r) => (
                    <tr key={r.rowIndex}>
                      <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">#{r.rowIndex}</td>
                      <td className="py-2 px-3 font-mono">
                        {r.error ? (
                          <span className="text-red-600 dark:text-red-400">Error: {r.error}</span>
                        ) : r.isDuplicate ? (
                          <span className="text-amber-600 dark:text-amber-400">Duplicate</span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400">Valid</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-900 dark:text-white">{r.trade?.pair || '—'}</td>
                      <td className="py-2 px-3 font-mono">{r.trade?.direction || '—'}</td>
                      <td className="py-2 px-3 font-mono">{r.trade?.lotSize ?? '—'}</td>
                      <td className="py-2 px-3 font-mono">{r.trade ? r.trade.netPips.toFixed(1) : '—'}</td>
                      <td className="py-2 px-3 font-mono">{r.trade ? formatCurrency(r.trade.netPnl, ccy, true) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
