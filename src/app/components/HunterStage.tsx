'use client';
// The hunter: an original layered-SVG shadow-hunter silhouette (not a copy of any existing character). Presentation only.
// The state (idle / focus / xp / quest / achievement / level / rank) is DERIVED from real saved state through src/lib/hunter.ts;
// nothing here awards XP or changes data. CSS does all the animation (transform/opacity only), so reduced motion = static pose.
import { useId } from 'react';
import { hunterEvolution, hunterState, sourceLabel } from '@/lib/hunter';
import { useApp } from '../AppProvider';
import { useEffectsCtx } from '../world/effectsContext';
import { levelInfo, rankFor, totalXP } from '@/lib/engine';
import { rankColorForLevel } from '@/lib/visuals';

const STATE_TEXT: Record<string, string> = { idle: 'Standing watch', focus: 'Focused: mana is gathering', xp: 'Experience gained', quest: 'Mission cleared', achievement: 'Achievement unlocked', level: 'Level up', rank: 'New rank reached' };
export default function HunterStage({ mode = 'full' }: { mode?: 'full' | 'minimal' }) {
  const { data, pulse } = useApp(); const { level: fx } = useEffectsCtx(); const uid = useId().replace(/:/g, '');
  const level = levelInfo(totalXP(data.state.xpLog)).level; const evolution = hunterEvolution(level); const rank = rankFor(level);
  const state = hunterState(data.timer.active, pulse);
  return (
    <figure className="stage" data-state={state} data-mode={mode} data-fx={fx} data-level={level} data-evolution-stage={evolution.stage} data-evolution-cycle={evolution.cycle} data-evolution-pattern={evolution.stage} aria-label="Your hunter" style={{ ['--rk' as string]: rankColorForLevel(level) }}>
      <svg className="hunter" viewBox="0 0 300 420" role="img" aria-label={`Shadow hunter. ${evolution.title}, Rank ${rank.id}: ${rank.name}. Evolution ${evolution.stage} of 10, cycle ${evolution.cycle}. ${STATE_TEXT[state]}.`} focusable="false">
        <defs>
          <radialGradient id={`aura${uid}`} cx="50%" cy="46%" r="52%"><stop offset="0%" stopColor="var(--rk)" stopOpacity=".55" /><stop offset="55%" stopColor="var(--rk)" stopOpacity=".12" /><stop offset="100%" stopColor="var(--rk)" stopOpacity="0" /></radialGradient>
          <linearGradient id={`cloak${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1a2040" /><stop offset="55%" stopColor="#0b0f22" /><stop offset="100%" stopColor="#04060f" /></linearGradient>
          <linearGradient id={`blade${uid}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#8892b0" /><stop offset="60%" stopColor="#dbe6ff" /><stop offset="100%" stopColor="#ffffff" /></linearGradient>
          <radialGradient id={`ground${uid}`} cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="var(--rk)" stopOpacity=".16" /><stop offset="100%" stopColor="var(--rk)" stopOpacity="0" /></radialGradient>
        </defs>
        {/* 1 aura + 2 runic ring */}
        <ellipse className="h-aura" cx="150" cy="190" rx="150" ry="190" fill={`url(#aura${uid})`} />
        <g className="h-ring" fill="none" stroke="var(--rk)" strokeWidth="1.2"><circle cx="150" cy="196" r="128" opacity=".5" strokeDasharray="2 7" /><circle cx="150" cy="196" r="112" opacity=".35" /><path d="M150 84 164 196 150 308 136 196Z" opacity=".25" /><path d="M38 196 150 182 262 196 150 210Z" opacity=".25" /></g>
        {/* 3 ground mist */}
        <ellipse cx="150" cy="398" rx="130" ry="16" fill={`url(#ground${uid})`} />
        <ellipse className="h-mist" cx="150" cy="404" rx="96" ry="6" fill="var(--rk)" opacity=".08" />
        {/* 4 trailing wisps (shadow tendrils) */}
        <g className="h-wisps" fill="none" stroke="var(--rk)" strokeLinecap="round">
          <path className="w1" d="M84 214C58 236 52 270 66 302" strokeWidth="2.2" opacity=".5" /><path className="w2" d="M70 262C48 290 46 330 62 360" strokeWidth="1.6" opacity=".4" />
          <path className="w3" d="M216 214C242 238 250 272 236 306" strokeWidth="2.2" opacity=".5" /><path className="w4" d="M230 262C254 292 256 330 240 362" strokeWidth="1.6" opacity=".4" />
        </g>
        {/* 5 body: back cape, cloak, torso fold, arms */}
        <g className="h-cape"><path d="M124 140C92 166 52 250 34 384L58 398 74 372 96 396 120 370 120 140Z" fill="#070a18" stroke="var(--rk)" strokeOpacity=".28" strokeWidth="1" /><path d="M176 140C208 166 248 250 266 384L242 398 226 372 204 396 180 370 180 140Z" fill="#070a18" stroke="var(--rk)" strokeOpacity=".28" strokeWidth="1" /></g>
        <g className="h-body">
          <path d="M136 128C110 134 92 150 84 190L70 300 58 384 70 392 84 380 98 396 114 384 130 400 150 388 170 400 186 384 202 396 216 380 230 392 242 384 230 300 216 190C208 150 190 134 164 130Z" fill={`url(#cloak${uid})`} stroke="var(--rk)" strokeOpacity=".5" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M150 140C147 220 151 300 150 388" fill="none" stroke="var(--rk)" strokeOpacity=".22" strokeWidth="1" />
          <path d="M104 200C112 260 108 330 98 380M196 200C188 260 192 330 202 380" fill="none" stroke="#000" strokeOpacity=".45" strokeWidth="2" />
          <path d="M86 192C72 226 74 262 86 286" fill="none" stroke="#04060f" strokeWidth="11" strokeLinecap="round" /><path d="M86 192C72 226 74 262 86 286" fill="none" stroke="var(--rk)" strokeOpacity=".35" strokeWidth="1" strokeLinecap="round" />
          <path d="M214 190C230 222 234 252 226 280" fill="none" stroke="#04060f" strokeWidth="11" strokeLinecap="round" /><path d="M214 190C230 222 234 252 226 280" fill="none" stroke="var(--rk)" strokeOpacity=".35" strokeWidth="1" strokeLinecap="round" />
          <circle cx="225" cy="284" r="8" fill="#04060f" stroke="var(--rk)" strokeOpacity=".45" />
          {/* blade */}
          <g className="h-blade"><path d="M222 284 254 178 252 196 232 289Z" fill={`url(#blade${uid})`} /><path d="M222 284 254 178" stroke="var(--mana)" strokeWidth="1.4" opacity=".95" /><rect x="216" y="280" width="20" height="4" rx="2" transform="rotate(-16 226 282)" fill="#8892b0" /></g>
          {/* hood + face void + eyes */}
          <path d="M150 42C134 56 118 72 119 100 120 114 127 124 136 130L164 130C173 124 180 114 181 100 182 72 166 56 150 42Z" fill="#0a0e1f" stroke="var(--rk)" strokeOpacity=".6" strokeWidth="1.2" strokeLinejoin="round" />
          <ellipse cx="150" cy="102" rx="17" ry="21" fill="#02030a" />
          <g className="h-eyes" fill="var(--rk)"><path d="M137 100 147 102 146 105Z" /><path d="M163 100 153 102 154 105Z" /></g>
        </g>
        {/* 10 persistent visual layers unlocked through level 10; this artwork remains the base. */}
        <g className="h-evolution" aria-hidden="true">
          {evolution.layers >= 1 && <circle className="h-evo-layer h-evo-1" cx="150" cy="266" r="5" />}
          {evolution.layers >= 2 && <path className="h-evo-layer h-evo-2" d="M112 158 91 173 103 185 120 176M188 158 209 173 197 185 180 176" />}
          {evolution.layers >= 3 && <path className="h-evo-layer h-evo-3" d="M74 248l8 5-8 5 8 5M226 246l-8 5 8 5-8 5" />}
          {evolution.layers >= 4 && <path className="h-evo-layer h-evo-4" d="M128 194l22 15 22-15M130 216l20 13 20-13" />}
          {evolution.layers >= 5 && <path className="h-evo-layer h-evo-5" d="M225 281 253 196" />}
          {evolution.layers >= 6 && <path className="h-evo-layer h-evo-6" d="m150 61 5 7-5 7-5-7z" />}
          {evolution.layers >= 7 && <path className="h-evo-layer h-evo-7" d="M78 218C50 246 54 276 44 296M222 218C250 246 246 276 256 296" />}
          {evolution.layers >= 8 && <path className="h-evo-layer h-evo-8" d="m126 45 8-11 8 9 8-16 8 16 8-9 8 11" />}
          {evolution.layers >= 9 && <ellipse className="h-evo-layer h-evo-9" cx="150" cy="196" rx="136" ry="146" />}
          {evolution.layers >= 10 && <path className="h-evo-layer h-evo-10" d="M90 352Q150 390 210 352M100 365Q150 398 200 365" />}
        </g>
        {/* The ten-notch aura repeats above level 10; earlier evolution layers remain visible. */}
        <g className="h-cycle-pattern" aria-hidden="true" data-pattern-stage={evolution.stage}>
          {Array.from({ length: Math.min(3, evolution.cycle) }, (_, i) => <ellipse key={`ring-${i}`} className="h-cycle-ring" cx="150" cy="196" rx={132 + i * 5} ry={138 + i * 5} />)}
          {Array.from({ length: evolution.stage }, (_, i) => <path key={`mark-${i}`} className="h-cycle-mark" transform={`rotate(${i * (360 / evolution.stage) + (evolution.cycle - 1) * 12} 150 196)`} d="M150 50v8" />)}
        </g>
        {/* 11 saved event layer (re-keyed by pulse.seq so every saved event plays once) */}
        <g className="h-fx" key={pulse?.seq ?? 0} fill="none" stroke="var(--rk)">
          <circle className="fx-ring" cx="150" cy="196" r="60" strokeWidth="2.5" /><circle className="fx-ring r2" cx="150" cy="196" r="60" strokeWidth="1.5" />
          <path className="fx-sigil" d="M150 150 196 196 150 242 104 196Z M150 164 182 196 150 228 118 196Z" strokeWidth="1.6" />
          <path className="fx-beam" d="M150 -20V420" strokeWidth="26" strokeOpacity=".5" />
          <path className="fx-crown" d="M112 40 126 18 138 34 150 8 162 34 174 18 188 40" strokeWidth="2.4" strokeLinejoin="round" />
        </g>
      </svg>
      <figcaption className="stage-cap"><span className="readout" role="status" aria-live="polite">{pulse && pulse.amount > 0 ? `+${pulse.amount} XP · ${sourceLabel(pulse.source)}` : pulse ? sourceLabel(pulse.source) : STATE_TEXT[state]}</span><span className="stage-title">{evolution.title} · {rank.id}-Rank {rank.name}</span><span className="stage-evolution">Evolution {evolution.layers}/10 · Cycle {evolution.cycle} · Pattern {evolution.stage}/10</span></figcaption>
    </figure>
  );
}
