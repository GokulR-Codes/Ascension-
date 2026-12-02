'use client';
// Choose a backup file, validate it, show exactly what it contains, and only replace data after explicit confirmation.
import { useState } from 'react';
import { AppData, VerifyResult, verifyBackup, countsOf } from '@/lib/schema';
import { readFileText } from './download';
import { formatDuration } from '@/lib/timer';

const row = (label: string, a: string | number, b?: string | number) => <tr key={label}><td>{label}</td><td>{a}</td>{b !== undefined && <td>{b}</td>}</tr>;
export default function ImportPanel({ current, onImport, label = 'Import a backup file' }: { current: AppData | null; onImport: (d: AppData) => Promise<void>; label?: string }) {
  const [res, setRes] = useState<VerifyResult | null>(null);
  const [name, setName] = useState(''); const [ack, setAck] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const pick = async (f?: File) => {
    setRes(null); setAck(false); setErr(''); if (!f) return; setName(f.name);
    try { setRes(await verifyBackup(await readFileText(f))); } catch (e) { setErr((e as Error).message); }
  };
  const go = async () => { if (!res?.data) return; setBusy(true); setErr(''); try { await onImport(res.data); setRes(null); setAck(false); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const cur = current ? countsOf(current) : null, c = res?.counts;
  return (
    <div className="stack">
      <label className="filebtn"><span>{label}</span><input aria-label={label} type="file" accept=".json,application/json" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {err && <p role="alert" className="err">{err}</p>}
      {res && !res.ok && <div role="alert" className="err"><strong>{name} cannot be imported.</strong><ul>{res.errors.map(e => <li key={e}>{e}</li>)}</ul><p className="muted">Nothing was changed.</p></div>}
      {res?.ok && c && (
        <div className="stack" aria-label="Import preview">
          <p><strong>{name}</strong> is a valid {res.kind === 'backup' ? 'ASCENSION backup' : 'raw save'}{res.exportedAt ? `, exported ${new Date(res.exportedAt).toLocaleString()}` : ''}.
            {res.checksumOk === true && ' Its checksum matches.'}</p>
          <table className="cmp"><thead><tr><th></th><th>In file</th>{cur && <th>Now</th>}</tr></thead><tbody>
            {row('Quests', c.quests, cur?.quests)}{row('Study sessions', c.sessions, cur?.sessions)}{row('Study time', `${c.studyHours} h`, cur ? `${cur.studyHours} h` : undefined)}
            {row('Activities', c.activities, cur?.activities)}{row('XP entries', c.xpEntries, cur?.xpEntries)}{row('Total XP', c.totalXp, cur?.totalXp)}{row('Achievements', c.achievements, cur?.achievements)}
            {row('Running study session', c.activeSession ? 'yes' : 'no', cur ? (cur.activeSession ? 'yes' : 'no') : undefined)}
          </tbody></table>
          {res.warnings.length > 0 && <div role="alert" className="warnbox"><strong>{res.dropped} damaged record{res.dropped === 1 ? '' : 's'} will be skipped:</strong><ul>{res.warnings.map(w => <li key={w}>{w}</li>)}</ul></div>}
          {current?.timer.active && <p className="warnbox">A study session is running right now. It will be replaced by the file&apos;s state (it is kept in the snapshot).</p>}
          <p className="muted">Before anything is replaced, a snapshot of your current data is saved and can be restored from Settings.</p>
          <label className="row" style={{ alignItems: 'center' }}><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} style={{ minHeight: 0, flex: '0 0 auto', minWidth: 0 }} /> <span>I understand this replaces my current data{cur && cur.studyHours > 0 ? ` (${formatDuration(cur.studyHours * 3600_000)} of study)` : ''}.</span></label>
          <div className="row"><button disabled={!ack || busy} onClick={go}>{busy ? 'Importing…' : 'Replace my data with this backup'}</button><button className="ghost" onClick={() => { setRes(null); setAck(false); }}>Cancel</button></div>
        </div>
      )}
    </div>
  );
}
