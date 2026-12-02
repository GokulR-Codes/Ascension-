'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDaily } from '@/lib/contrib';
import { dayKey } from '@/lib/dates';
import { goalForDate } from '@/lib/settings';
import { crossedDailyGoal } from '@/lib/weeklyRecap';
import { useApp } from '../AppProvider';

/** Watches canonical study time and celebrates only the first below-to-reached crossing for today's goal. */
export default function GoalCelebrationWatcher() {
  const { data, toast } = useApp(); const [now, setNow] = useState(() => Date.now());
  const previous = useRef<{ date: string; ms: number } | null>(null); const celebrated = useRef<string | null>(null);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const today = dayKey(now); const daily = useMemo(() => buildDaily(data, now), [data, now]);
  const studyMs = daily[today]?.studyMs ?? 0; const goal = goalForDate(data.settings, today) ?? data.settings.dailyGoalMinutes;
  useEffect(() => {
    if (previous.current?.date !== today) { previous.current = { date: today, ms: studyMs }; return; }
    const before = previous.current.ms;
    if (celebrated.current !== today && crossedDailyGoal(before, studyMs, goal)) {
      celebrated.current = today;
      toast(`Daily goal reached — ${goal} minutes of deliberate focus. Your progress is recorded.`, 'achievement');
    }
    previous.current = { date: today, ms: studyMs };
  }, [goal, studyMs, today, toast]);
  return null;
}
