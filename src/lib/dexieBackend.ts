// IndexedDB backend (Dexie). Only imported in the browser; tests run it against fake-indexeddb.
import Dexie, { Table } from 'dexie';
import { Backend, MainRecord, PutResult, SnapshotMeta, QuarantineMeta } from './storage';
import { Counts } from './schema';

interface MainRow { id: 'main'; rev: number; savedAt: string; data: unknown }
interface SnapRow { id?: number; createdAt: string; reason: string; counts: Counts; bytes: number; json: string }
interface QuarRow { id?: number; createdAt: string; source: string; reason: string; bytes: number; raw: string }

export class AscensionDB extends Dexie {
  main!: Table<MainRow, string>; snapshots!: Table<SnapRow, number>; quarantine!: Table<QuarRow, number>;
  constructor(name = 'ascension') {
    super(name);
    this.version(1).stores({ main: 'id', snapshots: '++id,createdAt,reason', quarantine: '++id,createdAt,source' });
  }
}
export class DexieBackend implements Backend {
  readonly persistent = true;
  constructor(readonly db: AscensionDB = new AscensionDB()) {}
  async open() { await this.db.open(); return this; }
  async getMain(): Promise<MainRecord | undefined> { const r = await this.db.main.get('main'); return r ? { rev: r.rev, savedAt: r.savedAt, data: r.data } : undefined; }
  putMain(expectedRev: number, data: unknown, savedAt: string): Promise<PutResult> {
    return this.db.transaction('rw', this.db.main, async (): Promise<PutResult> => {
      const cur = (await this.db.main.get('main'))?.rev ?? 0;
      if (cur !== expectedRev) return { ok: false, currentRev: cur };
      await this.db.main.put({ id: 'main', rev: cur + 1, savedAt, data });
      return { ok: true, rev: cur + 1 };
    });
  }
  addSnapshot(r: { createdAt: string; reason: string; counts: Counts; json: string }) { return this.db.snapshots.add({ createdAt: r.createdAt, reason: r.reason, counts: r.counts, bytes: r.json.length, json: r.json }) as Promise<number>; }
  async listSnapshots(): Promise<SnapshotMeta[]> { return (await this.db.snapshots.orderBy('id').reverse().toArray()).map(({ json, ...m }) => ({ ...m, id: m.id! })); }
  async getSnapshotJson(id: number) { return (await this.db.snapshots.get(id))?.json; }
  async deleteSnapshots(ids: number[]) { await this.db.snapshots.bulkDelete(ids); }
  addQuarantine(r: { createdAt: string; source: string; reason: string; raw: string }) { return this.db.quarantine.add({ createdAt: r.createdAt, source: r.source, reason: r.reason, bytes: r.raw.length, raw: r.raw }) as Promise<number>; }
  async listQuarantine(): Promise<QuarantineMeta[]> { return (await this.db.quarantine.orderBy('id').reverse().toArray()).map(({ raw, ...m }) => ({ ...m, id: m.id! })); }
  async getQuarantineRaw(id: number) { return (await this.db.quarantine.get(id))?.raw; }
}
