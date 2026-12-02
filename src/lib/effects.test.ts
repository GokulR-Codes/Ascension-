import { describe, it, expect } from 'vitest';
import { resolveEffects, particleBudget, clampDpr, mistDensity, mulberry32, PARTICLE_CAP } from './effects';

const env = (o: Partial<Parameters<typeof resolveEffects>[1]> = {}) => ({ reducedMotion: false, coarsePointer: false, cores: 8, saveData: false, ...o });
describe('effects policy', () => {
  it('reduced motion and data-saver force minimal even over an explicit full', () => {
    expect(resolveEffects('full', env({ reducedMotion: true }))).toBe('minimal');
    expect(resolveEffects('full', env({ saveData: true }))).toBe('minimal');
  });
  it('explicit preference wins over device signals', () => { expect(resolveEffects('balanced', env())).toBe('balanced'); expect(resolveEffects('minimal', env())).toBe('minimal'); });
  it('auto: strong desktop = full, weak desktop = balanced, touch = balanced', () => {
    expect(resolveEffects('auto', env({ cores: 12 }))).toBe('full'); expect(resolveEffects('auto', env({ cores: 4 }))).toBe('balanced'); expect(resolveEffects('auto', env({ coarsePointer: true }))).toBe('balanced');
  });
  it('particle budget is bounded and zero when minimal', () => {
    expect(particleBudget('minimal', 1920, 1080, false)).toBe(0);
    expect(particleBudget('full', 3840, 2160, false)).toBe(PARTICLE_CAP.full);
    expect(particleBudget('full', 360, 640, false)).toBeLessThan(PARTICLE_CAP.full); expect(particleBudget('full', 360, 640, false)).toBeGreaterThanOrEqual(6);
    expect(particleBudget('full', 1280, 720, true)).toBeLessThan(particleBudget('full', 1280, 720, false));
    expect(particleBudget('full', Number.NaN as any, 0, false)).toBeGreaterThanOrEqual(0);
  });
  it('dpr is clamped', () => { expect(clampDpr(3, 'full')).toBe(2); expect(clampDpr(3, 'balanced')).toBe(1.25); expect(clampDpr(0.5, 'full')).toBe(1); expect(clampDpr(NaN, 'full')).toBe(1); });
  it('mist is calmer in focus but never zero', () => { expect(mistDensity('full', true)).toBeLessThan(mistDensity('full', false)); expect(mistDensity('minimal', true)).toBeGreaterThan(0); });
  it('seeded PRNG is deterministic and in [0,1)', () => { const a = mulberry32(7), b = mulberry32(7); for (let i = 0; i < 20; i++) { const x = a(); expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); } });
});
