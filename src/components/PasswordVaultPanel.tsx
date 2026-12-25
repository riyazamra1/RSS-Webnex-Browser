import { useState } from 'react';
import {
  KeyRound,
  Lock,
  Unlock,
  Plus,
  Copy,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  X,
  ArrowUpRight,
} from 'lucide-react';
import {
  estimatePasswordStrength,
  generateStrongPassword,
} from '../lib/cryptoVault';
import type { VaultCredential } from '../types/browser';

interface PasswordVaultPanelProps {
  open: boolean;
  hasMasterPassphrase: boolean;
  unlocked: boolean;
  credentials: VaultCredential[];
  onClose: () => void;
  onSetupVault: (passphrase: string) => Promise<void>;
  onUnlockVault: (passphrase: string) => Promise<boolean>;
  onLockVault: () => void;
  onAddCredential: (input: {
    siteName: string;
    domain: string;
    username: string;
    password: string;
    notes: string;
  }) => Promise<void>;
  onDeleteCredential: (id: string) => Promise<void>;
  onDecryptCredential: (cred: VaultCredential) => Promise<string | null>;
  onOpenUrl: (url: string) => void;
  onToast: (msg: string) => void;
}

export function PasswordVaultPanel({
  open,
  hasMasterPassphrase,
  unlocked,
  credentials,
  onClose,
  onSetupVault,
  onUnlockVault,
  onLockVault,
  onAddCredential,
  onDeleteCredential,
  onDecryptCredential,
  onOpenUrl,
  onToast,
}: PasswordVaultPanelProps) {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState<'logins' | 'generator'>('logins');
  const [adding, setAdding] = useState(false);
  const [siteName, setSiteName] = useState('');
  const [domain, setDomain] = useState('kestrel://demo-login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  // Generator state
  const [genLength, setGenLength] = useState(20);
  const [genUpper, setGenUpper] = useState(true);
  const [genLower, setGenLower] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [generated, setGenerated] = useState(() =>
    generateStrongPassword({ length: 20, uppercase: true, lowercase: true, numbers: true, symbols: true })
  );

  if (!open) return null;

  const strength = estimatePasswordStrength(generated);

  const regenerate = (len = genLength, u = genUpper, l = genLower, n = genNumbers, s = genSymbols) => {
    setGenerated(
      generateStrongPassword({ length: len, uppercase: u, lowercase: l, numbers: n, symbols: s })
    );
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passphrase.length < 6) {
      setAuthError('Use at least 6 characters for your master passphrase.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setAuthError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      await onSetupVault(passphrase);
      setPassphrase('');
      setConfirmPassphrase('');
      onToast('Vault initialized with AES-GCM encryption');
    } catch {
      setAuthError('Failed to create vault verifier.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setBusy(true);
    try {
      const ok = await onUnlockVault(passphrase);
      if (!ok) {
        setAuthError('Incorrect master passphrase.');
      } else {
        setPassphrase('');
        onToast('Vault unlocked');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCred = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim() || !domain.trim() || !username.trim() || !password) return;
    setBusy(true);
    try {
      await onAddCredential({
        siteName: siteName.trim(),
        domain: domain.trim(),
        username: username.trim(),
        password,
        notes: notes.trim(),
      });
      setSiteName('');
      setUsername('');
      setPassword('');
      setNotes('');
      setAdding(false);
      onToast('Encrypted credential saved');
    } finally {
      setBusy(false);
    }
  };

  const handleReveal = async (cred: VaultCredential) => {
    if (revealed[cred.id]) {
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[cred.id];
        return next;
      });
      return;
    }
    const plain = await onDecryptCredential(cred);
    if (plain !== null) {
      setRevealed((prev) => ({ ...prev, [cred.id]: plain }));
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast(`${label} copied`);
    } catch {
      onToast('Clipboard access blocked');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-slate-950/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md h-[90dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-[#111720] border-l border-slate-200 dark:border-slate-800 flex flex-col animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Password vault
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AES-GCM 256-bit client-side encryption
            </p>
          </div>
          <div className="flex items-center gap-1">
            {unlocked && (
              <button
                type="button"
                onClick={() => {
                  setRevealed({});
                  onLockVault();
                  onToast('Vault locked');
                }}
                aria-label="Lock vault"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close password vault"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setTab('logins')}
              className={`py-2 rounded-lg text-xs font-medium cursor-pointer ${
                tab === 'logins'
                  ? 'bg-white dark:bg-[#1A2432] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Saved logins ({credentials.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('generator')}
              className={`py-2 rounded-lg text-xs font-medium cursor-pointer ${
                tab === 'generator'
                  ? 'bg-white dark:bg-[#1A2432] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Generator
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto kestrel-scroll p-5 space-y-5">
          {tab === 'generator' ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-3">
                <div className="font-mono text-base break-all text-slate-900 dark:text-slate-100 leading-relaxed">
                  {generated}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Strength: <strong className="text-slate-900 dark:text-slate-100">{strength.label}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => regenerate()}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>New</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(generated, 'Password')}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
                  <span>Length</span>
                  <span className="font-mono tabular-nums">{genLength}</span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={40}
                  value={genLength}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setGenLength(next);
                    regenerate(next);
                  }}
                  className="w-full accent-sky-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Uppercase (A-Z)', val: genUpper, toggle: () => { const v = !genUpper; setGenUpper(v); regenerate(genLength, v, genLower, genNumbers, genSymbols); } },
                  { label: 'Lowercase (a-z)', val: genLower, toggle: () => { const v = !genLower; setGenLower(v); regenerate(genLength, genUpper, v, genNumbers, genSymbols); } },
                  { label: 'Numbers (0-9)', val: genNumbers, toggle: () => { const v = !genNumbers; setGenNumbers(v); regenerate(genLength, genUpper, genLower, v, genSymbols); } },
                  { label: 'Symbols (!@#)', val: genSymbols, toggle: () => { const v = !genSymbols; setGenSymbols(v); regenerate(genLength, genUpper, genLower, genNumbers, v); } },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={opt.toggle}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                      opt.val
                        ? 'border-sky-500/50 bg-sky-50 dark:bg-sky-950/35 text-sky-900 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : !hasMasterPassphrase ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <KeyRound className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Set your master passphrase
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Passwords are encrypted in your browser with PBKDF2 and AES-GCM before storage. Your passphrase is never uploaded.
                </p>
              </div>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Create master passphrase (6+ chars)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <input
                type="password"
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Confirm master passphrase"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {authError && <p className="text-xs text-rose-600 dark:text-rose-400">{authError}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Creating vault...' : 'Create encrypted vault'}
              </button>
            </form>
          ) : !unlocked ? (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <Lock className="w-5 h-5 text-slate-700 dark:text-slate-300" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Vault is locked
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Enter your master passphrase to view, add, or auto-fill saved credentials.
                </p>
              </div>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Master passphrase"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {authError && <p className="text-xs text-rose-600 dark:text-rose-400">{authError}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Unlock className="w-4 h-4" />
                <span>{busy ? 'Unlocking...' : 'Unlock vault'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAdding((v) => !v)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{adding ? 'Cancel' : 'Add login'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenUrl('kestrel://demo-login');
                    onClose();
                  }}
                  className="text-xs font-medium text-sky-600 dark:text-sky-400 inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <span>Test auto-fill</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {adding && (
                <form
                  onSubmit={handleSaveCred}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-3"
                >
                  <input
                    type="text"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    placeholder="Site name (e.g. Demo Account)"
                    maxLength={120}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="Domain (e.g. kestrel://demo-login)"
                    maxLength={255}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username or email"
                    maxLength={255}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPassword(
                          generateStrongPassword({
                            length: 18,
                            uppercase: true,
                            lowercase: true,
                            numbers: true,
                            symbols: true,
                          })
                        )
                      }
                      className="px-3 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                    >
                      Fill
                    </button>
                  </div>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional note"
                    maxLength={500}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[42px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium cursor-pointer"
                  >
                    Encrypt & save
                  </button>
                </form>
              )}

              {credentials.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                  No saved logins yet. Add one above to test encrypted storage and one-tap auto-fill.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {credentials.map((cred) => {
                    const plain = revealed[cred.id];
                    return (
                      <div
                        key={cred.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {cred.siteName}
                            </div>
                            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                              {cred.domain}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteCredential(cred.id)}
                            aria-label={`Delete ${cred.siteName}`}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-slate-700 dark:text-slate-300 truncate">
                            {cred.username}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(cred.username, 'Username')}
                            className="text-sky-600 dark:text-sky-400 font-medium shrink-0 cursor-pointer"
                          >
                            Copy user
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs bg-slate-100 dark:bg-slate-900 rounded-xl px-3 py-2">
                          <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                            {plain || '••••••••••••'}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleReveal(cred)}
                              aria-label={plain ? 'Hide password' : 'Reveal password'}
                              className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            >
                              {plain ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const p = plain ?? (await onDecryptCredential(cred));
                                if (p) handleCopy(p, 'Password');
                              }}
                              aria-label="Copy password"
                              className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
