import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  Mic,
  MoreVertical,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  X,
  EyeOff,
  Sun,
  Moon,
  Lock,
  DownloadCloud,
  Globe,
  Search,
  Bookmark as BookmarkIcon,
  History as HistoryIcon,
  Layers,
  Pin,
} from 'lucide-react';
import {
  ASSETS,
  DEFAULT_BOOKMARKS,
  DEFAULT_PREFERENCES,
  DEFAULT_RSS_FEEDS,
  DEFAULT_SHORTCUTS,
  SEARCH_ENGINES,
  TAB_GROUP_COLORS,
  extractDomain,
  generateId,
  resolveOmniboxInput,
  stripTrackingParameters,
} from './lib/constants';
import {
  createVaultVerifier,
  decryptSecret,
  encryptSecret,
  verifyVaultPassphrase,
} from './lib/cryptoVault';
import { auth, signInWithGoogle, signOutAccount } from './lib/firebase';
import {
  addHistoryEntryCloud,
  deleteDocCloud,
  loadPreferencesCloud,
  mapBookmark,
  mapDownloadItem,
  mapHistoryEntry,
  mapReadingArticle,
  mapRssFeed,
  mapShortcut,
  mapVaultCredential,
  savePreferencesCloud,
  subscribeUserCollection,
  toggleReadingArticleReadCloud,
  upsertBookmarkCloud,
  upsertDownloadCloud,
  upsertReadingArticleCloud,
  upsertRssFeedCloud,
  upsertShortcutCloud,
  upsertVaultCredentialCloud,
} from './lib/firestoreSync';
import type {
  Bookmark,
  BrowserPreferences,
  BrowserTab,
  DownloadCategory,
  DownloadItem,
  DrawerPanel,
  FetchedPageData,
  HistoryEntry,
  ReadingArticle,
  RssFeed,
  Shortcut,
  TabGroup,
  TabGroupColor,
  ThemeMode,
  VaultCredential,
} from './types/browser';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrowserViewport } from './components/BrowserViewport';
import { TabSwitcherPanel } from './components/TabSwitcherPanel';
import { VpnShieldPanel } from './components/VpnShieldPanel';
import { PasswordVaultPanel } from './components/PasswordVaultPanel';
import { RssReaderPanel } from './components/RssReaderPanel';
import {
  BookmarksPanel,
  DownloadsPanel,
  HistoryPanel,
  ReadingListPanel,
  type ClearDataOptions,
} from './components/LibraryPanels';
import {
  BrowserMenuSheet,
  SettingsPanel,
} from './components/SettingsAndMenuPanels';
import { VoiceSearchOverlay } from './components/VoiceSearchOverlay';
import { FlashPlayerPanel } from './components/FlashPlayerPanel';
import { InstallAppModal } from './components/InstallAppModal';
import { PageInspectorPanel } from './components/PageInspectorPanel';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';

const STORAGE_KEYS = {
  prefs: 'kestrel_prefs_v1',
  bookmarks: 'kestrel_bookmarks_v1',
  shortcuts: 'kestrel_shortcuts_v1',
  readingList: 'kestrel_reading_v1',
  rssFeeds: 'kestrel_rss_v1',
  downloads: 'kestrel_downloads_v1',
  vault: 'kestrel_vault_v1',
  history: 'kestrel_history_v1',
  groups: 'kestrel_tab_groups_v1',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function inferDownloadCategory(fileName: string, mime: string): DownloadCategory {
  const lower = `${fileName} ${mime}`.toLowerCase();
  if (/(pdf|doc|txt|md|csv|json|xml|text\/)/.test(lower)) return 'documents';
  if (/(png|jpg|jpeg|webp|gif|mp4|mp3|wav|image\/|video\/|audio\/)/.test(lower)) return 'media';
  if (/(zip|tar|gz|7z|rar)/.test(lower)) return 'archives';
  return 'other';
}

function createTab(url = 'kestrel://newtab', incognito = false, groupId: string | null = null): BrowserTab {
  return {
    id: generateId('tab'),
    url,
    title:
      url === 'kestrel://newtab'
        ? incognito
          ? 'Private Tab'
          : 'New Tab'
        : url === 'kestrel://demo-login'
          ? 'Auto-fill sandbox'
          : url === 'kestrel://privacy-check'
            ? 'Shield report'
            : extractDomain(url),
    incognito,
    groupId: incognito ? null : groupId,
    backStack: [],
    forwardStack: [],
    loading: false,
    error: null,
    viewMode: 'frame',
    useProxyFrame: true,
    frameUrl: url,
    frameNonce: 0,
    pageData: null,
    lastActiveAt: Date.now(),
  };
}

function KestrelApp() {
  const isOnline = useOnlineStatus();
  const { isInstalled } = usePWAInstall();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [preferences, setPreferences] = useState<BrowserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...readLocal<Partial<BrowserPreferences>>(STORAGE_KEYS.prefs, {}),
  }));

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createTab('kestrel://newtab', false)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => '');
  const [tabGroups, setTabGroups] = useState<TabGroup[]>(() =>
    readLocal<TabGroup[]>(STORAGE_KEYS.groups, [
      { id: 'grp_research', name: 'Research', color: 'sky', collapsed: false },
    ])
  );

  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() =>
    readLocal<Bookmark[]>(STORAGE_KEYS.bookmarks, DEFAULT_BOOKMARKS)
  );
  const [shortcuts, setShortcuts] = useState<Shortcut[]>(() =>
    readLocal<Shortcut[]>(STORAGE_KEYS.shortcuts, DEFAULT_SHORTCUTS)
  );
  const [readingList, setReadingList] = useState<ReadingArticle[]>(() =>
    readLocal<ReadingArticle[]>(STORAGE_KEYS.readingList, [])
  );
  const [rssFeeds, setRssFeeds] = useState<RssFeed[]>(() =>
    readLocal<RssFeed[]>(STORAGE_KEYS.rssFeeds, DEFAULT_RSS_FEEDS)
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(() =>
    readLocal<DownloadItem[]>(STORAGE_KEYS.downloads, [])
  );
  const [vaultItems, setVaultItems] = useState<VaultCredential[]>(() =>
    readLocal<VaultCredential[]>(STORAGE_KEYS.vault, [])
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readLocal<HistoryEntry[]>(STORAGE_KEYS.history, [])
  );

  const [activePanel, setActivePanel] = useState<DrawerPanel>('none');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [omniboxText, setOmniboxText] = useState('');
  const [omniboxFocused, setOmniboxFocused] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );

  const omniboxRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const prefSaveTimerRef = useRef<number | null>(null);
  const downloadControllersRef = useRef<Map<string, AbortController>>(new Map());
  const barTouchRef = useRef<{ x: number; y: number } | null>(null);

  const effectiveActiveTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  useEffect(() => {
    if (!activeTabId && tabs[0]) {
      setActiveTabId(tabs[0].id);
    }
  }, [activeTabId, tabs]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // System theme tracking & Tailwind .dark class toggle
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark =
    effectiveActiveTab?.incognito ||
    preferences.theme === 'dark' ||
    (preferences.theme === 'system' && systemDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Persist local state
  useEffect(() => writeLocal(STORAGE_KEYS.prefs, preferences), [preferences]);
  useEffect(() => writeLocal(STORAGE_KEYS.groups, tabGroups), [tabGroups]);
  useEffect(() => {
    if (!user) writeLocal(STORAGE_KEYS.bookmarks, bookmarks);
  }, [bookmarks, user]);
  useEffect(() => {
    if (!user) writeLocal(STORAGE_KEYS.shortcuts, shortcuts);
  }, [shortcuts, user]);
  useEffect(() => {
    if (!user) writeLocal(STORAGE_KEYS.readingList, readingList);
  }, [readingList, user]);
  useEffect(() => {
    if (!user) writeLocal(STORAGE_KEYS.rssFeeds, rssFeeds);
  }, [rssFeeds, user]);
  useEffect(() => {
    if (!user) {
      writeLocal(
        STORAGE_KEYS.downloads,
        downloads.filter((d) => d.status !== 'active').slice(0, 60)
      );
    }
  }, [downloads, user]);
  useEffect(() => {
    if (!user) writeLocal(STORAGE_KEYS.vault, vaultItems);
  }, [vaultItems, user]);
  useEffect(() => {
    if (!user) writeLocal(STORAGE_KEYS.history, history.slice(0, 100));
  }, [history, user]);

  // Sync omnibox text with active tab
  useEffect(() => {
    if (!omniboxFocused && effectiveActiveTab) {
      setOmniboxText(
        effectiveActiveTab.url === 'kestrel://newtab'
          ? ''
          : effectiveActiveTab.url
      );
    }
  }, [effectiveActiveTab, omniboxFocused]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setVaultKey(null);
    });
    return unsub;
  }, []);

  // Firestore real-time subscriptions when authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    loadPreferencesCloud(uid)
      .then((cloudPrefs) => {
        if (cloudPrefs) {
          setPreferences((prev) => ({ ...prev, ...cloudPrefs }));
        }
      })
      .catch(() => {
        // handled inside loadPreferencesCloud
      });

    const unsubs = [
      subscribeUserCollection(uid, 'bookmarks', 120, mapBookmark, (items) => {
        setBookmarks(items.sort((a, b) => b.createdAt - a.createdAt));
      }),
      subscribeUserCollection(uid, 'shortcuts', 24, mapShortcut, (items) => {
        setShortcuts(items.sort((a, b) => a.sortOrder - b.sortOrder));
      }),
      subscribeUserCollection(uid, 'readingList', 80, mapReadingArticle, (items) => {
        setReadingList(items.sort((a, b) => b.createdAt - a.createdAt));
      }),
      subscribeUserCollection(uid, 'rssFeeds', 30, mapRssFeed, (items) => {
        setRssFeeds(items.sort((a, b) => b.createdAt - a.createdAt));
      }),
      subscribeUserCollection(uid, 'downloads', 80, mapDownloadItem, (items) => {
        setDownloads(items.sort((a, b) => b.createdAt - a.createdAt));
      }),
      subscribeUserCollection(uid, 'vault', 100, mapVaultCredential, (items) => {
        setVaultItems(items.sort((a, b) => b.createdAt - a.createdAt));
      }),
      subscribeUserCollection(uid, 'history', 100, mapHistoryEntry, (items) => {
        setHistory(items.sort((a, b) => b.visitedAt - a.visitedAt));
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid]);

  // Debounced preference update (both local and Firestore when signed in)
  const updatePreferences = useCallback(
    (patch: Partial<BrowserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        if (uid) {
          if (prefSaveTimerRef.current) window.clearTimeout(prefSaveTimerRef.current);
          prefSaveTimerRef.current = window.setTimeout(() => {
            savePreferencesCloud(uid, next).catch(() => {});
          }, 1000);
        }
        return next;
      });
    },
    [uid]
  );

  // Page fetcher for external HTTP(S) URLs
  const fetchPageForTab = useCallback(
    async (tabId: string, targetUrl: string, recordHistory: boolean) => {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, loading: true, error: null, pageData: null } : t
        )
      );

      try {
        const fetchUrl = `/api/fetch-page?url=${encodeURIComponent(targetUrl)}&adblock=${preferences.adBlockLevel}&device=${preferences.mobileView ? 'mobile' : 'desktop'}&vpn=${preferences.vpnEnabled}&js=${preferences.javaScriptEnabled}&images=${preferences.imageViewEnabled}`;
        const resp = await fetch(fetchUrl);
        const data = (await resp.json()) as FetchedPageData & { error?: string };
        if (!resp.ok) {
          throw new Error(data.error || 'Could not load this webpage.');
        }

        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId && t.url === targetUrl
              ? {
                  ...t,
                  title: data.title || extractDomain(targetUrl),
                  loading: false,
                  error: null,
                  pageData: data,
                }
              : t
          )
        );

        if (preferences.adBlockEnabled && (data.blockedAds > 0 || data.blockedTrackers > 0)) {
          setPreferences((prev) => {
            const next = {
              ...prev,
              blockedAdsCount: prev.blockedAdsCount + data.blockedAds,
              blockedTrackersCount: prev.blockedTrackersCount + data.blockedTrackers,
            };
            if (uid) {
              if (prefSaveTimerRef.current) window.clearTimeout(prefSaveTimerRef.current);
              prefSaveTimerRef.current = window.setTimeout(() => {
                savePreferencesCloud(uid, next).catch(() => {});
              }, 1200);
            }
            return next;
          });
        }

        if (recordHistory) {
          const entry: HistoryEntry = {
            id: generateId('his'),
            title: data.title || extractDomain(targetUrl),
            url: targetUrl,
            visitedAt: Date.now(),
          };
          if (uid) {
            addHistoryEntryCloud(uid, entry).catch(() => {});
          } else {
            setHistory((prev) => [entry, ...prev.filter((h) => h.url !== targetUrl)].slice(0, 100));
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch webpage.';
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, loading: false, error: msg } : t
          )
        );
      }
    },
    [
      preferences.adBlockEnabled,
      preferences.adBlockLevel,
      preferences.imageViewEnabled,
      preferences.javaScriptEnabled,
      preferences.mobileView,
      preferences.vpnEnabled,
      uid,
    ]
  );

  // Navigate active tab
  const navigateTab = useCallback(
    (rawInput: string, pushHistory = true) => {
      if (!effectiveActiveTab) return;
      let resolved = resolveOmniboxInput(
        rawInput,
        preferences.searchEngine,
        preferences.customSearchUrl
      );
      if (preferences.httpsOnly && resolved.startsWith('http://')) {
        resolved = resolved.replace(/^http:\/\//i, 'https://');
      }
      if (preferences.stripTrackingParams && /^https?:\/\//i.test(resolved)) {
        const cleaned = stripTrackingParameters(resolved);
        if (cleaned.removedCount > 0) {
          resolved = cleaned.url;
          showToast(
            `Stripped ${cleaned.removedCount} tracking param${cleaned.removedCount === 1 ? '' : 's'}`
          );
        }
      }

      const tabId = effectiveActiveTab.id;
      const isInternal = resolved.startsWith('kestrel://');
      const nextTitle =
        resolved === 'kestrel://newtab'
          ? effectiveActiveTab.incognito
            ? 'Private Tab'
            : 'New Tab'
          : resolved === 'kestrel://demo-login'
            ? 'Auto-fill sandbox'
            : resolved === 'kestrel://privacy-check'
              ? 'Shield report'
              : extractDomain(resolved);

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== tabId) return t;
          const nextBack =
            pushHistory && t.url !== resolved
              ? [...t.backStack.slice(-24), t.url]
              : t.backStack;
          return {
            ...t,
            url: resolved,
            title: nextTitle,
            backStack: nextBack,
            forwardStack: pushHistory ? [] : t.forwardStack,
            loading: !isInternal,
            error: null,
            pageData: isInternal ? null : t.pageData,
            viewMode: 'frame',
            useProxyFrame: true,
            frameUrl: resolved,
            frameNonce: (t.frameNonce || 0) + 1,
            lastActiveAt: Date.now(),
          };
        })
      );

      setOmniboxFocused(false);
      setOmniboxText(resolved === 'kestrel://newtab' ? '' : resolved);

      if (!isInternal) {
        if (resolved.toLowerCase().endsWith('.swf') && preferences.flashEmulatorEnabled) {
          setActivePanel('flash');
          showToast('Open the .SWF URL in Flash Player');
        }
        fetchPageForTab(tabId, resolved, !effectiveActiveTab.incognito);
      }
    },
    [
      effectiveActiveTab,
      fetchPageForTab,
      preferences.customSearchUrl,
      preferences.flashEmulatorEnabled,
      preferences.httpsOnly,
      preferences.searchEngine,
      preferences.stripTrackingParams,
      showToast,
    ]
  );

  const handleReload = useCallback(() => {
    if (!effectiveActiveTab || effectiveActiveTab.url.startsWith('kestrel://')) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === effectiveActiveTab.id
          ? { ...t, frameUrl: t.url, frameNonce: (t.frameNonce || 0) + 1 }
          : t
      )
    );
    fetchPageForTab(effectiveActiveTab.id, effectiveActiveTab.url, false);
  }, [effectiveActiveTab, fetchPageForTab]);

  const handleGoBack = useCallback(() => {
    if (!effectiveActiveTab || effectiveActiveTab.backStack.length === 0) return;
    const prevUrl = effectiveActiveTab.backStack[effectiveActiveTab.backStack.length - 1];
    const tabId = effectiveActiveTab.id;
    const isInternal = prevUrl.startsWith('kestrel://');
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId
          ? {
              ...t,
              url: prevUrl,
              frameUrl: prevUrl,
              frameNonce: (t.frameNonce || 0) + 1,
              title: prevUrl === 'kestrel://newtab' ? 'New Tab' : extractDomain(prevUrl),
              backStack: t.backStack.slice(0, -1),
              forwardStack: [...t.forwardStack, t.url],
              loading: !isInternal,
              error: null,
              pageData: null,
            }
          : t
      )
    );
    if (!isInternal) fetchPageForTab(tabId, prevUrl, false);
  }, [effectiveActiveTab, fetchPageForTab]);

  const handleGoForward = useCallback(() => {
    if (!effectiveActiveTab || effectiveActiveTab.forwardStack.length === 0) return;
    const nextUrl = effectiveActiveTab.forwardStack[effectiveActiveTab.forwardStack.length - 1];
    const tabId = effectiveActiveTab.id;
    const isInternal = nextUrl.startsWith('kestrel://');
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId
          ? {
              ...t,
              url: nextUrl,
              frameUrl: nextUrl,
              frameNonce: (t.frameNonce || 0) + 1,
              title: nextUrl === 'kestrel://newtab' ? 'New Tab' : extractDomain(nextUrl),
              backStack: [...t.backStack, t.url],
              forwardStack: t.forwardStack.slice(0, -1),
              loading: !isInternal,
              error: null,
              pageData: null,
            }
          : t
      )
    );
    if (!isInternal) fetchPageForTab(tabId, nextUrl, false);
  }, [effectiveActiveTab, fetchPageForTab]);

  // Sync tab URL/history when the user clicks a link inside the proxied iframe without restarting it
  const handleProxyNavigate = useCallback(
    (nextUrl: string) => {
      if (!effectiveActiveTab) return;
      const tabId = effectiveActiveTab.id;
      const prevUrl = effectiveActiveTab.url;
      if (nextUrl === prevUrl) return;
      const nextTitle = extractDomain(nextUrl);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                url: nextUrl,
                title: nextTitle,
                backStack: [...t.backStack.slice(-24), t.url],
                forwardStack: [],
                loading: true,
                error: null,
                lastActiveAt: Date.now(),
              }
            : t
        )
      );
      setOmniboxText(nextUrl);
      fetchPageForTab(tabId, nextUrl, !effectiveActiveTab.incognito);
    },
    [effectiveActiveTab, fetchPageForTab]
  );

  const handleProxyTitle = useCallback(
    (nextTitle: string) => {
      if (!effectiveActiveTab) return;
      const tabId = effectiveActiveTab.id;
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId && t.viewMode === 'frame' ? { ...t, title: nextTitle } : t))
      );
    },
    [effectiveActiveTab]
  );

  // Tab management
  const handleNewTab = useCallback((incognito: boolean, groupId: string | null = null) => {
    const t = createTab('kestrel://newtab', incognito, groupId);
    setTabs((prev) => [...prev, t]);
    setActiveTabId(t.id);
    setOmniboxText('');
  }, []);

  const handleCloseTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const closing = prev.find((t) => t.id === id);
        if (
          closing &&
          !closing.incognito &&
          (closing.url !== 'kestrel://newtab' || closing.backStack.length > 0)
        ) {
          setClosedTabs((ct) => [closing, ...ct].slice(0, 15));
        }
        const next = prev.filter((t) => t.id !== id);
        if (next.length === 0) {
          const fresh = createTab('kestrel://newtab', false);
          setActiveTabId(fresh.id);
          return [fresh];
        }
        if (activeTabId === id) {
          setActiveTabId(next[next.length - 1].id);
        }
        return next;
      });
    },
    [activeTabId]
  );

  const handleReopenClosedTab = useCallback(() => {
    setClosedTabs((prev) => {
      if (prev.length === 0) return prev;
      const [restored, ...rest] = prev;
      const freshTab: BrowserTab = {
        ...restored,
        id: generateId('tab'),
        lastActiveAt: Date.now(),
      };
      setTabs((curr) => [...curr, freshTab]);
      setActiveTabId(freshTab.id);
      showToast(`Reopened ${freshTab.title || 'tab'}`);
      return rest;
    });
  }, [showToast]);

  const handleDuplicateTab = useCallback(
    (id: string) => {
      const source = tabs.find((t) => t.id === id);
      if (!source) return;
      const clone: BrowserTab = {
        ...source,
        id: generateId('tab'),
        pinned: false,
        lastActiveAt: Date.now(),
      };
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === id);
        if (idx === -1) return [...prev, clone];
        const copy = [...prev];
        copy.splice(idx + 1, 0, clone);
        return copy;
      });
      setActiveTabId(clone.id);
      showToast(`Duplicated ${source.title}`);
    },
    [showToast, tabs]
  );

  const handleTogglePinTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const updated = prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t));
        return [...updated].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      });
      const target = tabs.find((t) => t.id === id);
      if (target) showToast(target.pinned ? 'Tab unpinned' : 'Tab pinned');
    },
    [showToast, tabs]
  );

  const handleCloseOtherTabs = useCallback(
    (keepId: string) => {
      setTabs((prev) => {
        const closing = prev.filter((t) => t.id !== keepId && !t.pinned && !t.incognito);
        const meaningful = closing.filter(
          (c) => c.url !== 'kestrel://newtab' || c.backStack.length > 0
        );
        if (meaningful.length > 0) {
          setClosedTabs((ct) => [...meaningful.reverse(), ...ct].slice(0, 15));
        }
        const kept = prev.filter((t) => t.id === keepId || Boolean(t.pinned));
        return kept.length > 0 ? kept : prev;
      });
      setActiveTabId(keepId);
      showToast('Closed other unpinned tabs');
    },
    [showToast]
  );

  const handleCloseAllIncognito = useCallback(() => {
    setTabs((prev) => {
      const normal = prev.filter((t) => !t.incognito);
      if (normal.length === 0) {
        const fresh = createTab('kestrel://newtab', false);
        setActiveTabId(fresh.id);
        return [fresh];
      }
      if (!normal.some((t) => t.id === activeTabId)) {
        setActiveTabId(normal[normal.length - 1].id);
      }
      return normal;
    });
    showToast('Closed all private tabs');
  }, [activeTabId, showToast]);

  const handleCreateGroup = useCallback((name: string, color: TabGroupColor) => {
    const group: TabGroup = { id: generateId('grp'), name, color, collapsed: false };
    setTabGroups((prev) => [...prev, group]);
    showToast(`Created group "${name}"`);
  }, [showToast]);

  const handleToggleGroupCollapse = useCallback((groupId: string) => {
    setTabGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, collapsed: !g.collapsed } : g))
    );
  }, []);

  const handleDeleteGroup = useCallback((groupId: string) => {
    setTabGroups((prev) => prev.filter((g) => g.id !== groupId));
    setTabs((prev) => prev.map((t) => (t.groupId === groupId ? { ...t, groupId: null } : t)));
  }, []);

  const handleAssignTabGroup = useCallback((tabId: string, groupId: string | null) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, groupId } : t)));
  }, []);

  // Shortcuts & Bookmarks
  const handleAddShortcut = useCallback(
    (title: string, url: string) => {
      const item: Shortcut = {
        id: generateId('sc'),
        title,
        url,
        accent: '#0369A1',
        sortOrder: shortcuts.length,
      };
      if (uid) {
        upsertShortcutCloud(uid, item).catch(() => {});
      } else {
        setShortcuts((prev) => [...prev, item]);
      }
      showToast(`Pinned ${title}`);
    },
    [shortcuts.length, showToast, uid]
  );

  const handleRemoveShortcut = useCallback(
    (id: string) => {
      if (uid) deleteDocCloud(uid, 'shortcuts', id).catch(() => {});
      else setShortcuts((prev) => prev.filter((s) => s.id !== id));
    },
    [uid]
  );

  const handleAddBookmark = useCallback(
    (title: string, url: string, folder: string, isFavorite = false) => {
      const item: Bookmark = {
        id: generateId('bm'),
        title,
        url,
        folder,
        isFavorite,
        createdAt: Date.now(),
      };
      if (uid) upsertBookmarkCloud(uid, item).catch(() => {});
      else setBookmarks((prev) => [item, ...prev]);
      showToast(isFavorite ? 'Saved to Favorites & Bookmarks' : 'Bookmark saved');
    },
    [showToast, uid]
  );

  const handleToggleFavoriteById = useCallback(
    (id: string) => {
      const target = bookmarks.find((b) => b.id === id);
      if (!target) return;
      const updated: Bookmark = { ...target, isFavorite: !target.isFavorite };
      if (uid) upsertBookmarkCloud(uid, updated).catch(() => {});
      else setBookmarks((prev) => prev.map((b) => (b.id === id ? updated : b)));
      showToast(updated.isFavorite ? 'Added to Favorites' : 'Removed from Favorites');
    },
    [bookmarks, showToast, uid]
  );

  const handleRemoveBookmark = useCallback(
    (id: string) => {
      if (uid) deleteDocCloud(uid, 'bookmarks', id).catch(() => {});
      else setBookmarks((prev) => prev.filter((b) => b.id !== id));
    },
    [uid]
  );

  const handleImportBookmarks = useCallback(
    async (items: Array<{ title: string; url: string; folder: string; isFavorite?: boolean }>) => {
      const existingUrls = new Set(bookmarks.map((b) => b.url));
      const newBookmarks: Bookmark[] = [];
      for (const item of items) {
        if (!existingUrls.has(item.url)) {
          existingUrls.add(item.url);
          newBookmarks.push({
            id: generateId('bm'),
            title: item.title.slice(0, 160),
            url: item.url.slice(0, 1024),
            folder: item.folder.slice(0, 64) || 'Imported',
            isFavorite: Boolean(item.isFavorite),
            createdAt: Date.now(),
          });
        }
      }
      if (newBookmarks.length === 0) {
        showToast('All bookmarks in file already exist');
        return;
      }
      if (uid) {
        await Promise.all(
          newBookmarks.slice(0, 40).map((b) => upsertBookmarkCloud(uid, b).catch(() => {}))
        );
      } else {
        setBookmarks((prev) => [...newBookmarks, ...prev]);
      }
      showToast(`Imported ${newBookmarks.length} bookmark${newBookmarks.length === 1 ? '' : 's'}`);
    },
    [bookmarks, showToast, uid]
  );

  const favorites = useMemo(
    () => bookmarks.filter((b) => Boolean(b.isFavorite)),
    [bookmarks]
  );

  const currentIsBookmarked = useMemo(
    () => Boolean(effectiveActiveTab && bookmarks.some((b) => b.url === effectiveActiveTab.url)),
    [bookmarks, effectiveActiveTab]
  );

  const currentIsFavorite = useMemo(
    () =>
      Boolean(
        effectiveActiveTab &&
          bookmarks.some((b) => b.url === effectiveActiveTab.url && b.isFavorite)
      ),
    [bookmarks, effectiveActiveTab]
  );

  const handleBookmarkCurrent = useCallback(() => {
    if (!effectiveActiveTab || effectiveActiveTab.url === 'kestrel://newtab') return;
    const existing = bookmarks.find((b) => b.url === effectiveActiveTab.url);
    if (existing) {
      handleRemoveBookmark(existing.id);
      showToast('Bookmark removed');
    } else {
      handleAddBookmark(effectiveActiveTab.title, effectiveActiveTab.url, 'General', false);
    }
  }, [bookmarks, effectiveActiveTab, handleAddBookmark, handleRemoveBookmark, showToast]);

  const handleFavoriteCurrent = useCallback(() => {
    if (!effectiveActiveTab || effectiveActiveTab.url === 'kestrel://newtab') return;
    const existing = bookmarks.find((b) => b.url === effectiveActiveTab.url);
    if (existing) {
      handleToggleFavoriteById(existing.id);
    } else {
      handleAddBookmark(effectiveActiveTab.title, effectiveActiveTab.url, 'Favorites', true);
    }
  }, [bookmarks, effectiveActiveTab, handleAddBookmark, handleToggleFavoriteById]);

  const handleShareCurrent = useCallback(async () => {
    if (!effectiveActiveTab) return;
    const shareUrl = effectiveActiveTab.url;
    try {
      if (navigator.share) {
        await navigator.share({ title: effectiveActiveTab.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Link copied to clipboard');
      }
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Link copied to clipboard');
      } catch {
        showToast('Could not share link');
      }
    }
  }, [effectiveActiveTab, showToast]);

  // Offline Reading List
  const saveArticleFromData = useCallback(
    (data: FetchedPageData) => {
      const article: ReadingArticle = {
        id: generateId('art'),
        title: data.title,
        url: data.url,
        siteName: data.siteName,
        excerpt: data.excerpt,
        content: data.plainText,
        readMinutes: data.readMinutes,
        isRead: false,
        createdAt: Date.now(),
      };
      if (uid) upsertReadingArticleCloud(uid, article).catch(() => {});
      else setReadingList((prev) => [article, ...prev.filter((a) => a.url !== data.url)]);
      showToast('Saved for offline reading');
    },
    [showToast, uid]
  );

  const handleSaveUrlOffline = useCallback(
    async (url: string) => {
      try {
        const resp = await fetch(`/api/fetch-page?url=${encodeURIComponent(url)}`);
        const data = (await resp.json()) as FetchedPageData & { error?: string };
        if (!resp.ok) throw new Error(data.error || 'Could not extract article.');
        saveArticleFromData(data);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to save article');
      }
    },
    [saveArticleFromData, showToast]
  );

  const handleToggleReadingRead = useCallback(
    (id: string, isRead: boolean) => {
      if (uid) toggleReadingArticleReadCloud(uid, id, isRead).catch(() => {});
      else setReadingList((prev) => prev.map((a) => (a.id === id ? { ...a, isRead } : a)));
    },
    [uid]
  );

  const handleDeleteReading = useCallback(
    (id: string) => {
      if (uid) deleteDocCloud(uid, 'readingList', id).catch(() => {});
      else setReadingList((prev) => prev.filter((a) => a.id !== id));
    },
    [uid]
  );

  const currentIsSavedOffline = useMemo(
    () => Boolean(effectiveActiveTab && readingList.some((a) => a.url === effectiveActiveTab.url)),
    [effectiveActiveTab, readingList]
  );

  // RSS Feeds
  const handleAddFeed = useCallback(
    (title: string, url: string, category: string) => {
      if (rssFeeds.some((f) => f.url === url)) return;
      const item: RssFeed = { id: generateId('rss'), title, url, category, createdAt: Date.now() };
      if (uid) upsertRssFeedCloud(uid, item).catch(() => {});
      else setRssFeeds((prev) => [item, ...prev]);
    },
    [rssFeeds, uid]
  );

  const handleRemoveFeed = useCallback(
    (id: string) => {
      if (uid) deleteDocCloud(uid, 'rssFeeds', id).catch(() => {});
      else setRssFeeds((prev) => prev.filter((f) => f.id !== id));
    },
    [uid]
  );

  // Built-in Streaming Download Manager
  const handleStartDownload = useCallback(
    async (url: string) => {
      const id = generateId('dl');
      const fallbackName = (() => {
        try {
          const p = new URL(url).pathname.split('/').filter(Boolean).pop();
          return p || 'download.bin';
        } catch {
          return 'download.bin';
        }
      })();
      const initial: DownloadItem = {
        id,
        fileName: fallbackName,
        url,
        category: inferDownloadCategory(fallbackName, ''),
        sizeBytes: 0,
        receivedBytes: 0,
        progress: 0,
        mimeType: 'application/octet-stream',
        status: 'active',
        createdAt: Date.now(),
      };
      setDownloads((prev) => [initial, ...prev]);
      setActivePanel('downloads');

      const controller = new AbortController();
      downloadControllersRef.current.set(id, controller);

      try {
        const resp = await fetch(`/api/download-proxy?url=${encodeURIComponent(url)}`, {
          signal: controller.signal,
        });
        if (!resp.ok || !resp.body) {
          const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Download failed (${resp.status})`);
        }
        const total = Number(resp.headers.get('content-length') || '0');
        const mime = resp.headers.get('content-type') || 'application/octet-stream';
        const fileName = resp.headers.get('x-kestrel-filename') || fallbackName;
        const category = inferDownloadCategory(fileName, mime);

        const reader = resp.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const pct = total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 55;
            setDownloads((prev) =>
              prev.map((d) =>
                d.id === id
                  ? { ...d, fileName, mimeType: mime, category, receivedBytes: received, sizeBytes: total || received, progress: pct }
                  : d
              )
            );
          }
        }

        const blob = new Blob(chunks as BlobPart[], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = blobUrl;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

        const completed: DownloadItem = {
          ...initial,
          fileName,
          mimeType: mime,
          category,
          sizeBytes: received,
          receivedBytes: received,
          progress: 100,
          status: 'completed',
        };
        setDownloads((prev) => prev.map((d) => (d.id === id ? completed : d)));
        if (uid) upsertDownloadCloud(uid, completed).catch(() => {});
        showToast(`Downloaded ${fileName}`);
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        const failed: DownloadItem = {
          ...initial,
          status: aborted ? 'paused' : 'failed',
          error: aborted ? 'Download cancelled' : err instanceof Error ? err.message : 'Failed',
        };
        setDownloads((prev) => prev.map((d) => (d.id === id ? failed : d)));
        if (uid) upsertDownloadCloud(uid, failed).catch(() => {});
      } finally {
        downloadControllersRef.current.delete(id);
      }
    },
    [showToast, uid]
  );

  const handleCancelDownload = useCallback((id: string) => {
    downloadControllersRef.current.get(id)?.abort();
  }, []);

  const handleDeleteDownload = useCallback(
    (id: string) => {
      if (uid) deleteDocCloud(uid, 'downloads', id).catch(() => {});
      else setDownloads((prev) => prev.filter((d) => d.id !== id));
    },
    [uid]
  );

  const handleDownloadArticleMarkdown = useCallback(() => {
    const data = effectiveActiveTab?.pageData;
    if (!data) return;
    const slug = data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'article';
    const fileName = `${slug}.md`;
    const md = `# ${data.title}\n\nSource: ${data.url}\n\n${data.plainText}\n`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);

    const item: DownloadItem = {
      id: generateId('dl'),
      fileName,
      url: data.url,
      category: 'documents',
      sizeBytes: blob.size,
      receivedBytes: blob.size,
      progress: 100,
      mimeType: 'text/markdown',
      status: 'completed',
      createdAt: Date.now(),
    };
    if (uid) upsertDownloadCloud(uid, item).catch(() => {});
    else setDownloads((prev) => [item, ...prev]);
    showToast(`Saved ${fileName}`);
  }, [effectiveActiveTab, showToast, uid]);

  // Encrypted Password Vault Handlers
  const handleSetupVault = useCallback(
    async (passphrase: string) => {
      const { salt, verifier, verifierIv, key } = await createVaultVerifier(passphrase);
      setVaultKey(key);
      updatePreferences({
        vaultSalt: salt,
        vaultVerifier: verifier,
        vaultVerifierIv: verifierIv,
      });
    },
    [updatePreferences]
  );

  const handleUnlockVault = useCallback(
    async (passphrase: string) => {
      if (!preferences.vaultSalt || !preferences.vaultVerifier || !preferences.vaultVerifierIv) {
        return false;
      }
      const key = await verifyVaultPassphrase(
        passphrase,
        preferences.vaultSalt,
        preferences.vaultVerifier,
        preferences.vaultVerifierIv
      );
      if (!key) return false;
      setVaultKey(key);
      return true;
    },
    [preferences.vaultSalt, preferences.vaultVerifier, preferences.vaultVerifierIv]
  );

  const handleAddCredential = useCallback(
    async (input: {
      siteName: string;
      domain: string;
      username: string;
      password: string;
      notes: string;
    }) => {
      if (!vaultKey) return;
      const { ciphertext, iv } = await encryptSecret(input.password, vaultKey);
      const item: VaultCredential = {
        id: generateId('pwd'),
        siteName: input.siteName,
        domain: input.domain,
        username: input.username,
        encryptedPassword: ciphertext,
        iv,
        notes: input.notes,
        createdAt: Date.now(),
      };
      if (uid) await upsertVaultCredentialCloud(uid, item);
      else setVaultItems((prev) => [item, ...prev]);
    },
    [uid, vaultKey]
  );

  const handleDeleteCredential = useCallback(
    async (id: string) => {
      if (uid) await deleteDocCloud(uid, 'vault', id);
      else setVaultItems((prev) => prev.filter((v) => v.id !== id));
    },
    [uid]
  );

  const handleDecryptCredential = useCallback(
    async (cred: VaultCredential): Promise<string | null> => {
      if (!vaultKey) return null;
      try {
        return await decryptSecret(cred.encryptedPassword, cred.iv, vaultKey);
      } catch {
        return null;
      }
    },
    [vaultKey]
  );

  const matchingCredentials = useMemo(() => {
    if (!effectiveActiveTab) return [];
    const curDomain = extractDomain(effectiveActiveTab.url).toLowerCase();
    return vaultItems.filter((c) => {
      const saved = extractDomain(c.domain).toLowerCase();
      return saved && (curDomain.includes(saved) || saved.includes(curDomain));
    });
  }, [effectiveActiveTab, vaultItems]);

  // History actions
  const handleRemoveHistory = useCallback(
    (id: string) => {
      if (uid) deleteDocCloud(uid, 'history', id).catch(() => {});
      else setHistory((prev) => prev.filter((h) => h.id !== id));
    },
    [uid]
  );

  const handleClearHistory = useCallback(
    (options?: ClearDataOptions) => {
      const opts: ClearDataOptions = options || {
        range: 'all',
        history: true,
        downloads: false,
        readingList: false,
        counters: false,
      };
      const cutoff =
        opts.range === 'hour'
          ? Date.now() - 3600_000
          : opts.range === 'day'
            ? Date.now() - 86_400_000
            : 0;

      const cleared: string[] = [];

      if (opts.history) {
        const toRemove = history.filter((h) => h.visitedAt >= cutoff);
        if (uid) {
          toRemove.forEach((h) => {
            deleteDocCloud(uid, 'history', h.id).catch(() => {});
          });
        } else {
          setHistory((prev) => prev.filter((h) => h.visitedAt < cutoff));
        }
        cleared.push('history');
      }

      if (opts.downloads) {
        const toRemove = downloads.filter((d) => d.createdAt >= cutoff);
        if (uid) {
          toRemove.forEach((d) => {
            deleteDocCloud(uid, 'downloads', d.id).catch(() => {});
          });
        } else {
          setDownloads((prev) => prev.filter((d) => d.createdAt < cutoff));
        }
        cleared.push('downloads');
      }

      if (opts.readingList) {
        const toRemove = readingList.filter((r) => r.createdAt >= cutoff);
        if (uid) {
          toRemove.forEach((r) => {
            deleteDocCloud(uid, 'readingList', r.id).catch(() => {});
          });
        } else {
          setReadingList((prev) => prev.filter((r) => r.createdAt < cutoff));
        }
        cleared.push('reading list');
      }

      if (opts.counters) {
        updatePreferences({ blockedAdsCount: 0, blockedTrackersCount: 0 });
        cleared.push('counters');
      }

      showToast(cleared.length ? `Cleared ${cleared.join(', ')}` : 'Nothing selected');
    },
    [downloads, history, readingList, showToast, uid, updatePreferences]
  );

  // Google Sign-In & Local->Cloud Import
  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in — cloud sync active');
    } catch {
      showToast('Sign-in was cancelled');
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
    setVaultKey(null);
    showToast('Signed out');
  }, [showToast]);

  const handleSyncLocalToCloud = useCallback(async () => {
    if (!uid) return;
    try {
      const localBookmarks = readLocal<Bookmark[]>(STORAGE_KEYS.bookmarks, []);
      const localShortcuts = readLocal<Shortcut[]>(STORAGE_KEYS.shortcuts, []);
      const localFeeds = readLocal<RssFeed[]>(STORAGE_KEYS.rssFeeds, []);
      const localReading = readLocal<ReadingArticle[]>(STORAGE_KEYS.readingList, []);
      await Promise.all([
        ...localBookmarks.slice(0, 15).map((b) => upsertBookmarkCloud(uid, b)),
        ...localShortcuts.slice(0, 12).map((s) => upsertShortcutCloud(uid, s)),
        ...localFeeds.slice(0, 10).map((f) => upsertRssFeedCloud(uid, f)),
        ...localReading.slice(0, 10).map((r) => upsertReadingArticleCloud(uid, r)),
        savePreferencesCloud(uid, preferences),
      ]);
      showToast('Local data uploaded to cloud');
    } catch {
      showToast('Sync failed — try again');
    }
  }, [preferences, showToast, uid]);

  // Cycle search engine quickly from New Tab
  const handleCycleSearchEngine = useCallback(() => {
    const idx = SEARCH_ENGINES.findIndex((e) => e.id === preferences.searchEngine);
    const next = SEARCH_ENGINES[(idx + 1) % SEARCH_ENGINES.length];
    updatePreferences({ searchEngine: next.id });
    showToast(`Search engine: ${next.name}`);
  }, [preferences.searchEngine, showToast, updatePreferences]);

  // Omnibox touch gestures: swipe left/right to switch tabs, swipe up/down to move bar top or bottom
  const handleBarTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!preferences.gesturesEnabled) return;
    const t = e.touches[0];
    barTouchRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleBarTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!preferences.gesturesEnabled || !barTouchRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - barTouchRef.current.x;
    const dy = t.clientY - barTouchRef.current.y;
    barTouchRef.current = null;

    if (Math.abs(dy) > 38 && Math.abs(dy) > Math.abs(dx)) {
      if (dy < 0 && preferences.searchBarPosition === 'bottom') {
        updatePreferences({ searchBarPosition: 'top' });
        showToast('Search bar moved to top');
        return;
      }
      if (dy > 0 && preferences.searchBarPosition === 'top') {
        updatePreferences({ searchBarPosition: 'bottom' });
        showToast('Search bar moved to bottom');
        return;
      }
    }

    if (preferences.swipeAddressBarTabs && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      const idx = tabs.findIndex((tab) => tab.id === activeTabId);
      if (idx === -1) return;
      const targetIdx = dx < 0 ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
      setActiveTabId(tabs[targetIdx].id);
      showToast(tabs[targetIdx].title || 'Switched tab');
    }
  };

  const activeEngine =
    SEARCH_ENGINES.find((e) => e.id === preferences.searchEngine) || SEARCH_ENGINES[0];

  const handleQuickThemeToggle = () => {
    const next: ThemeMode = isDark ? 'light' : 'dark';
    updatePreferences({ theme: next });
  };

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Debounced live omnibox search suggestions
  useEffect(() => {
    const q = omniboxText.trim();
    if (
      !omniboxFocused ||
      !preferences.searchSuggestionsEnabled ||
      q.length < 2 ||
      q.startsWith('kestrel://')
    ) {
      setRemoteSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
        if (!resp.ok) return;
        const data = (await resp.json()) as { suggestions?: string[] };
        if (Array.isArray(data.suggestions)) {
          setRemoteSuggestions(data.suggestions.slice(0, 5));
        }
      } catch {
        // ignore suggest network failures
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [omniboxFocused, omniboxText, preferences.searchSuggestionsEnabled]);

  const omniboxSuggestions = useMemo(() => {
    const q = omniboxText.trim().toLowerCase();
    if (!omniboxFocused || !q) return [];
    const results: Array<{
      id: string;
      kind: 'tab' | 'bookmark' | 'history' | 'search';
      title: string;
      subtitle: string;
      url?: string;
      tabId?: string;
      query?: string;
    }> = [];

    const seenUrls = new Set<string>();

    for (const t of tabs) {
      if (t.id === effectiveActiveTab?.id) continue;
      if (t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)) {
        results.push({
          id: `tab_${t.id}`,
          kind: 'tab',
          title: t.title || 'Tab',
          subtitle: `Switch to open tab · ${t.url === 'kestrel://newtab' ? 'Start Page' : extractDomain(t.url)}`,
          tabId: t.id,
        });
        if (results.length >= 2) break;
      }
    }

    for (const b of bookmarks) {
      if (b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)) {
        if (!seenUrls.has(b.url)) {
          seenUrls.add(b.url);
          results.push({
            id: `bm_${b.id}`,
            kind: 'bookmark',
            title: b.title,
            subtitle: extractDomain(b.url),
            url: b.url,
          });
        }
      }
      if (results.length >= 4) break;
    }

    for (const h of history) {
      if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
        if (!seenUrls.has(h.url)) {
          seenUrls.add(h.url);
          results.push({
            id: `his_${h.id}`,
            kind: 'history',
            title: h.title,
            subtitle: extractDomain(h.url),
            url: h.url,
          });
        }
      }
      if (results.length >= 5) break;
    }

    for (const s of remoteSuggestions) {
      if (results.length >= 7) break;
      results.push({
        id: `sug_${s}`,
        kind: 'search',
        title: s,
        subtitle: `Search ${activeEngine.name}`,
        query: s,
      });
    }

    return results.slice(0, 7);
  }, [
    activeEngine.name,
    bookmarks,
    effectiveActiveTab?.id,
    history,
    omniboxFocused,
    omniboxText,
    remoteSuggestions,
    tabs,
  ]);

  // PC Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoBack();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoForward();
        return;
      }
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'l') {
        e.preventDefault();
        omniboxRef.current?.focus();
        omniboxRef.current?.select();
      } else if (key === 't' && e.shiftKey) {
        e.preventDefault();
        handleReopenClosedTab();
      } else if (key === 't') {
        e.preventDefault();
        handleNewTab(Boolean(effectiveActiveTab?.incognito));
      } else if (key === 'w') {
        e.preventDefault();
        if (effectiveActiveTab) handleCloseTab(effectiveActiveTab.id);
      } else if (key === 'f') {
        e.preventDefault();
        setFindOpen(true);
      } else if (key === 'r') {
        e.preventDefault();
        handleReload();
      } else if (key === 'd') {
        e.preventDefault();
        handleBookmarkCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    effectiveActiveTab,
    handleBookmarkCurrent,
    handleCloseTab,
    handleGoBack,
    handleGoForward,
    handleNewTab,
    handleReload,
    handleReopenClosedTab,
    handleToggleFullscreen,
  ]);

  if (!effectiveActiveTab) return null;

  const isBarTop = preferences.searchBarPosition === 'top';

  const navigationBar = (
    <nav
      aria-label="Browser navigation"
      onTouchStart={handleBarTouchStart}
      onTouchEnd={handleBarTouchEnd}
      className={`shrink-0 z-30 backdrop-blur-md transition-colors ${
        isBarTop ? 'border-b' : 'border-t pb-safe'
      } ${
        effectiveActiveTab.incognito
          ? 'bg-[#141720]/95 border-slate-800'
          : 'bg-white/95 dark:bg-[#0E131B]/95 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="relative max-w-5xl mx-auto flex items-center gap-1.5 px-2.5 sm:px-4 h-[58px]">
        {/* Mobile compact Back button when history stack exists */}
        {effectiveActiveTab.backStack.length > 0 && (
          <button
            type="button"
            onClick={handleGoBack}
            aria-label="Back"
            className="sm:hidden min-w-[36px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Back / Forward (desktop) */}
        <div className="hidden sm:flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleGoBack}
            disabled={effectiveActiveTab.backStack.length === 0}
            aria-label="Back"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleGoForward}
            disabled={effectiveActiveTab.forwardStack.length === 0}
            aria-label="Forward"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Omnibox Address Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (omniboxText.trim()) navigateTab(omniboxText);
          }}
          className={`flex-1 flex items-center gap-1 rounded-2xl px-1.5 h-11 min-w-0 border transition-colors ${
            effectiveActiveTab.incognito
              ? 'bg-[#1C202B] border-slate-700/80 focus-within:border-slate-500'
              : 'bg-slate-100 dark:bg-[#161D28] border-transparent focus-within:border-sky-500 focus-within:bg-white dark:focus-within:bg-[#131922]'
          }`}
        >
          <button
            type="button"
            onClick={() =>
              setActivePanel(
                effectiveActiveTab.url.startsWith('kestrel://') ? 'vpn' : 'inspector'
              )
            }
            aria-label="Page security and VPN settings"
            className={`min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
              preferences.vpnEnabled
                ? 'text-emerald-600 dark:text-emerald-400'
                : preferences.adBlockEnabled
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-400'
            }`}
          >
            {effectiveActiveTab.incognito ? (
              <EyeOff className="w-4 h-4 text-slate-300" />
            ) : preferences.vpnEnabled ? (
              <Lock className="w-4 h-4" />
            ) : preferences.adBlockEnabled ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <Shield className="w-4 h-4" />
            )}
          </button>

          <input
            ref={omniboxRef}
            type="text"
            value={omniboxText}
            onFocus={(e) => {
              setOmniboxFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => setOmniboxFocused(false)}
            onChange={(e) => setOmniboxText(e.target.value)}
            placeholder={`Search ${activeEngine.name} or URL`}
            aria-label="Address bar"
            className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none truncate ${
              effectiveActiveTab.incognito
                ? 'text-slate-100 placeholder:text-slate-500'
                : 'text-slate-900 dark:text-slate-100 placeholder:text-slate-500'
            }`}
          />

          {effectiveActiveTab.url !== 'kestrel://newtab' && !omniboxFocused ? (
            <button
              type="button"
              onClick={handleReload}
              aria-label="Reload page"
              className="min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${effectiveActiveTab.loading ? 'animate-spin' : ''}`} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              aria-label="Voice search"
              className="min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Home Button (editable destination; right-click opens Settings) */}
        <button
          type="button"
          onClick={() => navigateTab(preferences.homeUrl || 'kestrel://newtab')}
          onContextMenu={(e) => {
            e.preventDefault();
            setActivePanel('settings');
          }}
          title={`Home (${preferences.homeUrl || 'Start page'}) — right-click to edit`}
          aria-label="Home"
          className="min-w-[42px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <Home className="w-[19px] h-[19px]" />
        </button>

        {/* Tab Switcher Square Count */}
        <button
          type="button"
          onClick={() => setActivePanel('tabs')}
          aria-label={`${tabs.length} open tabs`}
          className="min-w-[42px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <span className="w-[22px] h-[22px] rounded-md border-[1.75px] border-current flex items-center justify-center text-[11px] font-semibold font-mono tabular-nums">
            {tabs.length > 99 ? '∞' : tabs.length}
          </span>
        </button>

        {/* Overflow Menu */}
        <button
          type="button"
          onClick={() => setActivePanel('menu')}
          aria-label="Browser menu"
          className="min-w-[42px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <MoreVertical className="w-[19px] h-[19px]" />
        </button>

        {/* Live Omnibox Suggestions Dropdown */}
        {omniboxFocused && omniboxSuggestions.length > 0 && (
          <div
            className={`absolute left-2.5 right-2.5 sm:left-4 sm:right-4 z-50 rounded-2xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 ${
              isBarTop ? 'top-[62px]' : 'bottom-[62px]'
            }`}
          >
            {omniboxSuggestions.map((sug) => {
              const Icon =
                sug.kind === 'tab'
                  ? Layers
                  : sug.kind === 'bookmark'
                    ? BookmarkIcon
                    : sug.kind === 'history'
                      ? HistoryIcon
                      : Search;
              return (
                <button
                  key={sug.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (sug.kind === 'tab' && sug.tabId) {
                      setActiveTabId(sug.tabId);
                      setOmniboxFocused(false);
                    } else if (sug.url) {
                      navigateTab(sug.url);
                    } else if (sug.query) {
                      navigateTab(sug.query);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      sug.kind === 'tab'
                        ? 'text-sky-600 dark:text-sky-400'
                        : sug.kind === 'bookmark'
                          ? 'text-amber-500'
                          : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {sug.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {sug.subtitle}
                    </div>
                  </div>
                  <Globe className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </nav>
  );

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#F4F6F9] dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100">
      {/* Desktop Slim Tab Strip */}
      {!isFullscreen && (
        <header className={`hidden md:flex items-center justify-between gap-4 px-3 h-11 shrink-0 border-b ${
          effectiveActiveTab.incognito
            ? 'bg-[#12141C] border-slate-800 text-slate-200'
            : 'bg-[#E9EEF4] dark:bg-[#0E131B] border-slate-200/80 dark:border-slate-800/90'
        }`}>
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto kestrel-scroll">
            <div className="flex items-center gap-1.5 px-2 shrink-0">
              <img
                src={ASSETS.brandLogo}
                alt="RSS WEBNEX"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-md bg-white object-contain p-0.5"
              />
              <span className="text-xs font-display font-semibold tracking-tight text-slate-800 dark:text-slate-100 whitespace-nowrap">
                RSS WEBNEX
              </span>
            </div>
            {tabs.map((t) => {
              const active = t.id === effectiveActiveTab.id;
              const grp = tabGroups.find((g) => g.id === t.groupId);
              return (
                <div
                  key={t.id}
                  className={`group flex items-center gap-2 px-3 h-8 rounded-lg text-xs max-w-[200px] shrink-0 transition-colors ${
                    active
                      ? t.incognito
                        ? 'bg-[#1F222E] text-white'
                        : 'bg-white dark:bg-[#161E29] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTabId(t.id)}
                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {t.pinned && <Pin className="w-3 h-3 shrink-0 text-sky-600 dark:text-sky-400" />}
                    {t.incognito ? (
                      <EyeOff className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    ) : grp ? (
                      <span className={`w-2 h-2 rounded-full shrink-0 ${TAB_GROUP_COLORS[grp.color].dot}`} />
                    ) : (
                      <img
                        src={ASSETS.brandLogo}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-3.5 h-3.5 rounded-sm bg-white object-contain shrink-0"
                      />
                    )}
                    <span className="truncate font-medium">{t.title || 'New Tab'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloseTab(t.id)}
                    aria-label={`Close ${t.title}`}
                    className="w-4 h-4 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-slate-300/60 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => handleNewTab(effectiveActiveTab.incognito)}
              aria-label="New tab"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => setActivePanel('install')}
                aria-label="Install app to desktop"
                title="Install RSS WEBNEX or current site to desktop"
                className="px-2 h-8 rounded-lg text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-950/50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <DownloadCloud className="w-3.5 h-3.5" />
                <span>Install</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleQuickThemeToggle}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('settings')}
              className="px-2.5 h-8 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              {user ? user.displayName?.split(' ')[0] || 'Synced' : 'Sync'}
            </button>
          </div>
        </header>
      )}

      {/* Top Navigation Bar (when docked to top) */}
      {isBarTop && navigationBar}

      {/* Main Browser Content Viewport */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <BrowserViewport
          tab={effectiveActiveTab}
          isDark={isDark}
          preferences={preferences}
          shortcuts={shortcuts}
          favorites={favorites}
          rssFeeds={rssFeeds}
          unreadCount={readingList.filter((a) => !a.isRead).length}
          bookmarkCount={bookmarks.length}
          feedCount={rssFeeds.length}
          downloadCount={downloads.length}
          vaultCount={vaultItems.length}
          matchingCredentials={matchingCredentials}
          vaultUnlocked={Boolean(vaultKey)}
          findOpen={findOpen}
          onCloseFind={() => setFindOpen(false)}
          onDecryptCredential={handleDecryptCredential}
          onNavigate={navigateTab}
          onReload={handleReload}
          onGoBack={handleGoBack}
          onGoForward={handleGoForward}
          onVoiceSearch={() => setVoiceOpen(true)}
          onAddShortcut={handleAddShortcut}
          onRemoveShortcut={handleRemoveShortcut}
          onOpenPanel={setActivePanel}
          onCycleSearchEngine={handleCycleSearchEngine}
          onToggleViewMode={() =>
            setTabs((prev) =>
              prev.map((t) =>
                t.id === effectiveActiveTab.id
                  ? { ...t, viewMode: t.viewMode === 'reader' ? 'frame' : 'reader' }
                  : t
              )
            )
          }
          onToggleProxyFrame={() =>
            setTabs((prev) =>
              prev.map((t) =>
                t.id === effectiveActiveTab.id
                  ? { ...t, useProxyFrame: t.useProxyFrame === false }
                  : t
              )
            )
          }
          onToggleMobileView={() => updatePreferences({ mobileView: !preferences.mobileView })}
          onToggleJavaScript={() => {
            const next = !preferences.javaScriptEnabled;
            updatePreferences({ javaScriptEnabled: next });
            showToast(`JavaScript ${next ? 'enabled' : 'disabled'}`);
          }}
          onToggleImages={() => {
            const next = !preferences.imageViewEnabled;
            updatePreferences({ imageViewEnabled: next });
            showToast(`Images ${next ? 'shown' : 'hidden (data saver)'}`);
          }}
          onChangeZoom={(nextZoom) => updatePreferences({ pageZoom: nextZoom })}
          onSaveOffline={() => {
            if (effectiveActiveTab.pageData) saveArticleFromData(effectiveActiveTab.pageData);
          }}
          onBookmarkCurrent={handleBookmarkCurrent}
          onFavoriteCurrent={handleFavoriteCurrent}
          onDownloadArticle={handleDownloadArticleMarkdown}
          onDownloadUrl={handleStartDownload}
          onOpenInstall={() => setActivePanel('install')}
          isBookmarked={currentIsBookmarked}
          isFavorite={currentIsFavorite}
          isSavedOffline={currentIsSavedOffline}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onUpdateTranslateLang={(lang) => updatePreferences({ translateTargetLang: lang })}
          onProxyNavigate={handleProxyNavigate}
          onProxyTitle={handleProxyTitle}
          onToast={showToast}
        />
      </main>

      {/* Offline Mode Banner */}
      {!isOnline && (
        <div
          className={`fixed left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg pointer-events-none ${
            isBarTop ? 'bottom-4' : 'bottom-20'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          Offline — saved articles available
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg pointer-events-none whitespace-nowrap ${
            isBarTop ? 'bottom-6' : 'bottom-20'
          }`}
        >
          {toast}
        </div>
      )}

      {/* Bottom Navigation Bar (when docked to bottom) */}
      {!isBarTop && navigationBar}

      {/* Overlay Panels & Drawers */}
      <TabSwitcherPanel
        open={activePanel === 'tabs'}
        tabs={tabs}
        groups={tabGroups}
        activeTabId={effectiveActiveTab.id}
        closedCount={closedTabs.length}
        onClose={() => setActivePanel('none')}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
        onReopenClosedTab={handleReopenClosedTab}
        onDuplicateTab={handleDuplicateTab}
        onTogglePinTab={handleTogglePinTab}
        onCloseOtherTabs={handleCloseOtherTabs}
        onCloseAllIncognito={handleCloseAllIncognito}
        onCreateGroup={handleCreateGroup}
        onToggleGroupCollapse={handleToggleGroupCollapse}
        onDeleteGroup={handleDeleteGroup}
        onAssignTabGroup={handleAssignTabGroup}
      />

      <BrowserMenuSheet
        open={activePanel === 'menu'}
        isDark={isDark}
        preferences={preferences}
        isFavorite={currentIsFavorite}
        canGoBack={effectiveActiveTab.backStack.length > 0}
        canGoForward={effectiveActiveTab.forwardStack.length > 0}
        closedCount={closedTabs.length}
        isFullscreen={isFullscreen}
        onClose={() => setActivePanel('none')}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onReload={handleReload}
        onReopenClosedTab={handleReopenClosedTab}
        onToggleFullscreen={handleToggleFullscreen}
        onNewTab={handleNewTab}
        onOpenPanel={setActivePanel}
        onUpdatePrefs={updatePreferences}
        onOpenFind={() => setFindOpen(true)}
        onToggleFavorite={handleFavoriteCurrent}
        onShareCurrent={handleShareCurrent}
      />

      <VpnShieldPanel
        open={activePanel === 'vpn'}
        preferences={preferences}
        onClose={() => setActivePanel('none')}
        onUpdatePrefs={updatePreferences}
        onOpenPrivacyReport={() => navigateTab('kestrel://privacy-check')}
        onToast={showToast}
      />

      <PasswordVaultPanel
        open={activePanel === 'vault'}
        hasMasterPassphrase={Boolean(preferences.vaultSalt && preferences.vaultVerifier)}
        unlocked={Boolean(vaultKey)}
        credentials={vaultItems}
        onClose={() => setActivePanel('none')}
        onSetupVault={handleSetupVault}
        onUnlockVault={handleUnlockVault}
        onLockVault={() => setVaultKey(null)}
        onAddCredential={handleAddCredential}
        onDeleteCredential={handleDeleteCredential}
        onDecryptCredential={handleDecryptCredential}
        onOpenUrl={navigateTab}
        onToast={showToast}
      />

      <RssReaderPanel
        open={activePanel === 'rss'}
        feeds={rssFeeds}
        onClose={() => setActivePanel('none')}
        onAddFeed={handleAddFeed}
        onRemoveFeed={handleRemoveFeed}
        onOpenArticle={navigateTab}
        onSaveArticleOffline={handleSaveUrlOffline}
        onToast={showToast}
      />

      <BookmarksPanel
        open={activePanel === 'bookmarks'}
        bookmarks={bookmarks}
        currentUrl={effectiveActiveTab.url}
        currentTitle={effectiveActiveTab.title}
        isSignedIn={Boolean(user)}
        onClose={() => setActivePanel('none')}
        onOpenUrl={navigateTab}
        onAddBookmark={handleAddBookmark}
        onImportBookmarks={handleImportBookmarks}
        onToggleFavorite={handleToggleFavoriteById}
        onRemoveBookmark={handleRemoveBookmark}
        onToast={showToast}
      />

      <ReadingListPanel
        open={activePanel === 'readingList'}
        articles={readingList}
        preferences={preferences}
        onClose={() => setActivePanel('none')}
        onSaveUrlOffline={handleSaveUrlOffline}
        onToggleRead={handleToggleReadingRead}
        onDeleteArticle={handleDeleteReading}
        onUpdatePrefs={updatePreferences}
      />

      <DownloadsPanel
        open={activePanel === 'downloads'}
        downloads={downloads}
        onClose={() => setActivePanel('none')}
        onStartDownload={handleStartDownload}
        onCancelDownload={handleCancelDownload}
        onDeleteDownload={handleDeleteDownload}
      />

      <HistoryPanel
        open={activePanel === 'history'}
        entries={history}
        onClose={() => setActivePanel('none')}
        onOpenUrl={navigateTab}
        onRemoveEntry={handleRemoveHistory}
        onClearAll={handleClearHistory}
      />

      <SettingsPanel
        open={activePanel === 'settings'}
        preferences={preferences}
        user={
          user
            ? { uid: user.uid, email: user.email, displayName: user.displayName }
            : null
        }
        onClose={() => setActivePanel('none')}
        onUpdatePrefs={updatePreferences}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSyncLocalToCloud={handleSyncLocalToCloud}
        onOpenPanel={setActivePanel}
        onToast={showToast}
      />

      <FlashPlayerPanel
        open={activePanel === 'flash'}
        flashEnabled={preferences.flashEmulatorEnabled}
        onToggleFlash={() => {
          const next = !preferences.flashEmulatorEnabled;
          updatePreferences({ flashEmulatorEnabled: next });
          showToast(`Flash Player ${next ? 'enabled' : 'disabled'}`);
        }}
        onClose={() => setActivePanel('none')}
        onToast={showToast}
      />

      <InstallAppModal
        open={activePanel === 'install'}
        currentUrl={effectiveActiveTab.url}
        currentTitle={effectiveActiveTab.title}
        onClose={() => setActivePanel('none')}
        onPinShortcut={handleAddShortcut}
        onToast={showToast}
      />

      <PageInspectorPanel
        open={activePanel === 'inspector'}
        tab={effectiveActiveTab}
        preferences={preferences}
        onClose={() => setActivePanel('none')}
        onUpdatePrefs={updatePreferences}
        onDownloadUrl={handleStartDownload}
        onNavigate={navigateTab}
        onOpenFlash={() => setActivePanel('flash')}
        onToast={showToast}
      />

      <VoiceSearchOverlay
        open={voiceOpen}
        engineName={activeEngine.name}
        onClose={() => setVoiceOpen(false)}
        onResult={(q) => navigateTab(q)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KestrelApp />
    </ErrorBoundary>
  );
}
