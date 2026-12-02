// User settings. Parsed defensively so a bad value can never break the app.
import { dayKey, isDayKey } from './dates';

export type NoticeKind = 'xp' | 'level' | 'rank' | 'achievement' | 'streak' | 'quest' | 'backup' | 'system';
export const NOTICE_KINDS: NoticeKind[] = ['xp', 'level', 'rank', 'achievement', 'streak', 'quest', 'backup', 'system'];
export interface DailyGoalRecord { date: string; minutes: number }
export type ThemeName = 'ink' | 'neon' | 'sakura';
export const THEMES: ThemeName[] = ['ink', 'neon', 'sakura'];
export interface Settings {
  theme: ThemeName;
  toasts: boolean;                       // show pop-up toasts (the inbox always records)
  sound: { enabled: boolean; volume: number /* 0..1 */ };   // OFF by default
  reducedMotion: 'system' | 'on' | 'off';
  dailyGoalMinutes: number;              // study goal used by motivation + dashboard
  dailyGoalHistory: DailyGoalRecord[];   // optional; empty legacy saves do not invent historical targets
  onboardingComplete: boolean;           // defaults false for new saves; legacy profiles are detected in parseAppData
  motivation: boolean;                   // contextual nudges on the dashboard
  muted: NoticeKind[];                   // notice kinds that do not toast
  favoriteQuotes: string[];
  backupReminderDays: number;            // remind to export after this many days (0 = never)
  effects: EffectsSetting;               // atmosphere intensity: auto picks from device signals
  character: CharacterMode;              // hunter stage: full / minimal aura / hidden
  tourDone: boolean;                     // the first-run world tour was finished or dismissed (intentional preference only)
  audio: AudioSettings;
}
/** `sound` keeps governing reward cues so old saves behave identically; `audio` adds the global master, SFX, voice and ambient controls. */
export interface AudioSettings {
  muted: boolean;       // global mute: silences cues, click SFX and ambient. NEVER the voice-over.
  master: number;       // 0..1, multiplies every channel (voice never goes below VOICE_MIN_VOLUME)
  sfx: boolean;         // synthesized click / tick / confirm / error sounds
  voice: boolean;       // LEGACY field kept so old backups/storage keep their shape; voice is mandatory
  voiceName: string;    // '' = best available voice
  voiceRate: number;    // 0.7..1.3
  music: boolean;       // allow the Focus-mode ambient soundscape
  clickFx: boolean;     // ink-burst animation on click (also off under reduced motion)
}
export const defaultAudio = (): AudioSettings => ({ muted: false, master: 0.8, sfx: true, voice: true, voiceName: '', voiceRate: 1, music: true, clickFx: true });
export type EffectsSetting = 'auto' | 'full' | 'balanced' | 'minimal';
export const EFFECTS_SETTINGS: EffectsSetting[] = ['auto', 'full', 'balanced', 'minimal'];
export type CharacterMode = 'full' | 'minimal' | 'hidden';
export const CHARACTER_MODES: CharacterMode[] = ['full', 'minimal', 'hidden'];
export const defaultSettings = (): Settings => ({
  theme: 'ink', toasts: true, sound: { enabled: false, volume: 0.4 }, reducedMotion: 'system', dailyGoalMinutes: 60, dailyGoalHistory: [], onboardingComplete: false,
  motivation: true, muted: [], favoriteQuotes: [], backupReminderDays: 7, effects: 'auto', character: 'full', tourDone: false, audio: defaultAudio(),
});
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
function parseGoalHistory(raw: unknown): DailyGoalRecord[] {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map<string, DailyGoalRecord>();
  for (const x of raw) {
    if (!x || typeof x !== 'object' || !isDayKey((x as any).date) || !Number.isFinite((x as any).minutes)) continue;
    const minutes = Math.round(num((x as any).minutes, 5, 1440, 60));
    byDate.set((x as any).date, { date: (x as any).date, minutes });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-4000);
}
export function parseSettings(raw: unknown): Settings {
  const d = defaultSettings(), r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  return {
    theme: THEMES.includes(r.theme) ? r.theme : d.theme,
    toasts: typeof r.toasts === 'boolean' ? r.toasts : d.toasts,
    sound: { enabled: typeof r.sound?.enabled === 'boolean' ? r.sound.enabled : false, volume: num(r.sound?.volume, 0, 1, d.sound.volume) },
    reducedMotion: ['system', 'on', 'off'].includes(r.reducedMotion) ? r.reducedMotion : 'system',
    dailyGoalMinutes: Math.round(num(r.dailyGoalMinutes, 5, 1440, d.dailyGoalMinutes)),
    dailyGoalHistory: parseGoalHistory(r.dailyGoalHistory),
    onboardingComplete: typeof r.onboardingComplete === 'boolean' ? r.onboardingComplete : d.onboardingComplete,
    motivation: typeof r.motivation === 'boolean' ? r.motivation : true,
    muted: Array.isArray(r.muted) ? r.muted.filter((k: any) => NOTICE_KINDS.includes(k)) : [],
    favoriteQuotes: Array.isArray(r.favoriteQuotes) ? r.favoriteQuotes.filter((x: any) => typeof x === 'string').slice(0, 500) : [],
    backupReminderDays: Math.round(num(r.backupReminderDays, 0, 365, d.backupReminderDays)),
    effects: EFFECTS_SETTINGS.includes(r.effects) ? r.effects : d.effects,
    character: CHARACTER_MODES.includes(r.character) ? r.character : d.character,
    tourDone: typeof r.tourDone === 'boolean' ? r.tourDone : d.tourDone,
    audio: parseAudio(r.audio),
  };
}
/** Resolve a dated goal; legacy current goals apply only from today forward, never to invented past history. */
export function goalForDate(settings: Pick<Settings, 'dailyGoalHistory' | 'dailyGoalMinutes'>, date: string): number | null {
  if (!isDayKey(date)) return null;
  let found: DailyGoalRecord | null = null;
  for (const record of settings.dailyGoalHistory) { if (record.date > date) break; found = record; }
  if (found) return found.minutes;
  return date >= dayKey(Date.now()) ? settings.dailyGoalMinutes : null;
}
/** Change today's goal without rewriting any earlier date's applicable target. */
export function setGoalForDate(settings: Settings, date: string, minutes: number): Settings {
  const safe = Math.round(num(minutes, 30, 960, settings.dailyGoalMinutes));
  const history = settings.dailyGoalHistory.filter(x => x.date !== date);
  history.push({ date, minutes: safe });
  history.sort((a, b) => a.date.localeCompare(b.date));
  return { ...settings, dailyGoalMinutes: safe, dailyGoalHistory: history };
}
export function parseAudio(raw: unknown): AudioSettings {
  const d = defaultAudio(), a = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>; const b = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  return {
    muted: b(a.muted, d.muted), master: num(a.master, 0, 1, d.master), sfx: b(a.sfx, d.sfx), voice: true,
    voiceName: typeof a.voiceName === 'string' ? a.voiceName.slice(0, 200) : d.voiceName, voiceRate: num(a.voiceRate, 0.7, 1.3, d.voiceRate),
    music: b(a.music, d.music), clickFx: b(a.clickFx, d.clickFx),
  };
}
