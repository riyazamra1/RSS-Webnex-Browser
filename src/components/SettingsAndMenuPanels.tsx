import { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Rss,
  Download,
  KeyRound,
  ShieldCheck,
  History,
  Settings,
  Plus,
  EyeOff,
  Sun,
  Moon,
  Monitor,
  Smartphone,
  X,
  LogOut,
  CloudUpload,
  ZoomIn,
  ZoomOut,
  Search,
  Share2,
  Printer,
  PanelTop,
  PanelBottom,
  Star,
  Flame,
  Code2,
  Image as ImageIcon,
  ImageOff,
  DownloadCloud,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Maximize2,
  Minimize2,
  RotateCcw,
  FileCode2,
} from 'lucide-react';
import { ASSETS, SEARCH_ENGINES, TRANSLATE_LANGUAGES } from '../lib/constants';
import type {
  BrowserPreferences,
  DrawerPanel,
  SearchEngineId,
  ThemeMode,
} from '../types/browser';

/* ---------------- OVERFLOW MENU SHEET ---------------- */

interface BrowserMenuSheetProps {
  open: boolean;
  isDark: boolean;
  preferences: BrowserPreferences;
  isFavorite: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  closedCount: number;
  isFullscreen: boolean;
  onClose: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: () => void;
  onReopenClosedTab: () => void;
  onToggleFullscreen: () => void;
  onNewTab: (incognito: boolean) => void;
  onOpenPanel: (panel: DrawerPanel) => void;
  onUpdatePrefs: (patch: Partial<BrowserPreferences>) => void;
  onOpenFind: () => void;
  onToggleFavorite: () => void;
  onShareCurrent: () => void;
}

export function BrowserMenuSheet({
  open,
  preferences,
  isFavorite,
  canGoBack,
  canGoForward,
  closedCount,
  isFullscreen,
  onClose,
  onGoBack,
  onGoForward,
  onReload,
  onReopenClosedTab,
  onToggleFullscreen,
  onNewTab,
  onOpenPanel,
  onUpdatePrefs,
  onOpenFind,
  onToggleFavorite,
  onShareCurrent,
}: BrowserMenuSheetProps) {
  if (!open) return null;

  const items: Array<{ label: string; icon: typeof Bookmark; action: () => void }> = [
    { label: 'New tab', icon: Plus, action: () => onNewTab(false) },
    { label: 'Private tab', icon: EyeOff, action: () => onNewTab(true) },
    ...(closedCount > 0
      ? [{ label: `Reopen (${closedCount})`, icon: RotateCcw, action: onReopenClosedTab }]
      : []),
    { label: isFavorite ? 'Saved favorite' : 'Save favorite', icon: Star, action: onToggleFavorite },
    { label: 'Bookmarks', icon: Bookmark, action: () => onOpenPanel('bookmarks') },
    { label: 'Reading list', icon: BookOpen, action: () => onOpenPanel('readingList') },
    { label: 'RSS feeds', icon: Rss, action: () => onOpenPanel('rss') },
    { label: 'Downloads', icon: Download, action: () => onOpenPanel('downloads') },
    { label: 'Passwords', icon: KeyRound, action: () => onOpenPanel('vault') },
    { label: 'VPN & Shield', icon: ShieldCheck, action: () => onOpenPanel('vpn') },
    { label: 'Page Inspector', icon: FileCode2, action: () => onOpenPanel('inspector') },
    { label: 'History & clear', icon: History, action: () => onOpenPanel('history') },
    { label: 'Flash Player', icon: Flame, action: () => onOpenPanel('flash') },
    { label: 'Install to desktop', icon: DownloadCloud, action: () => onOpenPanel('install') },
    { label: 'Find in page', icon: Search, action: onOpenFind },
    { label: 'Share link', icon: Share2, action: onShareCurrent },
    { label: 'Print / PDF', icon: Printer, action: () => window.print() },
    { label: 'Settings & Home', icon: Settings, action: () => onOpenPanel('settings') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 p-4 pb-safe animate-sheet-up max-h-[88dvh] overflow-y-auto kestrel-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Browser Navigation Bar Row (Back, Forward, Reload, Fullscreen) */}
        <div className="grid grid-cols-4 gap-2 mb-2.5">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => {
              onClose();
              onGoBack();
            }}
            aria-label="Back"
            className="h-10 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => {
              onClose();
              onGoForward();
            }}
            aria-label="Forward"
            className="h-10 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:cursor-default"
          >
            <span>Fwd</span>
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onReload();
            }}
            aria-label="Reload"
            className="h-10 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onToggleFullscreen();
            }}
            aria-label="Fullscreen"
            className={`h-10 rounded-xl flex items-center justify-center gap-1 text-xs font-medium cursor-pointer ${
              isFullscreen
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>Full</span>
          </button>
        </div>

        {/* Quick Controls Row: Zoom + Search Bar Position + Mobile/Desktop View */}
        <div className="grid grid-cols-3 gap-2 mb-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between rounded-xl bg-slate-100 dark:bg-slate-900 px-1.5 h-10">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ pageZoom: Math.max(50, preferences.pageZoom - 10) })}
              aria-label="Zoom out"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-slate-800 dark:text-slate-200">
              {preferences.pageZoom}%
            </span>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ pageZoom: Math.min(200, preferences.pageZoom + 10) })}
              aria-label="Zoom in"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({
                searchBarPosition: preferences.searchBarPosition === 'bottom' ? 'top' : 'bottom',
              })
            }
            className="h-10 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 px-2 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {preferences.searchBarPosition === 'bottom' ? (
              <PanelTop className="w-3.5 h-3.5" />
            ) : (
              <PanelBottom className="w-3.5 h-3.5" />
            )}
            <span>{preferences.searchBarPosition === 'bottom' ? 'Bar top' : 'Bar bottom'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdatePrefs({ mobileView: !preferences.mobileView })}
            className={`h-10 rounded-xl px-2 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
              preferences.mobileView
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {preferences.mobileView ? (
              <Smartphone className="w-3.5 h-3.5" />
            ) : (
              <Monitor className="w-3.5 h-3.5" />
            )}
            <span>{preferences.mobileView ? 'Android' : 'PC View'}</span>
          </button>
        </div>

        {/* Engine Quick Row: JavaScript + Images + Flash + Install */}
        <div className="grid grid-cols-2 gap-2 mb-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ javaScriptEnabled: !preferences.javaScriptEnabled })}
            className={`h-9 rounded-xl px-2.5 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
              preferences.javaScriptEnabled
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>JavaScript {preferences.javaScriptEnabled ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ imageViewEnabled: !preferences.imageViewEnabled })}
            className={`h-9 rounded-xl px-2.5 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
              preferences.imageViewEnabled
                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {preferences.imageViewEnabled ? <ImageIcon className="w-3.5 h-3.5" /> : <ImageOff className="w-3.5 h-3.5" />}
            <span>Images {preferences.imageViewEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 mb-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onClose();
                  item.action();
                }}
                className="min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 pl-1">
            Appearance
          </span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
            {[
              { id: 'light' as ThemeMode, icon: Sun, label: 'Light' },
              { id: 'dark' as ThemeMode, icon: Moon, label: 'Dark' },
              { id: 'system' as ThemeMode, icon: Monitor, label: 'System' },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: opt.id })}
                  aria-label={opt.label}
                  className={`min-w-[40px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    preferences.theme === opt.id
                      ? 'bg-white dark:bg-[#1E293B] text-sky-600 dark:text-sky-400 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- SETTINGS PANEL ---------------- */

interface SettingsPanelProps {
  open: boolean;
  preferences: BrowserPreferences;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onClose: () => void;
  onUpdatePrefs: (patch: Partial<BrowserPreferences>) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncLocalToCloud: () => void;
  onOpenPanel: (panel: DrawerPanel) => void;
  onToast: (msg: string) => void;
}

export function SettingsPanel({
  open,
  preferences,
  user,
  onClose,
  onUpdatePrefs,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onOpenPanel,
  onToast,
}: SettingsPanelProps) {
  const [homeDraft, setHomeDraft] = useState(preferences.homeUrl || 'kestrel://newtab');

  if (!open) return null;

  const homePresets = [
    { label: 'Start Page', url: 'kestrel://newtab' },
    { label: 'Shield Report', url: 'kestrel://privacy-check' },
    { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
    { label: 'Hacker News', url: 'https://news.ycombinator.com' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src={ASSETS.brandLogo}
              alt="RSS WEBNEX Browser"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl bg-white object-contain p-1 border border-slate-200 dark:border-slate-700"
            />
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                RSS WEBNEX · By Razeen Smart Solution
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-6">
          {/* Cloud Sync Account */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Sync & Account
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              {user ? (
                <>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {user.displayName || 'Signed in'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {user.email}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onSyncLocalToCloud}
                      className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      <span>Upload local items</span>
                    </button>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    Sign in with Google to sync favorites, bookmarks, shortcuts, reading list, RSS feeds, downloads, and encrypted vault entries across devices.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Edit Home Button */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Home Button Destination
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={homeDraft}
                  onChange={(e) => setHomeDraft(e.target.value)}
                  placeholder="kestrel://newtab or https://..."
                  maxLength={512}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = homeDraft.trim() || 'kestrel://newtab';
                    const normalized =
                      clean.startsWith('kestrel://') || clean.startsWith('http://') || clean.startsWith('https://')
                        ? clean
                        : `https://${clean}`;
                    setHomeDraft(normalized);
                    onUpdatePrefs({ homeUrl: normalized });
                    onToast('Home button updated');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium cursor-pointer"
                >
                  Save
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {homePresets.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      setHomeDraft(preset.url);
                      onUpdatePrefs({ homeUrl: preset.url });
                      onToast(`Home set to ${preset.label}`);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                      preferences.homeUrl === preset.url
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Toolbar Position & Display */}
          <section className="space-y-3">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Address Bar & Display
            </h3>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {(['bottom', 'top'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => onUpdatePrefs({ searchBarPosition: pos })}
                  className={`py-2 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    preferences.searchBarPosition === pos
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Search bar {pos}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Page zoom</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {preferences.pageZoom}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={200}
                step={5}
                value={preferences.pageZoom}
                onChange={(e) => onUpdatePrefs({ pageZoom: Number(e.target.value) })}
                className="w-full accent-sky-600"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {[
                {
                  label: 'Android / Mobile view mode',
                  desc: 'Use handheld width & Android User-Agent (off = PC Desktop)',
                  checked: preferences.mobileView,
                  toggle: () => onUpdatePrefs({ mobileView: !preferences.mobileView }),
                },
                {
                  label: 'JavaScript execution',
                  desc: 'Allow scripts in Live Frame mode (off pauses all JS)',
                  checked: preferences.javaScriptEnabled,
                  toggle: () => onUpdatePrefs({ javaScriptEnabled: !preferences.javaScriptEnabled }),
                },
                {
                  label: 'Image view & loader',
                  desc: 'Show page images and enable full-screen Image Viewer',
                  checked: preferences.imageViewEnabled,
                  toggle: () => onUpdatePrefs({ imageViewEnabled: !preferences.imageViewEnabled }),
                },
                {
                  label: 'Flash Player (Ruffle WASM)',
                  desc: 'Run legacy .swf files safely in WebAssembly',
                  checked: preferences.flashEmulatorEnabled,
                  toggle: () => onUpdatePrefs({ flashEmulatorEnabled: !preferences.flashEmulatorEnabled }),
                },
                {
                  label: 'Force dark mode on web frames',
                  desc: 'Invert light-only embedded sites in dark theme',
                  checked: preferences.forceDarkWeb,
                  toggle: () => onUpdatePrefs({ forceDarkWeb: !preferences.forceDarkWeb }),
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.toggle}
                  className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {row.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {row.desc}
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      row.checked ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPanel('install');
                }}
                className="min-h-[42px] px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <DownloadCloud className="w-4 h-4" />
                <span>Install to desktop</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPanel('history');
                }}
                className="min-h-[42px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear history</span>
              </button>
            </div>
          </section>

          {/* Appearance */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Theme
            </h3>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: mode })}
                  className={`py-2 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    preferences.theme === mode
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </section>

          {/* Search Engine */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Default Search Engine
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {SEARCH_ENGINES.map((engine) => (
                <button
                  key={engine.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ searchEngine: engine.id as SearchEngineId })}
                  className={`w-full flex items-center justify-between px-4 py-3 text-left text-sm cursor-pointer ${
                    preferences.searchEngine === engine.id
                      ? 'bg-sky-50 dark:bg-sky-950/35 text-sky-900 dark:text-sky-200 font-medium'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span>{engine.name}</span>
                  <span className="text-xs font-mono opacity-65">{engine.shortLabel}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => onUpdatePrefs({ searchEngine: 'custom' })}
                className={`w-full flex items-center justify-between px-4 py-3 text-left text-sm cursor-pointer ${
                  preferences.searchEngine === 'custom'
                    ? 'bg-sky-50 dark:bg-sky-950/35 text-sky-900 dark:text-sky-200 font-medium'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <span>Custom URL template</span>
                <span className="text-xs font-mono opacity-65">%s</span>
              </button>
            </div>
            {preferences.searchEngine === 'custom' && (
              <input
                type="text"
                value={preferences.customSearchUrl}
                onChange={(e) => onUpdatePrefs({ customSearchUrl: e.target.value })}
                placeholder="https://example.com/search?q=%s"
                maxLength={300}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            )}
          </section>

          {/* Gesture Controls */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Gesture Controls
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {[
                {
                  label: 'Enable touch gestures',
                  desc: 'Master switch for swipe & pull navigation',
                  checked: preferences.gesturesEnabled,
                  toggle: () => onUpdatePrefs({ gesturesEnabled: !preferences.gesturesEnabled }),
                },
                {
                  label: 'Swipe address bar for tabs',
                  desc: 'Swipe left or right to switch open tabs',
                  checked: preferences.swipeAddressBarTabs,
                  toggle: () => onUpdatePrefs({ swipeAddressBarTabs: !preferences.swipeAddressBarTabs }),
                },
                {
                  label: 'Pull down to refresh',
                  desc: 'Pull from top of any page to reload',
                  checked: preferences.pullToRefresh,
                  toggle: () => onUpdatePrefs({ pullToRefresh: !preferences.pullToRefresh }),
                },
                {
                  label: 'Edge swipe back & forward',
                  desc: 'Swipe inward from edges to navigate history',
                  checked: preferences.edgeBackForward,
                  toggle: () => onUpdatePrefs({ edgeBackForward: !preferences.edgeBackForward }),
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.toggle}
                  className="w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {row.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {row.desc}
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      row.checked ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Privacy, Filtering & Translation */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Privacy & Filtering
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {[
                {
                  label: 'Strip tracking URL parameters',
                  desc: 'Remove utm_*, fbclid, gclid, and ad tags before loading links',
                  checked: preferences.stripTrackingParams,
                  toggle: () => onUpdatePrefs({ stripTrackingParams: !preferences.stripTrackingParams }),
                },
                {
                  label: 'Block pop-ups in web frames',
                  desc: 'Prevent embedded sites from calling window.open()',
                  checked: preferences.popupGuardEnabled,
                  toggle: () => onUpdatePrefs({ popupGuardEnabled: !preferences.popupGuardEnabled }),
                },
                {
                  label: 'Live omnibox suggestions',
                  desc: 'Suggest matching history, bookmarks, tabs, and search queries',
                  checked: preferences.searchSuggestionsEnabled,
                  toggle: () =>
                    onUpdatePrefs({ searchSuggestionsEnabled: !preferences.searchSuggestionsEnabled }),
                },
                {
                  label: 'HTTPS-only mode',
                  desc: 'Automatically upgrade plain http:// links to https://',
                  checked: preferences.httpsOnly,
                  toggle: () => onUpdatePrefs({ httpsOnly: !preferences.httpsOnly }),
                },
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.toggle}
                  className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {row.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {row.desc}
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      row.checked ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </span>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Default translation language
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Used by Reader View translator
                </div>
              </div>
              <select
                value={preferences.translateTargetLang || 'en'}
                onChange={(e) => onUpdatePrefs({ translateTargetLang: e.target.value })}
                aria-label="Default translation language"
                className="rounded-xl px-3 py-1.5 bg-slate-100 dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {TRANSLATE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* PC Keyboard Shortcuts */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              PC Keyboard Shortcuts
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {[
                ['Ctrl/⌘ + T', 'New tab'],
                ['Ctrl/⌘ + W', 'Close tab'],
                ['Ctrl/⌘ + Shift + T', 'Reopen closed'],
                ['Ctrl/⌘ + L', 'Focus address bar'],
                ['Ctrl/⌘ + F', 'Find in page'],
                ['Ctrl/⌘ + R', 'Reload page'],
                ['Ctrl/⌘ + D', 'Bookmark page'],
                ['Alt + ← / →', 'Back / Forward'],
                ['F11', 'Fullscreen'],
              ].map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400 truncate">{desc}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200 shrink-0">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
