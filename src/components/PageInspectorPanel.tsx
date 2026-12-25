import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Film,
  Flame,
  Globe,
  Image as ImageIcon,
  Lock,
  Music,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { extractDomain, proxyAssetUrl } from '../lib/constants';
import type { BrowserPreferences, BrowserTab } from '../types/browser';

interface PageInspectorPanelProps {
  open: boolean;
  tab: BrowserTab;
  preferences: BrowserPreferences;
  onClose: () => void;
  onUpdatePrefs: (patch: Partial<BrowserPreferences>) => void;
  onDownloadUrl: (url: string) => void;
  onNavigate: (url: string) => void;
  onOpenFlash: () => void;
  onToast: (msg: string) => void;
}

interface PageSourceData {
  url: string;
  status: number;
  contentType: string;
  headers: Record<string, string>;
  html: string;
  truncated?: boolean;
}

type InspectorTab = 'security' | 'media' | 'source';

export function PageInspectorPanel({
  open,
  tab,
  preferences,
  onClose,
  onUpdatePrefs,
  onDownloadUrl,
  onNavigate,
  onOpenFlash,
  onToast,
}: PageInspectorPanelProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('security');
  const [sourceData, setSourceData] = useState<PageSourceData | null>(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [sourceSearch, setSourceSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const isExternal = /^https?:\/\//i.test(tab.url);

  const loadSource = async () => {
    if (!isExternal) return;
    setLoadingSource(true);
    setSourceError(null);
    try {
      const resp = await fetch(`/api/page-source?url=${encodeURIComponent(tab.url)}`);
      const data = (await resp.json()) as PageSourceData & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not inspect source.');
      setSourceData(data);
    } catch (err) {
      setSourceError(err instanceof Error ? err.message : 'Unable to fetch HTML source.');
    } finally {
      setLoadingSource(false);
    }
  };

  useEffect(() => {
    setSourceData(null);
    setSourceError(null);
  }, [tab.url]);

  useEffect(() => {
    if (open && activeTab === 'source' && isExternal && !sourceData && !loadingSource && !sourceError) {
      loadSource();
    }
  }, [open, activeTab, isExternal, sourceData, loadingSource, sourceError]);

  const filteredHtml = useMemo(() => {
    if (!sourceData?.html) return '';
    const q = sourceSearch.trim().toLowerCase();
    if (!q) return sourceData.html.slice(0, 60_000);
    const lines = sourceData.html.split('\n');
    const matches = lines.filter((line) => line.toLowerCase().includes(q));
    return matches.slice(0, 300).join('\n');
  }, [sourceData, sourceSearch]);

  if (!open) return null;

  const isHttps = tab.url.startsWith('https://');
  const isInternal = tab.url.startsWith('kestrel://');
  const mediaList = tab.pageData?.media || [];
  const imageList = tab.pageData?.images || [];
  const blockedDomains = tab.pageData?.blockedDomains || [];

  const handleCopySource = async () => {
    if (!sourceData?.html) return;
    try {
      await navigator.clipboard.writeText(sourceData.html);
      setCopied(true);
      onToast('HTML source copied');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('Could not copy HTML source');
    }
  };

  const handleSaveHtml = () => {
    if (!sourceData?.html) return;
    const domain = extractDomain(tab.url).replace(/[^a-z0-9.-]+/gi, '_') || 'page';
    const blob = new Blob([sourceData.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${domain}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    onToast(`Saved ${domain}.html`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg h-[92dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Page Info & DevTools
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
              {tab.url}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
            {[
              { id: 'security' as InspectorTab, label: 'Security' },
              { id: 'media' as InspectorTab, label: `Media (${mediaList.length + imageList.length})` },
              { id: 'source' as InspectorTab, label: 'HTML & Headers' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-2 px-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-5">
          {activeTab === 'security' && (
            <>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isHttps || isInternal
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {isHttps || isInternal ? <Lock className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {isInternal
                        ? 'Internal RSS WEBNEX page'
                        : isHttps
                          ? 'Connection is encrypted (HTTPS)'
                          : 'Unencrypted connection (HTTP)'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {tab.viewMode === 'frame' && tab.useProxyFrame !== false
                        ? 'Page runs inside a null-origin isolated proxy sandbox — site scripts cannot access your bookmarks or password vault.'
                        : 'Loaded cleanly without third-party tracking storage.'}
                    </p>
                  </div>
                </div>

                {tab.pageData && (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Ads blocked</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {tab.pageData.blockedAds}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Trackers</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {tab.pageData.blockedTrackers}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Scripts</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {tab.pageData.scriptCount ?? 0}
                      </div>
                    </div>
                  </div>
                )}

                {blockedDomains.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Blocked third-party domains
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 leading-relaxed">
                      {blockedDomains.join(' · ')}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                  Quick Site Controls
                </h3>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {[
                    {
                      label: 'JavaScript',
                      desc: 'Allow scripts inside Live Frame',
                      checked: preferences.javaScriptEnabled,
                      toggle: () => onUpdatePrefs({ javaScriptEnabled: !preferences.javaScriptEnabled }),
                    },
                    {
                      label: 'Images',
                      desc: 'Load photos and graphics on pages',
                      checked: preferences.imageViewEnabled,
                      toggle: () => onUpdatePrefs({ imageViewEnabled: !preferences.imageViewEnabled }),
                    },
                    {
                      label: 'Pop-up guard',
                      desc: 'Block automatic window.open popups',
                      checked: preferences.popupGuardEnabled,
                      toggle: () => onUpdatePrefs({ popupGuardEnabled: !preferences.popupGuardEnabled }),
                    },
                    {
                      label: 'Strip tracking URL params',
                      desc: 'Clean utm_*, fbclid, and gclid automatically',
                      checked: preferences.stripTrackingParams,
                      toggle: () => onUpdatePrefs({ stripTrackingParams: !preferences.stripTrackingParams }),
                    },
                    {
                      label: 'Force dark web frames',
                      desc: 'Invert bright sites in dark mode',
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
              </div>
            </>
          )}

          {activeTab === 'media' && (
            <div className="space-y-5">
              {/* Videos, Audio, SWF & Docs */}
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                  Detected Videos, Audio & Files ({mediaList.length})
                </h3>
                {mediaList.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500 dark:text-slate-400">
                    No direct video, audio, SWF, or document links detected on this page.
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {mediaList.map((m) => (
                      <div key={m.url} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                            {m.kind === 'video' ? (
                              <Film className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            ) : m.kind === 'audio' ? (
                              <Music className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            ) : m.kind === 'swf' ? (
                              <Flame className="w-4 h-4 text-amber-500" />
                            ) : (
                              <FileText className="w-4 h-4 text-slate-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                              {m.label}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              {m.kind} · {extractDomain(m.url)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {m.kind === 'swf' && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenFlash();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-semibold cursor-pointer"
                            >
                              Play
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDownloadUrl(m.url)}
                            aria-label={`Download ${m.label}`}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Images */}
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                  Page Images ({imageList.length})
                </h3>
                {imageList.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500 dark:text-slate-400">
                    No content images found on this page.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {imageList.slice(0, 12).map((img, i) => (
                      <div
                        key={img.src}
                        className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-4/3 bg-slate-100 dark:bg-slate-900"
                      >
                        <img
                          src={proxyAssetUrl(img.src, tab.url)}
                          alt={img.alt || `Image ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => onDownloadUrl(img.src)}
                          aria-label={`Download image ${i + 1}`}
                          className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-lg bg-slate-950/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Links */}
              {tab.pageData && tab.pageData.links.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                    Outgoing Links ({tab.pageData.links.length})
                  </h3>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {tab.pageData.links.map((lk) => (
                      <button
                        key={lk.url}
                        type="button"
                        onClick={() => {
                          onNavigate(lk.url);
                          onClose();
                        }}
                        className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-sky-600 dark:text-sky-400 truncate">
                            {lk.label}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {lk.url}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'source' && (
            <div className="space-y-4">
              {!isExternal ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  Open any external website (https://...) to inspect its HTTP headers and raw HTML source.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <FileCode2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      <span>
                        {sourceData ? `HTTP ${sourceData.status} · ${sourceData.contentType}` : 'Live response inspector'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={loadSource}
                        disabled={loadingSource}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingSource ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>
                      {sourceData && (
                        <>
                          <button
                            type="button"
                            onClick={handleCopySource}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>Copy</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveHtml}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Save .html</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {sourceError && (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
                      {sourceError}
                    </div>
                  )}

                  {sourceData && (
                    <>
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          HTTP Response Headers
                        </div>
                        <div className="max-h-40 overflow-y-auto kestrel-scroll divide-y divide-slate-100 dark:divide-slate-800 text-[11px] font-mono">
                          {Object.entries(sourceData.headers).map(([k, v]) => (
                            <div key={k} className="py-1 flex items-start justify-between gap-3">
                              <span className="text-sky-700 dark:text-sky-400 shrink-0">{k}</span>
                              <span className="text-slate-600 dark:text-slate-300 break-all text-right">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={sourceSearch}
                          onChange={(e) => setSourceSearch(e.target.value)}
                          placeholder="Filter lines in HTML source (e.g. meta, og:, script)..."
                          className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>

                      <pre className="rounded-2xl bg-slate-950 text-slate-200 p-4 text-[11px] font-mono leading-relaxed overflow-x-auto max-h-80 kestrel-scroll whitespace-pre-wrap break-all">
                        {filteredHtml || 'No matching lines.'}
                      </pre>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Protected sandbox inspector</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Globe className="w-3.5 h-3.5" />
            <span>{preferences.mobileView ? 'Android UA' : 'PC UA'}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
