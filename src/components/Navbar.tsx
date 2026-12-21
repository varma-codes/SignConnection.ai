import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  Cloud,
  Download,
  History,
  Home,
  LogOut,
  Menu,
  RefreshCw,
  Settings2,
  ShieldCheck,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { AccessibilityMenu } from './AccessibilityMenu';
import { Logo } from './Logo';

const NAV_ITEMS = [
  { to: '/', label: 'Home', mobileLabel: 'Home', icon: Home },
  { to: '/live', label: 'Live Communication', mobileLabel: 'Live', icon: Camera },
  { to: '/gestures', label: 'Gesture Library', mobileLabel: 'Gestures', icon: BookOpen },
  { to: '/history', label: 'History', mobileLabel: 'History', icon: History },
  { to: '/admin', label: 'Manage', mobileLabel: 'Manage', icon: Settings2 },
  { to: '/about', label: 'About & Privacy', mobileLabel: 'Privacy', icon: ShieldCheck },
];

const MOBILE_PRIMARY_TABS = NAV_ITEMS.slice(0, 4);

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { user, isConfigured, openAuthModal, signOut } = useAuth();
  const {
    isOnline,
    pendingCount,
    hasPendingSettingsSync,
    isSyncing,
    lastSyncError,
    retrySync,
  } = useSync();
  const { canPromptInstall, triggerInstall } = usePwaInstall();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    if (mobileOpen) {
      document.addEventListener('keydown', handleEsc);
    }
    return () => document.removeEventListener('keydown', handleEsc);
  }, [mobileOpen]);

  const totalPending = pendingCount + (hasPendingSettingsSync ? 1 : 0);

  return (
    <>
      <header className="gt-safe-top sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-sky-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
          <Link to="/" aria-label="AI GestureTalk Home" className="shrink-0 rounded-xl">
            <Logo size="md" />
          </Link>

          {/* Desktop navigation */}
          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-sky-50 text-sky-800 ring-1 ring-sky-200'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right utility controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Compact connection status indicator */}
            <span
              title={
                !isOnline
                  ? 'Offline — local camera recognition stays active; cloud sync pauses'
                  : totalPending > 0
                    ? `${totalPending} item(s) waiting to sync`
                    : 'Connected to internet'
              }
              className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold sm:inline-flex ${
                !isOnline
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : totalPending > 0
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden xl:inline">
                {!isOnline
                  ? 'Offline'
                  : isSyncing
                    ? 'Syncing...'
                    : totalPending > 0
                      ? `${totalPending} Pending`
                      : 'Online'}
              </span>
            </span>

            {canPromptInstall && (
              <button
                type="button"
                onClick={() => void triggerInstall()}
                aria-label="Install AI GestureTalk App"
                className="gt-btn-secondary hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 transition hover:bg-sky-100 sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Install</span>
              </button>
            )}

            <AccessibilityMenu />

            {isConfigured ? (
              user ? (
                <div className="hidden items-center gap-2 sm:flex">
                  <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="max-w-24 truncate">{user.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    aria-label="Sign out"
                    className="gt-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden xl:inline">Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="gt-btn-secondary hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 sm:inline-flex"
                >
                  <User className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  <span>Cloud Sync</span>
                </button>
              )
            ) : (
              <span
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 xl:inline-flex"
                title="All features work locally without login"
              >
                Guest Mode
              </span>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="gt-btn-secondary inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Global network / backend sync status strip when offline or sync needs attention */}
        {(!isOnline || (Boolean(user) && (totalPending > 0 || Boolean(lastSyncError)))) && (
          <div
            role="status"
            className={`border-t px-4 py-2 text-xs font-semibold ${
              !isOnline
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : lastSyncError
                  ? 'border-rose-200 bg-rose-50 text-rose-950'
                  : 'border-sky-200 bg-sky-50 text-sky-900'
            }`}
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                {!isOnline ? (
                  <>
                    <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Internet offline — local camera &amp; gesture recognition work normally. Cloud sync will retry automatically when reconnected.
                    </span>
                  </>
                ) : lastSyncError ? (
                  <span>Backend sync issue: {lastSyncError}</span>
                ) : (
                  <span>
                    {isSyncing
                      ? 'Syncing pending communication data...'
                      : `${totalPending} local change${totalPending === 1 ? '' : 's'} queued for cloud sync.`}
                  </span>
                )}
              </span>

              {isOnline && Boolean(user) && (totalPending > 0 || Boolean(lastSyncError)) && (
                <button
                  type="button"
                  onClick={() => void retrySync()}
                  disabled={isSyncing}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-sky-800 shadow-2xs ring-1 ring-sky-200 hover:bg-sky-100 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Retry Sync
                </button>
              )}
            </div>
          </div>
        )}

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <nav
            id="mobile-nav-menu"
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-4 py-3 shadow-lg lg:hidden"
          >
            <div className="mb-2.5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                )}
                {isOnline ? 'Internet Connected' : 'Offline (Local Mode)'}
              </span>
              {canPromptInstall && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void triggerInstall();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-2.5 py-1 text-xs font-bold text-white"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Install App
                </button>
              )}
            </div>

            <ul className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex min-h-[48px] items-center gap-3 rounded-xl px-4 py-2.5 text-base font-semibold transition ${
                          isActive
                            ? 'bg-sky-50 text-sky-800 ring-1 ring-sky-200'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`
                      }
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>

            {isConfigured && (
              <div className="mt-3 border-t border-slate-200 pt-3">
                {user ? (
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign Out ({user.email})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal();
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <Cloud className="h-4 w-4" aria-hidden="true" />
                    Sign In for Cloud Sync (Optional)
                  </button>
                )}
              </div>
            )}
          </nav>
        )}
      </header>

      {/* Mobile-First Bottom App Tab Bar */}
      <nav
        aria-label="Mobile quick tabs"
        className="gt-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/95 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-bold transition ${
                    isActive
                      ? 'bg-sky-50 text-sky-800'
                      : 'text-slate-600 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.mobileLabel}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="More options and pages"
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-bold transition ${
              mobileOpen
                ? 'bg-sky-50 text-sky-800'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
