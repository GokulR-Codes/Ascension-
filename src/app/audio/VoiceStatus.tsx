'use client';
// Voice-over is mandatory, so the app never leaves a voiced line silently pending or silently failed:
//  - 'waiting'  -> a prominent "tap to hear" prompt (browsers forbid audio before a gesture; ANY tap also plays it)
//  - engine 'none' after a line -> a visible notice with a Retry button (this should be rare now that a bundled fallback voice exists)
import { useEffect } from 'react';
import { prewarmFallbackIfNeeded } from '@/lib/voiceFallback';
import { appSpeaker } from '@/lib/speech';
import { useVoiceStatus } from './useVoice';

export default function VoiceStatus() {
  const { state, engine, retry } = useVoiceStatus();
  useEffect(() => { prewarmFallbackIfNeeded(); }, []);
  if (state === 'waiting') {
    return (
      <div className="voice-prompt" role="status" data-testid="voice-prompt">
        <button type="button" data-sfx="none" onClick={() => { /* the tap itself is the gesture; the queued line starts from the speaker's own listener */ }}>
          <span aria-hidden="true">🔊</span> Tap to hear the voice
        </button>
      </div>
    );
  }
  if (state === 'idle' && engine === 'none') {
    return (
      <div className="voice-prompt voice-fail" role="alert" data-testid="voice-fail">
        <span>The voice could not play on this device.</span>
        <button type="button" data-sfx="none" onClick={() => { appSpeaker().reset(); retry(); }}>Retry voice</button>
      </div>
    );
  }
  return null;
}
