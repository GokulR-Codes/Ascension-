// Storage layer. The app talks ONLY to DataStore; DataStore talks to a `Backend` (IndexedDB/Dexie in the browser,
// MemoryBackend in tests). Safety rules enforced here:
//   1. Unreadable data is never overwritten. It is copied to quarantine and the app enters recovery (writes refused).
//   2. Migration from the old localStorage save copies the original verbatim first, verifies the new record by reading it back,
//      and never deletes or edits the localStorage original.
//   3. Every replace-the-data action (import, restore, recovery, reset) takes a snapshot of the current data first.
//   4. Writes are compare-and-set on a revision number, so a stale tab cannot silently overwrite newer data.
import { AppData, Counts, ParseResult, countsOf, emptyAppData, parseAppData } from './schema';
import { Salvage, salvageAppData } from './recover';

export const LEGACY_KEY = 'ascension:v1';
export interface MainRecord { rev: number; savedAt: string; data: unknown }
export interface SnapshotMeta { id: number; createdAt: string; reason: string; counts: Counts; bytes: number }
export interface QuarantineMeta { id: number; createdAt: string; source: string; reason: string; bytes: number }
export type PutResult = { ok: true; rev: number } | { ok: false; currentRev: number };
export interface Backend {
  readonly persistent: boolean;
  getMain(): Promise<MainRecord | undefined>;
  /** Atomic compare-and-set: writes only if the stored revision equals `expectedRev` (0 = nothing stored). */
  putMain(expectedRev: number, data: unknown, savedAt: string): Promise<PutResult>;
  addSnapshot(rec: { createdAt: string; reason: string; counts: Counts; json: string }): Promise<number>;
  listSnapshots(): Promise<SnapshotMeta[]>;
  getSnapshotJson(id: number): Promise<string | undefined>;
  deleteSnapshots(ids: number[]): Promise<void>;
  addQuarantine(rec: { createdAt: string; source: string; reason: string; raw: string }): Promise<number>;
  listQuarantine(): Promise<QuarantineMeta[]>;
  getQuarantineRaw(id: number): Promise<string | undefined>;
}
export interface LegacySource { read(): string | null; markMigrated?(info: string): void }
export interface ChangeBus { post(rev: number): void; listen(cb: (rev: number) => void): () => void }

export class MemoryBackend implements Backend {
  persistent = false; private main?: MainRecord; private snaps: (SnapshotMeta & { json: string })[] = []; private quar: (QuarantineMeta & { raw: string })[] = []; private seq = 0;
  async getMain() { return this.main ? structuredClone(this.main) : undefined; }
  async putMain(expectedRev: number, data: unknown, savedAt: string): Promise<PutResult> {
    const cur = this.main?.rev ?? 0; if (cur !== expectedRev) return { ok: false, currentRev: cur };
    this.main = { rev: cur + 1, savedAt, data: structuredClone(data) }; return { ok: true, rev: cur + 1 };
  }
  async addSnapshot(r: { createdAt: string; reason: string; counts: Counts; json: string }) { const id = ++this.seq; this.snaps.push({ id, createdAt: r.createdAt, reason: r.reason, counts: r.counts, bytes: r.json.length, json: r.json }); return id; }
  async listSnapshots() { return this.snaps.map(({ json, ...m }) => m).sort((a, b) => b.id - a.id); }
  async getSnapshotJson(id: number) { return this.snaps.find(s => s.id === id)?.json; }
  async deleteSnapshots(ids: number[]) { this.snaps = this.snaps.filter(s => !ids.includes(s.id)); }
  async addQuarantine(r: { createdAt: string; source: string; reason: string; raw: string }) { const id = ++this.seq; this.quar.push({ id, createdAt: r.createdAt, source: r.source, reason: r.reason, bytes: r.raw.length, raw: r.raw }); return id; }
  async listQuarantine() { return this.quar.map(({ raw, ...m }) => m).sort((a, b) => b.id - a.id); }
  async getQuarantineRaw(id: number) { return this.quar.find(q => q.id === id)?.raw; }
}

export type RecoveryKind = 'legacy-corrupt' | 'stored-corrupt' | 'migration-failed';
export interface RecoveryProblem {
  kind: RecoveryKind; message: string; details: string[];
  quarantineId: number | null; rawBytes: number;
  salvage: Salvage | null; latestSnapshotId: number | null;
}
export type LoadResult =
  | { status: 'ready'; data: AppData; rev: number; origin: 'existing' | 'migrated' | 'new'; warnings: string[] }
  | { status: 'recovery'; problem: RecoveryProblem };
export type SaveResult = { ok: true; rev: number } | { ok: false; reason: 'conflict' | 'locked' | 'error'; message: string; currentRev?: number };

const AUTO_SNAPSHOT_EVERY_MS = 6 * 3600_000, AUTO_SNAPSHOTS_KEPT = 10;
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export class DataStore {
  private locked = false; private lastAutoSnapshot = 0;
  constructor(readonly backend: Backend, private legacy: LegacySource | null = null, private now: () => Date = () => new Date(), private bus: ChangeBus | null = null) {}
  get persistent() { return this.backend.persistent; }
  get isLocked() { return this.locked; }
  private iso() { return this.now().toISOString(); }

  async load(): Promise<LoadResult> {
    const main = await this.backend.getMain();
    if (main) return this.loadExisting(main);
    const raw = this.legacy?.read() ?? null;
    if (raw === null || raw === '') {
      const data = emptyAppData(this.iso());
      const r = await this.backend.putMain(0, data, this.iso());
      if (!r.ok) return this.load();                      // another tab created it first
      this.locked = false; return { status: 'ready', data, rev: r.rev, origin: 'new', warnings: [] };
    }
    return this.migrateLegacy(raw);
  }

  private async loadExisting(main: MainRecord): Promise<LoadResult> {
    const parsed = parseAppData(main.data);
    if (!parsed.data) {
      const rawText = safeStringify(main.data);
      const qid = await this.backend.addQuarantine({ createdAt: this.iso(), source: 'stored-data', reason: parsed.errors.join('; '), raw: rawText });
      this.locked = true;
      return { status: 'recovery', problem: { kind: 'stored-corrupt', message: 'The saved data in this browser could not be read.', details: parsed.errors, quarantineId: qid, rawBytes: rawText.length, salvage: salvageAppData(rawText), latestSnapshotId: (await this.backend.listSnapshots())[0]?.id ?? null } };
    }
    if (parsed.dropped > 0) await this.backend.addQuarantine({ createdAt: this.iso(), source: 'stored-data', reason: `repaired on load: ${parsed.warnings.join('; ')}`, raw: safeStringify(main.data) });
    this.locked = false;
    const snaps = await this.backend.listSnapshots(); const lastAuto = snaps.find(s => s.reason === 'auto'); this.lastAutoSnapshot = lastAuto ? Date.parse(lastAuto.createdAt) : 0;
    return { status: 'ready', data: parsed.data, rev: main.rev, origin: 'existing', warnings: parsed.warnings };
  }

  private async migrateLegacy(raw: string): Promise<LoadResult> {
    // Step 1: keep a verbatim copy of exactly what was found, before anything else happens.
    const qid = await this.backend.addQuarantine({ createdAt: this.iso(), source: 'legacy-backup', reason: 'verbatim copy of localStorage "ascension:v1" taken before migration', raw });
    let json: unknown, parseError: string | null = null;
    try { json = JSON.parse(raw); } catch (e) { parseError = (e as Error).message; }
    let parsed: ParseResult | null = null;
    if (!parseError) { parsed = parseAppData(json); if (!parsed.data) parseError = parsed.errors.join('; '); }
    if (parseError || !parsed?.data) {
      this.locked = true;                                  // nothing is written: the legacy save stays exactly as it was
      return { status: 'recovery', problem: { kind: 'legacy-corrupt', message: 'The existing save (from the previous version) could not be read. It has not been changed or deleted.', details: [parseError ?? 'unknown error'], quarantineId: qid, rawBytes: raw.length, salvage: salvageAppData(raw), latestSnapshotId: null } };
    }
    const data = parsed.data;
    const put = await this.backend.putMain(0, data, this.iso());
    if (!put.ok) return this.load();                       // another tab migrated first
    // Step 2: verify by reading it back before declaring success.
    const back = await this.backend.getMain(); const again = back ? parseAppData(back.data) : null;
    if (!again?.data || !sameJson(again.data, data)) {
      this.locked = true;
      return { status: 'recovery', problem: { kind: 'migration-failed', message: 'Your save was read, but the copy written to the new storage did not verify. Your original save is untouched.', details: ['read-back mismatch'], quarantineId: qid, rawBytes: raw.length, salvage: salvageAppData(raw), latestSnapshotId: null } };
    }
    this.legacy?.markMigrated?.(this.iso());
    this.locked = false;
    return { status: 'ready', data, rev: put.rev, origin: 'migrated', warnings: parsed.warnings };
  }

  async save(data: AppData, expectedRev: number): Promise<SaveResult> {
    if (this.locked) return { ok: false, reason: 'locked', message: 'Saving is disabled until the data problem is resolved.' };
    try {
      const r = await this.backend.putMain(expectedRev, data, this.iso());
      if (!r.ok) return { ok: false, reason: 'conflict', message: 'The data was changed in another tab.', currentRev: r.currentRev };
      this.bus?.post(r.rev);
      void this.maybeAutoSnapshot(data);
      return { ok: true, rev: r.rev };
    } catch (e) { return { ok: false, reason: 'error', message: (e as Error).message || 'Storage write failed' }; }
  }
  async loadLatest(): Promise<LoadResult> { return this.load(); }
  onExternalChange(cb: (rev: number) => void) { return this.bus ? this.bus.listen(cb) : () => {}; }

  // ---- snapshots
  async snapshot(data: AppData, reason: string): Promise<SnapshotMeta> {
    const json = JSON.stringify(data);
    const id = await this.backend.addSnapshot({ createdAt: this.iso(), reason, counts: countsOf(data), json });
    return (await this.backend.listSnapshots()).find(s => s.id === id)!;
  }
  private async maybeAutoSnapshot(data: AppData) {
    const t = this.now().getTime(); if (t - this.lastAutoSnapshot < AUTO_SNAPSHOT_EVERY_MS) return; this.lastAutoSnapshot = t;
    try {
      await this.snapshot(data, 'auto');
      const autos = (await this.backend.listSnapshots()).filter(s => s.reason === 'auto');
      if (autos.length > AUTO_SNAPSHOTS_KEPT) await this.backend.deleteSnapshots(autos.slice(AUTO_SNAPSHOTS_KEPT).map(s => s.id));   // only 'auto' ones are ever pruned
    } catch { /* snapshots are best-effort */ }
  }
  listSnapshots() { return this.backend.listSnapshots(); }
  async readSnapshot(id: number): Promise<AppData | null> { const j = await this.backend.getSnapshotJson(id); if (!j) return null; try { return parseAppData(JSON.parse(j)).data; } catch { return null; } }
  listQuarantine() { return this.backend.listQuarantine(); }
  getQuarantineRaw(id: number) { return this.backend.getQuarantineRaw(id); }

  /**
   * Replace everything with `next` (import, snapshot restore, recovery, reset). The current data is snapshotted first
   * (reason `pre-<reason>`), and unreadable stored data is quarantined. Returns the new revision.
   */
  async replaceAll(next: AppData, reason: 'import' | 'restore' | 'recovery' | 'reset'): Promise<{ data: AppData; rev: number }> {
    const main = await this.backend.getMain();
    if (main) {
      const cur = parseAppData(main.data);
      if (cur.data) await this.snapshot(cur.data, `pre-${reason}`);
      else await this.backend.addQuarantine({ createdAt: this.iso(), source: 'stored-data', reason: `replaced during ${reason}`, raw: safeStringify(main.data) });
    }
    const put = await this.backend.putMain(main?.rev ?? 0, next, this.iso());
    if (!put.ok) throw new Error('The data changed while it was being replaced. Nothing was lost: reload and try again.');
    const back = await this.backend.getMain(); const again = back ? parseAppData(back.data) : null;
    if (!again?.data || !sameJson(again.data, next)) throw new Error('The replacement could not be verified after writing.');
    this.locked = false; this.bus?.post(put.rev);
    return { data: again.data, rev: put.rev };
  }
}
function safeStringify(v: unknown) { try { return JSON.stringify(v); } catch { return String(v); } }
