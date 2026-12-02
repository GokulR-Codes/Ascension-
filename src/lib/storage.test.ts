import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { DataStore, MemoryBackend, Backend } from './storage';
import { DexieBackend, AscensionDB } from './dexieBackend';
import { parseAppData, countsOf, buildBackup, verifyBackup, emptyAppData, AppData } from './schema';
import { salvageAppData, repairJson } from './recover';
import { makeV1Save, FakeLegacy, L } from './testkit';
import { endSession, activeMs } from './timer';
import { totalXP, createQuest } from './engine';

let n = 0;
const backends: [string, () => Promise<Backend>][] = [
  ['MemoryBackend', async () => new MemoryBackend()],
  ['Dexie (IndexedDB)', async () => new DexieBackend(new AscensionDB(`test-${++n}-${Math.random()}`)).open()],
];

describe.each(backends)('DataStore on %s', (_name, make) => {
  let backend: Backend;
  beforeEach(async () => { backend = await make(); });
  const store = (legacy: FakeLegacy | null) => new DataStore(backend, legacy, () => new Date(2026, 2, 5, 12, 0));

  it('starts a new user with empty data and writes it', async () => {
    const r = await store(new FakeLegacy(null)).load();
    expect(r.status === 'ready' && r.origin).toBe('new');
    expect((await backend.getMain())?.rev).toBe(1);
  });

  it('migrates a Checkpoint-04 save without losing anything, including the RUNNING timer', async () => {
    const v1 = makeV1Save({ activeSession: true });
    const raw = JSON.stringify(v1); const legacy = new FakeLegacy(raw);
    const r = await store(legacy).load();
    if (r.status !== 'ready') throw new Error('expected ready');
    expect(r.origin).toBe('migrated');
    expect(r.data.name).toBe('Tester'); expect(r.data.avatar).toBe(v1.avatar);
    expect(r.data.state.quests).toHaveLength(3); expect(totalXP(r.data.state.xpLog)).toBe(totalXP(v1.state.xpLog));
    expect(r.data.state.xpLog).toEqual(v1.state.xpLog);
    expect(r.data.timer.sessions).toEqual(v1.timer.sessions);
    expect(r.data.timer.active).toEqual(v1.timer.active);                          // identical, byte for byte
    // old done quests become completion records (so history feeds the contribution graph)
    expect(r.data.state.completions).toHaveLength(2); expect(r.data.state.completions.map(c => c.xp).sort()).toEqual([35, 75]);
    expect(r.data.meta.migratedFrom).toBe('v1');
    // the migrated live session still computes correct study time and can be finished once
    const act = r.data.timer.active!; expect(activeMs(act, Date.parse(L(2026, 3, 3, 9, 30)))).toBe(20 * 60_000);   // 10 min + 10 min after resume (pomodoro study only)
    const done = endSession({ timer: r.data.timer, game: r.data.state }, L(2026, 3, 3, 9, 30));
    expect(done.session?.id).toBe('S-live'); expect(endSession({ timer: done.timer, game: done.game }).session).toBeNull();
    // the original is untouched and a verbatim copy is kept
    expect(legacy.value).toBe(raw); expect(legacy.migrated).not.toBeNull();
    const q = await backend.listQuarantine(); expect(q).toHaveLength(1); expect(await backend.getQuarantineRaw(q[0].id)).toBe(raw);
  });

  it('migration runs once; the next load uses the database and never touches the legacy value', async () => {
    const raw = JSON.stringify(makeV1Save()); const legacy = new FakeLegacy(raw);
    const a = await store(legacy).load(); legacy.value = '{"changed":true}';
    const b = await store(legacy).load();
    expect(b.status === 'ready' && b.origin).toBe('existing');
    expect(b.status === 'ready' && b.data).toEqual(a.status === 'ready' && a.data);
    expect((await backend.listQuarantine())).toHaveLength(1);
  });

  it('CORRUPT legacy JSON: enters recovery, writes nothing, leaves the original and refuses saves', async () => {
    const good = JSON.stringify(makeV1Save()); const bad = good.slice(0, Math.floor(good.length * 0.8)); const legacy = new FakeLegacy(bad);
    const s = store(legacy); const r = await s.load();
    if (r.status !== 'recovery') throw new Error('expected recovery');
    expect(r.problem.kind).toBe('legacy-corrupt');
    expect(legacy.value).toBe(bad); expect(legacy.migrated).toBeNull();
    expect(await backend.getMain()).toBeUndefined();                              // nothing was overwritten or created
    expect(await backend.getQuarantineRaw(r.problem.quarantineId!)).toBe(bad);
    expect(s.isLocked).toBe(true);
    expect((await s.save(emptyAppData(), 0))).toMatchObject({ ok: false, reason: 'locked' });
    expect(r.problem.salvage).not.toBeNull();                                      // truncated save is partly recoverable
    expect(r.problem.salvage!.counts.quests).toBeGreaterThan(0);
  });

  it('wrong-shaped but valid JSON is also treated as corruption, not silently emptied', async () => {
    const legacy = new FakeLegacy(JSON.stringify({ name: 'x', state: { quests: 'oops', xpLog: [] } }));
    const r = await store(legacy).load();
    expect(r.status).toBe('recovery'); expect(await backend.getMain()).toBeUndefined();
  });

  it('recovery path: replaceAll with the salvaged copy, original kept in quarantine', async () => {
    const good = JSON.stringify(makeV1Save({ activeSession: true })); const bad = good.slice(0, good.length - 40);
    const s = store(new FakeLegacy(bad)); const r = await s.load();
    if (r.status !== 'recovery') throw new Error('expected recovery');
    const { data, rev } = await s.replaceAll(r.problem.salvage!.data, 'recovery');
    expect(rev).toBe(1); expect(data.state.quests.length).toBeGreaterThan(0);
    expect(s.isLocked).toBe(false); expect((await s.save(data, rev)).ok).toBe(true);
    expect(await backend.getQuarantineRaw(r.problem.quarantineId!)).toBe(bad);
  });

  it('stored data that became unreadable is quarantined and never overwritten', async () => {
    await backend.putMain(0, { schemaVersion: 2, state: 'garbage' }, 'x');
    const s = store(null); const r = await s.load();
    if (r.status !== 'recovery') throw new Error('expected recovery'); expect(r.problem.kind).toBe('stored-corrupt');
    expect((await backend.getMain())?.data).toEqual({ schemaVersion: 2, state: 'garbage' });
    expect((await s.save(emptyAppData(), 1)).ok).toBe(false);
  });

  it('a record that must be dropped on load is preserved in quarantine first', async () => {
    const d = emptyAppData(); const raw: any = JSON.parse(JSON.stringify(d)); raw.state.quests = [{ id: 'a', title: 'ok' }, { id: 'b' }];
    await backend.putMain(0, raw, 'x');
    const r = await store(null).load(); if (r.status !== 'ready') throw new Error();
    expect(r.data.state.quests).toHaveLength(1); expect(r.warnings.join()).toMatch(/1 quest record skipped/);
    const q = await backend.listQuarantine(); expect(q).toHaveLength(1); expect(JSON.parse((await backend.getQuarantineRaw(q[0].id))!).state.quests).toHaveLength(2);
  });

  it('compare-and-set: a stale writer is rejected instead of overwriting', async () => {
    const s = store(null); const r = await s.load(); if (r.status !== 'ready') throw new Error();
    const a = await s.save({ ...r.data, name: 'A' }, r.rev); expect(a.ok).toBe(true);
    const stale = await s.save({ ...r.data, name: 'B' }, r.rev); expect(stale).toMatchObject({ ok: false, reason: 'conflict' });
    const now = await s.load(); expect(now.status === 'ready' && now.data.name).toBe('A');
  });

  it('replaceAll snapshots the current data first (pre-import) and verifies the write', async () => {
    const s = store(null); const r = await s.load(); if (r.status !== 'ready') throw new Error();
    const mine = { ...r.data, name: 'Mine', state: { ...r.data.state, quests: [createQuest('keep me', 'EASY')] } };
    await s.save(mine, r.rev);
    const out = await s.replaceAll({ ...emptyAppData(), name: 'Imported' }, 'import');
    expect(out.data.name).toBe('Imported');
    const snaps = await s.listSnapshots(); expect(snaps[0].reason).toBe('pre-import');
    expect((await s.readSnapshot(snaps[0].id))!.state.quests[0].title).toBe('keep me');   // restorable
    const back = await s.replaceAll((await s.readSnapshot(snaps[0].id))!, 'restore');
    expect(back.data.name).toBe('Mine');
  });

  it('auto snapshots are throttled and only auto ones are pruned', async () => {
    let t = new Date(2026, 2, 5, 12, 0).getTime();
    const s = new DataStore(backend, null, () => new Date(t)); const r = await s.load(); if (r.status !== 'ready') throw new Error();
    let rev = r.rev; await s.snapshot(r.data, 'pre-import');
    for (let i = 0; i < 14; i++) { t += 7 * 3600_000; const x = await s.save({ ...r.data, name: `n${i}` }, rev); if (!x.ok) throw new Error('save'); rev = x.rev; await new Promise(res => setTimeout(res, 5)); }
    const snaps = await s.listSnapshots();
    expect(snaps.filter(x => x.reason === 'auto').length).toBe(10); expect(snaps.filter(x => x.reason === 'pre-import')).toHaveLength(1);
  });
});

describe('backup export / import validation', () => {
  const fixed = parseAppData(makeV1Save({ activeSession: true })).data!;
  const data = (): AppData => fixed;
  it('round-trips a full backup including the active session', async () => {
    const b = await buildBackup(data(), new Date(2026, 2, 5, 12, 0));
    expect(b.filename).toBe('ascension-backup-2026-03-05-1200.json');
    const v = await verifyBackup(b.text);
    expect(v.ok).toBe(true); expect(v.checksumOk).toBe(true); expect(v.data).toEqual(data()); expect(v.counts?.activeSession).toBe(true);
  });
  it('detects tampering via the checksum', async () => {
    const b = await buildBackup(data()); const o = JSON.parse(b.text); o.data.name = 'Hacked';
    const v = await verifyBackup(JSON.stringify(o)); expect(v.ok).toBe(false); expect(v.errors.join()).toMatch(/Checksum mismatch/);
  });
  it('rejects garbage, truncated files, wrong format and newer schemas, without throwing', async () => {
    expect((await verifyBackup('')).ok).toBe(false);
    expect((await verifyBackup('not json')).errors[0]).toMatch(/Not valid JSON/);
    const b = await buildBackup(data()); expect((await verifyBackup(b.text.slice(0, 500))).ok).toBe(false);
    expect((await verifyBackup('[1,2,3]')).ok).toBe(false); expect((await verifyBackup('{"hello":1}')).ok).toBe(false);
    const o = JSON.parse(b.text); o.formatVersion = 9; expect((await verifyBackup(JSON.stringify(o))).errors[0]).toMatch(/Unsupported/);
    const n = JSON.parse(JSON.stringify(data())); n.schemaVersion = 99; expect((await verifyBackup(JSON.stringify(n))).errors.join()).toMatch(/newer version/);
  });
  it('accepts a raw old localStorage save and reports skipped records instead of hiding them', async () => {
    const v1: any = makeV1Save(); v1.state.xpLog.push({ id: 'bad', amount: -5 });
    const v = await verifyBackup(JSON.stringify(v1));
    expect(v.ok).toBe(true); expect(v.kind).toBe('raw-save'); expect(v.dropped).toBe(1); expect(v.warnings.join()).toMatch(/1 XP entry record skipped/);
  });
  it('schema repairs: unknown difficulty, duplicate ids, bad avatar', () => {
    const raw: any = JSON.parse(JSON.stringify(emptyAppData())); raw.avatar = 'javascript:alert(1)';
    raw.state.quests = [{ id: 'a', title: 'x', difficulty: 'WEIRD' }, { id: 'a', title: 'dupe' }];
    const r = parseAppData(raw); expect(r.data!.state.quests).toHaveLength(1); expect(r.data!.state.quests[0].difficulty).toBe('NORMAL'); expect(r.data!.avatar).toBeNull();
  });
  it('counts', () => { const c = countsOf(data()); expect(c).toMatchObject({ quests: 3, sessions: 1, activeSession: true, xpEntries: 3, totalXp: 35 + 75 + 45 + 10 }); });
});

describe('salvage of damaged JSON', () => {
  it('returns exact value for valid JSON', () => { expect(repairJson('{"a":[1,2]}')).toMatchObject({ exact: true, value: { a: [1, 2] } }); });
  it('closes truncated structures at the last complete value', () => {
    const r = repairJson('{"a":[1,2,3],"b":{"c":"hello","d":[4,5'); expect(r?.exact).toBe(false); expect((r!.value as any).a).toEqual([1, 2, 3]);
  });
  it('drops trailing garbage after valid JSON', () => { expect((repairJson('{"a":1}}}garbage')!.value as any).a).toBe(1); });
  it('is not fooled by brackets and commas inside strings', () => { expect((repairJson('{"t":"a,b]}\\"c","u":[1,')!.value as any).t).toBe('a,b]}"c'); });
  it('returns null for hopeless input and never throws', () => { expect(repairJson('')).toBeNull(); expect(repairJson('%%%')).toBeNull(); expect(salvageAppData('<html>')).toBeNull(); });
  it('salvages a save cut in half and says how much was read', () => {
    const raw = JSON.stringify(makeV1Save()); const s = salvageAppData(raw.slice(0, Math.floor(raw.length * 0.6)))!;
    expect(s.exact).toBe(false); expect(s.keptPct).toBeLessThan(100); expect(s.warnings[0]).toMatch(/damaged/); expect(s.counts.quests).toBeGreaterThan(0);
  });
});
