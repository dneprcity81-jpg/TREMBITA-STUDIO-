import { TrackItem } from '../types/studio';

export const STEM_COLOR_MAP: Record<string, string> = {
  lead_vocals: '#a855f7',     // Purple
  backing_vocals: '#c084fc',  // Lavender
  drums: '#f59e0b',           // Amber
  bass: '#06b6d4',            // Cyan
  guitar_electric: '#10b981', // Emerald
  guitar_acoustic: '#34d399', // Mint
  piano: '#38bdf8',           // Sky Blue
  synth_fx: '#f43f5e',        // Rose
  vocals: '#a855f7',
  guitar: '#10b981',
  other: '#f43f5e',
};

// Generate realistic instrument-specific waveform peaks that correspond to real hits, phrases, and rests
export function generateWaveformPeaks(
  count: number = 320,
  seed: number = 1,
  stemType: string = 'other'
): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < count; i++) {
    const progress = i / Math.max(1, count - 1);
    const barBeat = (progress * 16) % 1;
    const phrasePhase = Math.sin(progress * Math.PI * (3.5 + (seed % 2.5)));
    let val = 0.04;

    if (stemType === 'drums') {
      // Sharp transient spikes on kick/snare beats, thin gaps between hits
      const beatSlot = (i % 10);
      if (beatSlot === 0 || beatSlot === 5) {
        val = 0.72 + Math.abs(Math.sin(i * 1.9 + seed)) * 0.24;
      } else if (beatSlot === 2 || beatSlot === 7) {
        val = 0.42 + Math.abs(Math.sin(i * 3.1 + seed)) * 0.28;
      } else {
        val = 0.05 + Math.abs(Math.sin(i * 4.7 + seed)) * 0.14;
      }
    } else if (stemType === 'bass') {
      // Sustained low pulses with brief rest breaths
      const bassGate = barBeat < 0.78 ? 1 : 0.18;
      val = (0.35 + Math.abs(Math.sin(progress * Math.PI * 14 + seed)) * 0.5) * bassGate;
    } else if (stemType === 'lead_vocals' || stemType === 'vocals') {
      // Vocal phrase bursts separated by quiet instrumental pauses
      const inPhrase = phrasePhase > -0.25;
      if (inPhrase) {
        const syllable = Math.abs(Math.sin(i * 0.68 + seed * 2.1));
        const vibrato = Math.abs(Math.cos(i * 1.45 + seed));
        val = 0.16 + syllable * 0.56 + vibrato * 0.2;
      } else {
        val = 0.03;
      }
    } else if (stemType === 'backing_vocals') {
      // Harmony swells on chorus/hook regions
      const swell = phrasePhase > 0.15 ? 1 : 0.08;
      val = swell * (0.28 + Math.abs(Math.sin(i * 0.52 + seed)) * 0.52);
    } else if (stemType.includes('guitar')) {
      // Strum attacks with natural exponential tail
      const strumDecay = Math.exp(-((i % 12) / 3.8));
      val = 0.08 + strumDecay * (0.48 + Math.abs(Math.sin(i * 0.8 + seed)) * 0.35);
    } else if (stemType === 'piano') {
      // Chord hits decaying cleanly over measures
      const chordDecay = Math.exp(-((i % 16) / 6.5));
      val = 0.1 + chordDecay * (0.42 + Math.abs(Math.cos(i * 0.55 + seed)) * 0.36);
    } else {
      // Synth/FX slow sweeping envelopes
      const padEnv = 0.5 + 0.5 * Math.sin(progress * Math.PI * 5 + seed);
      val = 0.06 + padEnv * (0.32 + Math.abs(Math.sin(i * 0.37 + seed)) * 0.38);
    }

    peaks.push(Math.max(0.025, Math.min(0.96, Number(val.toFixed(3)))));
  }
  return peaks;
}

export function createSamplePeaks(category: string, count: number = 64): number[] {
  const mapCat =
    category === 'drums'
      ? 'drums'
      : category === 'bass'
      ? 'bass'
      : category === 'guitar'
      ? 'guitar_electric'
      : category === 'vocal'
      ? 'lead_vocals'
      : category === 'keys'
      ? 'piano'
      : 'synth_fx';
  return generateWaveformPeaks(count, category.length * 1.7 + 2.3, mapCat);
}

export function buildChordsForDuration(totalDuration: number) {
  const safeDur = Math.max(8, Math.min(600, totalDuration || 32));
  const pattern = [
    { chord: 'C', root: 'C', quality: 'maj' as const },
    { chord: 'G', root: 'G', quality: 'maj' as const },
    { chord: 'Am', root: 'A', quality: 'min' as const },
    { chord: 'F', root: 'F', quality: 'maj' as const },
  ];
  // Scale block length gracefully for very long tracks (4s up to 64s, 8s above 64s) so strip stays clean
  const blockLen = safeDur > 120 ? 8 : 4;
  const chords = [];
  for (let t = 0, idx = 0; t < safeDur; t += blockLen, idx++) {
    const item = pattern[idx % pattern.length];
    chords.push({
      time: t,
      duration: Math.min(blockLen, Math.max(1, safeDur - t)),
      chord: item.chord,
      root: item.root,
      quality: item.quality,
    });
  }
  return chords;
}

export const INITIAL_DEMO_TRACKS: TrackItem[] = [
  {
    id: 'track-funk',
    title: 'Uptown Groove',
    artist: 'The Funk Collective',
    genre: 'Funk / Soul',
    bpm: 108,
    originalBpm: 108,
    key: 'Em',
    timeSignature: '4/4',
    duration: 32,
    coverGradient: 'from-amber-500/20 via-orange-600/20 to-neutral-900',
    sourceType: 'demo',
    status: 'ready',
    chords: [
      { time: 0, duration: 4, chord: 'Em7', root: 'E', quality: 'min7' },
      { time: 4, duration: 4, chord: 'Am7', root: 'A', quality: 'min7' },
      { time: 8, duration: 4, chord: 'Bm7', root: 'B', quality: 'min7' },
      { time: 12, duration: 4, chord: 'Cmaj7', root: 'C', quality: 'maj7' },
      { time: 16, duration: 4, chord: 'Em7', root: 'E', quality: 'min7' },
      { time: 20, duration: 4, chord: 'A7', root: 'A', quality: '7' },
      { time: 24, duration: 4, chord: 'C/D', root: 'C', quality: 'maj' },
      { time: 28, duration: 4, chord: 'B7(#9)', root: 'B', quality: '7' },
    ],
    stems: [
      {
        id: 'funk-lead-voc',
        name: 'Lead Vocals',
        type: 'lead_vocals',
        color: '#a855f7',
        volume: 1.0,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 0,
        eqMid: 1.5,
        eqHigh: 2.0,
        compression: 0.35,
        reverbSend: 0.25,
        delaySend: 0.15,
        drive: 0.1,
        waveformPeaks: generateWaveformPeaks(320, 1.2, 'lead_vocals'),
      },
      {
        id: 'funk-back-voc',
        name: 'Backing Vocals',
        type: 'backing_vocals',
        color: '#c084fc',
        volume: 0.85,
        pan: 0.35,
        muted: false,
        soloed: false,
        eqLow: -1.0,
        eqMid: 0.5,
        eqHigh: 3.0,
        compression: 0.4,
        reverbSend: 0.45,
        delaySend: 0.2,
        drive: 0.05,
        waveformPeaks: generateWaveformPeaks(320, 1.6, 'backing_vocals'),
      },
      {
        id: 'funk-drums',
        name: 'Drums & Beat',
        type: 'drums',
        color: '#f59e0b',
        volume: 1.05,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 2.0,
        eqMid: -1.0,
        eqHigh: 1.5,
        compression: 0.5,
        reverbSend: 0.1,
        delaySend: 0.0,
        drive: 0.2,
        waveformPeaks: generateWaveformPeaks(320, 2.5, 'drums'),
      },
      {
        id: 'funk-bass',
        name: 'Bass Line',
        type: 'bass',
        color: '#06b6d4',
        volume: 1.1,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 3.5,
        eqMid: 0.5,
        eqHigh: -2.0,
        compression: 0.6,
        reverbSend: 0.05,
        delaySend: 0.0,
        drive: 0.3,
        waveformPeaks: generateWaveformPeaks(320, 3.1, 'bass'),
      },
      {
        id: 'funk-elec-guitar',
        name: 'Electric Guitar',
        type: 'guitar_electric',
        color: '#10b981',
        volume: 0.9,
        pan: -0.35,
        muted: false,
        soloed: false,
        eqLow: -1.5,
        eqMid: 2.0,
        eqHigh: 1.0,
        compression: 0.3,
        reverbSend: 0.2,
        delaySend: 0.1,
        drive: 0.4,
        waveformPeaks: generateWaveformPeaks(320, 4.4, 'guitar_electric'),
      },
      {
        id: 'funk-ac-guitar',
        name: 'Acoustic Riff',
        type: 'guitar_acoustic',
        color: '#34d399',
        volume: 0.8,
        pan: 0.3,
        muted: false,
        soloed: false,
        eqLow: -2.0,
        eqMid: 1.0,
        eqHigh: 2.5,
        compression: 0.25,
        reverbSend: 0.3,
        delaySend: 0.05,
        drive: 0.0,
        waveformPeaks: generateWaveformPeaks(320, 4.8, 'guitar_acoustic'),
      },
      {
        id: 'funk-piano',
        name: 'Clavinet & Keys',
        type: 'piano',
        color: '#38bdf8',
        volume: 0.85,
        pan: 0.25,
        muted: false,
        soloed: false,
        eqLow: 0.5,
        eqMid: 0.0,
        eqHigh: 1.0,
        compression: 0.2,
        reverbSend: 0.35,
        delaySend: 0.15,
        drive: 0.15,
        waveformPeaks: generateWaveformPeaks(320, 5.7, 'piano'),
      },
      {
        id: 'funk-other',
        name: 'Brass & Perc FX',
        type: 'synth_fx',
        color: '#f43f5e',
        volume: 0.8,
        pan: -0.2,
        muted: false,
        soloed: false,
        eqLow: 0,
        eqMid: 1.5,
        eqHigh: 2.0,
        compression: 0.3,
        reverbSend: 0.4,
        delaySend: 0.25,
        drive: 0.2,
        waveformPeaks: generateWaveformPeaks(320, 6.2, 'synth_fx'),
      },
    ],
  },
  {
    id: 'track-pop',
    title: 'Cosmic Dreams',
    artist: 'Luna & The Echo',
    genre: 'Synth Pop',
    bpm: 122,
    originalBpm: 122,
    key: 'Am',
    timeSignature: '4/4',
    duration: 32,
    coverGradient: 'from-purple-600/20 via-pink-600/20 to-neutral-900',
    sourceType: 'demo',
    status: 'ready',
    chords: [
      { time: 0, duration: 4, chord: 'Am', root: 'A', quality: 'min' },
      { time: 4, duration: 4, chord: 'F', root: 'F', quality: 'maj' },
      { time: 8, duration: 4, chord: 'C', root: 'C', quality: 'maj' },
      { time: 12, duration: 4, chord: 'G', root: 'G', quality: 'maj' },
      { time: 16, duration: 4, chord: 'Am', root: 'A', quality: 'min' },
      { time: 20, duration: 4, chord: 'F', root: 'F', quality: 'maj' },
      { time: 24, duration: 4, chord: 'Dm', root: 'D', quality: 'min' },
      { time: 28, duration: 4, chord: 'Em', root: 'E', quality: 'min' },
    ],
    stems: [
      {
        id: 'pop-lead-voc',
        name: 'Lead Vocals',
        type: 'lead_vocals',
        color: '#a855f7',
        volume: 1.0,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: -1.0,
        eqMid: 2.0,
        eqHigh: 3.5,
        compression: 0.4,
        reverbSend: 0.35,
        delaySend: 0.25,
        drive: 0.05,
        waveformPeaks: generateWaveformPeaks(320, 1.8, 'lead_vocals'),
      },
      {
        id: 'pop-back-voc',
        name: 'Vocal Echoes',
        type: 'backing_vocals',
        color: '#c084fc',
        volume: 0.8,
        pan: 0.4,
        muted: false,
        soloed: false,
        eqLow: -2.0,
        eqMid: 1.0,
        eqHigh: 4.0,
        compression: 0.5,
        reverbSend: 0.6,
        delaySend: 0.35,
        drive: 0.1,
        waveformPeaks: generateWaveformPeaks(320, 2.1, 'backing_vocals'),
      },
      {
        id: 'pop-drums',
        name: 'Electronic Drums',
        type: 'drums',
        color: '#f59e0b',
        volume: 1.0,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 2.5,
        eqMid: -0.5,
        eqHigh: 2.0,
        compression: 0.55,
        reverbSend: 0.15,
        delaySend: 0.0,
        drive: 0.15,
        waveformPeaks: generateWaveformPeaks(320, 2.9, 'drums'),
      },
      {
        id: 'pop-bass',
        name: 'Synth Bass',
        type: 'bass',
        color: '#06b6d4',
        volume: 1.05,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 4.0,
        eqMid: 0.0,
        eqHigh: -1.0,
        compression: 0.65,
        reverbSend: 0.05,
        delaySend: 0.0,
        drive: 0.25,
        waveformPeaks: generateWaveformPeaks(320, 3.4, 'bass'),
      },
      {
        id: 'pop-elec-guitar',
        name: 'Synth Guitar',
        type: 'guitar_electric',
        color: '#10b981',
        volume: 0.8,
        pan: 0.3,
        muted: false,
        soloed: false,
        eqLow: -1.0,
        eqMid: 1.5,
        eqHigh: 1.5,
        compression: 0.3,
        reverbSend: 0.3,
        delaySend: 0.2,
        drive: 0.3,
        waveformPeaks: generateWaveformPeaks(320, 4.1, 'guitar_electric'),
      },
      {
        id: 'pop-ac-guitar',
        name: 'Clean Plucks',
        type: 'guitar_acoustic',
        color: '#34d399',
        volume: 0.75,
        pan: -0.3,
        muted: false,
        soloed: false,
        eqLow: -1.5,
        eqMid: 0.5,
        eqHigh: 3.0,
        compression: 0.2,
        reverbSend: 0.4,
        delaySend: 0.15,
        drive: 0.0,
        waveformPeaks: generateWaveformPeaks(320, 4.7, 'guitar_acoustic'),
      },
      {
        id: 'pop-piano',
        name: 'Synth Arp',
        type: 'piano',
        color: '#38bdf8',
        volume: 0.9,
        pan: -0.25,
        muted: false,
        soloed: false,
        eqLow: 0.0,
        eqMid: 1.0,
        eqHigh: 2.5,
        compression: 0.25,
        reverbSend: 0.45,
        delaySend: 0.3,
        drive: 0.1,
        waveformPeaks: generateWaveformPeaks(320, 5.2, 'piano'),
      },
      {
        id: 'pop-other',
        name: 'Cosmic Pad & FX',
        type: 'synth_fx',
        color: '#f43f5e',
        volume: 0.75,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 1.0,
        eqMid: 0.0,
        eqHigh: 3.0,
        compression: 0.3,
        reverbSend: 0.65,
        delaySend: 0.4,
        drive: 0.2,
        waveformPeaks: generateWaveformPeaks(320, 6.9, 'synth_fx'),
      },
    ],
  },
  {
    id: 'track-rock',
    title: 'Neon Highway',
    artist: 'Iron Velvet',
    genre: 'Classic Rock',
    bpm: 136,
    originalBpm: 136,
    key: 'D',
    timeSignature: '4/4',
    duration: 32,
    coverGradient: 'from-cyan-600/20 via-blue-700/20 to-neutral-900',
    sourceType: 'demo',
    status: 'ready',
    chords: [
      { time: 0, duration: 4, chord: 'D', root: 'D', quality: 'maj' },
      { time: 4, duration: 4, chord: 'C', root: 'C', quality: 'maj' },
      { time: 8, duration: 4, chord: 'G', root: 'G', quality: 'maj' },
      { time: 12, duration: 4, chord: 'D', root: 'D', quality: 'maj' },
      { time: 16, duration: 4, chord: 'Bm', root: 'B', quality: 'min' },
      { time: 20, duration: 4, chord: 'A', root: 'A', quality: 'maj' },
      { time: 24, duration: 4, chord: 'G', root: 'G', quality: 'maj' },
      { time: 28, duration: 4, chord: 'A7', root: 'A', quality: '7' },
    ],
    stems: [
      {
        id: 'rock-lead-voc',
        name: 'Rock Vocals',
        type: 'lead_vocals',
        color: '#a855f7',
        volume: 1.0,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 0.0,
        eqMid: 2.5,
        eqHigh: 2.0,
        compression: 0.5,
        reverbSend: 0.2,
        delaySend: 0.1,
        drive: 0.25,
        waveformPeaks: generateWaveformPeaks(320, 1.4, 'lead_vocals'),
      },
      {
        id: 'rock-back-voc',
        name: 'Harmonies',
        type: 'backing_vocals',
        color: '#c084fc',
        volume: 0.85,
        pan: 0.35,
        muted: false,
        soloed: false,
        eqLow: -1.0,
        eqMid: 1.0,
        eqHigh: 2.5,
        compression: 0.4,
        reverbSend: 0.35,
        delaySend: 0.15,
        drive: 0.15,
        waveformPeaks: generateWaveformPeaks(320, 1.9, 'backing_vocals'),
      },
      {
        id: 'rock-drums',
        name: 'Acoustic Kit',
        type: 'drums',
        color: '#f59e0b',
        volume: 1.05,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 3.0,
        eqMid: -1.5,
        eqHigh: 2.5,
        compression: 0.6,
        reverbSend: 0.25,
        delaySend: 0.0,
        drive: 0.2,
        waveformPeaks: generateWaveformPeaks(320, 2.7, 'drums'),
      },
      {
        id: 'rock-bass',
        name: 'Precision Bass',
        type: 'bass',
        color: '#06b6d4',
        volume: 1.0,
        pan: 0.0,
        muted: false,
        soloed: false,
        eqLow: 4.0,
        eqMid: 1.0,
        eqHigh: -1.5,
        compression: 0.7,
        reverbSend: 0.05,
        delaySend: 0.0,
        drive: 0.35,
        waveformPeaks: generateWaveformPeaks(320, 3.8, 'bass'),
      },
      {
        id: 'rock-elec-guitar',
        name: 'Lead Overdrive',
        type: 'guitar_electric',
        color: '#10b981',
        volume: 1.1,
        pan: -0.3,
        muted: false,
        soloed: false,
        eqLow: -1.0,
        eqMid: 3.0,
        eqHigh: 2.0,
        compression: 0.35,
        reverbSend: 0.25,
        delaySend: 0.2,
        drive: 0.65,
        waveformPeaks: generateWaveformPeaks(320, 4.6, 'guitar_electric'),
      },
      {
        id: 'rock-ac-guitar',
        name: 'Rhythm Guitar',
        type: 'guitar_acoustic',
        color: '#34d399',
        volume: 0.9,
        pan: 0.35,
        muted: false,
        soloed: false,
        eqLow: -0.5,
        eqMid: 1.5,
        eqHigh: 1.5,
        compression: 0.3,
        reverbSend: 0.2,
        delaySend: 0.1,
        drive: 0.45,
        waveformPeaks: generateWaveformPeaks(320, 5.0, 'guitar_acoustic'),
      },
      {
        id: 'rock-piano',
        name: 'Rock Organ',
        type: 'piano',
        color: '#38bdf8',
        volume: 0.85,
        pan: 0.25,
        muted: false,
        soloed: false,
        eqLow: 1.0,
        eqMid: 0.5,
        eqHigh: 1.5,
        compression: 0.25,
        reverbSend: 0.35,
        delaySend: 0.15,
        drive: 0.3,
        waveformPeaks: generateWaveformPeaks(320, 5.5, 'piano'),
      },
      {
        id: 'rock-other',
        name: 'Crashes & Ambient FX',
        type: 'synth_fx',
        color: '#f43f5e',
        volume: 0.8,
        pan: -0.2,
        muted: false,
        soloed: false,
        eqLow: 0.0,
        eqMid: 1.0,
        eqHigh: 3.5,
        compression: 0.3,
        reverbSend: 0.5,
        delaySend: 0.3,
        drive: 0.1,
        waveformPeaks: generateWaveformPeaks(320, 6.4, 'synth_fx'),
      },
    ],
  },
];
