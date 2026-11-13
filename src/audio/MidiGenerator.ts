/**
 * Standard MIDI File (SMF Format 0) Generator
 * Generates valid .mid files with detected tempo, time signature, bass notes, and chord harmony.
 */
import { TrackItem } from '../types/studio';

const NOTE_TO_MIDI: Record<string, number> = {
  C: 60,
  'C#': 61,
  Db: 61,
  D: 62,
  'D#': 63,
  Eb: 63,
  E: 64,
  F: 65,
  'F#': 66,
  Gb: 66,
  G: 67,
  'G#': 68,
  Ab: 68,
  A: 69,
  'A#': 70,
  Bb: 70,
  B: 71,
};

function encodeVLQ(value: number): number[] {
  const bytes: number[] = [];
  let buffer = value & 0x7f;
  while ((value >>= 7) > 0) {
    buffer <<= 8;
    buffer |= (value & 0x7f) | 0x80;
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) {
      buffer >>= 8;
    } else {
      break;
    }
  }
  return bytes;
}

export function generateMidiFile(track: TrackItem): Blob {
  const ticksPerQuarter = 480;
  const bpm = track.bpm || 120;
  const microsecondsPerBeat = Math.round(60000000 / bpm);

  interface RawMidiEvent {
    tick: number;
    bytes: number[];
  }

  const events: RawMidiEvent[] = [];

  // 1. Meta Events at tick 0
  // Set Tempo: FF 51 03 tt tt tt
  events.push({
    tick: 0,
    bytes: [
      0xff,
      0x51,
      0x03,
      (microsecondsPerBeat >> 16) & 0xff,
      (microsecondsPerBeat >> 8) & 0xff,
      microsecondsPerBeat & 0xff,
    ],
  });

  // Time Signature: FF 58 04 nn dd cc bb
  const [numStr] = (track.timeSignature || '4/4').split('/');
  const numerator = parseInt(numStr, 10) || 4;
  events.push({
    tick: 0,
    bytes: [0xff, 0x58, 0x04, numerator, 2, 24, 8],
  });

  // Track Name: FF 03 len chars
  const titleBytes = Array.from(new TextEncoder().encode(`${track.title} - Chords & Harmony`));
  events.push({
    tick: 0,
    bytes: [0xff, 0x03, titleBytes.length, ...titleBytes],
  });

  // 2. Chords & Bassline Note Events
  for (const seg of track.chords) {
    const startTick = Math.round(seg.time * (bpm / 60) * ticksPerQuarter);
    const durationTicks = Math.max(
      ticksPerQuarter,
      Math.round(seg.duration * (bpm / 60) * ticksPerQuarter)
    );
    const endTick = startTick + durationTicks;

    const rootMidi = NOTE_TO_MIDI[seg.root] || 60;
    const bassNote = rootMidi - 24; // Bass in octave 2 (e.g. 36 for C)

    // Calculate chord tones (triad / 7th)
    const chordTones: number[] = [rootMidi]; // root in octave 4
    if (seg.quality === 'min' || seg.quality === 'min7') {
      chordTones.push(rootMidi + 3); // minor 3rd
    } else if (seg.quality === 'sus4') {
      chordTones.push(rootMidi + 5); // 4th
    } else {
      chordTones.push(rootMidi + 4); // major 3rd
    }

    if (seg.quality === 'dim') {
      chordTones.push(rootMidi + 6); // diminished 5th
    } else {
      chordTones.push(rootMidi + 7); // perfect 5th
    }

    if (seg.quality === '7') {
      chordTones.push(rootMidi + 10); // minor 7th
    } else if (seg.quality === 'maj7') {
      chordTones.push(rootMidi + 11); // major 7th
    } else if (seg.quality === 'min7') {
      chordTones.push(rootMidi + 10); // minor 7th
    }

    // Bass Note On (Channel 1)
    events.push({
      tick: startTick,
      bytes: [0x91, bassNote, 100],
    });

    // Chord Notes On (Channel 0)
    for (const note of chordTones) {
      events.push({
        tick: startTick,
        bytes: [0x90, note, 88],
      });
    }

    // Bass Note Off (Channel 1)
    events.push({
      tick: endTick,
      bytes: [0x81, bassNote, 0],
    });

    // Chord Notes Off (Channel 0)
    for (const note of chordTones) {
      events.push({
        tick: endTick,
        bytes: [0x80, note, 0],
      });
    }
  }

  // Sort events chronologically by tick
  events.sort((a, b) => a.tick - b.tick);

  // End of Track Meta Event: FF 2F 00
  const lastTick = events.length > 0 ? events[events.length - 1].tick + 240 : 480;
  events.push({
    tick: lastTick,
    bytes: [0xff, 0x2f, 0x00],
  });

  // Convert to delta-times and byte stream
  const trackBytes: number[] = [];
  let currentTick = 0;

  for (const ev of events) {
    const delta = Math.max(0, ev.tick - currentTick);
    currentTick = ev.tick;
    const vlq = encodeVLQ(delta);
    trackBytes.push(...vlq, ...ev.bytes);
  }

  // Construct MThd header chunk: 14 bytes
  const headerBytes = [
    0x4d, 0x54, 0x68, 0x64, // "MThd"
    0x00, 0x00, 0x00, 0x06, // Chunk length (6 bytes)
    0x00, 0x00,             // Format 0 (single track)
    0x00, 0x01,             // 1 track
    (ticksPerQuarter >> 8) & 0xff, ticksPerQuarter & 0xff, // 480 ticks/quarter
  ];

  // Construct MTrk track chunk
  const trackLength = trackBytes.length;
  const trackHeader = [
    0x4d, 0x54, 0x72, 0x6b, // "MTrk"
    (trackLength >> 24) & 0xff,
    (trackLength >> 16) & 0xff,
    (trackLength >> 8) & 0xff,
    trackLength & 0xff,
  ];

  const fullMidi = new Uint8Array([...headerBytes, ...trackHeader, ...trackBytes]);
  return new Blob([fullMidi], { type: 'audio/midi' });
}
