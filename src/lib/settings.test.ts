import { describe, it, expect } from 'vitest';
import { defaultSettings, goalForDate, parseSettings, setGoalForDate } from './settings';
import { parseAppData, emptyAppData } from './schema';
import { addDays, dayKey } from './dates';

describe('redesign settings (backward compatible)', () => {
  it('defaults: effects auto, character full, tour not done', () => {
    const d = defaultSettings(); expect(d.effects).toBe('auto'); expect(d.character).toBe('full'); expect(d.tourDone).toBe(false); expect(d.theme).toBe('ink');
  });
  it('a pre-redesign settings object gets the defaults and keeps everything else', () => {
    const old = { toasts: false, sound: { enabled: true, volume: 0.9 }, reducedMotion: 'on', dailyGoalMinutes: 90, motivation: false, muted: ['xp'], favoriteQuotes: ['a'], backupReminderDays: 3 };
    const s = parseSettings(old);
    expect(s).toMatchObject({ toasts: false, dailyGoalMinutes: 90, reducedMotion: 'on', muted: ['xp'], favoriteQuotes: ['a'], backupReminderDays: 3, effects: 'auto', character: 'full', tourDone: false });
    expect(s.sound).toEqual({ enabled: true, volume: 0.9 }); expect(s.theme).toBe('ink');
  });
  it('invalid values fall back to defaults instead of breaking the app', () => {
    const s = parseSettings({ effects: 'ultra', character: 7, tourDone: 'yes', theme: 'ultraviolet' });
    expect(s.effects).toBe('auto'); expect(s.character).toBe('full'); expect(s.tourDone).toBe(false); expect(s.theme).toBe('ink');
  });
  it('valid values round-trip', () => {
    const s = parseSettings({ effects: 'minimal', character: 'hidden', tourDone: true, theme: 'sakura' });
    expect(parseSettings(s)).toEqual(s); expect(s).toMatchObject({ effects: 'minimal', character: 'hidden', tourDone: true, theme: 'sakura' });
  });
  it('an old schema-v2 backup (settings without the new fields) imports with defaults and without losing records', () => {
    const base = emptyAppData('2026-01-01T00:00:00.000Z');
    const old: any = JSON.parse(JSON.stringify(base)); delete old.settings.effects; delete old.settings.character; delete old.settings.tourDone;
    old.name = 'Tester'; old.state.xpLog = [{ id: 't1', amount: 40, reason: 'Quest: x', sourceType: 'quest', sourceId: 'q1', timestamp: '2026-01-02T00:00:00.000Z' }];
    const r = parseAppData(old);
    expect(r.errors).toEqual([]); expect(r.data!.name).toBe('Tester'); expect(r.data!.state.xpLog).toHaveLength(1);
    expect(r.data!.settings.effects).toBe('auto'); expect(r.data!.settings.tourDone).toBe(false);
  });
  it('keeps unknown legacy goal history empty and parses saved dates defensively', () => {
    expect(parseSettings({ dailyGoalMinutes: 90 }).dailyGoalHistory).toEqual([]);
    const s = parseSettings({ dailyGoalHistory: [{ date: '2026-02-02', minutes: 120 }, { date: '2026-01-01', minutes: 60 }, { date: '2026-99-99', minutes: 30 }, { date: '2026-01-01', minutes: 90 }] });
    expect(s.dailyGoalHistory).toEqual([{ date: '2026-01-01', minutes: 90 }, { date: '2026-02-02', minutes: 120 }]);
    expect(goalForDate(s, '2025-12-31')).toBeNull(); expect(goalForDate(s, '2026-01-15')).toBe(90); expect(goalForDate(s, '2026-03-01')).toBe(120);
  });
  it('uses a legacy current goal only from today onward, never to backfill an unknown past', () => {
    const s = parseSettings({ dailyGoalMinutes: 150 }); const today = dayKey(Date.now());
    expect(goalForDate(s, addDays(today, -1))).toBeNull(); expect(goalForDate(s, today)).toBe(150); expect(goalForDate(s, addDays(today, 1))).toBe(150);
    expect(goalForDate(s, 'not-a-day')).toBeNull();
  });
  it('changes only the selected day goal while keeping earlier targets intact', () => {
    const initial = parseSettings({ dailyGoalMinutes: 60, dailyGoalHistory: [{ date: '2026-01-01', minutes: 60 }] });
    const next = setGoalForDate(initial, '2026-01-02', 90); const edited = setGoalForDate(next, '2026-01-02', 120);
    expect(edited.dailyGoalHistory).toEqual([{ date: '2026-01-01', minutes: 60 }, { date: '2026-01-02', minutes: 120 }]);
    expect(edited.dailyGoalMinutes).toBe(120); expect(goalForDate(edited, '2026-01-01')).toBe(60);
  });
  it('marks old profiles with real usage as onboarded but leaves a new empty profile fresh', () => {
    expect(parseAppData(emptyAppData()).data!.settings.onboardingComplete).toBe(false);
    const old: any = JSON.parse(JSON.stringify(emptyAppData())); delete old.settings.onboardingComplete; old.name = 'Returning';
    expect(parseAppData(old).data!.settings.onboardingComplete).toBe(true);
  });
});
