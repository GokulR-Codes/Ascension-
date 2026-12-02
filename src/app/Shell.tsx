'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';
import { motionMode, cssMotion } from '@/lib/visuals';
import { levelInfo, rankFor, totalXP } from '@/lib/engine';
import { unreadCount, badgeText } from '@/lib/inbox';
import { useApp } from './AppProvider';
import { ICONS, Icon, RankEmblem } from './components/Icons';
import QuickActions from './components/QuickActions';
import World from './world/World';
import { EffectsProvider } from './world/effectsContext';
import { TourProvider, useTour } from './world/tourContext';
import { lazy, Suspense } from 'react';
const WorldTour = lazy(() => import('./world/WorldTour'));
function TourHost() { const { open } = useTour(); return open ? <Suspense fallback={null}><WorldTour /></Suspense> : null; }
import LevelUpDialog from './components/LevelUpDialog';
import ClickFx from './audio/ClickFx';
import VoiceStatus from './audio/VoiceStatus';
import OnboardingGate from './OnboardingGate';
import { GuidedTutorialProvider } from './world/GuidedTutorial';
import DailyGreeting from './components/DailyGreeting';
import SummaryGate from './components/SummaryGate';
import KeyboardShortcuts from './components/KeyboardShortcuts';
import GoalCelebrationWatcher from './components/GoalCelebrationWatcher';

// Motion features load after first paint (domMax is needed for the nav pip's layoutId and the toasts' layout animation).
const loadFeatures = () => import('./motionFeatures').then(r => r.default);

/** `short` is shown in the mobile bottom bar (display:none on the other span keeps the accessible name to one label). */
export const NAV = [
  { href: '/', label: 'Dashboard', short: 'Home' }, { href: '/study', label: 'Study', short: 'Study' }, { href: '/quests', label: 'Missions', short: 'Missions' },
  { href: '/activity', label: 'Activity', short: 'Log' }, { href: '/progress', label: 'Progress', short: 'Streak' }, { href: '/achievements', label: 'Achievements', short: 'Awards' }, { href: '/inbox', label: 'Inbox', short: 'Inbox' }, { href: '/settings', label: 'Settings', short: 'Setup' },
];
export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(); const { toasts, levelUp, closeLevelUp, persistent, saveState, saveError, data } = useApp();
  const days = data.meta.lastBackupAt ? (Date.now() - Date.parse(data.meta.lastBackupAt)) / 86400000 : null;
  const hasData = data.state.xpLog.length + data.timer.sessions.length + data.state.quests.length > 0;
  const remind = hasData && data.settings.backupReminderDays > 0 && (days === null ? false : days > data.settings.backupReminderDays);
  const lv = levelInfo(totalXP(data.state.xpLog)); const rk = rankFor(lv.level);
  const setting = data.settings.reducedMotion; const unread = unreadCount(data.notices);
  // CSS animations follow the same Settings switch as Motion: 'on' = always reduce, 'off' = never, 'system' = OS preference.
  useEffect(() => { document.documentElement.dataset.motion = cssMotion(setting); }, [setting]);
  useEffect(() => { document.documentElement.dataset.theme = data.settings.theme; }, [data.settings.theme]);
  return (
    <LazyMotion features={loadFeatures} strict>
    <MotionConfig reducedMotion={motionMode(setting)}>
      <EffectsProvider setting={data.settings.effects} motion={setting}>
      <TourProvider>
      <GuidedTutorialProvider>
      <World />
      <ClickFx />
      <VoiceStatus />
      <GoalCelebrationWatcher />
      {path === '/' && data.settings.onboardingComplete && <SummaryGate />}
      <div id="app-root">
        <header className="top">
          <strong className="brand brand-top display"><span className="brand-mark" aria-hidden="true">◆</span>ASCENSION</strong>
          <div className="top-r"><KeyboardShortcuts /><QuickActions /><span className="hud" role="img" aria-label={`Level ${lv.level}, rank ${rk.id}`}><RankEmblem rank={rk.id} size={30} /><span className="hud-lv num" aria-hidden="true">Lv {lv.level}</span></span></div>
        </header>
        <nav className="nav" aria-label="Main">
          <strong className="brand display"><span className="brand-mark" aria-hidden="true">◆</span><span className="brand-text">ASCENSION</span></strong>
          {NAV.map(n => {
            const on = n.href === '/' ? path === '/' : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined}>
                {ICONS[n.href]}<span className="lbl-full">{n.label}</span>{n.href === '/inbox' && unread > 0 && <span className="badge" data-unread={unread}><span aria-hidden="true">{badgeText(unread)}</span><span className="sr"> ({unread} unread)</span></span>}<span className="lbl-short" aria-hidden="true">{n.short}</span>
                {on && <m.span layoutId="nav-active" className="nav-pip" aria-hidden="true" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              </Link>
            );
          })}
        </nav>
        <main tabIndex={-1}>
          {path === '/' && <DailyGreeting />}
          {!persistent && <p className="warnbox" role="alert">Browser storage is unavailable: your changes are not being saved. Export a backup from Settings.</p>}
          {saveState === 'error' && <p className="warnbox" role="alert">Could not save: {saveError}. Your data is still on screen; export a backup from Settings.</p>}
          {remind && <p className="warnbox" role="status">It has been {Math.floor(days!)} days since your last backup. <Link href="/settings">Export one now</Link>.</p>}
          {children}
        </main>
      </div>
      <div className="toasts" aria-live="polite">
        <AnimatePresence initial={false}>
          {toasts.map(t => <m.div key={t.id} layout className="toast" initial={{ opacity: 0, y: -12, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 24 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}><span className="toast-ico" aria-hidden="true">{Icon.mana(16)}</span><span>{t.text}</span></m.div>)}
        </AnimatePresence>
      </div>
      {levelUp && <LevelUpDialog levelUp={levelUp} onClose={closeLevelUp} />}
      <TourHost />
      {!data.settings.onboardingComplete && <OnboardingGate />}
      </GuidedTutorialProvider>
      </TourProvider>
      </EffectsProvider>
    </MotionConfig>
    </LazyMotion>
  );
}
