import { useEffect, useRef, useState } from 'react';
import {
  Shield,
  ShieldCheck,
  BookOpen,
  Download,
  ExternalLink,
  RefreshCw,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Bookmark as BookmarkIcon,
  Star,
  Globe,
  Check,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  Smartphone,
  Monitor,
  Search,
  X,
  Image as ImageIcon,
  ImageOff,
  Code2,
  DownloadCloud,
  Flame,
  Volume2,
  Square,
  Pause,
  Play,
  Languages,
  Maximize2,
  Minimize2,
  ChevronLeft,
  Info,
} from 'lucide-react';
import {
  ASSETS,
  TRANSLATE_LANGUAGES,
  VPN_REGIONS,
  extractDomain,
  proxyAssetUrl,
} from '../lib/constants';
import type {
  Bookmark,
  BrowserPreferences,
  BrowserTab,
  DrawerPanel,
  RssFeed,
  Shortcut,
  VaultCredential,
} from '../types/browser';
import { NewTabPage } from './NewTabPage';
import { ImageViewerModal } from './ImageViewerModal';

interface BrowserViewportProps {
  tab: BrowserTab;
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
  matchingCredentials: VaultCredential[];
  vaultUnlocked: boolean;
  findOpen: boolean;
  onCloseFind: () => void;
  onDecryptCredential: (cred: VaultCredential) => Promise<string | null>;
  onNavigate: (input: string) => void;
  onReload: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onVoiceSearch: () => void;
  onAddShortcut: (title: string, url: string) => void;
  onRemoveShortcut: (id: string) => void;
  onOpenPanel: (panel: DrawerPanel) => void;
  onCycleSearchEngine: () => void;
  onToggleViewMode: () => void;
  onToggleProxyFrame: () => void;
  onToggleMobileView: () => void;
  onToggleJavaScript: () => void;
  onToggleImages: () => void;
  onChangeZoom: (nextZoom: number) => void;
  onSaveOffline: () => void;
  onBookmarkCurrent: () => void;
  onFavoriteCurrent: () => void;
  onDownloadArticle: () => void;
  onDownloadUrl: (url: string) => void;
  onOpenInstall: () => void;
  isBookmarked: boolean;
  isFavorite: boolean;
  isSavedOffline: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onUpdateTranslateLang: (lang: string) => void;
  onProxyNavigate: (url: string) => void;
  onProxyTitle: (title: string) => void;
  onToast: (msg: string) => void;
}

function ProxiedImage({
  src,
  referer,
  alt,
  className,
}: {
  src: string;
  referer?: string;
  alt: string;
  className: string;
}) {
  const [stage, setStage] = useState<'proxy' | 'direct' | 'failed'>('proxy');
  useEffect(() => {
    setStage('proxy');
  }, [src]);
  if (stage === 'failed') return null;
  const resolved = stage === 'proxy' ? proxyAssetUrl(src, referer) : src;
  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => (s === 'proxy' ? 'direct' : 'failed'))}
      className={className}
    />
  );
}

function highlightMatches(text: string, query: string): React.ReactNode {
  const clean = query.trim();
  if (!clean) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === clean.toLowerCase() ? (
      <mark
        key={idx}
        className="bg-amber-300/80 dark:bg-amber-500/45 text-slate-950 dark:text-white rounded px-0.5"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function BrowserViewport({
  tab,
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
  matchingCredentials,
  vaultUnlocked,
  findOpen,
  onCloseFind,
  onDecryptCredential,
  onNavigate,
  onReload,
  onGoBack,
  onGoForward,
  onVoiceSearch,
  onAddShortcut,
  onRemoveShortcut,
  onOpenPanel,
  onCycleSearchEngine,
  onToggleViewMode,
  onToggleProxyFrame,
  onToggleMobileView,
  onToggleJavaScript,
  onToggleImages,
  onChangeZoom,
  onSaveOffline,
  onBookmarkCurrent,
  onFavoriteCurrent,
  onDownloadArticle,
  onDownloadUrl,
  onOpenInstall,
  isBookmarked,
  isFavorite,
  isSavedOffline,
  isFullscreen,
  onToggleFullscreen,
  onUpdateTranslateLang,
  onProxyNavigate,
  onProxyTitle,
  onToast,
}: BrowserViewportProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; atTop: boolean } | null>(null);
  const [pullOffset, setPullOffset] = useState(0);
  const [edgeFeedback, setEdgeFeedback] = useState<'back' | 'forward' | null>(null);
  const [findQuery, setFindQuery] = useState('');
  const [viewerImageIndex, setViewerImageIndex] = useState<number | null>(null);

  // Read Aloud & Translation state
  const [speechState, setSpeechState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [translating, setTranslating] = useState(false);
  const [translateMenuOpen, setTranslateMenuOpen] = useState(false);
  const [translatedData, setTranslatedData] = useState<{
    lang: string;
    langLabel: string;
    title: string;
    excerpt: string;
    paragraphs: string[];
  } | null>(null);

  // Demo login page state (tests real AES-GCM password vault auto-fill)
  const [demoUser, setDemoUser] = useState('');
  const [demoPass, setDemoPass] = useState('');
  const [demoShowPass, setDemoShowPass] = useState(false);
  const [demoSignedIn, setDemoSignedIn] = useState(false);

  // Reset Read Aloud & Translation when navigating to a different URL
  useEffect(() => {
    setTranslatedData(null);
    setTranslateMenuOpen(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechState('idle');
  }, [tab.url]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechState('idle');
  };

  const startSpeech = (rateOverride?: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Read Aloud is not supported in this browser');
      return;
    }
    const pageTitle = translatedData?.title || tab.pageData?.title || tab.title;
    const bodyText = translatedData
      ? translatedData.paragraphs.join(' ')
      : tab.pageData?.plainText || '';
    const fullText = `${pageTitle}. ${bodyText}`.trim().slice(0, 12000);
    if (!fullText) {
      onToast('No readable text loaded yet — switch to Reader view or wait for page load');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(fullText);
    utterance.rate = rateOverride ?? speechRate;
    utterance.onend = () => setSpeechState('idle');
    utterance.onerror = () => setSpeechState('idle');
    window.speechSynthesis.speak(utterance);
    setSpeechState('playing');
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Read Aloud is not supported in this browser');
      return;
    }
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
      setSpeechState('paused');
    } else if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
    } else {
      startSpeech();
    }
  };

  const handleCycleSpeechRate = () => {
    const rates = [1, 1.25, 1.5, 0.85];
    const next = rates[(rates.indexOf(speechRate) + 1) % rates.length];
    setSpeechRate(next);
    if (speechState !== 'idle') {
      startSpeech(next);
    }
  };

  const handleTranslatePage = async (targetLang: string) => {
    setTranslateMenuOpen(false);
    if (!tab.pageData) {
      onToast('Load page content first to translate');
      return;
    }
    onUpdateTranslateLang(targetLang);
    const textBlocks = tab.pageData.blocks
      .filter((b) => b.type !== 'img' && b.text.trim().length > 0)
      .slice(0, 40)
      .map((b) => b.text);
    if (textBlocks.length === 0 && !tab.pageData.title) {
      onToast('No readable text found to translate');
      return;
    }
    setTranslating(true);
    try {
      const resp = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLang,
          title: tab.pageData.title,
          excerpt: tab.pageData.excerpt,
          texts: textBlocks,
        }),
      });
      const data = (await resp.json()) as {
        title?: string;
        excerpt?: string;
        texts?: string[];
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Translation failed');
      const langMeta = TRANSLATE_LANGUAGES.find((l) => l.code === targetLang);
      setTranslatedData({
        lang: targetLang,
        langLabel: langMeta?.label || targetLang.toUpperCase(),
        title: data.title || tab.pageData.title,
        excerpt: data.excerpt || tab.pageData.excerpt,
        paragraphs: Array.isArray(data.texts) ? data.texts : textBlocks,
      });
      if (tab.viewMode !== 'reader') {
        onToggleViewMode();
      }
      onToast(`Translated to ${langMeta?.label || targetLang}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Translation failed');
    } finally {
      setTranslating(false);
    }
  };

  // Sync URL & title when user clicks links inside the isolated proxy iframe
  useEffect(() => {
    if (tab.viewMode !== 'frame') return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string; title?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'webnex-nav' && typeof data.url === 'string') {
        try {
          const parsed = new URL(data.url);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            onProxyNavigate(parsed.toString());
          }
        } catch {
          // ignore malformed urls
        }
      } else if (data.type === 'webnex-title' && typeof data.title === 'string') {
        const clean = data.title.trim().slice(0, 200);
        if (clean) onProxyTitle(clean);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onProxyNavigate, onProxyTitle, tab.viewMode]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!preferences.gesturesEnabled) return;
    const t = e.touches[0];
    const atTop = (scrollRef.current?.scrollTop ?? 0) <= 2;
    touchStartRef.current = { x: t.clientX, y: t.clientY, atTop };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!preferences.gesturesEnabled || !touchStartRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;

    if (preferences.pullToRefresh && touchStartRef.current.atTop && dy > 10 && Math.abs(dy) > Math.abs(dx)) {
      setPullOffset(Math.min(72, dy * 0.55));
    }

    if (preferences.edgeBackForward && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (touchStartRef.current.x < 36 && dx > 48 && tab.backStack.length > 0) {
        setEdgeFeedback('back');
      } else if (touchStartRef.current.x > window.innerWidth - 36 && dx < -48 && tab.forwardStack.length > 0) {
        setEdgeFeedback('forward');
      }
    }
  };

  const handleTouchEnd = () => {
    if (pullOffset >= 52) {
      onReload();
      onToast('Page refreshed');
    }
    if (edgeFeedback === 'back') onGoBack();
    if (edgeFeedback === 'forward') onGoForward();
    setPullOffset(0);
    setEdgeFeedback(null);
    touchStartRef.current = null;
  };

  const handleAutofill = async (cred: VaultCredential) => {
    const plain = await onDecryptCredential(cred);
    if (!plain) {
      onOpenPanel('vault');
      onToast('Unlock Password Vault to auto-fill');
      return;
    }
    setDemoUser(cred.username);
    setDemoPass(plain);
    onToast(`Auto-filled credentials for ${cred.siteName}`);
  };

  const matchCount = (() => {
    const q = findQuery.trim().toLowerCase();
    if (!q || !tab.pageData) return 0;
    const hay = `${tab.pageData.title} ${tab.pageData.plainText}`.toLowerCase();
    let count = 0;
    let idx = hay.indexOf(q);
    while (idx !== -1 && count < 500) {
      count += 1;
      idx = hay.indexOf(q, idx + q.length);
    }
    return count;
  })();

  const readerSurface = (() => {
    if (preferences.readerTheme === 'sepia') return 'bg-[#F5EFE2] text-[#352C21]';
    if (preferences.readerTheme === 'light') return 'bg-white text-slate-900';
    if (preferences.readerTheme === 'dark') return 'bg-[#0F141B] text-slate-100';
    return 'bg-[#F8FAFC] dark:bg-[#0D1219] text-slate-900 dark:text-slate-100';
  })();

  const vpnRegion = VPN_REGIONS.find((r) => r.id === preferences.vpnRegion) || VPN_REGIONS[0];
  const zoomScale = Math.max(0.5, Math.min(2, preferences.pageZoom / 100));

  const wrapperClass = preferences.mobileView
    ? 'w-full max-w-[420px] mx-auto min-h-full border-x border-slate-300/70 dark:border-slate-800 shadow-lg bg-white dark:bg-[#0D1219]'
    : 'w-full min-h-full';

  return (
    <div
      ref={scrollRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`relative flex-1 overflow-y-auto overflow-x-hidden kestrel-scroll ${
        tab.incognito
          ? 'bg-[#101218] text-slate-100'
          : preferences.mobileView
            ? 'bg-slate-200/70 dark:bg-[#06090D]'
            : 'bg-[#F4F6F9] dark:bg-[#0B0F14]'
      }`}
    >
      {/* Find in Page Bar */}
      {findOpen && (
        <div className="sticky top-0 z-30 bg-white dark:bg-[#141B26] border-b border-slate-200 dark:border-slate-700 px-3 py-2 flex items-center gap-2 shadow-sm">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find in page..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
          />
          {findQuery && (
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {matchCount} match{matchCount === 1 ? '' : 'es'}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setFindQuery('');
              onCloseFind();
            }}
            aria-label="Close find in page"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pull to refresh indicator */}
      {pullOffset > 6 && (
        <div
          className="fixed left-1/2 -translate-x-1/2 top-16 z-30 w-10 h-10 rounded-full bg-white dark:bg-[#18202C] border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center pointer-events-none"
          style={{ transform: `translate(-50%, ${pullOffset * 0.4}px)` }}
        >
          <RefreshCw
            className={`w-4 h-4 text-sky-600 dark:text-sky-400 ${pullOffset >= 52 ? 'animate-spin' : ''}`}
          />
        </div>
      )}

      {/* Edge gesture visual feedback */}
      {edgeFeedback && (
        <div
          className={`fixed top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-sky-600 text-white shadow-lg flex items-center justify-center pointer-events-none ${
            edgeFeedback === 'back' ? 'left-3' : 'right-3'
          }`}
        >
          <ArrowRight className={`w-5 h-5 ${edgeFeedback === 'back' ? 'rotate-180' : ''}`} />
        </div>
      )}

      <div className={wrapperClass}>
        {/* 1. New Tab */}
        {tab.url === 'kestrel://newtab' && (
          <NewTabPage
            incognito={tab.incognito}
            isDark={isDark}
            preferences={preferences}
            shortcuts={shortcuts}
            favorites={favorites}
            rssFeeds={rssFeeds}
            unreadCount={unreadCount}
            bookmarkCount={bookmarkCount}
            feedCount={feedCount}
            downloadCount={downloadCount}
            vaultCount={vaultCount}
            onNavigate={onNavigate}
            onVoiceSearch={onVoiceSearch}
            onAddShortcut={onAddShortcut}
            onRemoveShortcut={onRemoveShortcut}
            onOpenPanel={onOpenPanel}
            onCycleSearchEngine={onCycleSearchEngine}
          />
        )}

        {/* 2. Interactive Demo Login Page */}
        {tab.url === 'kestrel://demo-login' && (
          <div className="min-h-full w-full max-w-md mx-auto px-5 pt-12 pb-28 flex flex-col gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-sky-600 dark:text-sky-400">
                kestrel://demo-login
              </p>
              <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                Auto-fill sandbox
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Save a login for <span className="font-mono text-xs">kestrel://demo-login</span> in your Password Vault, then tap auto-fill below.
              </p>
            </div>

            {matchingCredentials.length > 0 && (
              <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {vaultUnlocked
                      ? 'Matching vault credentials ready'
                      : 'Unlock vault to auto-fill'}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {matchingCredentials.map((cred) => (
                    <button
                      key={cred.id}
                      type="button"
                      onClick={() => handleAutofill(cred)}
                      className="w-full text-left px-3 py-2.5 rounded-xl bg-white dark:bg-[#131922] border border-sky-200/70 dark:border-sky-800/50 hover:border-sky-500 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {cred.siteName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                          {cred.username}
                        </div>
                      </div>
                      <span className="text-xs font-medium text-sky-600 dark:text-sky-400 shrink-0">
                        {vaultUnlocked ? 'Fill' : 'Unlock'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!demoUser.trim() || !demoPass) return;
                setDemoSignedIn(true);
                onToast('Signed into sandbox session');
              }}
              className="rounded-2xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
            >
              {demoSignedIn ? (
                <div className="py-4 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 mx-auto flex items-center justify-center">
                    <Check className="w-6 h-6" />
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Signed in
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                    {demoUser}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDemoSignedIn(false);
                      setDemoPass('');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Username or email
                    </label>
                    <input
                      type="text"
                      value={demoUser}
                      onChange={(e) => setDemoUser(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={demoShowPass ? 'text' : 'password'}
                        value={demoPass}
                        onChange={(e) => setDemoPass(e.target.value)}
                        placeholder="Enter or auto-fill password"
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <button
                        type="button"
                        onClick={() => setDemoShowPass((v) => !v)}
                        aria-label={demoShowPass ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 cursor-pointer"
                      >
                        {demoShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </form>

            <button
              type="button"
              onClick={() => onOpenPanel('vault')}
              className="text-sm font-medium text-sky-600 dark:text-sky-400 hover:underline self-start cursor-pointer"
            >
              Open Password Vault to add or manage logins
            </button>
          </div>
        )}

        {/* 3. Shield & Privacy Inspector Page */}
        {tab.url === 'kestrel://privacy-check' && (
          <div className="min-h-full w-full max-w-3xl mx-auto px-5 pt-10 pb-28 space-y-6">
            <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131922]">
              <div className="relative h-44 sm:h-52 w-full">
                <img
                  src={ASSETS.vpnNetwork}
                  alt="Minimalist frosted glass prisms symbolizing encrypted routing"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent flex flex-col justify-end p-6">
                  <p className="text-xs font-mono text-sky-300">RSS WEBNEX Shield</p>
                  <h1 className="font-display text-2xl font-semibold text-white">
                    Shield & tunnel report
                  </h1>
                </div>
              </div>
              <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-6 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-2xl font-display font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {preferences.blockedAdsCount}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Ads stripped</div>
                </div>
                <div>
                  <div className="text-2xl font-display font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {preferences.blockedTrackersCount}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Trackers blocked</div>
                </div>
                <div>
                  <div className="text-2xl font-display font-semibold capitalize text-slate-900 dark:text-slate-100">
                    {preferences.adBlockLevel}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Blocker mode</div>
                </div>
                <div>
                  <div className="text-2xl font-display font-semibold text-slate-900 dark:text-slate-100">
                    {preferences.vpnEnabled ? vpnRegion.code : 'Off'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {preferences.vpnEnabled ? vpnRegion.city : 'VPN tunnel'}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Ad & tracker blocking</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Reader View fetches HTML server-side with DNT/GPC headers and removes ad networks, tracking pixels, and analytics scripts. Strict mode also strips cookie overlays and popups.
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Client-side password vault</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Vault credentials are encrypted in your browser with AES-GCM 256-bit keys derived via PBKDF2 before syncing to cloud storage.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onOpenPanel('vpn')}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium cursor-pointer"
              >
                Open VPN & leak test
              </button>
              <button
                type="button"
                onClick={() => onNavigate('https://www.eff.org')}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Test shield on eff.org
              </button>
            </div>
          </div>
        )}

        {/* 4. External Web Page (Reader View or Live Frame) */}
        {!tab.url.startsWith('kestrel://') && (
          <div className={`min-h-full w-full flex flex-col ${tab.viewMode === 'reader' ? readerSurface : ''}`}>
            {/* Slim contextual page toolbar */}
            <div className="sticky top-0 z-20 flex items-center justify-between gap-2 px-2.5 sm:px-4 py-2 bg-white/92 dark:bg-[#111720]/92 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 overflow-x-auto kestrel-scroll">
              <div className="flex items-center gap-1 min-w-0 shrink">
                {tab.backStack.length > 0 && (
                  <button
                    type="button"
                    onClick={onGoBack}
                    aria-label="Back"
                    className="sm:hidden min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenPanel('inspector')}
                  title="Page info, media sniffer & HTML source"
                  className="flex items-center gap-1.5 min-w-0 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {preferences.adBlockEnabled ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Shield className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <span className="text-xs text-slate-700 dark:text-slate-300 truncate tabular-nums">
                    {extractDomain(tab.url)}
                    {tab.pageData && preferences.adBlockEnabled && tab.pageData.blockedAds + tab.pageData.blockedTrackers > 0
                      ? ` · ${tab.pageData.blockedAds + tab.pageData.blockedTrackers} blocked`
                      : ''}
                  </span>
                  <Info className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.max(50, preferences.pageZoom - 10))}
                  aria-label="Zoom out"
                  className="min-w-[30px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeZoom(100)}
                  title="Reset zoom"
                  className="text-[11px] font-mono tabular-nums px-1 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {preferences.pageZoom}%
                </button>
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.min(200, preferences.pageZoom + 10))}
                  aria-label="Zoom in"
                  className="min-w-[30px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onToggleMobileView}
                  aria-label={preferences.mobileView ? 'Switch to PC desktop view' : 'Switch to Android mobile view'}
                  title={preferences.mobileView ? 'PC Desktop view' : 'Android Mobile view'}
                  className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {preferences.mobileView ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={onToggleJavaScript}
                  aria-label={preferences.javaScriptEnabled ? 'Disable JavaScript' : 'Enable JavaScript'}
                  title={`JavaScript ${preferences.javaScriptEnabled ? 'ON' : 'OFF'}`}
                  className={`px-1.5 min-h-[32px] rounded-lg flex items-center gap-1 text-[11px] font-mono cursor-pointer ${
                    preferences.javaScriptEnabled
                      ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                      : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{preferences.javaScriptEnabled ? 'JS' : 'NoJS'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleImages}
                  aria-label={preferences.imageViewEnabled ? 'Hide images' : 'Show images'}
                  title={`Images ${preferences.imageViewEnabled ? 'ON' : 'OFF'}`}
                  className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center cursor-pointer ${
                    preferences.imageViewEnabled
                      ? 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      : 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                  }`}
                >
                  {preferences.imageViewEnabled ? <ImageIcon className="w-3.5 h-3.5" /> : <ImageOff className="w-3.5 h-3.5" />}
                </button>

                {tab.pageData && (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleSpeech}
                      aria-label={speechState === 'playing' ? 'Pause read aloud' : 'Read aloud'}
                      title="Read page aloud"
                      className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center cursor-pointer ${
                        speechState !== 'idle'
                          ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {speechState === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setTranslateMenuOpen((v) => !v)}
                        disabled={translating}
                        aria-label="Translate page"
                        title="Translate page"
                        className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center cursor-pointer ${
                          translatedData
                            ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40'
                            : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Languages className={`w-3.5 h-3.5 ${translating ? 'animate-pulse' : ''}`} />
                      </button>
                      {translateMenuOpen && (
                        <div className="fixed right-4 top-24 z-40 w-44 rounded-2xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 space-y-0.5">
                          <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Translate Reader View
                          </div>
                          {TRANSLATE_LANGUAGES.map((lang) => (
                            <button
                              key={lang.code}
                              type="button"
                              onClick={() => handleTranslatePage(lang.code)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                                translatedData?.lang === lang.code
                                  ? 'bg-sky-600 text-white font-medium'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {lang.label}
                            </button>
                          ))}
                          {translatedData && (
                            <button
                              type="button"
                              onClick={() => {
                                setTranslatedData(null);
                                setTranslateMenuOpen(false);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            >
                              Show original
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={onOpenInstall}
                  aria-label="Install website to desktop"
                  title="Install site to desktop / home screen"
                  className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <DownloadCloud className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onToggleViewMode}
                  className="px-2 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  {tab.viewMode === 'reader' ? 'Live Frame' : 'Reader'}
                </button>

                <button
                  type="button"
                  onClick={onFavoriteCurrent}
                  aria-label={isFavorite ? 'Remove favorite' : 'Save favorite'}
                  className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isFavorite
                      ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
                </button>

                <button
                  type="button"
                  onClick={onBookmarkCurrent}
                  aria-label={isBookmarked ? 'Bookmarked' : 'Bookmark page'}
                  className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isBookmarked
                      ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookmarkIcon className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
                </button>

                {tab.pageData && (
                  <>
                    <button
                      type="button"
                      onClick={onSaveOffline}
                      aria-label="Save to offline reading list"
                      className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        isSavedOffline
                          ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadArticle}
                      aria-label="Download article as Markdown"
                      className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
                  title={isFullscreen ? 'Exit fullscreen (F11)' : 'Fullscreen (F11)'}
                  className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>

                <a
                  href={tab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open in external browser tab"
                  className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {speechState !== 'idle' && (
              <div className="px-4 py-2 bg-sky-50 dark:bg-sky-950/40 border-b border-sky-200/70 dark:border-sky-800/60 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-sky-900 dark:text-sky-200 font-medium">
                  <Volume2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{speechState === 'playing' ? 'Reading page aloud' : 'Read Aloud paused'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCycleSpeechRate}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {speechRate}x
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleSpeech}
                    aria-label={speechState === 'playing' ? 'Pause' : 'Resume'}
                    className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center cursor-pointer"
                  >
                    {speechState === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={stopSpeech}
                    aria-label="Stop read aloud"
                    className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {tab.loading && (
              <div className="h-0.5 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className="h-full w-1/3 bg-sky-500 animate-progress-sweep" />
              </div>
            )}

            {tab.viewMode === 'frame' ? (
              <div className="flex-1 flex flex-col min-h-[72vh] overflow-auto">
                {(() => {
                  const usingProxy = tab.useProxyFrame !== false;
                  const targetFrameUrl = tab.frameUrl || tab.url;
                  const frameSrc = usingProxy
                    ? `/api/proxy-page?url=${encodeURIComponent(targetFrameUrl)}&adblock=${preferences.adBlockLevel}&device=${preferences.mobileView ? 'mobile' : 'desktop'}&vpn=${preferences.vpnEnabled}&js=${preferences.javaScriptEnabled}&images=${preferences.imageViewEnabled}&popups=${preferences.popupGuardEnabled ? 'block' : 'allow'}`
                    : targetFrameUrl;
                  // CRITICAL SECURITY: proxied same-origin HTML must NOT get allow-same-origin
                  const sandboxAttr = usingProxy
                    ? preferences.javaScriptEnabled
                      ? 'allow-scripts allow-forms allow-popups'
                      : 'allow-forms allow-popups'
                    : preferences.javaScriptEnabled
                      ? 'allow-scripts allow-same-origin allow-forms allow-popups'
                      : 'allow-forms allow-popups';
                  return (
                    <>
                      {!preferences.javaScriptEnabled && (
                        <div className="px-4 py-1.5 text-xs bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-b border-amber-200/70 dark:border-amber-800/60 flex items-center justify-between gap-2">
                          <span>JavaScript is paused in this tab for faster, private browsing.</span>
                          <button
                            type="button"
                            onClick={onToggleJavaScript}
                            className="font-semibold underline whitespace-nowrap cursor-pointer"
                          >
                            Enable JS
                          </button>
                        </div>
                      )}
                      <iframe
                        key={`${tab.id}-${targetFrameUrl}-${tab.frameNonce || 0}-${usingProxy ? 'p' : 'd'}-${preferences.javaScriptEnabled}-${preferences.imageViewEnabled}-${preferences.adBlockLevel}-${preferences.mobileView}-${preferences.popupGuardEnabled}`}
                        src={frameSrc}
                        title={tab.title}
                        sandbox={sandboxAttr}
                        className="flex-1 w-full min-h-[75vh] bg-white border-0 origin-top-left"
                        style={{
                          filter:
                            isDark && preferences.forceDarkWeb
                              ? 'invert(0.92) hue-rotate(180deg)'
                              : undefined,
                          transform: zoomScale !== 1 ? `scale(${zoomScale})` : undefined,
                          width: zoomScale !== 1 ? `${100 / zoomScale}%` : '100%',
                        }}
                      />
                      <div className="px-4 py-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0D1219] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {usingProxy
                            ? 'Protected proxy frame (ad-blocked, JS isolated).'
                            : 'Direct embed frame (sites with X-Frame-Options may block it).'}
                        </span>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={onToggleProxyFrame}
                            className="text-sky-600 dark:text-sky-400 font-medium whitespace-nowrap cursor-pointer"
                          >
                            {usingProxy ? 'Try direct frame' : 'Use proxy frame'}
                          </button>
                          <button
                            type="button"
                            onClick={onToggleViewMode}
                            className="text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap cursor-pointer"
                          >
                            Reader view
                          </button>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : tab.loading && !tab.pageData ? (
              <div className="max-w-2xl w-full mx-auto px-6 py-14 space-y-5">
                <div className="h-4 w-28 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-9 w-3/4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="space-y-3 pt-4">
                  <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-4 w-11/12 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                </div>
              </div>
            ) : tab.error ? (
              <div className="max-w-md w-full mx-auto px-6 py-16 text-center space-y-4">
                <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
                <h2 className="font-display text-lg font-semibold">Could not load clean view</h2>
                <p className="text-sm opacity-75 leading-relaxed">{tab.error}</p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onReload}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium cursor-pointer"
                  >
                    Try again
                  </button>
                  <a
                    href={tab.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-sm font-medium"
                  >
                    Open site directly
                  </a>
                </div>
              </div>
            ) : tab.pageData ? (
              <article
                className={`max-w-[68ch] w-full mx-auto px-5 sm:px-8 pt-10 pb-28 ${
                  preferences.readerFont === 'serif' ? 'font-serif' : 'font-sans'
                }`}
                style={{
                  fontSize: `${Math.round(preferences.readerFontSize * zoomScale)}px`,
                  lineHeight: 1.72,
                }}
              >
                <header className="space-y-3 mb-8 font-sans">
                  {translatedData && (
                    <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-sky-900 dark:text-sky-200 font-medium">
                        Translated to {translatedData.langLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTranslatedData(null)}
                        className="text-sky-700 dark:text-sky-300 font-semibold hover:underline cursor-pointer"
                      >
                        Show original
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs opacity-65 tabular-nums">
                    <span>{tab.pageData.siteName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tab.pageData.readMinutes} min read</span>
                    <span aria-hidden="true">·</span>
                    <span>{tab.pageData.wordCount} words</span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight tracking-tight">
                    {highlightMatches(translatedData?.title || tab.pageData.title, findQuery)}
                  </h1>
                  {(translatedData?.excerpt || tab.pageData.excerpt) && (
                    <p className="text-sm sm:text-base opacity-75 leading-relaxed">
                      {highlightMatches(translatedData?.excerpt || tab.pageData.excerpt, findQuery)}
                    </p>
                  )}
                  {(tab.pageData.blockedDomains.length > 0 || tab.pageData.blockedAds + tab.pageData.blockedTrackers > 0) && (
                    <div className="text-xs opacity-70 pt-1">
                      Shield ({preferences.adBlockLevel}) stripped {tab.pageData.blockedAds} ads and {tab.pageData.blockedTrackers} trackers
                      {tab.pageData.blockedDomains.length > 0
                        ? ` (${tab.pageData.blockedDomains.slice(0, 3).join(', ')})`
                        : ''}
                      .
                    </div>
                  )}
                </header>

                {/* Built-in Image Viewer Strip */}
                {preferences.imageViewEnabled && tab.pageData.images && tab.pageData.images.length > 0 && (
                  <section className="mb-8 font-sans space-y-2.5">
                    <div className="flex items-center justify-between text-xs opacity-70">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Page images ({tab.pageData.images.length})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewerImageIndex(0)}
                        className="text-sky-600 dark:text-sky-400 font-medium hover:underline cursor-pointer"
                      >
                        Open Image Viewer
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 kestrel-scroll">
                      {tab.pageData.images.slice(0, 12).map((img, i) => (
                        <button
                          key={img.src}
                          type="button"
                          onClick={() => setViewerImageIndex(i)}
                          className="relative w-28 h-20 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-700/70 shrink-0 bg-slate-200/50 dark:bg-slate-800 hover:border-sky-500 transition-colors cursor-pointer"
                        >
                          <ProxiedImage
                            src={img.src}
                            referer={tab.url}
                            alt={img.alt || `Image ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {!preferences.imageViewEnabled && (tab.pageData.totalImages || 0) > 0 && (
                  <div className="mb-6 font-sans rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 opacity-75">
                      <ImageOff className="w-3.5 h-3.5" />
                      <span>{tab.pageData.totalImages} images hidden to save data</span>
                    </span>
                    <button
                      type="button"
                      onClick={onToggleImages}
                      className="text-sky-600 dark:text-sky-400 font-medium cursor-pointer"
                    >
                      Show images
                    </button>
                  </div>
                )}

                <div className="space-y-5">
                  {translatedData ? (
                    translatedData.paragraphs.map((para, idx) => (
                      <p key={idx}>{highlightMatches(para, findQuery)}</p>
                    ))
                  ) : tab.pageData.blocks.length === 0 ? (
                    <div className="font-sans rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#131922]/80 p-5 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        <span>Interactive web app detected</span>
                      </div>
                      <p className="text-sm opacity-75 leading-relaxed">
                        {preferences.javaScriptEnabled
                          ? 'Open Live Frame mode to render this site with our isolated ad-blocked proxy.'
                          : 'JavaScript is currently disabled. Enable JavaScript and open Live Frame mode to interact with this site.'}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (!preferences.javaScriptEnabled) onToggleJavaScript();
                            onToggleViewMode();
                          }}
                          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium cursor-pointer"
                        >
                          {preferences.javaScriptEnabled ? 'Load Live Frame' : 'Enable JS & Load Live Frame'}
                        </button>
                        {tab.url.toLowerCase().endsWith('.swf') && (
                          <button
                            type="button"
                            onClick={() => onOpenPanel('flash')}
                            className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Flame className="w-3.5 h-3.5" />
                            <span>Run in Flash Player</span>
                          </button>
                        )}
                        <a
                          href={tab.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-medium"
                        >
                          Open directly
                        </a>
                      </div>
                    </div>
                  ) : (
                    tab.pageData.blocks.map((block, idx) => {
                      if (block.type === 'img' && block.src) {
                        if (!preferences.imageViewEnabled) return null;
                        const imgIdx = (tab.pageData?.images || []).findIndex((im) => im.src === block.src);
                        return (
                          <figure key={idx} className="my-5 font-sans">
                            <button
                              type="button"
                              onClick={() => {
                                if (imgIdx >= 0) setViewerImageIndex(imgIdx);
                              }}
                              className="block w-full rounded-2xl overflow-hidden bg-slate-200/50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 cursor-pointer"
                            >
                              <ProxiedImage
                                src={block.src}
                                referer={tab.url}
                                alt={block.text || 'Article image'}
                                className="w-full max-h-[480px] object-contain mx-auto"
                              />
                            </button>
                            {block.text && (
                              <figcaption className="mt-2 text-xs opacity-65 text-center">
                                {block.text}
                              </figcaption>
                            )}
                          </figure>
                        );
                      }
                      const content = highlightMatches(block.text, findQuery);
                      if (block.type === 'h2') {
                        return (
                          <h2 key={idx} className="font-display text-xl font-semibold pt-4 leading-snug">
                            {content}
                          </h2>
                        );
                      }
                      if (block.type === 'h3') {
                        return (
                          <h3 key={idx} className="font-display text-lg font-semibold pt-2 leading-snug">
                            {content}
                          </h3>
                        );
                      }
                      if (block.type === 'quote') {
                        return (
                          <blockquote key={idx} className="italic opacity-85 px-4 py-3 rounded-xl bg-slate-500/8">
                            {content}
                          </blockquote>
                        );
                      }
                      if (block.type === 'li') {
                        return (
                          <p key={idx} className="pl-4">
                            — {content}
                          </p>
                        );
                      }
                      return <p key={idx}>{content}</p>;
                    })
                  )}
                </div>

                {tab.pageData.links.length > 0 && (
                  <section className="mt-12 pt-6 border-t border-slate-300/40 dark:border-slate-700/60 font-sans space-y-3">
                    <h3 className="text-xs font-medium opacity-65">Links on this page</h3>
                    <div className="flex flex-col gap-1">
                      {tab.pageData.links.slice(0, 8).map((link) => (
                        <button
                          key={link.url}
                          type="button"
                          onClick={() => onNavigate(link.url)}
                          className="text-left py-2 px-3 rounded-xl hover:bg-slate-500/10 transition-colors cursor-pointer"
                        >
                          <div className="text-sm font-medium text-sky-600 dark:text-sky-400 truncate">
                            {link.label}
                          </div>
                          <div className="text-xs opacity-60 truncate font-mono">
                            {extractDomain(link.url)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </article>
            ) : null}
          </div>
        )}
      </div>

      {/* Full-Screen Image Viewer Lightbox */}
      <ImageViewerModal
        images={tab.pageData?.images || []}
        initialIndex={viewerImageIndex}
        onClose={() => setViewerImageIndex(null)}
        onDownloadUrl={onDownloadUrl}
        onToast={onToast}
      />
    </div>
  );
}
