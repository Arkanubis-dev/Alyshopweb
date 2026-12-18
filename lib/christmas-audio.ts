export interface CarolNote {
  midi: number; // 0 = rest
  beats: number;
  chord?: number[]; // MIDI notes for gentle background chord
}

export interface ChristmasTrack {
  id: string;
  title: string;
  bpm: number;
  notes: CarolNote[];
}

// MIDI helpers: C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, B4=71, C5=72, D5=74, E5=76, F5=77, G5=79
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const CHRISTMAS_TRACKS: ChristmasTrack[] = [
  {
    id: "noche-de-paz",
    title: "Noche de Paz (Ambient)",
    bpm: 70,
    notes: [
      { midi: 67, beats: 1.5, chord: [48, 55, 64] }, // G4
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1 },
      { midi: 64, beats: 3, chord: [48, 55, 60] }, // E4
      { midi: 67, beats: 1.5, chord: [48, 55, 64] },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1 },
      { midi: 64, beats: 3, chord: [48, 55, 60] },
      { midi: 74, beats: 2, chord: [43, 55, 59] }, // D5 (G7)
      { midi: 74, beats: 1 },
      { midi: 71, beats: 3 }, // B4
      { midi: 72, beats: 2, chord: [48, 55, 64] }, // C5
      { midi: 72, beats: 1 },
      { midi: 67, beats: 3 }, // G4
      { midi: 69, beats: 2, chord: [45, 53, 60] }, // A4 (F)
      { midi: 69, beats: 1 },
      { midi: 72, beats: 1.5 },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 1 },
      { midi: 67, beats: 1.5, chord: [48, 55, 64] },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1 },
      { midi: 64, beats: 3 },
      { midi: 74, beats: 2, chord: [43, 55, 59] },
      { midi: 74, beats: 1 },
      { midi: 77, beats: 1.5 }, // F5
      { midi: 74, beats: 0.5 },
      { midi: 71, beats: 1 },
      { midi: 72, beats: 3, chord: [48, 55, 64] }, // C5
      { midi: 76, beats: 3 }, // E5
      { midi: 72, beats: 1.5, chord: [48, 55, 60] },
      { midi: 67, beats: 0.5 },
      { midi: 64, beats: 1 },
      { midi: 67, beats: 1.5, chord: [43, 55, 59] },
      { midi: 65, beats: 0.5 },
      { midi: 62, beats: 1 },
      { midi: 60, beats: 4, chord: [48, 55, 60] },
    ],
  },
  {
    id: "jingle-bells-lofi",
    title: "Dulce Navidad (Caja Musical)",
    bpm: 92,
    notes: [
      { midi: 64, beats: 1, chord: [48, 55, 60] }, // E4
      { midi: 64, beats: 1 },
      { midi: 64, beats: 2 },
      { midi: 64, beats: 1, chord: [48, 55, 60] },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 2 },
      { midi: 64, beats: 1, chord: [48, 55, 64] },
      { midi: 67, beats: 1 }, // G4
      { midi: 60, beats: 1.5 }, // C4
      { midi: 62, beats: 0.5 }, // D4
      { midi: 64, beats: 4, chord: [48, 55, 60] }, // E4
      { midi: 65, beats: 1, chord: [41, 53, 57] }, // F4
      { midi: 65, beats: 1 },
      { midi: 65, beats: 1.5 },
      { midi: 65, beats: 0.5 },
      { midi: 65, beats: 1, chord: [48, 55, 60] },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 64, beats: 1, chord: [43, 55, 59] },
      { midi: 62, beats: 1 },
      { midi: 62, beats: 1 },
      { midi: 64, beats: 1 },
      { midi: 62, beats: 2 },
      { midi: 67, beats: 2, chord: [43, 55, 59] },
      { midi: 0, beats: 1 },
    ],
  },
  {
    id: "we-wish-ambient",
    title: "Feliz Navidad (Boutique)",
    bpm: 88,
    notes: [
      { midi: 62, beats: 1, chord: [43, 55, 59] }, // D4
      { midi: 67, beats: 1 }, // G4
      { midi: 67, beats: 0.5 },
      { midi: 69, beats: 0.5 }, // A4
      { midi: 67, beats: 0.5 },
      { midi: 66, beats: 0.5 }, // F#4
      { midi: 64, beats: 1, chord: [48, 55, 60] }, // E4
      { midi: 64, beats: 1 },
      { midi: 64, beats: 1 },
      { midi: 69, beats: 1, chord: [45, 57, 60] }, // A4
      { midi: 69, beats: 0.5 },
      { midi: 71, beats: 0.5 }, // B4
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 66, beats: 1, chord: [50, 57, 62] }, // F#4
      { midi: 62, beats: 1 },
      { midi: 62, beats: 1 },
      { midi: 71, beats: 1, chord: [47, 55, 59] }, // B4
      { midi: 71, beats: 0.5 },
      { midi: 72, beats: 0.5 }, // C5
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1, chord: [48, 55, 60] }, // G4
      { midi: 64, beats: 1 },
      { midi: 62, beats: 0.5 },
      { midi: 62, beats: 0.5 },
      { midi: 64, beats: 1, chord: [50, 57, 62] },
      { midi: 69, beats: 1 },
      { midi: 66, beats: 1 },
      { midi: 67, beats: 3, chord: [43, 55, 59] }, // G4
    ],
  },
];

export class ChristmasAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private timerId: number | null = null;
  private isPlaying = false;
  private trackIndex = 0;
  private noteIndex = 0;
  private volume = 0.22;
  private onTrackChange?: (track: ChristmasTrack) => void;

  constructor(onTrackChange?: (track: ChristmasTrack) => void) {
    this.onTrackChange = onTrackChange;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      // Soft ambient filter + gentle echo for celesta warmth
      const masterFilter = this.ctx.createBiquadFilter();
      masterFilter.type = "lowpass";
      masterFilter.frequency.value = 2100;
      masterFilter.Q.value = 0.7;

      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.26;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.32;

      masterFilter.connect(this.masterGain);
      masterFilter.connect(this.delayNode);
      this.delayNode.connect(delayFeedback);
      delayFeedback.connect(this.delayNode);
      this.delayNode.connect(delayWet);
      delayWet.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.filterNode = masterFilter;
    }

    return this.ctx;
  }

  private filterNode: BiquadFilterNode | null = null;

  public getCurrentTrack(): ChristmasTrack {
    return CHRISTMAS_TRACKS[this.trackIndex] || CHRISTMAS_TRACKS[0];
  }

  public getPlaying(): boolean {
    return this.isPlaying;
  }

  public async start(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    if (ctx.state !== "running") return false;
    if (this.isPlaying) return true;

    this.isPlaying = true;
    this.masterGain.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.15);
    this.onTrackChange?.(this.getCurrentTrack());
    this.scheduleNext();
    return true;
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.timerId !== null && typeof window !== "undefined") {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public nextTrack(): void {
    this.trackIndex = (this.trackIndex + 1) % CHRISTMAS_TRACKS.length;
    this.noteIndex = 0;
    this.onTrackChange?.(this.getCurrentTrack());
    if (this.isPlaying && typeof window !== "undefined") {
      if (this.timerId !== null) window.clearTimeout(this.timerId);
      this.scheduleNext();
    }
  }

  private playBellNote(midi: number, durationSec: number): void {
    if (!this.ctx || !this.filterNode || midi <= 0) return;
    const now = this.ctx.currentTime;
    const freq = midiToFreq(midi);

    // Warm celesta / Rhodes electric piano layering
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.14, now);
    osc2Gain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.4, durationSec));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.5, durationSec * 1.35));

    osc1.connect(gain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(gain);
    gain.connect(this.filterNode);

    const stopTime = now + Math.max(0.6, durationSec * 1.45);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
  }

  private playWarmChord(chordMidis: number[], durationSec: number): void {
    if (!this.ctx || !this.filterNode) return;
    const now = this.ctx.currentTime;
    for (const midi of chordMidis) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(midiToFreq(midi), now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0008, now + durationSec * 2.2);

      osc.connect(g);
      g.connect(this.filterNode);
      osc.start(now);
      osc.stop(now + durationSec * 2.3);
    }
  }

  private scheduleNext(): void {
    if (!this.isPlaying || typeof window === "undefined") return;
    const track = this.getCurrentTrack();
    const note = track.notes[this.noteIndex];
    const beatSec = 60 / track.bpm;
    const durSec = note.beats * beatSec;

    if (note.midi > 0) {
      this.playBellNote(note.midi, durSec);
    }
    if (note.chord && note.chord.length > 0) {
      this.playWarmChord(note.chord, durSec);
    }

    this.noteIndex += 1;
    if (this.noteIndex >= track.notes.length) {
      this.noteIndex = 0;
      this.trackIndex = (this.trackIndex + 1) % CHRISTMAS_TRACKS.length;
      this.onTrackChange?.(this.getCurrentTrack());
    }

    this.timerId = window.setTimeout(() => {
      this.scheduleNext();
    }, Math.round(durSec * 1000));
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
