import { BITE_VOICE_URL, LICK_VOICE_URL, MUSIC_TRACKS } from './data';
import type { MusicTrackId } from './types';

export interface VoiceSpamState {
  count: number;
  lastTimestampMs: number;
}

export interface EscalatedVoiceParams {
  nextState: VoiceSpamState;
  gain: number;
  playbackRate: number;
}

export const VOICE_SPAM_WINDOW_MS = 1650;
export const VOICE_SPAM_MAX_STACK = 10;

const MUTE_KEY = 'morde_lambe_muted';
const TRACK_KEY = 'morde_lambe_bgm_track';

export function getNextMusicTrack(current: MusicTrackId): MusicTrackId {
  return current === 'morde_lambe' ? 'sombras_eternas' : 'morde_lambe';
}

export function isValidMusicTrack(val: unknown): val is MusicTrackId {
  return val === 'morde_lambe' || val === 'sombras_eternas';
}

/**
 * Pure helper computing escalating gain and subtle playback pitch ramp
 * when the player rapidly spams Morder or Lamber.
 */
export function computeEscalatingVoiceParams(
  prev: VoiceSpamState,
  nowMs: number
): EscalatedVoiceParams {
  const withinStreak = prev.lastTimestampMs > 0 && nowMs - prev.lastTimestampMs <= VOICE_SPAM_WINDOW_MS;
  const count = withinStreak ? Math.min(VOICE_SPAM_MAX_STACK, prev.count + 1) : 1;

  // Starts clearly audible (0.62) and ramps dramatically louder with every rapid press up to 2.95x
  const step = count - 1;
  const gain = Number((0.62 + step * 0.26).toFixed(3));
  // Subtle energetic pitch lift as spam intensifies
  const playbackRate = Number((1.0 + Math.min(step, 8) * 0.022).toFixed(3));

  return {
    nextState: { count, lastTimestampMs: nowMs },
    gain,
    playbackRate,
  };
}

class GameAudioManager {
  private bgmElements: Partial<Record<MusicTrackId, HTMLAudioElement>> = {};
  private currentTrack: MusicTrackId = 'morde_lambe';
  private ctx: AudioContext | null = null;
  private voiceBus: DynamicsCompressorNode | null = null;
  private muted = false;
  private bgmStarted = false;
  private baseVolume = 0.34;
  private trackListeners = new Set<(track: MusicTrackId) => void>();

  // Decoded voice buffers + leading-silence trim offsets
  private biteBuffer: AudioBuffer | null = null;
  private lickBuffer: AudioBuffer | null = null;
  private biteTrimStart = 0;
  private lickTrimStart = 0;
  private voiceLoadingStarted = false;

  // Independent spam states for Morder and Lamber
  private biteSpam: VoiceSpamState = { count: 0, lastTimestampMs: 0 };
  private lickSpam: VoiceSpamState = { count: 0, lastTimestampMs: 0 };

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedMute = window.localStorage.getItem(MUTE_KEY);
        if (savedMute === 'true') this.muted = true;
        const savedTrack = window.localStorage.getItem(TRACK_KEY);
        if (isValidMusicTrack(savedTrack)) {
          this.currentTrack = savedTrack;
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  private ensureBgm(trackId: MusicTrackId = this.currentTrack): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.bgmElements[trackId]) {
      const audio = new Audio(MUSIC_TRACKS[trackId].url);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.muted ? 0 : this.baseVolume;
      this.bgmElements[trackId] = audio;
    }
    return this.bgmElements[trackId] ?? null;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      // Soft limiter/compressor so high-gain stacked spam stays punchy without harsh clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, this.ctx.currentTime);
      comp.knee.setValueAtTime(12, this.ctx.currentTime);
      comp.ratio.setValueAtTime(8, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
      comp.release.setValueAtTime(0.14, this.ctx.currentTime);
      comp.connect(this.ctx.destination);
      this.voiceBus = comp;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.voiceLoadingStarted) {
      this.voiceLoadingStarted = true;
      void this.preloadVoiceClips();
    }
    return this.ctx;
  }

  private findLeadingAudioOffset(buffer: AudioBuffer): number {
    const data = buffer.getChannelData(0);
    const threshold = 0.032;
    for (let i = 0; i < data.length; i++) {
      if (Math.abs(data[i]) >= threshold) {
        return Math.max(0, i / buffer.sampleRate - 0.015);
      }
    }
    return 0;
  }

  private async preloadVoiceClips(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || typeof fetch === 'undefined') return;

    const loadOne = async (url: string): Promise<{ buf: AudioBuffer; trim: number } | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        const trim = this.findLeadingAudioOffset(buf);
        return { buf, trim };
      } catch {
        return null;
      }
    };

    const [bite, lick] = await Promise.all([loadOne(BITE_VOICE_URL), loadOne(LICK_VOICE_URL)]);
    if (bite) {
      this.biteBuffer = bite.buf;
      this.biteTrimStart = bite.trim;
    }
    if (lick) {
      this.lickBuffer = lick.buf;
      this.lickTrimStart = lick.trim;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getCurrentTrack(): MusicTrackId {
    return this.currentTrack;
  }

  public onTrackChange(listener: (track: MusicTrackId) => void): () => void {
    this.trackListeners.add(listener);
    return () => this.trackListeners.delete(listener);
  }

  public setMusicTrack(trackId: MusicTrackId, startImmediately = true): MusicTrackId {
    if (!isValidMusicTrack(trackId)) return this.currentTrack;
    const prev = this.currentTrack;
    if (prev !== trackId) {
      const prevEl = this.bgmElements[prev];
      if (prevEl) {
        prevEl.pause();
        try {
          prevEl.currentTime = 0;
        } catch {
          // Ignore seek errors on unloaded stream
        }
      }
    }
    this.currentTrack = trackId;
    try {
      window.localStorage.setItem(TRACK_KEY, trackId);
    } catch {
      // Ignore storage errors
    }

    for (const fn of this.trackListeners) fn(trackId);

    if (startImmediately && !this.muted) {
      this.startMusic();
    }
    return this.currentTrack;
  }

  public cycleMusicTrack(): MusicTrackId {
    return this.setMusicTrack(getNextMusicTrack(this.currentTrack), true);
  }

  public startMusic(): void {
    this.ensureCtx();
    const bgm = this.ensureBgm(this.currentTrack);
    if (!bgm) return;
    // Pause any other track that might still be playing
    for (const [id, el] of Object.entries(this.bgmElements)) {
      if (id !== this.currentTrack && el && !el.paused) {
        el.pause();
      }
    }
    bgm.volume = this.muted ? 0 : this.baseVolume;
    if (!this.muted && bgm.paused) {
      bgm
        .play()
        .then(() => {
          this.bgmStarted = true;
        })
        .catch(() => {
          // Autoplay blocked until next user gesture
        });
    }
  }

  public setPausedDucking(paused: boolean): void {
    const bgm = this.bgmElements[this.currentTrack];
    if (!bgm) return;
    if (paused) {
      bgm.pause();
    } else if (!this.muted && this.bgmStarted) {
      bgm.volume = this.baseVolume;
      void bgm.play().catch(() => {});
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(MUTE_KEY, String(this.muted));
    } catch {
      // Ignore storage errors
    }
    const bgm = this.ensureBgm(this.currentTrack);
    if (bgm) {
      if (this.muted) {
        bgm.volume = 0;
        bgm.pause();
      } else {
        bgm.volume = this.baseVolume;
        void bgm
          .play()
          .then(() => {
            this.bgmStarted = true;
          })
          .catch(() => {});
      }
    }
    return this.muted;
  }

  /**
   * Plays the uploaded "Morde!" voice clip with overlapping instances and escalating
   * volume on rapid consecutive presses. Returns current spam streak count.
   */
  public playBiteVoice(): number {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const escalated = computeEscalatingVoiceParams(this.biteSpam, nowMs);
    this.biteSpam = escalated.nextState;

    if (this.muted) return escalated.nextState.count;
    this.playVoiceBuffer(
      this.biteBuffer,
      this.biteTrimStart,
      BITE_VOICE_URL,
      escalated.gain,
      escalated.playbackRate,
      0.85
    );
    return escalated.nextState.count;
  }

  /**
   * Plays the uploaded "Lambe!" sound clip with overlapping instances and escalating
   * volume on rapid consecutive presses. Returns current spam streak count.
   */
  public playLickVoice(): number {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const escalated = computeEscalatingVoiceParams(this.lickSpam, nowMs);
    this.lickSpam = escalated.nextState;

    if (this.muted) return escalated.nextState.count;
    this.playVoiceBuffer(
      this.lickBuffer,
      this.lickTrimStart,
      LICK_VOICE_URL,
      escalated.gain,
      escalated.playbackRate,
      1.1
    );
    return escalated.nextState.count;
  }

  private playVoiceBuffer(
    buffer: AudioBuffer | null,
    trimStart: number,
    fallbackUrl: string,
    gainLevel: number,
    playbackRate: number,
    maxDurationSec: number
  ): void {
    const ctx = this.ensureCtx();
    if (ctx && buffer && this.voiceBus) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);

      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(gainLevel, ctx.currentTime);

      src.connect(gainNode);
      gainNode.connect(this.voiceBus);

      const remaining = Math.max(0.15, buffer.duration - trimStart);
      const dur = Math.min(remaining, maxDurationSec);
      src.start(ctx.currentTime, trimStart, dur);
      return;
    }

    if (typeof Audio !== 'undefined') {
      const el = new Audio(fallbackUrl);
      el.volume = Math.min(1, gainLevel * 0.55);
      el.playbackRate = playbackRate;
      void el.play().catch(() => {});
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const jitter = 0.94 + Math.random() * 0.12;
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd * jitter), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playBite(success: boolean): void {
    if (success) {
      this.playTone(260, 75, 0.1, 'sawtooth', 0.1);
    }
  }

  public playSilverRecoil(): void {
    this.playTone(980, 320, 0.22, 'square', 0.13);
    this.playTone(1420, 880, 0.18, 'sine', 0.1, 0.015);
  }

  public playLickSeal(executed: boolean): void {
    this.playTone(340, 680, 0.13, 'sine', 0.1);
    this.playTone(520, 880, 0.15, 'triangle', 0.09, 0.04);
    if (executed) {
      this.playTone(740, 1180, 0.22, 'sine', 0.13, 0.08);
    }
  }

  public playLickWhiff(): void {
    this.playTone(230, 160, 0.08, 'sine', 0.04);
  }

  public playDash(): void {
    this.playTone(420, 130, 0.12, 'triangle', 0.09);
  }

  public playDart(): void {
    this.playTone(680, 290, 0.09, 'sawtooth', 0.08);
  }

  public playHurt(): void {
    this.playTone(165, 58, 0.19, 'sawtooth', 0.16);
  }

  public playDoorUnlock(): void {
    this.playTone(330, 440, 0.14, 'triangle', 0.1);
    this.playTone(440, 660, 0.2, 'triangle', 0.1, 0.09);
  }

  public playRelicPickup(): void {
    this.playTone(440, 554, 0.14, 'sine', 0.12);
    this.playTone(554, 659, 0.16, 'sine', 0.12, 0.09);
    this.playTone(659, 880, 0.24, 'triangle', 0.14, 0.18);
  }

  public playEcstasy(): void {
    this.playTone(220, 440, 0.24, 'sawtooth', 0.1);
    this.playTone(440, 880, 0.32, 'triangle', 0.11, 0.08);
  }

  public playVictory(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.28, 'triangle', 0.12, idx * 0.11);
    });
  }

  public playDefeat(): void {
    const notes = [330, 293.66, 246.94, 174.61];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.3, 'sawtooth', 0.1, idx * 0.13);
    });
  }

  public vibrate(pattern: number | number[], enabled = true): void {
    if (!enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibrate restrictions
      }
    }
  }
}

export const gameAudio = new GameAudioManager();
