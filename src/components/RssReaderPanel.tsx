import { useCallback, useEffect, useState } from 'react';
import {
  Rss,
  Plus,
  RefreshCw,
  Trash2,
  X,
  BookOpen,
  ExternalLink,
} from 'lucide-react';
import { CURATED_RSS_FEEDS, extractDomain } from '../lib/constants';
import type { RssArticle, RssFeed } from '../types/browser';

interface RssReaderPanelProps {
  open: boolean;
  feeds: RssFeed[];
  onClose: () => void;
  onAddFeed: (title: string, url: string, category: string) => void;
  onRemoveFeed: (id: string) => void;
  onOpenArticle: (url: string) => void;
  onSaveArticleOffline: (url: string) => void;
  onToast: (msg: string) => void;
}

export function RssReaderPanel({
  open,
  feeds,
  onClose,
  onAddFeed,
  onRemoveFeed,
  onOpenArticle,
  onSaveArticleOffline,
  onToast,
}: RssReaderPanelProps) {
  const [selectedFeedId, setSelectedFeedId] = useState<string>('all');
  const [articles, setArticles] = useState<RssArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');

  const loadFeeds = useCallback(async () => {
    if (!open || feeds.length === 0) {
      setArticles([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetFeeds =
        selectedFeedId === 'all'
          ? feeds.slice(0, 6)
          : feeds.filter((f) => f.id === selectedFeedId);

      const results = await Promise.allSettled(
        targetFeeds.map(async (feed) => {
          const resp = await fetch(`/api/rss?url=${encodeURIComponent(feed.url)}`);
          const data = (await resp.json()) as {
            feedTitle?: string;
            items?: Array<{
              id: string;
              title: string;
              link: string;
              summary: string;
              pubDate: string;
              author: string;
            }>;
            error?: string;
          };
          if (!resp.ok || !data.items) {
            throw new Error(data.error || `Failed to load ${feed.title}`);
          }
          return data.items.map((item) => ({
            ...item,
            feedId: feed.id,
            feedTitle: data.feedTitle || feed.title,
          }));
        })
      );

      const combined: RssArticle[] = [];
      let failed = 0;
      for (const r of results) {
        if (r.status === 'fulfilled') combined.push(...r.value);
        else failed += 1;
      }

      combined.sort((a, b) => {
        const ta = Date.parse(a.pubDate || '') || 0;
        const tb = Date.parse(b.pubDate || '') || 0;
        return tb - ta;
      });
      setArticles(combined.slice(0, 48));
      if (combined.length === 0 && failed > 0) {
        setError('Could not fetch the selected RSS feed(s). Try another feed or check network access.');
      }
    } catch {
      setError('Unable to refresh RSS feeds right now.');
    } finally {
      setLoading(false);
    }
  }, [open, feeds, selectedFeedId]);

  useEffect(() => {
    if (open) {
      loadFeeds();
    }
  }, [open, loadFeeds]);

  if (!open) return null;

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const url = customUrl.trim();
    if (!url) return;
    const normalized = url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`;
    const title = customTitle.trim() || extractDomain(normalized);
    onAddFeed(title, normalized, 'Custom');
    setCustomUrl('');
    setCustomTitle('');
    setAdding(false);
    onToast(`Subscribed to ${title}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              RSS feeds
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live headlines fetched cleanly without trackers
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={loadFeeds}
              aria-label="Refresh feeds"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              aria-label="Add RSS feed"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close RSS feeds"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Feed Filter Bar */}
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto kestrel-scroll">
          <button
            type="button"
            onClick={() => setSelectedFeedId('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              selectedFeedId === 'all'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            All ({feeds.length})
          </button>
          {feeds.map((f) => (
            <div key={f.id} className="inline-flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setSelectedFeedId(f.id)}
                className={`px-3 py-1.5 rounded-l-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  selectedFeedId === f.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {f.title}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemoveFeed(f.id);
                  if (selectedFeedId === f.id) setSelectedFeedId('all');
                }}
                aria-label={`Unsubscribe from ${f.title}`}
                className={`px-1.5 py-1.5 rounded-r-lg text-xs cursor-pointer ${
                  selectedFeedId === f.id
                    ? 'bg-sky-700 text-white/90 hover:bg-sky-800'
                    : 'bg-slate-200/70 dark:bg-slate-700/70 text-slate-500 hover:text-rose-600'
                }`}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-4">
          {adding && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-3">
              <form onSubmit={handleAddCustom} className="space-y-2.5">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Feed name (optional)"
                  maxLength={120}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://example.com/rss.xml"
                  maxLength={1024}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  className="w-full min-h-[40px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium cursor-pointer"
                >
                  Subscribe
                </button>
              </form>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">Quick add popular feeds</p>
                <div className="flex flex-wrap gap-1.5">
                  {CURATED_RSS_FEEDS.filter(
                    (c) => !feeds.some((f) => f.url === c.url)
                  ).map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        onAddFeed(preset.title, preset.url, preset.category);
                        onToast(`Subscribed to ${preset.title}`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
                    >
                      + {preset.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-4 py-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-10 space-y-3">
              <Rss className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
              <button
                type="button"
                onClick={loadFeeds}
                className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : articles.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">
              No feed items loaded. Tap + to subscribe to an RSS feed.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {articles.map((article) => (
                <article key={article.id} className="py-4 first:pt-0 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">{article.feedTitle}</span>
                    {article.pubDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 tabular-nums">
                          {new Date(article.pubDate).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenArticle(article.link);
                      onClose();
                    }}
                    className="text-left block w-full group cursor-pointer"
                  >
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 leading-snug">
                      {article.title}
                    </h3>
                  </button>
                  {article.summary && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {article.summary}
                    </p>
                  )}
                  <div className="flex items-center gap-3 pt-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenArticle(article.link);
                        onClose();
                      }}
                      className="text-sky-600 dark:text-sky-400 font-medium cursor-pointer"
                    >
                      Read cleanly
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveArticleOffline(article.link)}
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Save offline</span>
                    </button>
                    <a
                      href={article.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Source</span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
