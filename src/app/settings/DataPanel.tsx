'use client';
import { useEffect, useState } from 'react';
import { buildBackup, verifyBackup, countsOf } from '@/lib/schema';
import { SnapshotMeta, QuarantineMeta } from '@/lib/storage';
import { useApp } from '../AppProvider';
import ImportPanel from '../ImportPanel';
import { downloadText } from '../download';

interface Confirmation { filename: string; bytes: number; checksum: string; at: string; summary: string }
export default function DataPanel() {
  const { data, update, store, replaceAll, persistent, toast, loadWarnings } = useApp();
  const [conf, setConf] = useState<Confirmation | null>(null); const [err, setErr] = useState('');
  const [snaps, setSnaps] = useState<SnapshotMeta[]>([]); const [quar, setQuar] = useState<QuarantineMeta[]>([]); const [busy, setBusy] = useState(false);
  const refresh = () => { void store?.listSnapshots().then(setSnaps); void store?.listQuarantine().then(setQuar); };
  useEffect(refresh, [store, data.meta.lastBackupAt, data.meta.createdAt]);   // eslint-disable-line react-hooks/exhaustive-deps (createdAt changes on reset/import so the lists refresh then too)

  const exportNow = async () => {
    setErr(''); setBusy(true);
    try {
      const b = await buildBackup(data);
      const v = await verifyBackup(b.text);               // round-trip: re-read the exact text we are about to hand over
      if (!v.ok || v.checksumOk !== true || JSON.stringify(v.data) !== JSON.stringify(data)) throw new Error('The backup did not verify, so it was not saved. Your data is unchanged.');
      downloadText(b.filename, b.text);
      const c = countsOf(data);
      update(d => ({ ...d, meta: { ...d.meta, lastBackupAt: b.file.exportedAt, lastBackupChecksum: b.file.checksum } }));
      setConf({ filename: b.filename, bytes: b.text.length, checksum: b.file.checksum, at: b.file.exportedAt, summary: `${c.quests} quests, ${c.sessions} study sessions (${c.studyHours} h), ${c.activities} activities, ${c.totalXp} XP${c.activeSession ? ', running session included' : ''}` });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const last = data.meta.lastBackupAt;
  return (
    <section className="card" aria-label="Data safety">
      <h2>Data safety</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        {persistent ? 'Stored in this browser (IndexedDB).' : <strong className="err">Browser storage is unavailable, so changes are NOT being saved. Export a backup often.</strong>}{' '}
        {last ? `Last backup: ${new Date(last).toLocaleString()}.` : 'No backup exported yet.'}
      </p>
      {loadWarnings.length > 0 && <div className="warnbox" role="status"><strong>Some records could not be read when loading and were skipped (a copy is kept in the quarantine list below):</strong><ul>{loadWarnings.map(w => <li key={w}>{w}</li>)}</ul></div>}
      <div className="stack">
        <div className="row"><button onClick={exportNow} disabled={busy}>Export JSON backup</button></div>
        {err && <p className="err" role="alert">{err}</p>}
        {conf && <div className="okbox" role="status" aria-label="Backup confirmation"><strong>Backup verified and downloaded.</strong><div>{conf.filename} · {Math.round(conf.bytes / 1024)} KB</div><div>{conf.summary}</div><div className="muted">Checksum {conf.checksum.slice(0, 22)}…</div><div className="muted">Check your Downloads folder, and keep a copy somewhere other than this browser.</div></div>}
        <ImportPanel current={data} onImport={async d => { await replaceAll(d, 'import'); toast('Backup imported. Your previous data was saved as a snapshot.'); refresh(); }} />
      </div>
      <h2 style={{ marginTop: 20 }}>Snapshots</h2>
      <p className="muted" style={{ marginTop: 0 }}>Automatic every few hours, and before every import, restore or reset. The 10 newest automatic ones are kept; the others are never deleted.</p>
      <div className="row" style={{ marginBottom: 8 }}><button className="ghost" onClick={async () => { await store!.snapshot(data, 'manual'); refresh(); toast('Snapshot saved'); }}>Take snapshot now</button></div>
      {snaps.length === 0 && <p className="muted">No snapshots yet.</p>}
      {snaps.slice(0, 12).map(s => <div className="quest" key={s.id}><span>{new Date(s.createdAt).toLocaleString()} · {s.reason} · {s.counts.quests} quests, {s.counts.sessions} sessions, {s.counts.totalXp} XP</span>
        <button className="ghost" disabled={busy} onClick={async () => { if (!window.confirm('Restore this snapshot? Your current data is snapshotted first.')) return; setBusy(true); try { const d = await store!.readSnapshot(s.id); if (!d) throw new Error('Snapshot could not be read'); await replaceAll(d, 'restore'); toast('Snapshot restored'); refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }}>Restore</button></div>)}
      {quar.length > 0 && <><h2 style={{ marginTop: 20 }}>Quarantine</h2><p className="muted" style={{ marginTop: 0 }}>Verbatim copies of data that was unreadable, repaired, or migrated. Kept so nothing is ever lost.</p>
        {quar.slice(0, 8).map(q => <div className="quest" key={q.id}><span>{new Date(q.createdAt).toLocaleString()} · {q.source} · {Math.round(q.bytes / 1024)} KB<br /><span className="muted">{q.reason}</span></span>
          <button className="ghost" onClick={async () => { const raw = await store!.getQuarantineRaw(q.id); if (raw) downloadText(`ascension-${q.source}-${q.id}.json`, raw, 'text/plain'); }}>Download</button></div>)}</>}
    </section>
  );
}
