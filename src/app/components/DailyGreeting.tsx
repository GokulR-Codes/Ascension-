'use client';
import { useEffect, useRef, useState } from 'react';
import { buildDaily, computeStreaks } from '@/lib/contrib';
import { dayKey, MIN_MS } from '@/lib/dates';
import { useApp } from '../AppProvider';
import { useVoice } from '../audio/useVoice';
import CaptionWindow from './CaptionWindow';

const periodAt = (hour: number): 'morning' | 'afternoon' | 'evening' | 'night' => hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 21 ? 'evening' : 'night';
const variants = {
  morning: ['A new day is opening, {name}. Set your first intention and let the hours build.', 'Good morning, {name}. The observatory is quiet; this is a fine moment to begin.', 'Morning, {name}. One focused block can set the direction for everything that follows.'],
  afternoon: ['Good afternoon, {name}. Reset your focus and make the next block count.', 'The day still has room, {name}. Choose one thing and give it your full attention.', 'Afternoon light, {name}. Your next deliberate hour is still yours to shape.'],
  evening: ['Good evening, {name}. Close the day with one clear, unhurried effort.', 'The observatory is turning toward night, {name}. A little focus can carry far.', 'Evening, {name}. Honor the progress already made, then choose your next step.'],
  night: ['Good night, {name}. Burning the midnight oil? Protect your rest as carefully as your focus.', 'The stars are out, {name}. If you study now, keep the session gentle and intentional.', 'Still awake, {name}? One calm block is enough; tomorrow deserves a rested mind.'],
} as const;
const duration = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} hour${Math.floor(minutes / 60) === 1 ? '' : 's'}${minutes % 60 ? ` ${minutes % 60} minutes` : ''}` : `${minutes} minutes`;
export default function DailyGreeting() {
  const { data } = useApp(); const { say, stop } = useVoice(); const [line, setLine] = useState<{ text: string; ms: number } | null>(null); const once = useRef(false);
  useEffect(() => {
    if (!data.settings.onboardingComplete || once.current || typeof window === 'undefined') return; once.current = true;
    const now = new Date(), today = dayKey(now);
    const daily = buildDaily(data, now.getTime()), studied = Math.floor((daily[today]?.studyMs ?? 0) / MIN_MS);
    const goal = data.settings.dailyGoalMinutes, remaining = Math.max(0, goal - studied); const streak = computeStreaks(daily, today).current;
    const part = periodAt(now.getHours()); const options = variants[part]; const idx = Math.abs(`${today}:${data.name}`.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 0)) % options.length;
    const opening = options[idx].replace('{name}', data.name || 'Scholar');
    const progress = remaining > 0 ? `Today you have focused ${duration(studied)}; ${duration(remaining)} remain toward your ${duration(goal)} goal.` : `You have focused ${duration(studied)} and reached your ${duration(goal)} goal today.`;
    const streakLine = streak ? ` Your current streak is ${streak} ${streak === 1 ? 'day' : 'days'}.` : ' Your next focused day can begin a new streak.';
    const text = `${opening} ${progress}${streakLine}`; const handle = say(text); setLine({ text, ms: handle.estMs });
  }, [data, say]);
  useEffect(() => () => stop(), [stop]);
  if (!line) return null;
  return <section className="daily-greeting" aria-label="Your daily greeting"><div className="daily-greeting-mark" aria-hidden="true">◆</div><div><p className="onboarding-kicker">A WORD FROM THE ARCHIVIST</p><CaptionWindow text={line.text} speaker="THE ARCHIVIST" durationMs={line.ms} className="daily-greeting-caption" /></div></section>;
}
