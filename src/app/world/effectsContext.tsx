'use client';
// Resolves the atmosphere tier once (settings + device signals) and shares it, so the world, hunter stage and tour agree.
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { EffectsEnv, EffectsLevel, resolveEffects } from '@/lib/effects';
import type { EffectsSetting, Settings } from '@/lib/settings';

export interface EffectsCtx { level: EffectsLevel; reduced: boolean; env: EffectsEnv }
const SSR_ENV: EffectsEnv = { reducedMotion: false, coarsePointer: false, cores: 4, saveData: false };
const Ctx = createContext<EffectsCtx>({ level: 'balanced', reduced: false, env: SSR_ENV });
export const useEffectsCtx = () => useContext(Ctx);

function readEnv(motion: Settings['reducedMotion']): EffectsEnv {
  const mm = (q: string) => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  const os = mm('(prefers-reduced-motion: reduce)');
  const reduced = motion === 'on' ? true : motion === 'off' ? false : os;
  const conn = (typeof navigator !== 'undefined' ? (navigator as any).connection : undefined);
  return { reducedMotion: reduced, coarsePointer: mm('(pointer: coarse)'), cores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4, saveData: !!conn?.saveData };
}
export function EffectsProvider({ setting, motion, children }: { setting: EffectsSetting; motion: Settings['reducedMotion']; children: ReactNode }) {
  const [env, setEnv] = useState<EffectsEnv>(SSR_ENV);
  useEffect(() => {
    const update = () => setEnv(readEnv(motion)); update();
    const q = typeof window.matchMedia === 'function' ? [window.matchMedia('(prefers-reduced-motion: reduce)'), window.matchMedia('(pointer: coarse)')] : [];
    q.forEach(x => x.addEventListener?.('change', update)); return () => q.forEach(x => x.removeEventListener?.('change', update));
  }, [motion]);
  return <Ctx.Provider value={{ level: resolveEffects(setting, env), reduced: env.reducedMotion, env }}>{children}</Ctx.Provider>;
}
