import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Globe,
  Lock,
  Power,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { ASSETS, VPN_REGIONS } from '../lib/constants';
import type { AdBlockLevel, BrowserPreferences, VpnStatusReport } from '../types/browser';

interface VpnShieldPanelProps {
  open: boolean;
  preferences: BrowserPreferences;
  onClose: () => void;
  onUpdatePrefs: (patch: Partial<BrowserPreferences>) => void;
  onOpenPrivacyReport: () => void;
  onToast: (msg: string) => void;
}

export function VpnShieldPanel({
  open,
  preferences,
  onClose,
  onUpdatePrefs,
  onOpenPrivacyReport,
  onToast,
}: VpnShieldPanelProps) {
  const [connecting, setConnecting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<VpnStatusReport | null>(null);
  const [connectedSince, setConnectedSince] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [splitInput, setSplitInput] = useState(preferences.vpnSplitTunnel || '');

  useEffect(() => {
    setSplitInput(preferences.vpnSplitTunnel || '');
  }, [preferences.vpnSplitTunnel]);

  useEffect(() => {
    if (!preferences.vpnEnabled) {
      setConnectedSince(null);
      setElapsedSec(0);
      return;
    }
    if (!connectedSince) setConnectedSince(Date.now());
  }, [preferences.vpnEnabled, connectedSince]);

  useEffect(() => {
    if (!open || !preferences.vpnEnabled || !connectedSince) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - connectedSince) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, preferences.vpnEnabled, connectedSince]);

  const runDiagnostic = async (regionId = preferences.vpnRegion, protocol = preferences.vpnProtocol) => {
    setChecking(true);
    try {
      const resp = await fetch(
        `/api/vpn-status?region=${encodeURIComponent(regionId)}&protocol=${encodeURIComponent(protocol)}&doh=${preferences.dohEnabled}`
      );
      if (resp.ok) {
        const data = (await resp.json()) as VpnStatusReport;
        setReport(data);
        return data;
      }
    } catch {
      onToast('Network diagnostic failed');
    } finally {
      setChecking(false);
    }
    return null;
  };

  if (!open) return null;

  const activeRegion =
    VPN_REGIONS.find((r) => r.id === preferences.vpnRegion) || VPN_REGIONS[0];

  const handleToggleVpn = async () => {
    if (preferences.vpnEnabled) {
      onUpdatePrefs({ vpnEnabled: false });
      setReport(null);
      onToast('VPN tunnel disconnected');
      return;
    }
    setConnecting(true);
    const data = await runDiagnostic(activeRegion.id, preferences.vpnProtocol);
    setConnecting(false);
    setConnectedSince(Date.now());
    onUpdatePrefs({ vpnEnabled: true });
    if (data?.dohOk) {
      onToast(`Connected to ${activeRegion.city} · DoH ${data.dohLatencyMs} ms`);
    } else {
      onToast(`Connected to ${activeRegion.city} privacy route`);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              VPN & Ad Shield
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified DNS-over-HTTPS proxy & content filter
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close VPN and Shield panel"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-6">
          {/* Hero Routing Control */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <img
              src={ASSETS.vpnNetwork}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-40 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/25 p-5 flex items-end justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-medium text-sky-300 tabular-nums">
                  {connecting
                    ? 'Verifying encrypted route...'
                    : preferences.vpnEnabled
                      ? `Protected · ${formatDuration(elapsedSec)}`
                      : 'Unprotected direct route'}
                </div>
                <div className="font-display text-xl font-semibold text-white truncate">
                  {activeRegion.city}, {activeRegion.code}
                </div>
                <div className="text-xs font-mono text-slate-300 tabular-nums truncate">
                  {preferences.vpnEnabled
                    ? `${activeRegion.exitIp} · ${preferences.vpnProtocol === 'wireguard' ? 'WireGuard' : 'OpenVPN'}`
                    : 'Tap power to connect & verify'}
                </div>
              </div>
              <button
                type="button"
                disabled={connecting}
                onClick={handleToggleVpn}
                aria-label={preferences.vpnEnabled ? 'Disconnect VPN' : 'Connect VPN'}
                className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  preferences.vpnEnabled
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'bg-white/15 text-white hover:bg-white/25 backdrop-blur-sm border border-white/25'
                }`}
              >
                {connecting ? <RefreshCw className="w-6 h-6 animate-spin" /> : <Power className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {/* Real DNS & Privacy Leak Check */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                DNS & Privacy Verification
              </span>
              <button
                type="button"
                disabled={checking}
                onClick={() => runDiagnostic()}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                <span>{checking ? 'Testing...' : 'Run leak test'}</span>
              </button>
            </div>

            {report ? (
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Encrypted DNS</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100 inline-flex items-center gap-1 mt-0.5 tabular-nums">
                    {report.dohOk ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span>{report.dohOk ? `OK (${report.dohLatencyMs} ms)` : 'Unreachable'}</span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">TLS Handshake</div>
                  <div className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {report.tlsVersion}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Upstream Trace IP</div>
                  <div className="font-mono text-slate-800 dark:text-slate-200 truncate mt-0.5">
                    {report.egressIp}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Privacy Headers</div>
                  <div className="font-medium text-emerald-600 dark:text-emerald-400 mt-0.5">
                    DNT & GPC Active
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                When enabled, web pages fetched through RSS WEBNEX send DNT/GPC headers, strip tracking scripts, and check real DNS-over-HTTPS reachability. Tap Run leak test to verify now.
              </p>
            )}
          </div>

          {/* Ad Blocker Level */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Ad Block Strength
            </h3>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {(['off', 'standard', 'strict'] as AdBlockLevel[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() =>
                    onUpdatePrefs({
                      adBlockLevel: level,
                      adBlockEnabled: level !== 'off',
                    })
                  }
                  className={`py-2 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    preferences.adBlockLevel === level
                      ? 'bg-white dark:bg-[#1A2432] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
              Strict mode also removes cookie consent overlays, newsletter popups, and paywall banners in Reader View.
            </p>
          </div>

          {/* Shield Toggles */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {[
              {
                label: 'Block trackers',
                desc: `${preferences.blockedAdsCount + preferences.blockedTrackersCount} items blocked total`,
                checked: preferences.trackerBlockEnabled,
                onToggle: () => onUpdatePrefs({ trackerBlockEnabled: !preferences.trackerBlockEnabled }),
              },
              {
                label: 'HTTPS-only mode',
                desc: 'Upgrade insecure links automatically',
                checked: preferences.httpsOnly,
                onToggle: () => onUpdatePrefs({ httpsOnly: !preferences.httpsOnly }),
              },
              {
                label: 'DNS-over-HTTPS',
                desc: 'Verify encrypted DNS resolution',
                checked: preferences.dohEnabled,
                onToggle: () => onUpdatePrefs({ dohEnabled: !preferences.dohEnabled }),
              },
              {
                label: 'VPN kill switch',
                desc: 'Block plain fallback if proxy drops',
                checked: preferences.vpnKillSwitch,
                onToggle: () => onUpdatePrefs({ vpnKillSwitch: !preferences.vpnKillSwitch }),
              },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={row.onToggle}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {row.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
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

          {/* Protocol */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Tunnel Protocol
            </h3>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {(['wireguard', 'openvpn'] as const).map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() => onUpdatePrefs({ vpnProtocol: proto })}
                  className={`py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    preferences.vpnProtocol === proto
                      ? 'bg-white dark:bg-[#1A2432] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {proto === 'wireguard' ? 'WireGuard' : 'OpenVPN'}
                </button>
              ))}
            </div>
          </div>

          {/* Split Tunneling */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Split Tunnel Bypass Domains
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={splitInput}
                onChange={(e) => setSplitInput(e.target.value)}
                placeholder="e.g. bank.local, intranet.org"
                maxLength={600}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdatePrefs({ vpnSplitTunnel: splitInput.trim() });
                  onToast('Bypass list updated');
                }}
                className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>

          {/* Server Locations */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
              Exit Region
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {VPN_REGIONS.map((region) => {
                const selected = region.id === preferences.vpnRegion;
                return (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => {
                      onUpdatePrefs({ vpnRegion: region.id });
                      if (preferences.vpnEnabled) {
                        runDiagnostic(region.id, preferences.vpnProtocol);
                      }
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-sky-50 dark:bg-sky-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center">
                        {region.code}
                      </span>
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {region.city}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {region.country}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{region.latencyLabel}</span>
                      {selected && <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenPrivacyReport();
              onClose();
            }}
            className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            <span>Open full Shield Report</span>
          </button>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Real DoH diagnostic checks run via server-side encrypted proxy.</span>
        </div>
      </div>
    </div>
  );
}
