export type ThemeMode = 'system' | 'light' | 'dark';

export type SearchEngineId =
  | 'duckduckgo'
  | 'google'
  | 'brave'
  | 'startpage'
  | 'ecosia'
  | 'wikipedia'
  | 'custom';

export type VpnProtocol = 'wireguard' | 'openvpn';
export type AdBlockLevel = 'off' | 'standard' | 'strict';
export type SearchBarPosition = 'bottom' | 'top';
export type ReaderFont = 'sans' | 'serif';
export type ReaderTheme = 'auto' | 'light' | 'sepia' | 'dark';
export type DownloadCategory = 'documents' | 'media' | 'archives' | 'other';
export type DownloadStatus = 'active' | 'paused' | 'completed' | 'failed';
export type TabGroupColor = 'sky' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface VpnStatusReport {
  verified: boolean;
  region: string;
  protocol: VpnProtocol;
  dohOk: boolean;
  dohLatencyMs: number;
  totalLatencyMs: number;
  egressIp: string;
  egressLocation: string;
  tlsVersion: string;
  headersMasked: boolean;
  checkedAt: string;
}

export type DrawerPanel =
  | 'none'
  | 'tabs'
  | 'menu'
  | 'bookmarks'
  | 'readingList'
  | 'rss'
  | 'downloads'
  | 'vault'
  | 'vpn'
  | 'history'
  | 'flash'
  | 'install'
  | 'inspector'
  | 'settings';

export type PageViewMode = 'reader' | 'frame';

export interface SearchEngineConfig {
  id: SearchEngineId;
  name: string;
  shortLabel: string;
  searchUrl: string; // %s placeholder
  homeUrl: string;
}

export interface VpnRegion {
  id: string;
  city: string;
  country: string;
  code: string;
  exitIp: string;
  latencyLabel: string;
}

export interface BrowserPreferences {
  theme: ThemeMode;
  searchEngine: SearchEngineId;
  customSearchUrl: string;
  adBlockEnabled: boolean;
  adBlockLevel: AdBlockLevel;
  trackerBlockEnabled: boolean;
  httpsOnly: boolean;
  vpnEnabled: boolean;
  vpnRegion: string;
  vpnProtocol: VpnProtocol;
  vpnKillSwitch: boolean;
  dohEnabled: boolean;
  vpnSplitTunnel: string;
  searchBarPosition: SearchBarPosition;
  homeUrl: string;
  pageZoom: number;
  mobileView: boolean;
  forceDarkWeb: boolean;
  javaScriptEnabled: boolean;
  flashEmulatorEnabled: boolean;
  imageViewEnabled: boolean;
  stripTrackingParams: boolean;
  popupGuardEnabled: boolean;
  searchSuggestionsEnabled: boolean;
  translateTargetLang: string;
  gesturesEnabled: boolean;
  pullToRefresh: boolean;
  swipeAddressBarTabs: boolean;
  edgeBackForward: boolean;
  readerFont: ReaderFont;
  readerFontSize: number;
  readerTheme: ReaderTheme;
  blockedAdsCount: number;
  blockedTrackersCount: number;
  vaultSalt?: string;
  vaultVerifier?: string;
  vaultVerifierIv?: string;
}

export interface TabGroup {
  id: string;
  name: string;
  color: TabGroupColor;
  collapsed: boolean;
}

export interface PageBlock {
  type: 'h2' | 'h3' | 'p' | 'li' | 'quote' | 'img';
  text: string;
  src?: string;
}

export interface PageImage {
  src: string;
  alt: string;
}

export interface PageMediaItem {
  url: string;
  kind: 'video' | 'audio' | 'swf' | 'file';
  label: string;
}

export interface FetchedPageData {
  url: string;
  title: string;
  siteName: string;
  excerpt: string;
  blocks: PageBlock[];
  plainText: string;
  links: Array<{ label: string; url: string }>;
  images?: PageImage[];
  totalImages?: number;
  media?: PageMediaItem[];
  scriptCount?: number;
  prefersFrame?: boolean;
  wordCount: number;
  readMinutes: number;
  blockedAds: number;
  blockedTrackers: number;
  blockedDomains: string[];
}

export interface BrowserTab {
  id: string;
  url: string;
  title: string;
  incognito: boolean;
  pinned?: boolean;
  muted?: boolean;
  groupId: string | null;
  backStack: string[];
  forwardStack: string[];
  loading: boolean;
  error: string | null;
  viewMode: PageViewMode;
  useProxyFrame?: boolean;
  frameUrl?: string;
  frameNonce?: number;
  pageData: FetchedPageData | null;
  lastActiveAt: number;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  folder: string;
  isFavorite?: boolean;
  createdAt: number;
}

export interface Shortcut {
  id: string;
  title: string;
  url: string;
  accent: string;
  sortOrder: number;
}

export interface ReadingArticle {
  id: string;
  title: string;
  url: string;
  siteName: string;
  excerpt: string;
  content: string;
  readMinutes: number;
  isRead: boolean;
  createdAt: number;
}

export interface RssFeed {
  id: string;
  title: string;
  url: string;
  category: string;
  createdAt: number;
}

export interface RssArticle {
  id: string;
  feedId: string;
  feedTitle: string;
  title: string;
  link: string;
  summary: string;
  pubDate: string;
  author: string;
}

export interface DownloadItem {
  id: string;
  fileName: string;
  url: string;
  category: DownloadCategory;
  sizeBytes: number;
  receivedBytes: number;
  progress: number;
  mimeType: string;
  status: DownloadStatus;
  createdAt: number;
  error?: string;
}

export interface VaultCredential {
  id: string;
  siteName: string;
  domain: string;
  username: string;
  encryptedPassword: string;
  iv: string;
  notes: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}
