'use client';
import { useEffect, useMemo, useState } from 'react';
import { buildDaily } from '@/lib/contrib';
import { dayKey } from '@/lib/dates';
import { goalForDate } from '@/lib/settings';
import { sessionStatus } from '@/lib/timer';
import { useApp } from '../AppProvider';
import { useVoice } from '../audio/useVoice';
import CaptionWindow from './CaptionWindow';

function moodFor(active: boolean, atRisk: boolean, streak: number, goalMet: boolean) {
  if (active) return { label: 'Locked in', text: 'Your focus is underway. Keep one clear intention in view and let the work gather.' };
  if (goalMet) return { label: 'Clear sky', text: 'Today’s intention is complete. Let the progress settle, then choose rest or one more mindful step.' };
  if (atRisk) return { label: 'Holding the line', text: 'Your streak is still alive. One deliberate step today can protect the rhythm you have built.' };
  if (streak > 0) return { label: 'In rhythm', text: 'You have a rhythm worth keeping. Return to one clear task whenever you are ready.' };
  return { label: 'Steady', text: 'No rush, hunter. The next deliberate block begins whenever you choose.' };
}

export default function CharacterMood({ streak, atRisk }: { streak: number; atRisk: boolean }) {
  const { data } = useApp(); const { say, stop } = useVoice(); const [now, setNow] = useState(() => Date.now());
  const [line, setLine] = useState<{ text: string; ms: number } | null>(null);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 15_000); return () => window.clearInterval(t); }, []);
  useEffect(() => () => stop(), [stop]);
  const today = dayKey(now); const daily = useMemo(() => buildDaily(data, now), [data, now]);
  const goal = goalForDate(data.settings, today) ?? data.settings.dailyGoalMinutes;
  const mood = moodFor(!!data.timer.active && sessionStatus(data.timer.active) === 'active', atRisk, streak, (daily[today]?.studyMs ?? 0) >= goal * 60_000);
  const hear = () => { stop(); const h = say(mood.text); setLine({ text: mood.text, ms: h.estMs }); };
  return <section className="character-mood" aria-label="Companion mood">
    <div className="mood-sigil" aria-hidden="true"><span>◆</span></div>
    <div className="mood-copy"><p className="onboarding-kicker">COMPANION STATE · {mood.label.toUpperCase()}</p><p className="mood-message">{mood.text}</p>
      <button type="button" className="ghost sm" onClick={hear}>Hear companion</button>
      {line && <CaptionWindow key={line.text} text={line.text} speaker="COMPANION" durationMs={line.ms} variant="thought" className="mood-caption" />}
    </div>
  </section>;
}
