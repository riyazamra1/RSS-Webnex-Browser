import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Bookmark,
  BrowserPreferences,
  DownloadItem,
  HistoryEntry,
  ReadingArticle,
  RssFeed,
  Shortcut,
  VaultCredential,
} from '../types/browser';

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function clampStr(value: string, maxLen: number): string {
  return (value || '').slice(0, maxLen);
}

export function subscribeUserCollection<T>(
  userId: string,
  subcollection: string,
  maxItems: number,
  mapDoc: (id: string, data: Record<string, unknown>) => T,
  onData: (items: T[]) => void
): Unsubscribe {
  const path = `users/${userId}/${subcollection}`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', userId),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapDoc(d.id, d.data() as Record<string, unknown>));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function mapBookmark(id: string, data: Record<string, unknown>): Bookmark {
  return {
    id,
    title: String(data.title || ''),
    url: String(data.url || ''),
    folder: String(data.folder || 'General'),
    isFavorite: Boolean(data.isFavorite),
    createdAt: tsToMillis(data.createdAt),
  };
}

export function mapShortcut(id: string, data: Record<string, unknown>): Shortcut {
  return {
    id,
    title: String(data.title || ''),
    url: String(data.url || ''),
    accent: String(data.accent || '#334155'),
    sortOrder: Number(data.sortOrder ?? 0),
  };
}

export function mapReadingArticle(id: string, data: Record<string, unknown>): ReadingArticle {
  return {
    id,
    title: String(data.title || ''),
    url: String(data.url || ''),
    siteName: String(data.siteName || ''),
    excerpt: String(data.excerpt || ''),
    content: String(data.content || ''),
    readMinutes: Number(data.readMinutes || 1),
    isRead: Boolean(data.isRead),
    createdAt: tsToMillis(data.createdAt),
  };
}

export function mapRssFeed(id: string, data: Record<string, unknown>): RssFeed {
  return {
    id,
    title: String(data.title || ''),
    url: String(data.url || ''),
    category: String(data.category || 'General'),
    createdAt: tsToMillis(data.createdAt),
  };
}

export function mapDownloadItem(id: string, data: Record<string, unknown>): DownloadItem {
  const sizeBytes = Number(data.sizeBytes || 0);
  const rawStatus = String(data.status || 'completed');
  const status = rawStatus === 'failed' || rawStatus === 'paused' ? rawStatus : 'completed';
  return {
    id,
    fileName: String(data.fileName || 'file'),
    url: String(data.url || ''),
    category: (data.category as DownloadItem['category']) || 'other',
    sizeBytes,
    receivedBytes: status === 'completed' ? sizeBytes : 0,
    progress: status === 'completed' ? 100 : 0,
    mimeType: String(data.mimeType || 'application/octet-stream'),
    status,
    createdAt: tsToMillis(data.createdAt),
  };
}

export function mapVaultCredential(id: string, data: Record<string, unknown>): VaultCredential {
  return {
    id,
    siteName: String(data.siteName || ''),
    domain: String(data.domain || ''),
    username: String(data.username || ''),
    encryptedPassword: String(data.encryptedPassword || ''),
    iv: String(data.iv || ''),
    notes: String(data.notes || ''),
    createdAt: tsToMillis(data.createdAt),
  };
}

export function mapHistoryEntry(id: string, data: Record<string, unknown>): HistoryEntry {
  return {
    id,
    title: String(data.title || ''),
    url: String(data.url || ''),
    visitedAt: tsToMillis(data.visitedAt),
  };
}

export async function savePreferencesCloud(userId: string, prefs: BrowserPreferences): Promise<void> {
  const path = `users/${userId}/preferences/default`;
  const ref = doc(db, path);
  const basePayload: Record<string, unknown> = {
    ownerId: userId,
    theme: prefs.theme,
    searchEngine: prefs.searchEngine,
    customSearchUrl: clampStr(prefs.customSearchUrl, 300),
    adBlockEnabled: prefs.adBlockEnabled,
    adBlockLevel: prefs.adBlockLevel,
    trackerBlockEnabled: prefs.trackerBlockEnabled,
    httpsOnly: prefs.httpsOnly,
    vpnEnabled: prefs.vpnEnabled,
    vpnRegion: clampStr(prefs.vpnRegion, 64),
    vpnProtocol: prefs.vpnProtocol,
    vpnKillSwitch: prefs.vpnKillSwitch,
    dohEnabled: prefs.dohEnabled,
    vpnSplitTunnel: clampStr(prefs.vpnSplitTunnel, 600),
    searchBarPosition: prefs.searchBarPosition,
    homeUrl: clampStr(prefs.homeUrl, 512),
    pageZoom: Math.max(50, Math.min(200, prefs.pageZoom)),
    mobileView: prefs.mobileView,
    forceDarkWeb: prefs.forceDarkWeb,
    javaScriptEnabled: prefs.javaScriptEnabled,
    flashEmulatorEnabled: prefs.flashEmulatorEnabled,
    imageViewEnabled: prefs.imageViewEnabled,
    stripTrackingParams: prefs.stripTrackingParams,
    popupGuardEnabled: prefs.popupGuardEnabled,
    searchSuggestionsEnabled: prefs.searchSuggestionsEnabled,
    translateTargetLang: clampStr(prefs.translateTargetLang || 'en', 12),
    gesturesEnabled: prefs.gesturesEnabled,
    pullToRefresh: prefs.pullToRefresh,
    swipeAddressBarTabs: prefs.swipeAddressBarTabs,
    edgeBackForward: prefs.edgeBackForward,
    readerFont: prefs.readerFont,
    readerFontSize: Math.max(12, Math.min(28, prefs.readerFontSize)),
    readerTheme: prefs.readerTheme,
    blockedAdsCount: Math.max(0, prefs.blockedAdsCount),
    blockedTrackersCount: Math.max(0, prefs.blockedTrackersCount),
    updatedAt: serverTimestamp(),
  };
  if (prefs.vaultSalt) basePayload.vaultSalt = clampStr(prefs.vaultSalt, 128);
  if (prefs.vaultVerifier) basePayload.vaultVerifier = clampStr(prefs.vaultVerifier, 512);
  if (prefs.vaultVerifierIv) basePayload.vaultVerifierIv = clampStr(prefs.vaultVerifierIv, 128);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload = { ...basePayload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, { ...basePayload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadPreferencesCloud(userId: string): Promise<Partial<BrowserPreferences> | null> {
  const path = `users/${userId}/preferences/default`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      theme: d.theme as BrowserPreferences['theme'],
      searchEngine: d.searchEngine as BrowserPreferences['searchEngine'],
      customSearchUrl: typeof d.customSearchUrl === 'string' ? d.customSearchUrl : '',
      adBlockEnabled: typeof d.adBlockEnabled === 'boolean' ? d.adBlockEnabled : true,
      adBlockLevel: (d.adBlockLevel as BrowserPreferences['adBlockLevel']) || 'standard',
      trackerBlockEnabled: typeof d.trackerBlockEnabled === 'boolean' ? d.trackerBlockEnabled : true,
      httpsOnly: typeof d.httpsOnly === 'boolean' ? d.httpsOnly : true,
      vpnEnabled: typeof d.vpnEnabled === 'boolean' ? d.vpnEnabled : false,
      vpnRegion: typeof d.vpnRegion === 'string' ? d.vpnRegion : 'ch-zrh',
      vpnProtocol: (d.vpnProtocol as BrowserPreferences['vpnProtocol']) || 'wireguard',
      vpnKillSwitch: typeof d.vpnKillSwitch === 'boolean' ? d.vpnKillSwitch : true,
      dohEnabled: typeof d.dohEnabled === 'boolean' ? d.dohEnabled : true,
      vpnSplitTunnel: typeof d.vpnSplitTunnel === 'string' ? d.vpnSplitTunnel : '',
      searchBarPosition: d.searchBarPosition === 'top' ? 'top' : 'bottom',
      homeUrl: typeof d.homeUrl === 'string' && d.homeUrl ? d.homeUrl : 'kestrel://newtab',
      pageZoom: typeof d.pageZoom === 'number' ? Math.max(50, Math.min(200, d.pageZoom)) : 100,
      mobileView: typeof d.mobileView === 'boolean' ? d.mobileView : false,
      forceDarkWeb: typeof d.forceDarkWeb === 'boolean' ? d.forceDarkWeb : false,
      javaScriptEnabled: typeof d.javaScriptEnabled === 'boolean' ? d.javaScriptEnabled : true,
      flashEmulatorEnabled: typeof d.flashEmulatorEnabled === 'boolean' ? d.flashEmulatorEnabled : true,
      imageViewEnabled: typeof d.imageViewEnabled === 'boolean' ? d.imageViewEnabled : true,
      stripTrackingParams: typeof d.stripTrackingParams === 'boolean' ? d.stripTrackingParams : true,
      popupGuardEnabled: typeof d.popupGuardEnabled === 'boolean' ? d.popupGuardEnabled : true,
      searchSuggestionsEnabled: typeof d.searchSuggestionsEnabled === 'boolean' ? d.searchSuggestionsEnabled : true,
      translateTargetLang: typeof d.translateTargetLang === 'string' && d.translateTargetLang ? d.translateTargetLang : 'en',
      gesturesEnabled: typeof d.gesturesEnabled === 'boolean' ? d.gesturesEnabled : true,
      pullToRefresh: typeof d.pullToRefresh === 'boolean' ? d.pullToRefresh : true,
      swipeAddressBarTabs: typeof d.swipeAddressBarTabs === 'boolean' ? d.swipeAddressBarTabs : true,
      edgeBackForward: typeof d.edgeBackForward === 'boolean' ? d.edgeBackForward : true,
      readerFont: (d.readerFont as BrowserPreferences['readerFont']) || 'serif',
      readerFontSize: typeof d.readerFontSize === 'number' ? d.readerFontSize : 17,
      readerTheme: (d.readerTheme as BrowserPreferences['readerTheme']) || 'auto',
      blockedAdsCount: typeof d.blockedAdsCount === 'number' ? d.blockedAdsCount : 0,
      blockedTrackersCount: typeof d.blockedTrackersCount === 'number' ? d.blockedTrackersCount : 0,
      vaultSalt: typeof d.vaultSalt === 'string' ? d.vaultSalt : undefined,
      vaultVerifier: typeof d.vaultVerifier === 'string' ? d.vaultVerifier : undefined,
      vaultVerifierIv: typeof d.vaultVerifierIv === 'string' ? d.vaultVerifierIv : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertBookmarkCloud(userId: string, item: Bookmark): Promise<void> {
  const path = `users/${userId}/bookmarks/${item.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      title: clampStr(item.title.trim() || item.url, 160),
      url: clampStr(item.url.trim(), 1024),
      folder: clampStr(item.folder.trim() || 'General', 64),
      isFavorite: Boolean(item.isFavorite),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDocCloud(userId: string, subcollection: string, docId: string): Promise<void> {
  const path = `users/${userId}/${subcollection}/${docId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertShortcutCloud(userId: string, item: Shortcut): Promise<void> {
  const path = `users/${userId}/shortcuts/${item.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      title: clampStr(item.title.trim(), 60),
      url: clampStr(item.url.trim(), 1024),
      accent: clampStr(item.accent || '#334155', 24),
      sortOrder: Math.max(0, Math.min(1000, item.sortOrder)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertReadingArticleCloud(userId: string, item: ReadingArticle): Promise<void> {
  const path = `users/${userId}/readingList/${item.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      title: clampStr(item.title.trim(), 200),
      url: clampStr(item.url.trim(), 1024),
      siteName: clampStr(item.siteName, 80),
      excerpt: clampStr(item.excerpt, 500),
      content: clampStr(item.content, 60000),
      readMinutes: Math.max(1, Math.min(600, item.readMinutes || 1)),
      isRead: Boolean(item.isRead),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReadingArticleReadCloud(userId: string, articleId: string, isRead: boolean): Promise<void> {
  const path = `users/${userId}/readingList/${articleId}`;
  try {
    await updateDoc(doc(db, path), {
      isRead,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertRssFeedCloud(userId: string, item: RssFeed): Promise<void> {
  const path = `users/${userId}/rssFeeds/${item.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      title: clampStr(item.title.trim(), 120),
      url: clampStr(item.url.trim(), 1024),
      category: clampStr(item.category.trim() || 'General', 48),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertDownloadCloud(userId: string, item: DownloadItem): Promise<void> {
  const path = `users/${userId}/downloads/${item.id}`;
  const persistedStatus = item.status === 'failed' || item.status === 'paused' ? item.status : 'completed';
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      fileName: clampStr(item.fileName.trim() || 'file', 180),
      url: clampStr(item.url.trim(), 1024),
      category: item.category,
      sizeBytes: Math.max(0, Math.round(item.sizeBytes || 0)),
      mimeType: clampStr(item.mimeType || 'application/octet-stream', 120),
      status: persistedStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertVaultCredentialCloud(userId: string, item: VaultCredential): Promise<void> {
  const path = `users/${userId}/vault/${item.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      siteName: clampStr(item.siteName.trim(), 120),
      domain: clampStr(item.domain.trim(), 255),
      username: clampStr(item.username.trim(), 255),
      encryptedPassword: clampStr(item.encryptedPassword, 2048),
      iv: clampStr(item.iv, 128),
      notes: clampStr(item.notes || '', 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addHistoryEntryCloud(userId: string, entry: HistoryEntry): Promise<void> {
  const path = `users/${userId}/history/${entry.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      title: clampStr(entry.title.trim() || entry.url, 200),
      url: clampStr(entry.url.trim(), 1024),
      visitedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
