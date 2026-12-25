import {
  Download,
  Monitor,
  Smartphone,
  Share2,
  X,
  Plus,
  FileCode2,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import { ASSETS, extractDomain } from '../lib/constants';
import {
  downloadLauncherHtml,
  downloadLinuxDesktopShortcut,
  downloadWebManifest,
  downloadWindowsUrlShortcut,
} from '../lib/desktopInstall';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAppModalProps {
  open: boolean;
  currentUrl: string;
  currentTitle: string;
  onClose: () => void;
  onPinShortcut: (title: string, url: string) => void;
  onToast: (msg: string) => void;
}

export function InstallAppModal({
  open,
  currentUrl,
  currentTitle,
  onClose,
  onPinShortcut,
  onToast,
}: InstallAppModalProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, platform, install } = usePWAInstall();

  if (!open) return null;

  const isExternalSite = !currentUrl.startsWith('kestrel://');
  const siteTitle = isExternalSite ? currentTitle || extractDomain(currentUrl) : 'RSS WEBNEX Browser';
  const siteUrl = isExternalSite ? currentUrl : window.location.origin;

  const handleInstallBrowser = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        onToast('RSS WEBNEX Browser installed!');
        onClose();
      }
      return;
    }
    onToast('Follow the steps below for your browser');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111720] border border-slate-200 dark:border-slate-800 max-h-[90dvh] overflow-y-auto kestrel-scroll animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src={ASSETS.brandLogo}
              alt="RSS WEBNEX"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl bg-white object-contain p-1 border border-slate-200 dark:border-slate-700"
            />
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Install to Desktop / Home
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Android, Windows, macOS & Linux
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 1. Install RSS WEBNEX Browser as PWA */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isAndroid || isIOS ? <Smartphone className="w-4 h-4 text-sky-600" /> : <Monitor className="w-4 h-4 text-sky-600" />}
                <span>RSS WEBNEX Browser App</span>
              </div>
              {isInstalled && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Installed
                </span>
              )}
            </div>

            {!isInstalled && isInstallable ? (
              <button
                type="button"
                onClick={handleInstallBrowser}
                className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install RSS WEBNEX App</span>
              </button>
            ) : !isInstalled ? (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
                {isIOS ? (
                  <p>
                    1. Tap the <strong>Share</strong> icon <Share2 className="w-3 h-3 inline mx-0.5" /> in Safari.<br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </p>
                ) : isAndroid ? (
                  <p>
                    1. Open browser menu (<strong>⋮</strong>) in Chrome or Edge.<br />
                    2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </p>
                ) : (
                  <p>
                    1. Click the <strong>Install</strong> icon in your PC address bar (Chrome/Edge), or open menu → <strong>Save and share → Install page as app</strong>.<br />
                    2. Launch RSS WEBNEX in its own standalone desktop window.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                You are already running RSS WEBNEX Browser as an installed app.
              </p>
            )}
          </section>

          {/* 2. Install Current Website to Desktop */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <Globe className="w-4 h-4 text-slate-500" />
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                Create shortcut for {extractDomain(siteUrl)}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  try {
                    const name = downloadWindowsUrlShortcut(siteTitle, siteUrl);
                    onToast(`Downloaded ${name} for Windows`);
                  } catch {
                    onToast('Could not create Windows shortcut');
                  }
                }}
                className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                  platform === 'windows'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-sky-500/50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Monitor className="w-4 h-4 text-sky-600" />
                  <span>Windows (.url)</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Drag to PC desktop to open directly
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    const name = downloadLinuxDesktopShortcut(siteTitle, siteUrl);
                    onToast(`Downloaded ${name} for Linux`);
                  } catch {
                    onToast('Could not create Linux shortcut');
                  }
                }}
                className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                  platform === 'linux'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-sky-500/50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Monitor className="w-4 h-4 text-emerald-600" />
                  <span>Linux (.desktop)</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Freedesktop launcher file
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    const name = downloadLauncherHtml(siteTitle, siteUrl);
                    onToast(`Downloaded ${name} launcher`);
                  } catch {
                    onToast('Could not create launcher file');
                  }
                }}
                className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                  platform === 'mac'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-sky-500/50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Download className="w-4 h-4 text-amber-600" />
                  <span>Universal (.html)</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  macOS, PC, or Android quick launch
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    const name = downloadWebManifest(siteTitle, siteUrl);
                    onToast(`Exported ${name}`);
                  } catch {
                    onToast('Could not export manifest');
                  }
                }}
                className="text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <FileCode2 className="w-4 h-4 text-slate-500" />
                  <span>PWA Manifest</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Download .webmanifest metadata
                </p>
              </button>
            </div>

            {isExternalSite && (
              <button
                type="button"
                onClick={() => {
                  onPinShortcut(siteTitle.slice(0, 28), siteUrl);
                  onClose();
                }}
                className="w-full min-h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Pin {extractDomain(siteUrl)} to RSS WEBNEX Start Page</span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
