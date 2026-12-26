import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Gauge,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Network,
  Radar,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { useApp } from '../../context/AppContext';
import { db } from '../../lib/firebase';
import { ROLE_LABELS, type NavSection } from '../../types';

const NAV_ITEMS: Array<{ id: NavSection; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', icon: LayoutDashboard },
  { id: 'indicators', icon: FileSpreadsheet },
  { id: 'risk', icon: Gauge },
  { id: 'domains', icon: Globe },
  { id: 'payments', icon: CreditCard },
  { id: 'evidence', icon: ShieldCheck },
  { id: 'verification', icon: UserCheck },
  { id: 'notices', icon: Scale },
  { id: 'map', icon: MapIcon },
  { id: 'assistant', icon: Bot },
  { id: 'graph', icon: Network },
  { id: 'monitoring', icon: Radar },
  { id: 'cases', icon: Briefcase },
  { id: 'analytics', icon: BarChart3 },
  { id: 'reports', icon: FileText },
  { id: 'audit', icon: History },
  { id: 'settings', icon: Settings },
];

export const CommandLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    profile,
    activeSection,
    setActiveSection,
    globalSearch,
    setGlobalSearch,
    theme,
    toggleTheme,
    language,
    setLanguage,
    t,
    handleLogout,
    data,
    refreshData,
    toast,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = data.notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    const unread = data.notifications.filter((n) => !n.read);
    await Promise.all(
      unread.map((n) =>
        updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {})
      )
    );
    await refreshData();
  };

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-[#0A1426] dark:bg-[#050B16] text-slate-200 border-r border-slate-800/80">
      <div className="h-16 px-3 flex items-center justify-between gap-2 border-b border-slate-800/80 shrink-0">
        {!collapsed || isMobile ? (
          <img
            src="/assets/aistudio/logo_transparent_dark.png"
            alt="Agentic AI for Cyber Patrolling & Digital Intelligence"
            className="h-10 w-auto max-w-[186px] object-contain"
          />
        ) : (
          <img
            src="/assets/aistudio/logo_shield_transparent.png"
            alt="Agentic AI Cyber Patrolling"
            className="h-9 w-9 object-contain shrink-0"
          />
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {NAV_ITEMS.map(({ id, icon: Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveSection(id);
                setMobileOpen(false);
              }}
              title={collapsed && !isMobile ? t.nav[id] : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#0B5FFF] text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{t.nav[id]}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 shrink-0">
        {(!collapsed || isMobile) && profile && (
          <div className="mb-2 px-2">
            <p className="text-xs font-medium text-white truncate">{profile.displayName}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {ROLE_LABELS[profile.role] || profile.role}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-rose-950/60 hover:text-rose-200 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span className="truncate">{t.logout}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070E1B] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-full">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white dark:bg-[#0A1426] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                {t.dashboardTitle}
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder={t.globalSearchPlaceholder}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1829] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/30"
            />
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void setLanguage(language === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              {language === 'en' ? 'தமிழ்' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => void toggleTheme()}
              aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={t.notifications}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1829] shadow-lg p-3 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold">{t.notifications}</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllRead()}
                        className="text-[11px] text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
                      >
                        {t.markAllRead}
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {data.notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">{t.noNotifications}</p>
                    ) : (
                      data.notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`p-2 rounded-lg text-xs ${
                            n.read
                              ? 'bg-transparent text-slate-500 dark:text-slate-400'
                              : 'bg-sky-50 dark:bg-sky-950/30 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <p className="font-medium">{n.title}</p>
                          <p className="mt-0.5 text-[11px] opacity-80">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {profile && (
              <button
                type="button"
                onClick={() => setActiveSection('settings')}
                className="hidden sm:inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="w-6 h-6 rounded-md bg-[#0B5FFF] text-white text-[11px] font-semibold flex items-center justify-center">
                  {(profile.displayName || 'A').charAt(0).toUpperCase()}
                </span>
                <span className="text-xs font-medium max-w-[100px] truncate">
                  {profile.displayName}
                </span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1829] px-4 py-3 shadow-lg flex items-center gap-2.5 text-xs">
            <Activity
              className={`w-4 h-4 shrink-0 ${
                toast.type === 'error'
                  ? 'text-rose-500'
                  : toast.type === 'success'
                    ? 'text-emerald-500'
                    : 'text-[#0B5FFF] dark:text-[#06B6D4]'
              }`}
            />
            <span className="text-slate-800 dark:text-slate-200">{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
};
