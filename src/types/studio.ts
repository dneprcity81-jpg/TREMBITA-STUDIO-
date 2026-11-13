/**
 * TREMBITA Data Types & Interfaces
 */

export type StemType =
  | 'lead_vocals'
  | 'backing_vocals'
  | 'drums'
  | 'bass'
  | 'guitar_electric'
  | 'guitar_acoustic'
  | 'piano'
  | 'synth_fx'
  | 'vocals'
  | 'guitar'
  | 'other';

export type Language = 'uk' | 'pl' | 'ru' | 'en';

export type ViewMode =
  | 'mixer'
  | 'timeline'
  | 'mixing'
  | 'mastering'
  | 'library'
  | 'metronome'
  | 'chords';

export interface StemChannel {
  id: string;
  name: string;
  type: StemType;
  color: string;
  volume: number; // 0.0 to 1.5 (1.0 = 0dB)
  pan: number; // -1.0 (left) to 1.0 (right)
  muted: boolean;
  soloed: boolean;
  audioBuffer?: AudioBuffer;
  waveformPeaks?: number[];
  // Channel Strip Mixing FX
  eqLow?: number; // dB (-12 to +12)
  eqMid?: number; // dB (-12 to +12)
  eqHigh?: number; // dB (-12 to +12)
  compression?: number; // 0 to 1 (amount)
  reverbSend?: number; // 0 to 1
  delaySend?: number; // 0 to 1
  drive?: number; // 0 to 1 (analog saturation)
}

export interface ChordSegment {
  time: number; // Start time in seconds
  duration: number; // Duration in seconds
  chord: string; // e.g. "Cmaj7", "G7", "Am", "F#m"
  root: string; // "C", "G", "A", etc.
  quality: 'maj' | 'min' | '7' | 'maj7' | 'min7' | 'dim' | 'sus4';
  instrument?: 'piano' | 'guitar' | 'synth' | 'bass';
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  originalBpm: number;
  key: string;
  timeSignature: '4/4' | '3/4' | '6/8';
  duration: number; // in seconds
  coverGradient: string;
  chords: ChordSegment[];
  stems: StemChannel[];
  sourceType: 'demo' | 'user' | 'youtube';
  status: 'ready' | 'processing' | 'error';
  processingProgress?: number;
  clips?: AudioClip[];
  isHiFi?: boolean;
  originalAudioBuffer?: AudioBuffer;
}

export interface LoopRegion {
  enabled: boolean;
  start: number; // in seconds
  end: number; // in seconds
}

export interface MetronomeState {
  enabled: boolean;
  soundEnabled: boolean;
  volume: number;
  currentBeat: number; // 1-indexed beat in current bar
  isDownbeat: boolean;
  flashing: boolean;
}

export interface AudioDspSettings {
  pitchSemitones: number; // -12 to +12 semitones
  tempoMultiplier: number; // 0.5 to 1.5 (50% to 150%)
}

export type MasteringPresetType =
  | 'streaming'
  | 'apple_digital'
  | 'warm_tape'
  | 'club_edm'
  | 'hiphop_808'
  | 'modern_pop'
  | 'hard_rock'
  | 'acoustic_clarity'
  | 'cinematic'
  | 'vocal_air'
  | 'vinyl_master'
  | 'radio_broadcast'
  | 'heavy_bass_trap'
  | 'lofi_chill'
  | 'dolby_atmos_spread'
  | 'edm_festival'
  | 'custom';

export interface MasteringSettings {
  enabled: boolean;
  preset: MasteringPresetType;
  // 8-Band Parametric Equalizer
  eq32: number; // 32 Hz Sub
  eq64: number; // 64 Hz Bass
  eq125: number; // 125 Hz Punch
  eq500: number; // 500 Hz Warmth
  eq1k: number; // 1 kHz Body
  eq2k: number; // 2 kHz Presence
  eq6k: number; // 6 kHz Crisp
  eq12k: number; // 12 kHz Air
  // Dynamics & Limiter
  compressorThreshold: number; // -40 to 0 dB
  compressorRatio: number; // 1 to 20
  compressorGain: number; // 0 to 12 dB
  limiterCeiling: number; // -2 to 0 dB
  // Space & Stereo Field
  reverbMix: number; // 0 to 0.6
  stereoWidth: number; // 0.5 to 2.0
  isBypassed: boolean;
}

export type ExportFormat = 'wav' | 'mp3' | 'flac' | 'ogg';

export interface ExportSettings {
  format: ExportFormat;
  bitrate: '16bit' | '24bit' | '320kbps' | 'lossless';
  mode: 'master' | 'isolated' | 'backing' | 'drumless' | 'all_stems';
  selectedStemId?: string;
  applyMastering: boolean;
}

export interface AudioClip {
  id: string;
  stemId: string;
  startTime: number; // position on project timeline in seconds
  duration: number; // length of clip in seconds
  offsetTime: number; // internal offset within source audio in seconds
  name?: string;
  color?: string;
  waveformPeaks?: number[];
  isSelected?: boolean;
  notes?: { time: number; note: string; instrument?: string }[];
  sampleCategory?: string;
  sampleBpm?: number;
  audioBuffer?: AudioBuffer;
}

export interface SampleItem {
  id: string;
  name: string;
  category: 'drums' | 'bass' | 'guitar' | 'keys' | 'strings' | 'vocal' | 'synth';
  bpm: number;
  duration: number;
  waveformPeaks: number[];
  color: string;
  isHiFi?: boolean;
}

export type AmpModelType =
  | 'dumble_steel_string'
  | 'fender_blues_deville'
  | 'fender_super_reverb'
  | 'marshall_jcm2000'
  | 'mesa_boogie_rectifier'
  | 'vox_ac30_top_boost'
  | 'orange_rockerverb'
  | 'ampeg_svt_bass'
  | 'roland_jc120';

export type VoiceModelType =
  | 'zuri'
  | 'emi'
  | 'marcus'
  | 'elena'
  | 'drake_ai'
  | 'billie_ai'
  | 'daft_vocoder'
  | 'freddie_ai'
  | 'ariana_whistle'
  | 'cash_baritone'
  | 'jazz_crooner'
  | 'cyber_choir';

export type AudioFxPresetType =
  | 'concert_hall'
  | 'cathedral'
  | 'studio_room'
  | 'plate_reverb'
  | 'arena'
  | 'tape_echo'
  | 'ping_pong'
  | 'slapback'
  | 'dub_delay'
  | 'analog_chorus';

export interface AudioFxPreset {
  id: AudioFxPresetType;
  name: string;
  category: 'reverb' | 'delay' | 'modulation';
  reverbMix: number;
  decayTime: number;
  delayTime: number;
  delayFeedback: number;
  description: string;
}

export type StudioDrawerTab =
  | 'agent'
  | 'library'
  | 'generator'
  | 'amps'
  | 'voices'
  | 'chords'
  | 'none';

export interface AiChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  appliedChangesSummary?: string;
}

