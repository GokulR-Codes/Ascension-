'use client';
// Shown instead of the app when stored data cannot be read. Nothing is written until the user picks an action here.
import { useEffect, useState } from 'react';
import { RecoveryProblem, SnapshotMeta } from '@/lib/storage';
import { emptyAppData } from '@/lib/schema';
import { useApp } from './AppProvider';
import ImportPanel from './ImportPanel';
import { downloadText } from './download';

export default function RecoveryScreen({ problem }: { problem: RecoveryProblem }) {
  const { store, replaceAll } = useApp();
  const [snaps, setSnaps] = useState<SnapshotMeta[]>([]); const [err, setErr] = useState(''); const [ack, setAck] = useState(false); const [fresh, setFresh] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { void store?.listSnapshots().then(setSnaps); }, [store]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const s = problem.salvage;
  return (
    <main>
      <section className="card" role="alert" aria-label="Data recovery">
        <h1 style={{ fontSize: '1.5rem' }}>Your saved data needs attention</h1>
        <p>{problem.message}</p>
        {problem.details.length > 0 && <p className="muted">Reason: {problem.details.join('; ')}</p>}
        <p className="muted">ASCENSION has stopped saving so nothing can be overwritten. A copy of the unreadable data ({Math.round(problem.rawBytes / 1024)} KB) is kept safely inside this browser.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </section>

      {problem.quarantineId !== null && (
        <section className="card"><h2>1. Keep a copy of the unreadable data</h2>
          <button className="ghost" onClick={() => run(async () => { const raw = await store!.getQuarantineRaw(problem.quarantineId!); if (raw) downloadText('ascension-unreadable-data.json', raw, 'text/plain'); })}>Download unreadable data</button></section>
      )}

      {s && (
        <section className="card"><h2>2. Recover what can be read</h2>
          <p>{s.exact ? 'The data could be read completely.' : `About ${s.keptPct}% of the data could be read.`} The recovered copy has {s.counts.quests} quests, {s.counts.sessions} study sessions ({s.counts.studyHours} h), {s.counts.activities} activities and {s.counts.totalXp} XP{s.counts.activeSession ? ', and your running study session' : ''}.</p>
          {s.warnings.length > 0 && <ul className="warnbox">{s.warnings.map(w => <li key={w}>{w}</li>)}</ul>}
          <label className="row" style={{ alignItems: 'center' }}><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} style={{ minHeight: 0, flex: '0 0 auto', minWidth: 0 }} /> <span>I understand the recovered copy may be missing recent data.</span></label>
          <button disabled={!ack || busy} onClick={() => run(() => replaceAll(s.data, 'recovery'))}>Use the recovered copy</button>
        </section>
      )}

      {snaps.length > 0 && (
        <section className="card"><h2>Restore a snapshot</h2>
          {snaps.slice(0, 8).map(sn => <div className="quest" key={sn.id}><span>{new Date(sn.createdAt).toLocaleString()} · {sn.reason} · {sn.counts.quests} quests, {sn.counts.sessions} sessions, {sn.counts.totalXp} XP</span>
            <button className="ghost" disabled={busy} onClick={() => run(async () => { const d = await store!.readSnapshot(sn.id); if (!d) throw new Error('That snapshot could not be read'); await replaceAll(d, 'restore'); })}>Restore</button></div>)}
        </section>
      )}

      <section className="card"><h2>{s ? '3' : '2'}. Import a backup file</h2><ImportPanel current={null} onImport={d => replaceAll(d, 'recovery')} /></section>

      <section className="card"><h2>Start fresh</h2>
        <p className="muted">Begins with empty data. The unreadable copy stays in this browser, so this does not destroy it.</p>
        <div className="row"><input aria-label="Type START FRESH to confirm" placeholder="Type START FRESH to confirm" value={fresh} onChange={e => setFresh(e.target.value)} />
          <button className="ghost" disabled={fresh !== 'START FRESH' || busy} onClick={() => run(() => replaceAll(emptyAppData(), 'reset'))}>Start fresh</button></div>
      </section>
    </main>
  );
}
