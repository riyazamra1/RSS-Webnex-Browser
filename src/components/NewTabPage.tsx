import { useEffect, useState } from 'react';
import {
  Search,
  Mic,
  Plus,
  X,
  EyeOff,
  BookOpen,
  Rss,
  Download,
  KeyRound,
  ShieldCheck,
  Globe,
  Bookmark as BookmarkIcon,
  Star,
  Flame,
  DownloadCloud,
} from 'lucide-react';
import { ASSETS, SEARCH_ENGINES, VPN_REGIONS, extractDomain } from '../lib/constants';
import type {
  Bookmark,
  BrowserPreferences,
  DrawerPanel,
  RssFeed,
  Shortcut,
} from '../types/browser';

interface NewTabPageProps {
  incognito: boolean;
  isDark: boolean;
  preferences: BrowserPreferences;
  shortcuts: Shortcut[];
  favorites: Bookmark[];
  rssFeeds: RssFeed[];
  unreadCount: number;
  bookmarkCount: number;
  feedCount: number;
  downloadCount: number;
  vaultCount: number;
  onNavigate: (input: string) => void;
  onVoiceSearch: () => void;
  onAddShortcut: (title: string, url: string) => void;
  onRemoveShortcut: (id: string) => void;
  onOpenPanel: (panel: DrawerPanel) => void;
  onCycleSearchEngine: () => void;
}

interface HeadlinePreview {
  title: string;
  link: string;
  source: string;
}

const ACCENTS = ['#0F766E', '#0369A1', '#334155', '#C2410C', '#475569', '#991B1B'];

export function NewTabPage({
  incognito,
  isDark,
  preferences,
  shortcuts,
  favorites,
  rssFeeds,
  unreadCount,
  bookmarkCount,
  feedCount,
  downloadCount,
  vaultCount,
  onNavigate,
  onVoiceSearch,
  onAddShortcut,
  onRemoveShortcut,
  onOpenPanel,
  onCycleSearchEngine,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [headlines, setHeadlines] = useState<HeadlinePreview[]>([]);

  const engine =
    SEARCH_ENGINES.find((e) => e.id === preferences.searchEngine) || SEARCH_ENGINES[0];
  const vpnRegion =
    VPN_REGIONS.find((r) => r.id === preferences.vpnRegion) || VPN_REGIONS[0];

  // Fetch top 4 live headlines from the first RSS feed for the New Tab digest
  useEffect(() => {
    if (incognito || rssFeeds.length === 0) {
      setHeadlines([]);
      return;
    }
    let cancelled = false;
    const primary = rssFeeds[0];
    fetch(`/api/rss?url=${encodeURIComponent(primary.url)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { feedTitle?: string; items?: Array<{ title: string; link: string }> } | null) => {
        if (cancelled || !data?.items) return;
        setHeadlines(
          data.items.slice(0, 4).map((item) => ({
            title: item.title,
            link: item.link,
            source: data.feedTitle || primary.title,
          }))
        );
      })
      .catch(() => {
        // non-blocking preview
      });
    return () => {
      cancelled = true;
    };
  }, [incognito, rssFeeds]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onNavigate(query.trim());
      setQuery('');
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    const normalized =
      newUrl.startsWith('http://') ||
      newUrl.startsWith('https://') ||
      newUrl.startsWith('kestrel://')
        ? newUrl.trim()
        : `https://${newUrl.trim()}`;
    onAddShortcut(newTitle.trim(), normalized);
    setNewTitle('');
    setNewUrl('');
    setAdding(false);
  };

  const wallpaper = incognito ? null : isDark ? ASSETS.newTabDark : ASSETS.newTabLight;

  return (
    <div className="relative min-h-full w-full flex flex-col">
      {wallpaper && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={wallpaper}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55 dark:opacity-50"
          />
          <div
            className={
              isDark
                ? 'absolute inset-0 bg-gradient-to-b from-[#0B0F14]/70 via-[#0B0F14]/65 to-[#0B0F14]/92'
                : 'absolute inset-0 bg-gradient-to-b from-[#F4F6F9]/55 via-[#F4F6F9]/75 to-[#F4F6F9]/96'
            }
          />
        </div>
      )}

      <div className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-24 flex flex-col gap-8">
        {/* Focal Heading & Search */}
        <div className="flex flex-col items-center text-center gap-5">
          {incognito ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-800/90 border border-slate-700 flex items-center justify-center text-slate-200">
                <EyeOff className="w-7 h-7" />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-100">
                Private browsing
              </h1>
              <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                Incognito tabs leave no browsing history, cookies, or synced records when closed.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="rounded-2xl bg-white/95 dark:bg-white/95 px-5 py-3 shadow-sm border border-slate-200/80 dark:border-slate-700/60">
                <img
                  src={ASSETS.brandLogo}
                  alt="RSS WEBNEX Browser — By Razeen Smart Solution"
                  referrerPolicy="no-referrer"
                  className="h-16 sm:h-20 w-auto object-contain mx-auto"
                />
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                RSS WEBNEX Browser
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 tabular-nums">
                <span>
                  {preferences.adBlockEnabled
                    ? `${preferences.blockedAdsCount + preferences.blockedTrackersCount} blocked (${preferences.adBlockLevel})`
                    : 'Ad shield off'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {preferences.vpnEnabled ? `VPN ${vpnRegion.city}` : 'VPN off'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{preferences.mobileView ? 'Android view' : 'PC view'}</span>
                <span aria-hidden="true">·</span>
                <span>{preferences.javaScriptEnabled ? 'JS on' : 'JS off'}</span>
                <span aria-hidden="true">·</span>
                <span>{preferences.pageZoom}%</span>
              </p>
            </div>
          )}

          {/* Centered Search Bar */}
          <form onSubmit={handleSubmit} className="w-full max-w-xl">
            <div
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2 backdrop-blur-md transition-colors ${
                incognito
                  ? 'bg-[#181B24]/95 border-slate-700/80 focus-within:border-slate-500'
                  : 'bg-white/90 dark:bg-[#131922]/90 border-slate-200 dark:border-slate-800 shadow-sm focus-within:border-sky-500'
              }`}
            >
              <button
                type="button"
                onClick={onCycleSearchEngine}
                title={`Switch search engine (${engine.name})`}
                className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold font-mono transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                  incognito
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {engine.shortLabel}
              </button>
              <div className="flex-1 flex items-center gap-2 min-w-0">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search or enter web address"
                  aria-label="Search or enter web address"
                  className={`w-full bg-transparent text-sm sm:text-[15px] focus:outline-none ${
                    incognito
                      ? 'text-slate-100 placeholder:text-slate-500'
                      : 'text-slate-900 dark:text-slate-100 placeholder:text-slate-400'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={onVoiceSearch}
                aria-label="Voice search"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                <Mic className="w-[18px] h-[18px]" />
              </button>
            </div>
          </form>
        </div>

        {/* Favorites Strip */}
        {!incognito && favorites.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Favorites
              </h2>
              <button
                type="button"
                onClick={() => onOpenPanel('bookmarks')}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {favorites.slice(0, 4).map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => onNavigate(fav.url)}
                  className="text-left rounded-2xl bg-white/85 dark:bg-[#131922]/85 border border-slate-200/80 dark:border-slate-800/90 hover:border-sky-500/50 px-4 py-3 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <Star className="w-4 h-4 text-amber-500 shrink-0" fill="currentColor" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {fav.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                      {extractDomain(fav.url)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Home Screen Shortcuts Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2
              className={`text-xs font-medium ${
                incognito ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Shortcuts
            </h2>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline min-h-[32px] px-2 cursor-pointer"
            >
              {adding ? 'Cancel' : 'Add shortcut'}
            </button>
          </div>

          {adding && (
            <form
              onSubmit={handleAdd}
              className="rounded-2xl bg-white/95 dark:bg-[#131922]/95 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Label (e.g. GitHub)"
                maxLength={60}
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://github.com"
                maxLength={1024}
                className="flex-[1.4] px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save
              </button>
            </form>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {shortcuts.map((sc, idx) => {
              const letter = (sc.title || extractDomain(sc.url) || '?').charAt(0).toUpperCase();
              const bg = sc.accent || ACCENTS[idx % ACCENTS.length];
              return (
                <div
                  key={sc.id}
                  className="group relative flex flex-col items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(sc.url)}
                    className="w-14 h-14 rounded-2xl flex items-center justify-center font-display text-lg font-semibold text-white transition-transform active:scale-95 hover:-translate-y-0.5 cursor-pointer shadow-sm"
                    style={{ backgroundColor: bg }}
                    aria-label={`Open ${sc.title}`}
                  >
                    {letter}
                  </button>
                  <span
                    className={`text-xs truncate max-w-[84px] text-center ${
                      incognito ? 'text-slate-300' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sc.title}
                  </span>
                  {!incognito && (
                    <button
                      type="button"
                      onClick={() => onRemoveShortcut(sc.id)}
                      aria-label={`Remove ${sc.title}`}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 absolute -top-1 right-1 sm:right-2 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            {!incognito && shortcuts.length < 12 && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex flex-col items-center gap-2 group cursor-pointer"
              >
                <div className="w-14 h-14 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-500 group-hover:border-sky-500 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Add</span>
              </button>
            )}
          </div>
        </section>

        {/* Live RSS Digest Preview */}
        {!incognito && headlines.length > 0 && (
          <section className="rounded-2xl bg-white/85 dark:bg-[#131922]/85 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Rss className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Latest from {headlines[0].source}</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenPanel('rss')}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Open RSS reader
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {headlines.map((item) => (
                <button
                  key={item.link}
                  type="button"
                  onClick={() => onNavigate(item.link)}
                  className="w-full text-left py-2.5 first:pt-1 last:pb-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug line-clamp-1">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                    {extractDomain(item.link)}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Clean Tool Access Grid */}
        {!incognito && (
          <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              {
                id: 'readingList' as DrawerPanel,
                label: 'Reading list',
                meta: unreadCount === 1 ? '1 unread offline' : `${unreadCount} unread offline`,
                icon: BookOpen,
              },
              {
                id: 'rss' as DrawerPanel,
                label: 'RSS feeds',
                meta: `${feedCount} subscribed`,
                icon: Rss,
              },
              {
                id: 'bookmarks' as DrawerPanel,
                label: 'Favorites & Bookmarks',
                meta: `${favorites.length} fav · ${bookmarkCount} saved`,
                icon: BookmarkIcon,
              },
              {
                id: 'downloads' as DrawerPanel,
                label: 'Downloads',
                meta: `${downloadCount} items`,
                icon: Download,
              },
              {
                id: 'vault' as DrawerPanel,
                label: 'Password vault',
                meta: `${vaultCount} encrypted`,
                icon: KeyRound,
              },
              {
                id: 'vpn' as DrawerPanel,
                label: 'VPN & shield',
                meta: preferences.vpnEnabled ? vpnRegion.city : 'Configure routing',
                icon: ShieldCheck,
              },
              {
                id: 'flash' as DrawerPanel,
                label: 'Flash Player',
                meta: preferences.flashEmulatorEnabled ? 'Ruffle WASM ready' : 'Disabled',
                icon: Flame,
              },
              {
                id: 'install' as DrawerPanel,
                label: 'Install to desktop',
                meta: 'Android & PC app',
                icon: DownloadCloud,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenPanel(item.id)}
                  className="text-left rounded-2xl bg-white/85 dark:bg-[#131922]/85 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800/90 hover:border-sky-500/50 dark:hover:border-sky-500/50 p-4 flex flex-col gap-2 transition-colors cursor-pointer"
                >
                  <Icon className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.meta}
                    </div>
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {/* Quiet Gesture Reference Line */}
        <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
          <Globe className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
          {preferences.gesturesEnabled
            ? 'Swipe address bar sideways for tabs · Swipe up/down to dock bar top or bottom'
            : 'Gesture navigation disabled in Settings'}
        </p>
      </div>
    </div>
  );
}
