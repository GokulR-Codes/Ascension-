'use client';
// Voice access for any component: `say(text)` honours master/voice/mute settings and returns a handle whose `estMs` paces the caption.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { channelVolume } from '@/lib/audio';
import { VoiceInfo, VoiceState, VoiceEngine, appSpeaker, SpeakHandle } from '@/lib/speech';
import { useApp } from '../AppProvider';

export function useVoice() {
  const { data } = useApp(); const ref = useRef(data.settings); ref.current = data.settings;
  const say = useCallback((text: string): SpeakHandle => {
    const s = ref.current; return appSpeaker().speak(text, { voiceName: s.audio.voiceName, rate: s.audio.voiceRate, volume: channelVolume(s, 'voice'), lang: typeof navigator !== 'undefined' ? navigator.language : 'en-US' });
  }, []);
  const stop = useCallback(() => appSpeaker().cancel(), []);
  useEffect(() => () => appSpeaker().cancel(), []);
  return { say, stop };
}
/** Live voice status for the UI: 'waiting' = a line is queued for the first tap; engine 'none' after a line = it could not be voiced (a defect to surface, with retry). */
export function useVoiceStatus(): { state: VoiceState; engine: VoiceEngine | null; retry: () => void } {
  const sp = appSpeaker();
  const snap = useSyncExternalStore(sp.subscribe, () => `${sp.state()}|${sp.engine() ?? ''}`, () => 'idle|');
  const [state, engine] = snap.split('|');
  return { state: state as VoiceState, engine: (engine || null) as VoiceEngine | null, retry: () => { sp.retry(); } };
}
/** Installed voices (they load asynchronously in most browsers). Empty array = the browser has no voices, so the bundled fallback voice speaks. */
export function useVoices(): VoiceInfo[] {
  const [v, setV] = useState<VoiceInfo[]>([]);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return; const s = window.speechSynthesis;
    const read = () => { try { setV(s.getVoices().map(x => ({ name: x.name, lang: x.lang, localService: x.localService, default: x.default }))); } catch { setV([]); } };
    read(); s.addEventListener?.('voiceschanged', read); return () => s.removeEventListener?.('voiceschanged', read);
  }, []);
  return v;
}
