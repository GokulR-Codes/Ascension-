import { describe, expect, it } from 'vitest';
import { emptyAppData, study, NOW, TODAY } from './fixtures';
import { buildSummary, newlyUnlockedSummaryInsights, summaryNarration } from './summary';
import { xpForLevel } from './engine';

describe('evolving productivity summary', () => {
  it('keeps the archive sealed until both level five and three completed sessions', () => {
    let d = emptyAppData();
    d = study(d, '2026-03-08', 9, 0, 60); d = study(d, '2026-03-09', 9, 0, 30);
    d.state.xpLog.push({ id: 'level-five', amount: [1,2,3,4].reduce((n, l) => n + xpForLevel(l), 0), reason: 'fixture', sourceType: 'test', sourceId: 'level-five', timestamp: new Date(NOW).toISOString() });
    expect(buildSummary(d, NOW).level).toBe(5);
    expect(buildSummary(d, NOW).eligible).toBe(false);
    d = study(d, TODAY, 9, 0, 15);
    expect(buildSummary(d, NOW).eligible).toBe(true);
  });
  it('counts only known past goals and includes missed days without inventing legacy targets', () => {
    let d = emptyAppData();
    d.settings.dailyGoalHistory = [{ date: '2026-03-07', minutes: 60 }];
    d = study(d, '2026-03-08', 9, 0, 60);
    d = study(d, '2026-03-09', 9, 0, 30);
    const m = buildSummary(d, NOW);
    expect(m.goalBands.green).toBe(1);
    expect(m.goalBands.grey).toBe(1);
    expect(m.goalBands.red).toBeGreaterThanOrEqual(1);
    expect(m.daysByGoal.some(x => x.date === '2026-03-07' && x.band === 'red')).toBe(true);
  });
  it('returns session, streak, XP and narration metrics from saved records', () => {
    let d = emptyAppData();
    d = study(d, '2026-03-08', 9, 0, 30); d = study(d, '2026-03-09', 9, 0, 45); d = study(d, TODAY, 10, 0, 60);
    const m = buildSummary(d, NOW);
    expect(m.sessionCount).toBe(3);
    expect(m.totalStudyMs).toBeGreaterThanOrEqual(135 * 60_000);
    expect(m.longestStreak).toBe(3);
    expect(m.averageSessionMs).toBeGreaterThan(0);
    expect(m.bestTime).toBe('Morning');
    expect(summaryNarration('Ari', m)).toContain('Ari, your Archive summary is ready');
    expect(newlyUnlockedSummaryInsights(5, 8)).toEqual(['the weekly study trend', 'the mission comparison', 'the time-of-day heatmap']);
    expect(newlyUnlockedSummaryInsights(6, 8)).toEqual(['the mission comparison', 'the time-of-day heatmap']);
  });
  it('attributes switched-session minutes to each quest exactly once', () => {
    let d = study(emptyAppData(), '2026-03-08', 9, 0, 60);
    d.timer.categories = [...d.timer.categories, { id: 'reading', name: 'Reading' }];
    d.timer.sessions[0].switches = [{ at: new Date(new Date(2026, 2, 8, 9, 30).getTime()).toISOString(), categoryId: 'reading' }];
    const rows = buildSummary(d, NOW).topQuests;
    expect(rows.find(q => q.id === 'math')?.ms).toBe(30 * 60_000);
    expect(rows.find(q => q.id === 'reading')?.ms).toBe(30 * 60_000);
  });
});
