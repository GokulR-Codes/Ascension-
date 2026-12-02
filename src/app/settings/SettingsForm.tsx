'use client';
import { useEffect, useState } from 'react';
import { NOTICE_KINDS, NoticeKind, Settings, THEMES, ThemeName, parseSettings, setGoalForDate } from '@/lib/settings';
import { dayKey } from '@/lib/dates';
import { favoriteQuotes, toggleFavorite } from '@/lib/quotes';
import { playCue } from '@/lib/sound';
import { SFX_KINDS, SfxKind, channelVolume, playSfx } from '@/lib/audio';
import { appSpeaker, voiceChoices } from '@/lib/speech';
import CaptionWindow from '../components/CaptionWindow';
import { useVoice, useVoices } from '../audio/useVoice';
import { useApp } from '../AppProvider';
import PageHead from '../components/PageHead';
import { useTour } from '../world/tourContext';
import { useGuidedTutorial } from '../world/GuidedTutorial';
import ProfileEditor from './ProfileEditor';

const SAMPLE_LINE = 'Welcome back, hunter. Your next gate is open. Let us begin.';
const KIND_LABEL: Record<NoticeKind, string> = { xp: 'XP gains', level: 'Level-ups', rank: 'Rank-ups', achievement: 'Achievements', streak: 'Streaks', quest: 'Missions', backup: 'Backups', system: 'System' };
/** Number input with a local draft: typing "45" must not be clamped to the minimum after the "4". Commits on blur or Enter, clamped to [min, max]. */
function NumField({ label, value, min, max, step = 1, onCommit }: { label: string; value: number; min: number; max: number; step?: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value)); useEffect(() => setDraft(String(value)), [value]);
  const commit = () => { const n = Number(draft); if (draft.trim() === '' || !Number.isFinite(n)) { setDraft(String(value)); return; } const c = Math.min(max, Math.max(min, Math.round(n))); setDraft(String(c)); if (c !== value) onCommit(c); };
  return <input type="number" aria-label={label} min={min} max={max} step={step} value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} />;
}
function GoalEditor({ value, onCommit }: { value: number; onCommit: (minutes: number) => void }) {
  const hours = Math.max(0.5, Math.min(16, Math.round(value / 30) / 2)); const [draft, setDraft] = useState(String(hours));
  useEffect(() => setDraft(String(hours)), [hours]);
  const commit = () => { const n = Number(draft); if (!Number.isFinite(n) || n < 0.5 || n > 16 || Math.round(n * 2) !== n * 2) { setDraft(String(hours)); return; } onCommit(Math.round(n * 60)); };
  return <div className="goal-editor"><label className="goal-current">Daily study goal <strong>{hours.toFixed(1)} hours</strong></label>
    <input type="range" min="0.5" max="16" step="0.5" value={hours} aria-label="Daily study goal in hours" onChange={e => onCommit(Math.round(Number(e.target.value) * 60))} />
    <div className="row"><label htmlFor="settings-goal-hours">Hours per day</label><input id="settings-goal-hours" type="number" min="0.5" max="16" step="0.5" value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} /></div>
  </div>;
}
export default function SettingsForm() {
  const { data, update } = useApp(); const s = data.settings;
  // Every change goes through parseSettings so an out-of-range value is clamped exactly as it would be when loading saved data.
  const set = (patch: Partial<Settings>) => update(d => ({ ...d, settings: parseSettings({ ...d.settings, ...patch }) }));
  const favs = favoriteQuotes(s); const tour = useTour(); const tutorial = useGuidedTutorial();
  const a = s.audio; const setAudio = (patch: Partial<Settings['audio']>) => set({ audio: { ...a, ...patch } });
  const { say } = useVoice(); const voices = useVoices(); const choices = voiceChoices(voices, typeof navigator !== 'undefined' ? navigator.language : 'en-US');
  const [line, setLine] = useState<{ n: number; ms: number; status: string } | null>(null);
  const testVoice = () => { appSpeaker().reset(); const h = say(SAMPLE_LINE); setLine(l => ({ n: (l?.n ?? 0) + 1, ms: h.estMs, status: 'speaking' })); void h.done.then(r => setLine(l => (l ? { ...l, status: r } : l))); };
  const previewSfx = (k: SfxKind) => { const v = channelVolume({ ...s, audio: { ...a, sfx: true } }, 'sfx'); playSfx(k, v); };
  return (
    <>
    <PageHead kicker="System settings" title="Settings">Tune the atmosphere, notifications, goals and your data. Everything stays on this device.</PageHead>
    <section className="card" aria-label="Preferences">
      <h2>Preferences</h2>
      <div className="stack">
        <ProfileEditor />
        <fieldset><legend>Notifications</legend>
          <label className="check"><input type="checkbox" checked={s.toasts} onChange={e => set({ toasts: e.target.checked })} /> Show pop-up toasts</label>
          <p className="muted" style={{ margin: '4px 0' }}>Muted kinds show no toast and play no sound, but are still recorded in the inbox.</p>
          <div className="row">{NOTICE_KINDS.filter(k => k !== 'backup' && k !== 'system' && k !== 'quest').map(k => (
            <label className="check" key={k}><input type="checkbox" checked={s.muted.includes(k)} onChange={e => set({ muted: e.target.checked ? [...s.muted, k] : s.muted.filter(x => x !== k) })} /> Mute {KIND_LABEL[k]}</label>
          ))}</div>
        </fieldset>
        <fieldset><legend>Sound</legend>
          <label className="check"><input type="checkbox" checked={s.sound.enabled} onChange={e => { set({ sound: { ...s.sound, enabled: e.target.checked } }); if (e.target.checked) playCue('achievement', s.sound.volume); }} /> Play sound effects (off by default)</label>
          <label className="check">Volume <input type="range" min={0} max={100} step={5} aria-label="Sound volume" disabled={!s.sound.enabled} value={Math.round(s.sound.volume * 100)} onChange={e => set({ sound: { ...s.sound, volume: Number(e.target.value) / 100 } })} onMouseUp={() => playCue('xp', s.sound.volume)} /> <span className="muted">{Math.round(s.sound.volume * 100)}%</span></label>
        </fieldset>
        <fieldset><legend>Audio and voice</legend>
          <label className="check"><input type="checkbox" checked={a.muted} onChange={e => setAudio({ muted: e.target.checked })} /> Mute effects and music <span className="muted">(the voice-over is never muted)</span></label>
          <label className="check">Master volume <input type="range" min={0} max={100} step={5} aria-label="Master volume" value={Math.round(a.master * 100)} onChange={e => setAudio({ master: Number(e.target.value) / 100 })} /> <span className="muted">{Math.round(a.master * 100)}%</span></label>
          <label className="check"><input type="checkbox" checked={a.sfx} onChange={e => setAudio({ sfx: e.target.checked })} /> Click sounds on buttons, tabs and toggles</label>
          <label className="check"><input type="checkbox" checked={a.clickFx} onChange={e => setAudio({ clickFx: e.target.checked })} /> Ink-burst animation on click <span className="muted">(never shown when animations are reduced)</span></label>
          <div className="row" role="group" aria-label="Preview click sounds">{SFX_KINDS.map(k => <button key={k} type="button" className="ghost sm" data-sfx="none" disabled={a.muted || !a.sfx} onClick={() => previewSfx(k)}>Preview {k}</button>)}</div>
          <p className="muted" style={{ margin: '4px 0' }} data-testid="voice-always-on">Voice-over is a core part of Ascension and is always on. Captions are shown with every line and never replace it. Turn it down with the master volume (it never goes fully silent) or your device volume.</p>
          <label className="check">Voice <select aria-label="Voice choice" value={a.voiceName} onChange={e => setAudio({ voiceName: e.target.value })}>
            <option value="">Best available{voices.length === 0 ? ' (built-in voice)' : ''}</option>{choices.map(v => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}</select></label>
          <label className="check">Speaking speed <input type="range" min={70} max={130} step={5} aria-label="Speaking speed" value={Math.round(a.voiceRate * 100)} onChange={e => setAudio({ voiceRate: Number(e.target.value) / 100 })} /> <span className="muted">{a.voiceRate.toFixed(2)}x</span></label>
          <label className="check"><input type="checkbox" checked={a.music} onChange={e => setAudio({ music: e.target.checked })} /> Allow the Focus-mode ambient soundscape</label>
          <div className="row"><button type="button" className="ghost sm" data-sfx="none" onClick={testVoice}>Test the voice</button></div>
          {line && <div aria-label="Voice preview"><CaptionWindow key={line.n} text={SAMPLE_LINE} speaker="Hunter" durationMs={line.ms} />
            {line.status === 'fallback' && <p className="muted" role="status" style={{ margin: '8px 0 0' }}>Your browser has no usable voice, so Ascension's built-in voice spoke this line.</p>}
            {line.status === 'captions-only' && <p role="alert" style={{ margin: '8px 0 0' }}>The voice could not play on this device. Check that the device volume is up and tap "Test the voice" again.</p>}</div>}
        </fieldset>
        <fieldset><legend>Motion</legend>
          <label className="check">Animations <select aria-label="Reduced motion" value={s.reducedMotion} onChange={e => set({ reducedMotion: e.target.value as Settings['reducedMotion'] })}>
            <option value="system">Follow my device setting</option><option value="on">Reduce motion</option><option value="off">Always animate</option></select></label>
        </fieldset>
        <fieldset><legend>Color theme</legend>
          <label className="check">World palette <select aria-label="Color theme" value={s.theme} onChange={e => set({ theme: e.target.value as ThemeName })}>
            <option value="ink">Ink Black</option><option value="neon">Neon Cyber</option><option value="sakura">Sakura Dawn</option>
          </select></label>
          <p className="muted" style={{ margin: 0 }}>Choose the palette that makes this world yours. Rank colors and status meanings remain distinct.</p>
        </fieldset>
        <fieldset><legend>Atmosphere and hunter</legend>
          <label className="check">Visual effects <select aria-label="Visual effects" value={s.effects} onChange={e => set({ effects: e.target.value as Settings['effects'] })}>
            <option value="auto">Automatic (match my device)</option><option value="full">Full</option><option value="balanced">Balanced</option><option value="minimal">Minimal (no particles)</option></select></label>
          <p className="muted" style={{ margin: '0 0 4px' }}>Reduced motion or a data-saver connection always uses Minimal. Effects are decoration only and never change your XP.</p>
          <label className="check">Hunter display <select aria-label="Hunter display" value={s.character} onChange={e => set({ character: e.target.value as Settings['character'] })}>
            <option value="full">Full hunter stage</option><option value="minimal">Compact hunter</option><option value="hidden">Hide the hunter</option></select></label>
          <div className="row"><button className="ghost sm" onClick={() => tour.start()}>Replay the world tour</button><button className="ghost sm" onClick={() => tutorial.start()}>Start the voiced field guide</button></div>
        </fieldset>
        <fieldset><legend>Goals and reminders</legend>
          <GoalEditor value={s.dailyGoalMinutes} onCommit={minutes => update(d => ({ ...d, settings: setGoalForDate(d.settings, dayKey(Date.now()), minutes) }))} />
          <label className="check"><input type="checkbox" checked={s.motivation} onChange={e => set({ motivation: e.target.checked })} /> Show motivation nudges on the dashboard</label>
          <label className="check">Remind me to back up after <NumField label="Backup reminder in days" min={0} max={365} value={s.backupReminderDays} onCommit={n => set({ backupReminderDays: n })} /> days <span className="muted">(0 = never)</span></label>
        </fieldset>
        <fieldset><legend>Saved quotes ({favs.length})</legend>
          {favs.length === 0 && <p className="muted" style={{ margin: 0 }}>Press &ldquo;Save&rdquo; on a quote on the dashboard to keep it here.</p>}
          {favs.map(q => <div className="quest" key={q.id}><div><div className="t">&ldquo;{q.text}&rdquo;</div><span className="muted">{q.author}</span></div><button className="ghost" aria-label={`Remove saved quote by ${q.author}`} onClick={() => update(d => ({ ...d, settings: toggleFavorite(d.settings, q.id) }))}>Remove</button></div>)}
        </fieldset>
      </div>
    </section>
    </>
  );
}
