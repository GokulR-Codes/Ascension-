'use client';
// "Reset to fresh start": the only way existing data is ever cleared by the app, and only after an explicit, typed confirmation.
// It goes through the existing replaceAll(..., 'reset') path, which snapshots the current data FIRST (restorable from Data safety -> Snapshots).
import { useState } from 'react';
import { emptyAppData, countsOf } from '@/lib/schema';
import { useApp } from '../AppProvider';

const PHRASE = 'START FRESH';
export default function FreshStartPanel() {
  const { data, replaceAll, toast } = useApp();
  const [open, setOpen] = useState(false); const [typed, setTyped] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const c = countsOf(data);
  const hasHistory = c.sessions + c.quests + c.xpEntries + c.activities > 0;
  const close = () => { setOpen(false); setTyped(''); setErr(''); };
  const run = async () => {
    setBusy(true); setErr('');
    try { await replaceAll(emptyAppData(), 'reset'); toast('Fresh start. Your previous data was saved as a snapshot.'); close(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="card" aria-label="Fresh start">
      <h2>Fresh start</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Begin again with an empty profile (no name, quests, sessions, XP or portrait). {hasHistory ? <>Your current data ({c.sessions} sessions, {c.quests} quests, {c.totalXp} XP) is saved as a snapshot first, so it can be restored from Data safety. Exporting a backup beforehand is also a good idea.</> : 'There is nothing to lose right now.'}
      </p>
      {!open && <div className="row"><button className="ghost" onClick={() => setOpen(true)}>Reset to fresh start…</button></div>}
      {open && (
        <div role="alertdialog" aria-labelledby="fresh-h" aria-describedby="fresh-d" className="warnbox">
          <strong id="fresh-h">Reset everything on this device?</strong>
          <p id="fresh-d" style={{ margin: '6px 0' }}>Type <b>{PHRASE}</b> to confirm.</p>
          <div className="row">
            <input aria-label={`Type ${PHRASE} to confirm`} placeholder={PHRASE} value={typed} onChange={e => setTyped(e.target.value)} autoFocus />
            <button disabled={typed !== PHRASE || busy} onClick={run}>Reset now</button>
            <button className="ghost" disabled={busy} onClick={close}>Cancel</button>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      )}
    </section>
  );
}
