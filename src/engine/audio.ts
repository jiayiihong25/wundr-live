import type { MusicMood, SpellId } from '../../shared/types';

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
};

interface SongPattern {
  tempoMs: number;
  lead: (string | null)[];
  bass: (string | null)[];
}

const SONGS: Record<MusicMood | 'battle', SongPattern> = {
  adventurous: {
    tempoMs: 185,
    lead: ['C5', 'E5', 'G5', 'E5', 'F5', 'D5', 'B4', 'G4', 'C5', 'D5', 'E5', 'G5', 'A5', 'G5', 'E5', null],
    bass: ['C3', null, 'G3', null, 'F3', null, 'G3', null, 'A3', null, 'E3', null, 'F3', null, 'G3', null],
  },
  playful: {
    tempoMs: 165,
    lead: ['E5', 'G5', 'E5', 'C5', 'D5', 'F5', 'D5', 'B4', 'C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5'],
    bass: ['C3', 'G3', 'C3', 'G3', 'G3', 'D3', 'G3', 'D3', 'A3', 'E3', 'F3', 'C3', 'G3', 'G3', 'C3', null],
  },
  cozy: {
    tempoMs: 250,
    lead: ['E4', 'G4', 'C5', null, 'D5', 'C5', 'A4', null, 'G4', 'A4', 'C5', 'D5', 'E5', null, 'C5', null],
    bass: ['C3', null, null, 'G3', 'F3', null, null, 'C3', 'A3', null, 'E3', null, 'F3', null, 'G3', null],
  },
  mysterious: {
    tempoMs: 220,
    lead: ['A4', 'C5', 'E5', null, 'D5', 'C5', 'B4', null, 'A4', 'B4', 'C5', 'E5', 'F5', 'E5', 'B4', null],
    bass: ['A3', null, 'E3', null, 'D3', null, 'E3', null, 'A3', null, 'F3', null, 'D3', null, 'E3', null],
  },
  battle: {
    tempoMs: 145,
    lead: ['E5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'B4', 'C5', 'D5', 'E5', 'G5', 'A5', 'G5', 'F5', 'E5'],
    bass: ['A3', 'A3', 'E3', 'A3', 'G3', 'G3', 'D3', 'G3', 'F3', 'F3', 'C3', 'F3', 'E3', 'G3', 'A3', 'E3'],
  },
};

class ChiptuneEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private muted = false;
  private currentTrack: MusicMood | 'battle' | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (nextMuted) {
      this.stopMusicLoopOnly();
    } else if (this.currentTrack) {
      this.startMusic(this.currentTrack);
    }
  }

  private stopMusicLoopOnly(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  public startMusic(track: MusicMood | 'battle'): void {
    this.currentTrack = track;
    this.stopMusicLoopOnly();
    if (this.muted) return;

    const pattern = SONGS[track];
    this.step = 0;

    const tick = () => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const idx = this.step % pattern.lead.length;
      const leadNote = pattern.lead[idx];
      const bassNote = pattern.bass[idx];
      const now = ctx.currentTime;

      if (leadNote && NOTE_FREQ[leadNote]) {
        this.playTone(ctx, NOTE_FREQ[leadNote], 'square', now, pattern.tempoMs / 1000 * 0.72, 0.032);
      }
      if (bassNote && NOTE_FREQ[bassNote]) {
        this.playTone(ctx, NOTE_FREQ[bassNote], 'triangle', now, pattern.tempoMs / 1000 * 0.85, 0.055);
      }
      this.step += 1;
    };

    this.timer = window.setInterval(tick, pattern.tempoMs);
  }

  public stopMusic(): void {
    this.currentTrack = null;
    this.stopMusicLoopOnly();
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    volume: number,
    endFreq?: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playSfx(kind: 'interact' | 'correct' | 'wrong' | 'heal' | 'coin' | 'victory' | 'levelup' | SpellId): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (kind) {
      case 'interact':
        this.playTone(ctx, 523.25, 'square', now, 0.07, 0.05);
        this.playTone(ctx, 783.99, 'square', now + 0.06, 0.09, 0.05);
        break;
      case 'correct':
        this.playTone(ctx, 523.25, 'triangle', now, 0.09, 0.08);
        this.playTone(ctx, 659.25, 'triangle', now + 0.08, 0.09, 0.08);
        this.playTone(ctx, 783.99, 'triangle', now + 0.16, 0.16, 0.09);
        break;
      case 'wrong':
        this.playTone(ctx, 220, 'sawtooth', now, 0.15, 0.06, 150);
        this.playTone(ctx, 165, 'sawtooth', now + 0.14, 0.2, 0.06, 110);
        break;
      case 'heal':
        this.playTone(ctx, 440, 'sine', now, 0.12, 0.08, 660);
        this.playTone(ctx, 660, 'sine', now + 0.1, 0.18, 0.08, 880);
        break;
      case 'coin':
        this.playTone(ctx, 987.77, 'square', now, 0.06, 0.05);
        this.playTone(ctx, 1318.51, 'square', now + 0.06, 0.14, 0.05);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.playTone(ctx, f, 'square', now + i * 0.1, 0.16, 0.06);
        });
        break;
      case 'levelup':
        [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
          this.playTone(ctx, f, 'triangle', now + i * 0.08, 0.18, 0.09);
        });
        break;
      case 'fireball':
        this.playTone(ctx, 320, 'sawtooth', now, 0.25, 0.07, 90);
        break;
      case 'frostbolt':
        this.playTone(ctx, 880, 'sine', now, 0.22, 0.07, 440);
        break;
      case 'spark':
        this.playTone(ctx, 740, 'square', now, 0.08, 0.06, 1280);
        this.playTone(ctx, 980, 'square', now + 0.07, 0.12, 0.06, 1560);
        break;
      case 'quake':
        this.playTone(ctx, 140, 'triangle', now, 0.28, 0.11, 55);
        break;
    }
  }
}

export const chiptune = new ChiptuneEngine();
