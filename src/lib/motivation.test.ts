import { describe, it, expect } from 'vitest';
import { motivationFor } from './motivation';
import { addQuest } from './actions';
import { emptyAppData, study, quest, streakDays, NOW, TODAY } from './fixtures';
import { L } from './testkit';

const ids = (d: ReturnType<typeof emptyAppData>, n = 10) => motivationFor(d, NOW, n).map(x => x.id);
describe('motivation', () => {
  it('brand new account gets exactly one welcome nudge', () => { expect(ids(emptyAppData())).toEqual(['begin']); });
  it('can be switched off in settings', () => { const d = emptyAppData(); expect(motivationFor({ ...d, settings: { ...d.settings, motivation: false } }, NOW)).toEqual([]); });
  it('streak at risk: shows hours left tonight and outranks the daily goal', () => {
    const d = streakDays(emptyAppData(), '2026-03-09', 4); const n = motivationFor(d, NOW, 10);
    expect(n[0].id).toBe('streak-risk'); expect(n[0].title).toContain('4-day streak'); expect(n[0].title).toContain('9 hours');   // 15:00 -> midnight
  });
  it('no streak-risk once today is active', () => { const d = streakDays(emptyAppData(), TODAY, 4); expect(ids(d)).not.toContain('streak-risk'); });
  it('daily goal: shows remaining minutes, then flips to done', () => {
    let d = study(emptyAppData(), TODAY, 9, 0, 20); const g = motivationFor(d, NOW, 10).find(n => n.id === 'goal')!; expect(g.title).toBe('40 minutes to today\'s goal');
    d = study(d, TODAY, 11, 0, 45, 'more'); expect(ids(d)).toContain('goal-done'); expect(ids(d)).not.toContain('goal');
  });
  it('overdue and due-today quests', () => {
    let d = addQuest(emptyAppData(), 'Late one', 'EASY', { deadline: '2026-03-08' }, L(2026, 3, 1)); d = addQuest(d, 'Today one', 'EASY', { deadline: TODAY }, L(2026, 3, 1));
    const n = motivationFor(d, NOW, 10); expect(n.find(x => x.id === 'overdue')!.text).toContain('Late one'); expect(n.find(x => x.id === 'due-today')!.text).toContain('Today one');
    expect(n[0].id).toBe('overdue');
  });
  it('welcome back after 3+ idle days', () => { const d = study(emptyAppData(), '2026-03-05', 9, 0, 30); expect(ids(d)).toContain('welcome-back'); expect(ids(study(d, '2026-03-08', 9, 0, 30, 'x'))).not.toContain('welcome-back'); });
  it('close to a level-up', () => {
    const d = emptyAppData(); d.state.xpLog.push({ id: 'x', amount: 95, reason: 't', sourceType: 'activity', sourceId: 'other@2026-03-01#x', timestamp: L(2026, 3, 1) });
    const n = motivationFor(d, NOW, 10).find(x => x.id === 'level-near')!; expect(n.title).toBe('5 XP to level 2');
  });
  it('close to an achievement (>= 80%), never a hidden one', () => {
    let d = emptyAppData(); for (let i = 0; i < 8; i++) d = quest(d, `2026-02-${String(10 + i).padStart(2, '0')}`, 'EASY', `q${i}`);   // 8/10 quests
    const n = motivationFor(d, NOW, 10).find(x => x.id.startsWith('ach-')); expect(n?.id).toBe('ach-quest-10');
  });
  it('respects the max and orders by priority', () => { const d = addQuest(streakDays(emptyAppData(), '2026-03-09', 4), 'x', 'EASY', { deadline: '2026-03-01' }, L(2026, 3, 1)); const n = motivationFor(d, NOW, 2); expect(n).toHaveLength(2); expect(n[0].priority).toBeGreaterThanOrEqual(n[1].priority); });
  it('is deterministic', () => { const d = streakDays(emptyAppData(), '2026-03-09', 4); expect(motivationFor(d, NOW)).toEqual(motivationFor(d, NOW)); });
});
