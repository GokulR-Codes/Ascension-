'use client';
// Owns the single AppData object, persistence (via DataStore), cross-tab sync, toasts and the level-up overlay.
// Pages call `update(fn)`; fn receives the LATEST data (no stale closures) and returns the next data.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { AppData, emptyAppData } from '@/lib/schema';
import { DataStore, MemoryBackend, Backend, LegacySource, LEGACY_KEY, RecoveryProblem, ChangeBus } from '@/lib/storage';
import { DexieBackend } from '@/lib/dexieBackend';
import { detectProgress, ProgressEvent } from '@/lib/progress';
import { settle, settleInPlace } from '@/lib/progression';
import type { NoticeKind } from '@/lib/settings';
import { playCue } from '@/lib/sound';
import { channelVolume } from '@/lib/audio';
import { buildPulse, Pulse } from '@/lib/hunter';
import { totalXP, levelInfo, rankFor } from '@/lib/engine';
import RecoveryScreen from './RecoveryScreen';
import BootScreen from './components/BootScreen';

export type Status = 'loading' | 'ready' | 'recovery';
export type SaveState = 'saved' | 'saving' | 'error';
export interface LevelUp { from: number; to: number; rank: string; rankUp: string | null; xpBefore: number; xpAfter: number }
interface Ctx {
  status: Status; data: AppData; update: (fn: (d: AppData) => AppData) => void;
  /** Run an action that may throw; returns the error message (or null). Use for user-input validation. */
  act: (fn: (d: AppData) => AppData) => string | null;
  toast: (text: string, kind?: NoticeKind) => void; toasts: { id: number; text: string }[];
  levelUp: LevelUp | null; closeLevelUp: () => void;
  /** The most recent SAVED progression event (null when idle). Visual layers observe it; it never awards anything. Cleared after a few seconds. */
  pulse: Pulse | null;
  store: DataStore | null; persistent: boolean; saveState: SaveState; saveError: string;
  /** Replace all data (import / restore / reset) through the store, then adopt the result. */
  replaceAll: (next: AppData, reason: 'import' | 'restore' | 'recovery' | 'reset') => Promise<void>;
  loadWarnings: string[];
}
const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(AppCtx); if (!c) throw new Error('useApp outside AppProvider'); return c; };

const legacySource: LegacySource = {
  read: () => { try { return localStorage.getItem(LEGACY_KEY); } catch { return null; } },
  markMigrated: iso => { try { localStorage.setItem(`${LEGACY_KEY}:migrated`, iso); } catch { /* ignore */ } },
};
const makeBus = (): ChangeBus | null => {
  if (typeof BroadcastChannel === 'undefined') return null;
  const ch = new BroadcastChannel('ascension-sync');
  return { post: rev => ch.postMessage({ rev }), listen: cb => { const f = (e: MessageEvent) => cb(e.data?.rev); ch.addEventListener('message', f); return () => ch.removeEventListener('message', f); } };
};

export default function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [data, setData] = useState<AppData>(() => emptyAppData());
  const [problem, setProblem] = useState<RecoveryProblem | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null); const pulseSeq = useRef(0); const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null); const played = useRef(new Set<string>());
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState('');
  const [persistent, setPersistent] = useState(true);
  const [loadWarnings, setLoadWarnings] = useState<string[]>([]);
  const storeRef = useRef<DataStore | null>(null);
  const [store, setStore] = useState<DataStore | null>(null);
  const dataRef = useRef<AppData>(data); const revRef = useRef(0); const dirty = useRef(false); const inflight = useRef(false);
  const booted = useRef(false); const settleNowRef = useRef<() => void>(() => {});

  // Messages without a kind (errors, confirmations) always show. Kinded celebrations honor Settings (toasts on/off, muted kinds).
  const toast = useCallback((text: string, kind?: NoticeKind) => { if (kind) { const st = dataRef.current.settings; if (st.muted.includes(kind)) return; { const v = channelVolume(st, 'cue'); if (v > 0) playCue(kind, v); } if (!st.toasts) return; } const id = Date.now() + Math.random(); setToasts(t => [...t, { id, text }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2400); }, []);
  const adopt = useCallback((d: AppData, rev: number) => { dataRef.current = d; revRef.current = rev; setData(d); }, []);

  const flush = useCallback(async () => {
    const s = storeRef.current; if (!s || s.isLocked) return;
    if (inflight.current) { dirty.current = true; return; }
    inflight.current = true;
    try {
      do {
        dirty.current = false; setSaveState('saving');
        const r = await s.save(dataRef.current, revRef.current);
        if (r.ok) { revRef.current = r.rev; setSaveState('saved'); setSaveError(''); }
        else if (r.reason === 'conflict') {
          const latest = await s.load();
          if (latest.status === 'ready') { adopt(latest.data, latest.rev); toast('Another tab changed your data. The latest version was loaded.'); setSaveState('saved'); }
          dirty.current = false;
        } else { setSaveState('error'); setSaveError(r.message); }
      } while (dirty.current);
    } finally { inflight.current = false; }
  }, [adopt, toast]);

  // ---- boot
  useEffect(() => {
    if (booted.current) return; booted.current = true;
    (async () => {
      let backend: Backend, ok = true;
      try { backend = await new DexieBackend().open(); } catch { backend = new MemoryBackend(); ok = false; }
      setPersistent(ok);
      const s = new DataStore(backend, legacySource, undefined, makeBus()); storeRef.current = s; setStore(s);
      const r = await s.load();
      if (r.status === 'ready') { adopt(r.data, r.rev); setLoadWarnings(r.warnings); setStatus('ready'); settleNowRef.current(); if (r.origin === 'migrated') setTimeout(() => toast('Your existing save was upgraded to the new storage. The original copy was kept.'), 400); }
      else { setProblem(r.problem); setStatus('recovery'); }
      s.onExternalChange(async rev => { if (rev > revRef.current && !inflight.current) { const l = await s.load(); if (l.status === 'ready') adopt(l.data, l.rev); } });
    })().catch(e => { setProblem({ kind: 'stored-corrupt', message: 'Storage failed to start: ' + (e as Error).message, details: [], quarantineId: null, rawBytes: 0, salvage: null, latestSnapshotId: null }); setStatus('recovery'); });
  }, [adopt, toast]);
  useEffect(() => { const f = () => { if (document.visibilityState === 'hidden') void flush(); else if (status === 'ready') settleNowRef.current(); }; document.addEventListener('visibilitychange', f); window.addEventListener('pagehide', f as any); return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('pagehide', f as any); }; }, [flush, status]);

  const celebrate = useCallback((events: ProgressEvent[], xpBefore: number, xpAfter: number) => {
    const ach = events.filter(e => e.kind === 'achievement');
    for (const e of events) {
      if (e.kind === 'xp') toast(`+${e.amount} XP`, 'xp');
      if (e.kind === 'level') setLevelUp({ from: e.from, to: e.to, rank: e.rank, rankUp: null, xpBefore, xpAfter });
      if (e.kind === 'rank') setLevelUp(l => (l ? { ...l, rankUp: e.rankName } : l));
    }
    if (ach.length === 1 && ach[0].kind === 'achievement') toast(`Achievement unlocked: ${ach[0].name}`, 'achievement');
    else if (ach.length > 1) toast(`${ach.length} achievements unlocked`, 'achievement');
  }, [toast]);

  const commit = useCallback((prev: AppData, next: AppData) => {
    dataRef.current = next; setData(next);
    const xpBefore = totalXP(prev.state.xpLog), xpAfter = totalXP(next.state.xpLog);
    celebrate(detectProgress(prev, next), xpBefore, xpAfter);
    // Event-to-animation bridge: runs only for committed local changes (never for boot, refresh or another tab's changes), once per transaction id.
    const la = levelInfo(xpBefore).level, lb = levelInfo(xpAfter).level;
    const p = buildPulse(prev.state.xpLog, next.state.xpLog, next.achievements.filter(a => !prev.achievements.some(x => x.id === a.id)).map(a => a.id), lb > la, lb > la && rankFor(la).id !== rankFor(lb).id, ++pulseSeq.current);
    if (p && !played.current.has(p.id)) { played.current.add(p.id); setPulse(p); if (pulseTimer.current) clearTimeout(pulseTimer.current); pulseTimer.current = setTimeout(() => setPulse(null), 3200); }
    // Start the write immediately (flush() coalesces overlapping updates): no timer window in which a quick navigation could lose a change.
    void flush();
  }, [celebrate, flush]);
  const update = useCallback((fn: (d: AppData) => AppData) => {
    if (storeRef.current?.isLocked) return;
    const prev = dataRef.current; const raw = fn(prev); if (raw === prev) return;
    // settle() unlocks achievements and writes notices. If it ever fails, the user's own change must still be saved.
    let next = raw; try { next = settle(prev, raw); } catch (e) { console.error('ASCENSION: settle failed, saving the change without achievements', e); }
    commit(prev, next);
  }, [commit]);
  /** Achievement pass with no user action (app start, returning to the tab). */
  const settleNow = useCallback(() => {
    if (storeRef.current?.isLocked) return;
    const prev = dataRef.current; let next = prev; try { next = settleInPlace(prev); } catch (e) { console.error('ASCENSION: settle failed', e); return; }
    if (next !== prev) commit(prev, next);
  }, [commit]);
  useEffect(() => { settleNowRef.current = settleNow; }, [settleNow]);
  const act = useCallback((fn: (d: AppData) => AppData) => { try { update(fn); return null; } catch (e) { return (e as Error).message; } }, [update]);

  const replaceAll = useCallback(async (next: AppData, reason: 'import' | 'restore' | 'recovery' | 'reset') => {
    const s = storeRef.current!;
    // wait for any in-flight save so it cannot land after the replacement
    for (let i = 0; i < 50 && inflight.current; i++) await new Promise(r => setTimeout(r, 40));
    const out = await s.replaceAll(next, reason);
    adopt(out.data, out.rev); setProblem(null); setStatus('ready'); setSaveState('saved');
  }, [adopt]);

  const value = useMemo<Ctx>(() => ({ status, data, update, act, toast, toasts, levelUp, closeLevelUp: () => setLevelUp(null), pulse, store, persistent, saveState, saveError, replaceAll, loadWarnings }),
    [status, data, update, act, toast, toasts, levelUp, pulse, store, persistent, saveState, saveError, replaceAll, loadWarnings]);

  if (status === 'loading') return <BootScreen />;
  if (status === 'recovery' && problem && store) return <AppCtx.Provider value={value}><RecoveryScreen problem={problem} /></AppCtx.Provider>;
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
