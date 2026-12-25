import { useRef, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  BookOpen,
  Download,
  History,
  Plus,
  Search,
  Trash2,
  X,
  CheckCircle2,
  Circle,
  Pause,
  FileText,
  Film,
  Archive,
  File,
  ArrowLeft,
  Upload,
} from 'lucide-react';
import { ASSETS, extractDomain, formatBytes, formatRelativeTime } from '../lib/constants';
import type {
  Bookmark,
  BrowserPreferences,
  DownloadCategory,
  DownloadItem,
  HistoryEntry,
  ReadingArticle,
} from '../types/browser';

/* ---------------- BOOKMARKS PANEL ---------------- */

interface BookmarksPanelProps {
  open: boolean;
  bookmarks: Bookmark[];
  currentUrl: string;
  currentTitle: string;
  isSignedIn: boolean;
  onClose: () => void;
  onOpenUrl: (url: string) => void;
  onAddBookmark: (title: string, url: string, folder: string, isFavorite?: boolean) => void;
  onImportBookmarks: (
    items: Array<{ title: string; url: string; folder: string; isFavorite?: boolean }>
  ) => void;
  onToggleFavorite: (id: string) => void;
  onRemoveBookmark: (id: string) => void;
  onToast: (msg: string) => void;
}

function isSafeBookmarkUrl(raw: string): boolean {
  const s = raw.trim().toLowerCase();
  return s.startsWith('http://') || s.startsWith('https://') || s.startsWith('kestrel://');
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function BookmarksPanel({
  open,
  bookmarks,
  currentUrl,
  currentTitle,
  isSignedIn,
  onClose,
  onOpenUrl,
  onAddBookmark,
  onImportBookmarks,
  onToggleFavorite,
  onRemoveBookmark,
  onToast,
}: BookmarksPanelProps) {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('All');
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [folder, setFolder] = useState('General');
  const [markFav, setMarkFav] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleExportHtml = () => {
    const lines = [
      '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
      '<TITLE>RSS WEBNEX Bookmarks</TITLE>',
      '<H1>RSS WEBNEX Bookmarks</H1>',
      '<DL><p>',
      ...bookmarks.map(
        (b) =>
          `  <DT><A HREF="${escapeHtmlAttr(b.url)}" ADD_DATE="${Math.floor(b.createdAt / 1000)}">${escapeHtmlAttr(b.title)}</A>`
      ),
      '</DL><p>',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/html;charset=utf-8' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = 'rss-webnex-bookmarks.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(dlUrl), 4000);
    onToast('Exported bookmarks (.html)');
  };

  const handleExportJson = () => {
    const payload = bookmarks.map((b) => ({
      title: b.title,
      url: b.url,
      folder: b.folder,
      isFavorite: Boolean(b.isFavorite),
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = 'rss-webnex-bookmarks.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(dlUrl), 4000);
    onToast('Exported bookmarks (.json)');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      onToast('Bookmark file too large (max 2 MB)');
      return;
    }
    const text = await file.text();
    const parsed: Array<{ title: string; url: string; folder: string; isFavorite?: boolean }> = [];
    if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('[')) {
      try {
        const arr = JSON.parse(text) as unknown;
        if (Array.isArray(arr)) {
          for (const row of arr) {
            if (row && typeof row === 'object') {
              const r = row as Record<string, unknown>;
              const u = typeof r.url === 'string' ? r.url.trim() : '';
              if (u && isSafeBookmarkUrl(u)) {
                parsed.push({
                  title: (typeof r.title === 'string' && r.title.trim()) || extractDomain(u),
                  url: u,
                  folder: (typeof r.folder === 'string' && r.folder.trim()) || 'Imported',
                  isFavorite: Boolean(r.isFavorite),
                });
              }
            }
          }
        }
      } catch {
        onToast('Invalid JSON bookmark file');
        return;
      }
    } else {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      doc.querySelectorAll('a[href]').forEach((anchor) => {
        const href = (anchor.getAttribute('href') || '').trim();
        if (href && isSafeBookmarkUrl(href)) {
          parsed.push({
            title: (anchor.textContent || '').trim() || extractDomain(href),
            url: href,
            folder: 'Imported',
            isFavorite: false,
          });
        }
      });
    }
    if (parsed.length === 0) {
      onToast('No valid bookmarks found in file');
      return;
    }
    onImportBookmarks(parsed.slice(0, 100));
  };

  const folders = [
    'All',
    'Favorites',
    ...Array.from(new Set(bookmarks.map((b) => b.folder || 'General'))),
  ];
  const filtered = bookmarks.filter((b) => {
    const matchFolder =
      folderFilter === 'All'
        ? true
        : folderFilter === 'Favorites'
          ? Boolean(b.isFavorite)
          : (b.folder || 'General') === folderFilter;
    const q = search.trim().toLowerCase();
    const matchQ = !q || b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q);
    return matchFolder && matchQ;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    const cleanUrl =
      url.startsWith('http://') || url.startsWith('https://') || url.startsWith('kestrel://')
        ? url.trim()
        : `https://${url.trim()}`;
    onAddBookmark(title.trim() || extractDomain(cleanUrl), cleanUrl, folder.trim() || 'General', markFav);
    setTitle('');
    setUrl('');
    setMarkFav(false);
    setAdding(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Favorites & Bookmarks
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isSignedIn ? 'Synced across your signed-in devices' : 'Stored locally on this device'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setAdding((v) => !v);
                if (!adding && !currentUrl.startsWith('kestrel://newtab')) {
                  setTitle(currentTitle);
                  setUrl(currentUrl);
                }
              }}
              aria-label="Add bookmark"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bookmarks"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search favorites and bookmarks..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto kestrel-scroll pb-1">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  folderFilter === f
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm,.json,text/html,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export HTML</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-3">
          {adding && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-2.5"
            >
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                maxLength={160}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                maxLength={1024}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <input
                type="text"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="Folder (e.g. Research)"
                maxLength={64}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={markFav}
                  onChange={(e) => setMarkFav(e.target.checked)}
                  className="rounded accent-amber-500"
                />
                <span>Also pin as Favorite on New Tab</span>
              </label>
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium cursor-pointer"
              >
                Save bookmark
              </button>
            </form>
          )}

          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <BookmarkIcon className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">No items match.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((bm) => (
                <div key={bm.id} className="flex items-center justify-between gap-2 py-3">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(bm.id)}
                    aria-label={bm.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${
                      bm.isFavorite ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="w-4 h-4"
                      fill={bm.isFavorite ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenUrl(bm.url);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {bm.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {extractDomain(bm.url)} · {bm.folder}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    aria-label={`Remove ${bm.title}`}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- OFFLINE READING LIST PANEL ---------------- */

interface ReadingListPanelProps {
  open: boolean;
  articles: ReadingArticle[];
  preferences: BrowserPreferences;
  onClose: () => void;
  onSaveUrlOffline: (url: string) => Promise<void>;
  onToggleRead: (id: string, isRead: boolean) => void;
  onDeleteArticle: (id: string) => void;
  onUpdatePrefs: (patch: Partial<BrowserPreferences>) => void;
}

export function ReadingListPanel({
  open,
  articles,
  preferences,
  onClose,
  onSaveUrlOffline,
  onToggleRead,
  onDeleteArticle,
  onUpdatePrefs,
}: ReadingListPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const activeArticle = articles.find((a) => a.id === selectedId) || null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    const normalized =
      urlInput.startsWith('http://') || urlInput.startsWith('https://')
        ? urlInput.trim()
        : `https://${urlInput.trim()}`;
    setSaving(true);
    try {
      await onSaveUrlOffline(normalized);
      setUrlInput('');
    } finally {
      setSaving(false);
    }
  };

  const readerThemeClass =
    preferences.readerTheme === 'sepia'
      ? 'bg-[#F5EFE2] text-[#352C21]'
      : preferences.readerTheme === 'light'
        ? 'bg-white text-slate-900'
        : preferences.readerTheme === 'dark'
          ? 'bg-[#0F141B] text-slate-100'
          : 'bg-white dark:bg-[#111720] text-slate-900 dark:text-slate-100';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className={`w-full sm:max-w-lg h-[92dvh] sm:h-full rounded-t-3xl sm:rounded-none border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up ${activeArticle ? readerThemeClass : 'bg-white dark:bg-[#111720]'}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          {activeArticle ? (
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Reading list</span>
            </button>
          ) : (
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Offline reading list
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saved cleanly for zero-connection reading
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              onClose();
            }}
            aria-label="Close reading list"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeArticle ? (
          <>
            {/* Reader Typography Bar */}
            <div className="px-5 py-2.5 border-b border-slate-200/50 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ readerFont: 'sans' })}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer ${preferences.readerFont === 'sans' ? 'bg-sky-600 text-white' : 'bg-slate-500/10'}`}
                >
                  Sans
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ readerFont: 'serif' })}
                  className={`px-2.5 py-1 rounded-lg font-serif cursor-pointer ${preferences.readerFont === 'serif' ? 'bg-sky-600 text-white' : 'bg-slate-500/10'}`}
                >
                  Serif
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ readerFontSize: Math.max(13, preferences.readerFontSize - 1) })}
                  className="px-2 py-1 rounded-lg bg-slate-500/10 cursor-pointer"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ readerFontSize: Math.min(24, preferences.readerFontSize + 1) })}
                  className="px-2 py-1 rounded-lg bg-slate-500/10 cursor-pointer"
                >
                  A+
                </button>
              </div>
              <div className="flex items-center gap-1">
                {(['auto', 'light', 'sepia', 'dark'] as const).map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => onUpdatePrefs({ readerTheme: th })}
                    className={`px-2 py-1 rounded-lg capitalize cursor-pointer ${preferences.readerTheme === th ? 'bg-sky-600 text-white' : 'bg-slate-500/10'}`}
                  >
                    {th}
                  </button>
                ))}
              </div>
            </div>

            <article
              className={`flex-1 overflow-y-auto kestrel-scroll px-6 py-8 space-y-5 ${
                preferences.readerFont === 'serif' ? 'font-serif' : 'font-sans'
              }`}
              style={{ fontSize: `${preferences.readerFontSize}px`, lineHeight: 1.75 }}
            >
              <header className="space-y-2 font-sans">
                <p className="text-xs opacity-65 tabular-nums">
                  {activeArticle.siteName} · {activeArticle.readMinutes} min read
                </p>
                <h1 className="font-display text-2xl font-semibold leading-snug">
                  {activeArticle.title}
                </h1>
              </header>
              {activeArticle.content.split(/\n\n+/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
              <div className="pt-6 border-t border-slate-500/20 font-sans flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onToggleRead(activeArticle.id, !activeArticle.isRead)}
                  className="inline-flex items-center gap-2 text-sm font-medium text-sky-600 dark:text-sky-400 cursor-pointer"
                >
                  {activeArticle.isRead ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                  <span>{activeArticle.isRead ? 'Marked as read' : 'Mark as read'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteArticle(activeArticle.id);
                    setSelectedId(null);
                  }}
                  className="text-xs text-rose-600 dark:text-rose-400 font-medium cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </article>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-5">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <img
                src={ASSETS.readerEditorial}
                alt="Minimalist smartphone and reading glasses on stone surface"
                referrerPolicy="no-referrer"
                className="w-full h-32 object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent flex items-end p-4">
                <p className="text-xs font-medium text-white tabular-nums">
                  {articles.filter((a) => !a.isRead).length} unread · {articles.length} saved offline
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste article URL to save offline..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </form>

            {articles.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Your reading list is empty. Save any article from Reader View or RSS feeds.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {articles.map((art) => (
                  <div key={art.id} className="py-4 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(art.id)}
                      className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
                    >
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {art.siteName} · {art.readMinutes} min read {art.isRead ? '· Read' : ''}
                      </div>
                      <h3 className={`text-sm font-semibold leading-snug ${art.isRead ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {art.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {art.excerpt}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteArticle(art.id)}
                      aria-label={`Remove ${art.title}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- DOWNLOAD MANAGER PANEL ---------------- */

interface DownloadsPanelProps {
  open: boolean;
  downloads: DownloadItem[];
  onClose: () => void;
  onStartDownload: (url: string) => void;
  onCancelDownload: (id: string) => void;
  onDeleteDownload: (id: string) => void;
}

export function DownloadsPanel({
  open,
  downloads,
  onClose,
  onStartDownload,
  onCancelDownload,
  onDeleteDownload,
}: DownloadsPanelProps) {
  const [urlInput, setUrlInput] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | DownloadCategory>('all');

  if (!open) return null;

  const filtered = downloads.filter((d) => catFilter === 'all' || d.category === catFilter);

  const renderCategoryIcon = (cat: DownloadCategory) => {
    if (cat === 'documents') return <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    if (cat === 'media') return <Film className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    if (cat === 'archives') return <Archive className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    return <File className="w-4 h-4 text-slate-500" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Downloads
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Streamed files & saved offline articles
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close downloads"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!urlInput.trim()) return;
              const u = urlInput.startsWith('http://') || urlInput.startsWith('https://')
                ? urlInput.trim()
                : `https://${urlInput.trim()}`;
              onStartDownload(u);
              setUrlInput('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste file URL to download..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Fetch
            </button>
          </form>

          <div className="flex items-center gap-1.5 overflow-x-auto kestrel-scroll pb-1">
            {(['all', 'documents', 'media', 'archives', 'other'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                  catFilter === cat
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Download className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No downloads yet. Paste any file URL above or save an article as Markdown from Reader View.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        {renderCategoryIcon(item.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.fileName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatBytes(item.status === 'active' ? item.receivedBytes : item.sizeBytes)} ·{' '}
                          <span className="capitalize">{item.status}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => onCancelDownload(item.id)}
                          aria-label="Cancel download"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pause className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDeleteDownload(item.id)}
                          aria-label={`Delete ${item.fileName}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {item.status === 'active' && (
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 transition-all"
                        style={{ width: `${Math.max(8, item.progress)}%` }}
                      />
                    </div>
                  )}
                  {item.error && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{item.error}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- HISTORY PANEL ---------------- */

export interface ClearDataOptions {
  range: 'hour' | 'day' | 'all';
  history: boolean;
  downloads: boolean;
  readingList: boolean;
  counters: boolean;
}

interface HistoryPanelProps {
  open: boolean;
  entries: HistoryEntry[];
  onClose: () => void;
  onOpenUrl: (url: string) => void;
  onRemoveEntry: (id: string) => void;
  onClearAll: (options?: ClearDataOptions) => void;
}

export function HistoryPanel({
  open,
  entries,
  onClose,
  onOpenUrl,
  onRemoveEntry,
  onClearAll,
}: HistoryPanelProps) {
  const [query, setQuery] = useState('');
  const [showClearBox, setShowClearBox] = useState(false);
  const [range, setRange] = useState<'hour' | 'day' | 'all'>('all');
  const [clearHistory, setClearHistory] = useState(true);
  const [clearDownloads, setClearDownloads] = useState(false);
  const [clearReading, setClearReading] = useState(false);
  const [clearCounters, setClearCounters] = useState(false);

  if (!open) return null;

  const filtered = entries.filter((e) => {
    const q = query.trim().toLowerCase();
    return !q || e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q);
  });

  const handleConfirmClear = () => {
    onClearAll({
      range,
      history: clearHistory,
      downloads: clearDownloads,
      readingList: clearReading,
      counters: clearCounters,
    });
    setShowClearBox(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              History & Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Incognito tabs are never recorded here
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowClearBox((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              {showClearBox ? 'Cancel' : 'Clear data'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-4 space-y-3">
          {showClearBox && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-4 space-y-3">
              <div className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                Clear browsing data
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/80 dark:bg-slate-900/70">
                {[
                  { id: 'hour' as const, label: 'Last hour' },
                  { id: 'day' as const, label: 'Last 24h' },
                  { id: 'all' as const, label: 'All time' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRange(opt.id)}
                    className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      range === opt.id
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearHistory}
                    onChange={(e) => setClearHistory(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  <span>Browsing history ({entries.length})</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearDownloads}
                    onChange={(e) => setClearDownloads(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  <span>Downloads list records</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearReading}
                    onChange={(e) => setClearReading(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  <span>Offline reading list</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearCounters}
                    onChange={(e) => setClearCounters(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  <span>Reset ad & tracker counters</span>
                </label>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Bookmarks, favorites, and your encrypted Password Vault stay safe.
              </p>
              <button
                type="button"
                onClick={handleConfirmClear}
                disabled={!clearHistory && !clearDownloads && !clearReading && !clearCounters}
                className="w-full min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                Delete selected data
              </button>
            </div>
          )}

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter history..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <History className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">No browsing history yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenUrl(item.url);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {extractDomain(item.url)} · {formatRelativeTime(item.visitedAt)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveEntry(item.id)}
                    aria-label="Remove history entry"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
