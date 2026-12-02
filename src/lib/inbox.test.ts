import { describe, it, expect } from 'vitest';
import { unreadCount, newestFirst, filterNotices, setRead, deleteNotices, clearRead, groupByDay, badgeText } from './inbox';
import { emptyAppData } from './fixtures';
import type { Notice } from './schema';

const n = (id: string, at: string, kind: Notice['kind'] = 'xp', read = false): Notice => ({ id, at: new Date(at).toISOString(), kind, text: id, read });
const data = () => ({ ...emptyAppData(), notices: [n('a', '2026-03-08T10:00:00'), n('b', '2026-03-09T10:00:00', 'level', true), n('c', '2026-03-09T12:00:00', 'achievement'), n('d', '2026-03-10T09:00:00', 'xp')] });
describe('inbox', () => {
  it('counts unread and formats the badge', () => { expect(unreadCount(data().notices)).toBe(3); expect(badgeText(0)).toBe(''); expect(badgeText(7)).toBe('7'); expect(badgeText(150)).toBe('99+'); });
  it('sorts newest first without mutating', () => { const d = data(); const before = d.notices.map(x => x.id); expect(newestFirst(d.notices).map(x => x.id)).toEqual(['d', 'c', 'b', 'a']); expect(d.notices.map(x => x.id)).toEqual(before); });
  it('filters by kind and unread', () => {
    const d = data(); expect(filterNotices(d.notices, 'xp', false).map(x => x.id)).toEqual(['a', 'd']); expect(filterNotices(d.notices, 'all', true).map(x => x.id)).toEqual(['a', 'c', 'd']); expect(filterNotices(d.notices, 'level', true)).toEqual([]);
  });
  it('marks some or all read/unread and returns the same object when nothing changes', () => {
    const d = data(); const a = setRead(d, ['a'], true); expect(unreadCount(a.notices)).toBe(2); expect(a).not.toBe(d); expect(d.notices[0].read).toBe(false);
    expect(setRead(a, ['a', 'b'], true)).toBe(a); const all = setRead(d, 'all', true); expect(unreadCount(all.notices)).toBe(0); expect(setRead(all, 'all', true)).toBe(all);
    expect(unreadCount(setRead(all, ['b'], false).notices)).toBe(1);
  });
  it('deletes by id and clears read ones', () => {
    const d = data(); expect(deleteNotices(d, ['a']).notices.map(x => x.id)).toEqual(['b', 'c', 'd']); expect(deleteNotices(d, ['zzz'])).toBe(d);
    expect(clearRead(d).notices.map(x => x.id)).toEqual(['a', 'c', 'd']); expect(clearRead(clearRead(d))).toEqual(clearRead(d));
  });
  it('groups by local day, newest day first', () => { const g = groupByDay(data().notices); expect(g.map(x => x.items.length)).toEqual([1, 2, 1]); expect(g[0].day).toBe('2026-03-10'); expect(g[1].items.map(x => x.id)).toEqual(['c', 'b']); });
});
