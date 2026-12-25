import { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Upload,
  X,
  AlertCircle,
  Globe,
} from 'lucide-react';

interface RufflePlayerElement extends HTMLElement {
  load: (config: string | { url?: string; data?: ArrayBuffer | Uint8Array; allowScriptAccess?: boolean }) => Promise<void>;
  pause?: () => void;
  play?: () => void;
}

interface RuffleGlobal {
  newest: () => {
    createPlayer: () => RufflePlayerElement;
  };
}

declare global {
  interface Window {
    RufflePlayer?: RuffleGlobal;
  }
}

interface FlashPlayerPanelProps {
  open: boolean;
  flashEnabled: boolean;
  onToggleFlash: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

let ruffleScriptPromise: Promise<void> | null = null;

function loadRuffleScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.RufflePlayer) {
    return Promise.resolve();
  }
  if (ruffleScriptPromise) return ruffleScriptPromise;
  ruffleScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-ruffle-loader="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Flash emulator.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/@ruffle-rs/ruffle';
    script.async = true;
    script.dataset.ruffleLoader = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      ruffleScriptPromise = null;
      reject(new Error('Could not reach Ruffle WebAssembly CDN. Check your connection or ad blocker.'));
    };
    document.head.appendChild(script);
  });
  return ruffleScriptPromise;
}

export function FlashPlayerPanel({
  open,
  flashEnabled,
  onToggleFlash,
  onClose,
  onToast,
}: FlashPlayerPanelProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<RufflePlayerElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [urlInput, setUrlInput] = useState('');
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const lastSourceRef = useRef<{ kind: 'url'; value: string } | { kind: 'data'; value: ArrayBuffer; name: string } | null>(null);

  const mountAndLoad = async (source: { kind: 'url'; value: string } | { kind: 'data'; value: ArrayBuffer; name: string }) => {
    if (!flashEnabled) {
      setStatus('error');
      setErrorMsg('Flash emulator is turned off. Enable it above to play SWF files.');
      return;
    }
    setStatus('loading');
    setErrorMsg(null);
    lastSourceRef.current = source;

    try {
      await loadRuffleScript();
      if (!window.RufflePlayer) {
        throw new Error('Ruffle Flash emulator failed to initialize in this browser.');
      }
      const stage = stageRef.current;
      if (!stage) return;
      stage.innerHTML = '';

      const player = window.RufflePlayer.newest().createPlayer();
      player.style.width = '100%';
      player.style.height = '100%';
      player.style.display = 'block';
      stage.appendChild(player);
      playerRef.current = player;

      if (source.kind === 'data') {
        setActiveLabel(source.name);
        await player.load({
          data: new Uint8Array(source.value.slice(0)),
          allowScriptAccess: false,
        });
      } else {
        setActiveLabel(source.value);
        const proxiedUrl = `/api/download-proxy?url=${encodeURIComponent(source.value)}`;
        const resp = await fetch(proxiedUrl);
        if (!resp.ok) {
          throw new Error(`Unable to fetch SWF file (HTTP ${resp.status}).`);
        }
        const buf = await resp.arrayBuffer();
        await player.load({
          data: new Uint8Array(buf),
          allowScriptAccess: false,
        });
      }

      setStatus('playing');
      onToast('Flash SWF loaded in Ruffle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to play this SWF file.');
    }
  };

  useEffect(() => {
    if (!open && playerRef.current) {
      playerRef.current.pause?.();
    }
  }, [open]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.swf')) {
      setStatus('error');
      setErrorMsg('Please select a valid .swf Flash file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setStatus('error');
      setErrorMsg('SWF file exceeds the 25 MB limit.');
      return;
    }
    const buf = await file.arrayBuffer();
    await mountAndLoad({ kind: 'data', value: buf, name: file.name });
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw) return;
    const normalized = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
    await mountAndLoad({ kind: 'url', value: normalized });
  };

  const handleReset = () => {
    if (lastSourceRef.current) {
      void mountAndLoad(lastSourceRef.current);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4">
      <div
        className={`w-full bg-white dark:bg-[#111720] border border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up overflow-hidden ${
          fullscreen
            ? 'h-dvh max-w-none rounded-none'
            : 'h-[90dvh] sm:h-[680px] sm:max-w-3xl rounded-t-3xl sm:rounded-3xl'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                Flash Player (Ruffle)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                WebAssembly SWF runner for Android & PC
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleFlash}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                flashEnabled
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {flashEnabled ? 'Enabled' : 'Disabled'}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen player'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Flash Player"
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Loader Controls */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2 shrink-0 bg-slate-50/70 dark:bg-[#0D1219]">
          <form onSubmit={handleUrlSubmit} className="flex-1 flex gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste public .swf URL..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={!flashEnabled}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run</span>
            </button>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".swf,application/x-shockwave-flash"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!flashEnabled}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-50 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Open .SWF file</span>
            </button>
            {lastSourceRef.current && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Restart Flash movie"
                className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Stage */}
        <div className="relative flex-1 bg-[#0B0F14] flex items-center justify-center overflow-hidden min-h-0">
          <div ref={stageRef} className="w-full h-full" />

          {status !== 'playing' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3 bg-[#0B0F14]/95">
              {status === 'loading' ? (
                <>
                  <div className="w-10 h-10 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                  <p className="text-sm font-medium text-slate-200">
                    Starting Ruffle WebAssembly runtime…
                  </p>
                </>
              ) : status === 'error' ? (
                <>
                  <AlertCircle className="w-10 h-10 text-amber-400" />
                  <h3 className="font-display text-base font-semibold text-white">
                    Could not run Flash file
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed">
                    {errorMsg}
                  </p>
                </>
              ) : (
                <>
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                    <Flame className="w-7 h-7" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Built-in Flash Emulator
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed">
                    Legacy Adobe Flash is replaced safely by Ruffle WebAssembly. Open a local <span className="font-mono text-slate-200">.swf</span> animation or game from your Android or PC device, or paste a public SWF link above.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!flashEnabled}
                    className="mt-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Choose .SWF from device</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {activeLabel && (
          <div className="px-4 py-2 bg-slate-950 text-[11px] font-mono text-slate-400 flex items-center justify-between gap-2 shrink-0">
            <span className="truncate">Loaded: {activeLabel}</span>
            <span className="text-emerald-400 shrink-0">Sandboxed (no script access)</span>
          </div>
        )}
      </div>
    </div>
  );
}
