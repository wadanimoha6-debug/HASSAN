import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  Calendar,
  ChevronDown,
  Clock,
  Crosshair,
  FileText,
  Flame,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  PlusCircle,
  Scale,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  DateRangePreset,
  NavPageId,
  SIDEBAR_NAV_ITEMS,
  ThemeMode,
  TradingAccount,
  UserProfile,
} from '../types/trading.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SidebarLayoutProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  accounts: TradingAccount[];
  activeAccount: TradingAccount | null;
  onSelectAccount: (accountId: string) => void;
  onAddAccount: () => void;
  profile: UserProfile | null;
  dateRange: DateRangePreset;
  onDateRangeChange: (preset: DateRangePreset) => void;
  customStart: string;
  customEnd: string;
  onCustomDateChange: (start: string, end: string) => void;
  onLogout: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAdmin: boolean;
  unreadAlertsCount: number;
  communityBadgeCount?: number;
  children: React.ReactNode;
}

const NAV_ICONS: Record<NavPageId, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  journal: BookOpen,
  'add-trade': PlusCircle,
  history: History,
  pnl: TrendingUp,
  'equity-balance': Activity,
  drawdown: TrendingDown,
  streaks: Flame,
  consistency: Target,
  pips: BarChart3,
  ict: Crosshair,
  calendar: Calendar,
  sessions: Clock,
  strategies: Scale,
  psychology: Brain,
  risk: ShieldAlert,
  deposits: Wallet,
  reports: FileText,
  community: Users,
  support: MessageSquare,
  admin: Shield,
  settings: Settings,
};

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activePage,
  onNavigate,
  accounts,
  activeAccount,
  onSelectAccount,
  onAddAccount,
  profile,
  dateRange,
  onDateRangeChange,
  customStart,
  customEnd,
  onCustomDateChange,
  onLogout,
  theme,
  onToggleTheme,
  isAdmin,
  unreadAlertsCount,
  communityBadgeCount = 0,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);

  const visibleNavItems = SIDEBAR_NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const activeNav = visibleNavItems.find((item) => item.id === activePage);
  const groups = ['Core', 'Performance', 'Execution', 'Discipline', 'Capital', 'Social', 'System'];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0C0F14] border-r border-slate-200 dark:border-white/[0.08]">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => { onNavigate('overview'); setMobileOpen(false); }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 flex items-center justify-center font-display font-extrabold text-xs">
            RR
          </div>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            RISK RAZOR
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Account Selector */}
      <div className="p-3 border-b border-slate-200 dark:border-white/[0.08] relative">
        <button
          type="button"
          onClick={() => setAccountDropdownOpen(!accountDropdownOpen)}
          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#131720] hover:bg-slate-100 dark:hover:bg-[#181D28] border border-slate-200 dark:border-white/10 rounded-lg flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {activeAccount ? activeAccount.name : 'No Account Selected'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {activeAccount
                ? `${activeAccount.accountType} · ${activeAccount.currency} · ${activeAccount.brokerName}`
                : 'Create a trading account'}
            </p>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        {accountDropdownOpen && (
          <div className="absolute left-3 right-3 top-[68px] z-40 bg-white dark:bg-[#151A24] border border-slate-200 dark:border-white/15 rounded-lg shadow-2xl py-1 max-h-72 overflow-y-auto">
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => {
                  onSelectAccount(acc.id);
                  setAccountDropdownOpen(false);
                }}
                className={`w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between gap-2 ${
                  activeAccount?.id === acc.id
                    ? 'bg-slate-100 dark:bg-white/[0.06] text-slate-900 dark:text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{acc.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {acc.accountType} · {acc.currency}
                  </p>
                </div>
                {acc.isDemoWorkspace && (
                  <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 shrink-0">DEMO</span>
                )}
              </button>
            ))}
            <div className="border-t border-slate-200 dark:border-white/10 mt-1 pt-1 px-1">
              <button
                type="button"
                onClick={() => {
                  setAccountDropdownOpen(false);
                  onAddAccount();
                }}
                className="w-full px-2.5 py-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md flex items-center gap-2"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Trading Account
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
        {groups.map((group) => {
          const items = visibleNavItems.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">{group}</p>
              {items.map((item) => {
                const Icon = NAV_ICONS[item.id];
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white dark:text-slate-950' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'support' && unreadAlertsCount > 0 && (
                      <span className="text-[10px] font-mono font-bold text-red-500 shrink-0">
                        {unreadAlertsCount}
                      </span>
                    )}
                    {item.id === 'community' && communityBadgeCount > 0 && (
                      <span className="text-[10px] font-mono font-bold text-sky-500 shrink-0">
                        {communityBadgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Mobile PWA Install inside Drawer */}
      <div className="px-3 pb-2 lg:hidden">
        <PWAInstallButton />
      </div>

      {/* Trader Profile Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => { onNavigate('settings'); setMobileOpen(false); }}
          className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity"
        >
          {profile?.photoDataUrl ? (
            <img
              src={profile.photoDataUrl}
              alt={profile.fullName}
              className="w-8 h-8 rounded-full object-cover border border-slate-300 dark:border-white/15 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#171B23] border border-slate-300 dark:border-white/15 flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              {(profile?.fullName || 'T').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{profile?.fullName || 'Trader'}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">@{profile?.username || 'account'}</p>
          </div>
        </button>
        <button
          type="button"
          onClick={onLogout}
          title="Log out"
          aria-label="Log out"
          className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition-colors shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const presets: DateRangePreset[] = ['7D', '30D', '90D', '6M', '1Y', 'ALL', 'CUSTOM'];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{renderSidebarContent()}</div>
          <div className="flex-1 bg-black/70" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#090B0E]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/[0.08] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-display font-semibold text-slate-900 dark:text-white truncate">
                  {activeNav?.label || 'Overview'}
                </span>
                {activeAccount?.isDemoWorkspace && (
                  <span className="hidden sm:inline text-xs font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap">
                    · Demo Sample Account
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Timeframe Segmented Controls */}
            <div className="hidden xl:flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-lg">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onDateRangeChange(p)}
                  className={`px-2 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap ${
                    dateRange === p
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {dateRange === 'CUSTOM' && (
              <div className="hidden md:flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => onCustomDateChange(e.target.value, customEnd)}
                  className="px-2 py-1 bg-slate-100 dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-md text-xs font-mono text-slate-900 dark:text-white"
                />
                <span className="text-xs text-slate-500">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => onCustomDateChange(customStart, e.target.value)}
                  className="px-2 py-1 bg-slate-100 dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-md text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            )}

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to White Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#11141A] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('support')}
              title="Notifications & Support"
              aria-label="Notifications & Support"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#11141A] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadAlertsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {unreadAlertsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('add-trade')}
              className="px-3 py-2 bg-slate-900 dark:bg-slate-100 hover:opacity-90 text-white dark:text-slate-950 font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Trade</span>
              <span className="sm:hidden">Trade</span>
            </button>
          </div>
        </header>

        {/* Mobile Date Filter Bar */}
        <div className="xl:hidden px-3 py-2 border-b border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0C0F14] flex items-center gap-1.5 overflow-x-auto">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onDateRangeChange(p)}
              className={`px-2.5 py-1 text-xs font-mono rounded-md shrink-0 ${
                dateRange === p
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
