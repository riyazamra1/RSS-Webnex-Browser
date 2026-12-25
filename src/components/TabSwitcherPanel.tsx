import { useState } from 'react';
import {
  Plus,
  X,
  EyeOff,
  Layers,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Trash2,
  RotateCcw,
  Pin,
  Copy,
  Layers2,
} from 'lucide-react';
import { ASSETS, TAB_GROUP_COLORS, extractDomain } from '../lib/constants';
import type { BrowserTab, TabGroup, TabGroupColor } from '../types/browser';

interface TabSwitcherPanelProps {
  open: boolean;
  tabs: BrowserTab[];
  groups: TabGroup[];
  activeTabId: string;
  closedCount: number;
  onClose: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: (incognito: boolean, groupId?: string | null) => void;
  onReopenClosedTab: () => void;
  onDuplicateTab: (id: string) => void;
  onTogglePinTab: (id: string) => void;
  onCloseOtherTabs: (id: string) => void;
  onCloseAllIncognito: () => void;
  onCreateGroup: (name: string, color: TabGroupColor) => void;
  onToggleGroupCollapse: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onAssignTabGroup: (tabId: string, groupId: string | null) => void;
}

const GROUP_COLOR_KEYS: TabGroupColor[] = ['sky', 'emerald', 'amber', 'rose', 'slate'];

export function TabSwitcherPanel({
  open,
  tabs,
  groups,
  activeTabId,
  closedCount,
  onClose,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onReopenClosedTab,
  onDuplicateTab,
  onTogglePinTab,
  onCloseOtherTabs,
  onCloseAllIncognito,
  onCreateGroup,
  onToggleGroupCollapse,
  onDeleteGroup,
  onAssignTabGroup,
}: TabSwitcherPanelProps) {
  const [mode, setMode] = useState<'normal' | 'incognito'>(() => {
    const current = tabs.find((t) => t.id === activeTabId);
    return current?.incognito ? 'incognito' : 'normal';
  });
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState<TabGroupColor>('sky');

  if (!open) return null;

  const sortPinned = (list: BrowserTab[]) =>
    [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const normalTabs = sortPinned(tabs.filter((t) => !t.incognito));
  const incognitoTabs = sortPinned(tabs.filter((t) => t.incognito));
  const ungroupedNormal = normalTabs.filter((t) => !t.groupId);

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = groupName.trim();
    if (!clean) return;
    onCreateGroup(clean, groupColor);
    setGroupName('');
    setCreatingGroup(false);
  };

  const renderTabCard = (t: BrowserTab) => {
    const isActive = t.id === activeTabId;
    return (
      <div
        key={t.id}
        className={`group rounded-2xl border transition-all overflow-hidden flex flex-col ${
          t.incognito
            ? isActive
              ? 'bg-[#1D202B] border-slate-400 ring-1 ring-slate-400/30'
              : 'bg-[#161822] border-slate-800 hover:border-slate-600'
            : isActive
              ? 'bg-white dark:bg-[#18212E] border-sky-500 ring-1 ring-sky-500/30'
              : 'bg-white dark:bg-[#131922] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => {
              onSelectTab(t.id);
              onClose();
            }}
            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          >
            {t.incognito ? (
              <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            ) : (
              <img
                src={ASSETS.brandLogo}
                alt=""
                referrerPolicy="no-referrer"
                className="w-4 h-4 rounded-sm bg-white object-contain shrink-0"
              />
            )}
            <span
              className={`text-xs font-medium truncate ${
                t.incognito ? 'text-slate-100' : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {t.title || 'New Tab'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onCloseTab(t.id)}
            aria-label={`Close ${t.title}`}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectTab(t.id);
            onClose();
          }}
          className="text-left px-3 py-4 flex-1 flex flex-col justify-between gap-2 cursor-pointer"
        >
          <p
            className={`text-[11px] font-mono truncate ${
              t.incognito ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t.url === 'kestrel://newtab' ? 'Start page' : extractDomain(t.url)}
          </p>
          {t.pageData?.excerpt && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
              {t.pageData.excerpt}
            </p>
          )}
        </button>

        <div className="px-2.5 pb-2 pt-1 border-t border-slate-100/80 dark:border-slate-800/70 flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => onTogglePinTab(t.id)}
            title={t.pinned ? 'Unpin tab' : 'Pin tab'}
            aria-label={t.pinned ? 'Unpin tab' : 'Pin tab'}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
              t.pinned
                ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Pin className="w-3 h-3" />
            <span>{t.pinned ? 'Pinned' : 'Pin'}</span>
          </button>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onDuplicateTab(t.id)}
              title="Duplicate tab"
              aria-label={`Duplicate ${t.title}`}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
            </button>
            {tabs.length > 1 && (
              <button
                type="button"
                onClick={() => onCloseOtherTabs(t.id)}
                title="Close other tabs"
                aria-label={`Close tabs other than ${t.title}`}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Layers2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {!t.incognito && groups.length > 0 && (
          <div className="px-3 pb-2.5 pt-0.5">
            <select
              value={t.groupId || ''}
              onChange={(e) => onAssignTabGroup(t.id, e.target.value || null)}
              aria-label="Assign tab group"
              className="w-full text-[11px] rounded-lg px-2 py-1 bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-0 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="">No group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  Group: {g.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F4F6F9]/98 dark:bg-[#0B0F14]/98 backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('normal')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'normal'
                ? 'bg-white dark:bg-[#18212E] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Tabs ({normalTabs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('incognito')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'incognito'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Private ({incognitoTabs.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'normal' && closedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onReopenClosedTab();
                onClose();
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-sky-700 dark:text-sky-300 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen ({closedCount})</span>
            </button>
          )}
          {mode === 'normal' && (
            <button
              type="button"
              onClick={() => setCreatingGroup((v) => !v)}
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New group</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tab switcher"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto kestrel-scroll max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
        {mode === 'normal' && creatingGroup && (
          <form
            onSubmit={handleCreateGroup}
            className="rounded-2xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (e.g. Research)"
              maxLength={32}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <div className="flex items-center gap-2">
              {GROUP_COLOR_KEYS.map((colorKey) => (
                <button
                  key={colorKey}
                  type="button"
                  onClick={() => setGroupColor(colorKey)}
                  aria-label={TAB_GROUP_COLORS[colorKey].label}
                  className={`w-7 h-7 rounded-full ${TAB_GROUP_COLORS[colorKey].dot} ${
                    groupColor === colorKey ? 'ring-2 ring-offset-2 ring-slate-400 dark:ring-offset-[#131922]' : ''
                  } cursor-pointer`}
                />
              ))}
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Create group
            </button>
          </form>
        )}

        {mode === 'normal' ? (
          <>
            {groups.map((group) => {
              const gTabs = normalTabs.filter((t) => t.groupId === group.id);
              const style = TAB_GROUP_COLORS[group.color];
              return (
                <section key={group.id} className={`rounded-2xl border p-3.5 space-y-3 ${style.surface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleGroupCollapse(group.id)}
                      className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      {group.collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      <span className={`w-2.5 h-2.5 rounded-full ${style.dot}`} />
                      <span>{group.name}</span>
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                        {gTabs.length}
                      </span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onNewTab(false, group.id);
                          onClose();
                        }}
                        aria-label={`New tab in ${group.name}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGroup(group.id)}
                        aria-label={`Remove group ${group.name}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-white/60 dark:hover:bg-slate-800/60 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {!group.collapsed && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {gTabs.length === 0 ? (
                        <p className="col-span-full text-xs text-slate-500 dark:text-slate-400 px-1 py-2">
                          No tabs in this group yet. Assign a tab or tap + to add one.
                        </p>
                      ) : (
                        gTabs.map(renderTabCard)
                      )}
                    </div>
                  )}
                </section>
              );
            })}

            {ungroupedNormal.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {ungroupedNormal.map(renderTabCard)}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#161822] border border-slate-800 p-4">
              <div className="flex items-center gap-3">
                <EyeOff className="w-5 h-5 text-slate-300 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-slate-100">Private tab space</div>
                  <div className="text-xs text-slate-400">
                    Nothing opened here is written to history or synced to your account.
                  </div>
                </div>
              </div>
              {incognitoTabs.length > 0 && (
                <button
                  type="button"
                  onClick={onCloseAllIncognito}
                  className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  Close all private
                </button>
              )}
            </div>

            {incognitoTabs.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No private tabs open. Tap New Private Tab below to start browsing privately.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {incognitoTabs.map(renderTabCard)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Primary Action */}
      <div className="border-t border-slate-200 dark:border-slate-800 px-4 py-3 pb-safe bg-white/90 dark:bg-[#0D1219]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              onNewTab(mode === 'incognito');
              onClose();
            }}
            className="min-h-[46px] px-6 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{mode === 'incognito' ? 'New private tab' : 'New tab'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
