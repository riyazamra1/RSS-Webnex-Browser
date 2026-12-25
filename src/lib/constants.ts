import type {
  Bookmark,
  BrowserPreferences,
  RssFeed,
  SearchEngineConfig,
  Shortcut,
  TabGroupColor,
  VpnRegion,
} from '../types/browser';

// Phase 1 generated visual assets + user-provided brand logo
export const ASSETS = {
  brandLogo: '/assets/aistudio/file_000000001fc8920b90d2b697e17fb66a_d97da399.png',
  newTabLight: '/src/assets/images/newtab_wallpaper_light_1798132955288.jpg',
  newTabDark: '/src/assets/images/newtab_wallpaper_dark_1798132954752.jpg',
  readerEditorial: '/src/assets/images/kestrel_reader_editorial_1798132954288.jpg',
  vpnNetwork: '/src/assets/images/kestrel_vpn_network_1798132956309.jpg',
};

export const SEARCH_ENGINES: SearchEngineConfig[] = [
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    shortLabel: 'DDG',
    searchUrl: 'https://duckduckgo.com/?q=%s',
    homeUrl: 'https://duckduckgo.com',
  },
  {
    id: 'brave',
    name: 'Brave Search',
    shortLabel: 'BRV',
    searchUrl: 'https://search.brave.com/search?q=%s',
    homeUrl: 'https://search.brave.com',
  },
  {
    id: 'google',
    name: 'Google',
    shortLabel: 'G',
    searchUrl: 'https://www.google.com/search?q=%s',
    homeUrl: 'https://www.google.com',
  },
  {
    id: 'startpage',
    name: 'Startpage',
    shortLabel: 'SP',
    searchUrl: 'https://www.startpage.com/do/search?q=%s',
    homeUrl: 'https://www.startpage.com',
  },
  {
    id: 'ecosia',
    name: 'Ecosia',
    shortLabel: 'ECO',
    searchUrl: 'https://www.ecosia.org/search?q=%s',
    homeUrl: 'https://www.ecosia.org',
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    shortLabel: 'W',
    searchUrl: 'https://en.wikipedia.org/wiki/Special:Search?search=%s',
    homeUrl: 'https://en.wikipedia.org',
  },
];

export const VPN_REGIONS: VpnRegion[] = [
  { id: 'ch-zrh', city: 'Zurich', country: 'Switzerland', code: 'CH', exitIp: '185.220.101.42', latencyLabel: '24 ms' },
  { id: 'de-fra', city: 'Frankfurt', country: 'Germany', code: 'DE', exitIp: '194.36.108.19', latencyLabel: '28 ms' },
  { id: 'nl-ams', city: 'Amsterdam', country: 'Netherlands', code: 'NL', exitIp: '45.134.212.87', latencyLabel: '31 ms' },
  { id: 'gb-lon', city: 'London', country: 'United Kingdom', code: 'GB', exitIp: '185.107.56.14', latencyLabel: '34 ms' },
  { id: 'us-nyc', city: 'New York', country: 'United States', code: 'US', exitIp: '198.51.100.73', latencyLabel: '62 ms' },
  { id: 'sg-sin', city: 'Singapore', country: 'Singapore', code: 'SG', exitIp: '103.21.244.61', latencyLabel: '44 ms' },
  { id: 'jp-tyo', city: 'Tokyo', country: 'Japan', code: 'JP', exitIp: '203.0.113.118', latencyLabel: '58 ms' },
];

export const TAB_GROUP_COLORS: Record<TabGroupColor, { label: string; dot: string; ring: string; surface: string }> = {
  sky: {
    label: 'Blue',
    dot: 'bg-sky-500',
    ring: 'ring-sky-500/40',
    surface: 'border-sky-500/35 bg-sky-50/70 dark:bg-sky-950/30',
  },
  emerald: {
    label: 'Green',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-500/40',
    surface: 'border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/30',
  },
  amber: {
    label: 'Amber',
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/40',
    surface: 'border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/30',
  },
  rose: {
    label: 'Rose',
    dot: 'bg-rose-500',
    ring: 'ring-rose-500/40',
    surface: 'border-rose-500/35 bg-rose-50/70 dark:bg-rose-950/30',
  },
  slate: {
    label: 'Slate',
    dot: 'bg-slate-500',
    ring: 'ring-slate-500/40',
    surface: 'border-slate-400/40 bg-slate-100/80 dark:bg-slate-800/60',
  },
};

export const DEFAULT_PREFERENCES: BrowserPreferences = {
  theme: 'system',
  searchEngine: 'duckduckgo',
  customSearchUrl: '',
  adBlockEnabled: true,
  adBlockLevel: 'standard',
  trackerBlockEnabled: true,
  httpsOnly: true,
  vpnEnabled: false,
  vpnRegion: 'ch-zrh',
  vpnProtocol: 'wireguard',
  vpnKillSwitch: true,
  dohEnabled: true,
  vpnSplitTunnel: '',
  searchBarPosition: 'bottom',
  homeUrl: 'kestrel://newtab',
  pageZoom: 100,
  mobileView: false,
  forceDarkWeb: false,
  javaScriptEnabled: true,
  flashEmulatorEnabled: true,
  imageViewEnabled: true,
  stripTrackingParams: true,
  popupGuardEnabled: true,
  searchSuggestionsEnabled: true,
  translateTargetLang: 'en',
  gesturesEnabled: true,
  pullToRefresh: true,
  swipeAddressBarTabs: true,
  edgeBackForward: true,
  readerFont: 'serif',
  readerFontSize: 17,
  readerTheme: 'auto',
  blockedAdsCount: 0,
  blockedTrackersCount: 0,
};

export const DEFAULT_SHORTCUTS: Shortcut[] = [
  { id: 'sc-wiki', title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page', accent: '#334155', sortOrder: 0 },
  { id: 'sc-hn', title: 'Hacker News', url: 'https://news.ycombinator.com', accent: '#C2410C', sortOrder: 1 },
  { id: 'sc-bbc', title: 'BBC News', url: 'https://www.bbc.com/news', accent: '#991B1B', sortOrder: 2 },
  { id: 'sc-ars', title: 'Ars Technica', url: 'https://arstechnica.com', accent: '#0369A1', sortOrder: 3 },
  { id: 'sc-login', title: 'Vault Demo', url: 'kestrel://demo-login', accent: '#0F766E', sortOrder: 4 },
  { id: 'sc-privacy', title: 'Shield Check', url: 'kestrel://privacy-check', accent: '#1E293B', sortOrder: 5 },
];

export const DEFAULT_BOOKMARKS: Bookmark[] = [
  { id: 'bm-wiki', title: 'Wikipedia — The Free Encyclopedia', url: 'https://en.wikipedia.org/wiki/Main_Page', folder: 'Reference', isFavorite: true, createdAt: Date.now() - 86400000 * 3 },
  { id: 'bm-mdn', title: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/', folder: 'Development', isFavorite: true, createdAt: Date.now() - 86400000 * 2 },
  { id: 'bm-eff', title: 'Electronic Frontier Foundation', url: 'https://www.eff.org', folder: 'Privacy', isFavorite: false, createdAt: Date.now() - 86400000 },
  { id: 'bm-demo-login', title: 'Demo Account Sign In (Auto-Fill)', url: 'kestrel://demo-login', folder: 'Tools', isFavorite: false, createdAt: Date.now() - 3600000 },
];

export const CURATED_RSS_FEEDS: Array<{ title: string; url: string; category: string }> = [
  { title: 'Hacker News', url: 'https://hnrss.org/frontpage', category: 'Technology' },
  { title: 'BBC World News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'World' },
  { title: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', category: 'Technology' },
  { title: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', category: 'Technology' },
  { title: 'NASA Breaking News', url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss', category: 'Science' },
  { title: 'MIT Tech Review', url: 'https://www.technologyreview.com/feed/', category: 'Science' },
];

export const DEFAULT_RSS_FEEDS: RssFeed[] = [
  { id: 'feed-hn', title: 'Hacker News', url: 'https://hnrss.org/frontpage', category: 'Technology', createdAt: Date.now() - 86400000 * 2 },
  { id: 'feed-ars', title: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', category: 'Technology', createdAt: Date.now() - 86400000 },
];

export function extractDomain(url: string): string {
  if (!url) return '';
  if (url.startsWith('kestrel://')) {
    return url;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function proxyAssetUrl(rawUrl: string, referer?: string): string {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const params = new URLSearchParams({ url: rawUrl });
  if (referer && /^https?:\/\//i.test(referer)) {
    params.set('ref', referer);
  }
  return `/api/asset-proxy?${params.toString()}`;
}

export function resolveOmniboxInput(
  raw: string,
  searchEngineId: string,
  customSearchUrl: string
): string {
  const input = raw.trim();
  if (!input) return 'kestrel://newtab';
  if (input.startsWith('kestrel://')) return input;
  if (/^https?:\/\//i.test(input)) return input;
  // Looks like a domain (has a dot, no spaces, valid TLD length)
  if (!/\s/.test(input) && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(input)) {
    return `https://${input}`;
  }
  const encoded = encodeURIComponent(input);
  if (searchEngineId === 'custom' && customSearchUrl.includes('%s')) {
    return customSearchUrl.replace('%s', encoded);
  }
  const engine = SEARCH_ENGINES.find((e) => e.id === searchEngineId) || SEARCH_ENGINES[0];
  return engine.searchUrl.replace('%s', encoded);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? Math.round(val) : val.toFixed(1)} ${units[idx]}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export const TRANSLATE_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ar', label: 'Arabic' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ur', label: 'Urdu' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh-CN', label: 'Chinese' },
];

const TRACKING_PARAM_NAMES = new Set([
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid',
  'mc_cid', 'mc_eid', 'igshid', 'igsh', 'ref_src', 'ref_url',
  '_hsenc', '_hsmi', 'mkt_tok', 'vero_id', 'spm', 'si',
]);

export function stripTrackingParameters(rawUrl: string): { url: string; removedCount: number } {
  if (!/^https?:\/\//i.test(rawUrl)) return { url: rawUrl, removedCount: 0 };
  try {
    const parsed = new URL(rawUrl);
    let removedCount = 0;
    for (const key of Array.from(parsed.searchParams.keys())) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || TRACKING_PARAM_NAMES.has(lower)) {
        parsed.searchParams.delete(key);
        removedCount += 1;
      }
    }
    return { url: parsed.toString(), removedCount };
  } catch {
    return { url: rawUrl, removedCount: 0 };
  }
}

export function generateId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
