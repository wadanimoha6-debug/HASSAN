import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { AccountTransaction, Trade, TradingAccount } from '../types/trading.ts';
import { AccountAnalytics, calculatePips, formatCurrency } from './analyticsEngine.ts';

export type ReportType =
  | 'Daily Report'
  | 'Weekly Report'
  | 'Monthly Report'
  | 'Yearly Report'
  | 'All-Time Performance Report'
  | 'Strategy Report'
  | 'Risk Report'
  | 'Psychology Report'
  | 'Drawdown Report'
  | 'Consistency Report';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTradesToCSV(
  account: TradingAccount,
  trades: Trade[],
  reportType: ReportType
) {
  const rows = trades.map((t) => ({
    Account: account.name,
    Pair: t.pair,
    Direction: t.direction,
    Status: t.status,
    EntryDate: t.entryDate,
    EntryTime: t.entryTime,
    ExitDate: t.exitDate || '',
    ExitTime: t.exitTime || '',
    EntryPrice: t.entryPrice,
    StopLoss: t.stopLoss ?? '',
    TakeProfit: t.takeProfit ?? '',
    ExitPrice: t.exitPrice ?? '',
    LotSize: t.lotSize,
    Session: t.session,
    Timeframe: t.timeframe,
    Strategy: t.strategy || '',
    SetupType: t.setupType || '',
    Commission: t.commission ?? 0,
    Swap: t.swap ?? 0,
    NetPnl: t.netPnl,
    NetPips: t.netPips,
    RMultiple: t.rMultiple,
    ICTTags: (t.ictTags || []).join('; '),
    Psychology: (t.psychologyTags || []).join('; '),
    Notes: t.notes || '',
  }));
  const csv = Papa.unparse(rows);
  const slug = reportType.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `risk_razor_${slug}_${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function exportReportToExcel(
  account: TradingAccount,
  analytics: AccountAnalytics,
  trades: Trade[],
  transactions: AccountTransaction[],
  reportType: ReportType
) {
  const wb = XLSX.utils.book_new();
  const ccy = account.currency;

  const summaryRows = [
    ['RISK RAZOR – Institutional Performance Report', reportType],
    ['Account Name', account.name],
    ['Broker', account.brokerName],
    ['Account Type', account.accountType],
    ['Currency', ccy],
    ['Generated At', new Date().toISOString()],
    [],
    ['Financial Overview', 'Value'],
    ['Starting Balance', analytics.startingBalance],
    ['Current Balance', analytics.currentBalance],
    ['Current Equity', analytics.currentEquity],
    ['Gross Profit', analytics.grossProfit],
    ['Gross Loss', analytics.grossLoss],
    ['Net Trading Profit', analytics.netProfit],
    ['Total Deposits', analytics.totalDeposits],
    ['Total Withdrawals', analytics.totalWithdrawals],
    ['Trading Fees', analytics.tradingFees],
    ['Swap Fees', analytics.swapFees],
    ['ROI %', Number(analytics.roiPct.toFixed(2))],
    [],
    ['Trading Statistics', 'Value'],
    ['Total Trades', analytics.totalTrades],
    ['Win Rate %', Number(analytics.winRate.toFixed(2))],
    ['Profit Factor', Number(analytics.profitFactor.toFixed(2))],
    ['Expectancy', Number(analytics.expectancy.toFixed(2))],
    ['Average R:R', Number(analytics.averageRR.toFixed(2))],
    ['Max Drawdown ($)', Number(analytics.maxDrawdownDollar.toFixed(2))],
    ['Max Drawdown (%)', Number(analytics.maxDrawdownPct.toFixed(2))],
    ['Net Pips', Number(analytics.pips.netPips.toFixed(2))],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Executive Summary');

  const tradeSheetRows = trades.map((t) => ({
    Date: t.exitDate || t.entryDate,
    Time: t.exitTime || t.entryTime,
    Pair: t.pair,
    Direction: t.direction,
    Status: t.status,
    LotSize: t.lotSize,
    EntryPrice: t.entryPrice,
    ExitPrice: t.exitPrice ?? '',
    NetPnl: t.netPnl,
    NetPips: t.netPips,
    RMultiple: t.rMultiple,
    Session: t.session,
    Strategy: t.strategy || '',
    ICTConfluence: (t.ictTags || []).join(', '),
    Psychology: (t.psychologyTags || []).join(', '),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tradeSheetRows), 'Trades');

  const strategyRows = analytics.strategyStats.map((s) => ({
    Strategy: s.name,
    Trades: s.trades,
    WinRatePct: Number(s.winRate.toFixed(2)),
    NetPnl: Number(s.netPnl.toFixed(2)),
    ProfitFactor: Number(s.profitFactor.toFixed(2)),
    AvgRR: Number(s.avgRR.toFixed(2)),
    NetPips: Number(s.netPips.toFixed(2)),
    Expectancy: Number(s.expectancy.toFixed(2)),
    MaxDrawdown: Number(s.maxDrawdown.toFixed(2)),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(strategyRows), 'Strategies');

  const txRows = transactions.map((tx) => ({
    Date: tx.date,
    Time: tx.time,
    Type: tx.type,
    Amount: tx.amount,
    Notes: tx.notes || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txRows), 'CashFlows');

  const slug = reportType.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  XLSX.writeFile(wb, `risk_razor_${slug}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportReportToPDF(
  account: TradingAccount,
  analytics: AccountAnalytics,
  trades: Trade[],
  reportType: ReportType
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const ccy = account.currency;

  doc.setFillColor(12, 15, 20);
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFontSize(18);
  doc.text('RISK RAZOR', 40, 36);
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(`${reportType}  |  ${account.name} (${account.brokerName})  |  ${new Date().toISOString().slice(0, 10)}`, 40, 58);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text('Performance Summary', 40, 114);

  autoTable(doc, {
    startY: 124,
    head: [['Metric', 'Value', 'Metric', 'Value']],
    body: [
      ['Starting Balance', formatCurrency(analytics.startingBalance, ccy), 'Current Equity', formatCurrency(analytics.currentEquity, ccy)],
      ['Net Trading Profit', formatCurrency(analytics.netProfit, ccy, true), 'ROI %', `${analytics.roiPct.toFixed(2)}%`],
      ['Total Trades', String(analytics.closedTradesCount), 'Win Rate', `${analytics.winRate.toFixed(1)}%`],
      ['Profit Factor', analytics.profitFactor.toFixed(2), 'Expectancy', formatCurrency(analytics.expectancy, ccy, true)],
      ['Max Drawdown', `${formatCurrency(analytics.maxDrawdownDollar, ccy)} (${analytics.maxDrawdownPct.toFixed(2)}%)`, 'Net Pips', `${analytics.pips.netPips.toFixed(1)} pips`],
      ['Best Day % of Profit', `${analytics.consistency.bestDayProfitPct.toFixed(1)}%`, 'Discipline Score', `${analytics.consistency.tradingDisciplineScore.toFixed(1)}%`],
    ],
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [17, 20, 26], textColor: [248, 250, 252] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 280;

  if (reportType === 'Strategy Report') {
    doc.text('Strategy Comparison Matrix', 40, finalY + 24);
    autoTable(doc, {
      startY: finalY + 32,
      head: [['Strategy', 'Trades', 'Win %', 'Net P&L', 'PF', 'Avg R:R', 'Net Pips']],
      body: analytics.strategyStats.map((s) => [
        s.name,
        String(s.trades),
        `${s.winRate.toFixed(1)}%`,
        formatCurrency(s.netPnl, ccy, true),
        s.profitFactor.toFixed(2),
        s.avgRR.toFixed(2),
        s.netPips.toFixed(1),
      ]),
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [17, 20, 26] },
    });
  } else {
    doc.text('Trade Ledger (Latest 40)', 40, finalY + 24);
    autoTable(doc, {
      startY: finalY + 32,
      head: [['Date', 'Pair', 'Side', 'Lots', 'Net Pips', 'R:R', 'Net P&L', 'Strategy']],
      body: trades.slice(0, 40).map((t) => [
        t.exitDate || t.entryDate,
        t.pair,
        t.direction,
        String(t.lotSize),
        t.netPips.toFixed(1),
        t.rMultiple.toFixed(2),
        formatCurrency(t.netPnl, ccy, true),
        t.strategy || '-',
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [17, 20, 26] },
    });
  }

  const slug = reportType.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  doc.save(`risk_razor_${slug}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export interface CsvColumnMapping {
  pair: string;
  direction: string;
  entryPrice: string;
  exitPrice: string;
  stopLoss: string;
  takeProfit: string;
  lotSize: string;
  entryDate: string;
  exitDate: string;
  commission: string;
  swap: string;
  netPnl: string;
  strategy: string;
  notes: string;
}

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
  suggestedMapping: CsvColumnMapping;
}

export function parseCsvFile(file: File): Promise<ParsedCsvResult> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields || [];
        const findCol = (candidates: string[]) =>
          headers.find((h) => candidates.some((c) => h.toLowerCase().replace(/[^a-z0-9]/g, '').includes(c))) || '';

        const suggestedMapping: CsvColumnMapping = {
          pair: findCol(['symbol', 'pair', 'instrument', 'asset']),
          direction: findCol(['type', 'side', 'direction', 'cmd']),
          entryPrice: findCol(['openprice', 'entryprice', 'priceopen', 'entry']),
          exitPrice: findCol(['closeprice', 'exitprice', 'priceclose', 'exit']),
          stopLoss: findCol(['sl', 'stoploss']),
          takeProfit: findCol(['tp', 'takeprofit']),
          lotSize: findCol(['volume', 'lots', 'lotsize', 'size', 'qty']),
          entryDate: findCol(['opentime', 'entrydate', 'timeopen', 'date']),
          exitDate: findCol(['closetime', 'exitdate', 'timeclose']),
          commission: findCol(['commission', 'comm', 'fee']),
          swap: findCol(['swap', 'swaps']),
          netPnl: findCol(['profit', 'netpnl', 'pnl', 'pl']),
          strategy: findCol(['strategy', 'setup']),
          notes: findCol(['comment', 'notes', 'memo']),
        };

        resolve({
          headers,
          rows: results.data,
          suggestedMapping,
        });
      },
      error: (err) => reject(err),
    });
  });
}

function splitDateAndTime(raw: string): { date: string; time: string } {
  const cleaned = raw.trim().replace(/\./g, '-');
  const match = cleaned.match(/(\d{4}-\d{2}-\d{2})[T\s]?(\d{2}:\d{2})?/);
  if (match) {
    return { date: match[1], time: match[2] || '09:00' };
  }
  const d = new Date(raw);
  if (!isNaN(d.getTime())) {
    return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
  }
  return { date: new Date().toISOString().slice(0, 10), time: '09:00' };
}

export interface ImportValidationRow {
  rowIndex: number;
  trade: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'> | null;
  isDuplicate: boolean;
  error: string | null;
}

export function mapAndValidateCsvRows(
  rows: Record<string, string>[],
  mapping: CsvColumnMapping,
  account: TradingAccount,
  existingTrades: Trade[]
): ImportValidationRow[] {
  const existingHashes = new Set(
    existingTrades.map(
      (t) =>
        t.importHash ||
        `${t.pair}|${t.direction}|${t.entryDate}|${t.entryTime}|${t.entryPrice}|${t.lotSize}|${t.netPnl.toFixed(2)}`
    )
  );

  return rows.map((row, idx) => {
    try {
      const rawPair = (row[mapping.pair] || '').trim().toUpperCase();
      const rawDir = (row[mapping.direction] || '').trim().toUpperCase();
      const entryPrice = Number(row[mapping.entryPrice]);
      const exitPrice = mapping.exitPrice ? Number(row[mapping.exitPrice]) : entryPrice;
      const lotSize = Number(row[mapping.lotSize]);
      const netPnl = Number(row[mapping.netPnl]);

      if (!rawPair || rawPair.length < 2) {
        return { rowIndex: idx + 1, trade: null, isDuplicate: false, error: 'Missing trading pair/symbol' };
      }
      if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
        return { rowIndex: idx + 1, trade: null, isDuplicate: false, error: `Invalid entry price for ${rawPair}` };
      }
      if (!Number.isFinite(lotSize) || lotSize <= 0) {
        return { rowIndex: idx + 1, trade: null, isDuplicate: false, error: `Invalid lot size for ${rawPair}` };
      }
      if (!Number.isFinite(netPnl)) {
        return { rowIndex: idx + 1, trade: null, isDuplicate: false, error: `Invalid P&L value for ${rawPair}` };
      }

      const direction = rawDir.includes('SELL') || rawDir === 'S' || rawDir === '1' ? 'SELL' : 'BUY';
      const entryDT = splitDateAndTime(row[mapping.entryDate] || '');
      const exitDT = mapping.exitDate && row[mapping.exitDate] ? splitDateAndTime(row[mapping.exitDate]) : entryDT;
      const stopLoss = mapping.stopLoss && row[mapping.stopLoss] ? Number(row[mapping.stopLoss]) : undefined;
      const takeProfit = mapping.takeProfit && row[mapping.takeProfit] ? Number(row[mapping.takeProfit]) : undefined;
      const commission = mapping.commission && row[mapping.commission] ? Math.abs(Number(row[mapping.commission]) || 0) : 0;
      const swap = mapping.swap && row[mapping.swap] ? Number(row[mapping.swap]) || 0 : 0;

      const netPips = Number.isFinite(exitPrice) && exitPrice > 0
        ? calculatePips(rawPair, direction, entryPrice, exitPrice, account)
        : 0;

      const riskAmt =
        stopLoss && stopLoss > 0
          ? Math.max(1, Math.abs(calculatePips(rawPair, direction, entryPrice, stopLoss, account)) * lotSize * 10)
          : account.startingBalance * (account.defaultRiskPct / 100);
      const rMultiple = riskAmt > 0 ? Number((netPnl / riskAmt).toFixed(2)) : 0;

      const importHash = `${rawPair}|${direction}|${entryDT.date}|${entryDT.time}|${entryPrice}|${lotSize}|${netPnl.toFixed(2)}`;
      const isDuplicate = existingHashes.has(importHash);
      existingHashes.add(importHash);

      const trade: Omit<Trade, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
        accountId: account.id,
        pair: rawPair,
        direction,
        status: 'CLOSED',
        entryPrice,
        exitPrice: Number.isFinite(exitPrice) && exitPrice > 0 ? exitPrice : undefined,
        stopLoss: stopLoss && Number.isFinite(stopLoss) ? stopLoss : undefined,
        takeProfit: takeProfit && Number.isFinite(takeProfit) ? takeProfit : undefined,
        lotSize,
        entryDate: entryDT.date,
        entryTime: entryDT.time,
        exitDate: exitDT.date,
        exitTime: exitDT.time,
        session: 'London Session',
        timeframe: '15M',
        commission,
        swap,
        actualProfit: netPnl > 0 ? netPnl + commission : 0,
        actualLoss: netPnl < 0 ? Math.abs(netPnl) : 0,
        netPnl,
        pipsGained: netPips > 0 ? netPips : 0,
        pipsLost: netPips < 0 ? Math.abs(netPips) : 0,
        netPips,
        rMultiple,
        strategy: (mapping.strategy && row[mapping.strategy]) || 'Imported Strategy',
        notes: (mapping.notes && row[mapping.notes]) || 'Imported via CSV',
        importHash,
      };

      return { rowIndex: idx + 1, trade, isDuplicate, error: null };
    } catch (e) {
      return {
        rowIndex: idx + 1,
        trade: null,
        isDuplicate: false,
        error: e instanceof Error ? e.message : 'Row parse error',
      };
    }
  });
}
