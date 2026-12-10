import { Howl } from 'howler';
import { getMusicTrack, type MusicTrack } from '../data/musicTracks';

function encodeWavBase64(samples: Float32Array, sampleRate: number): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function synthesizeTrackWav(track: MusicTrack): string {
  const sampleRate = 22050;
  const noteDuration = 60 / track.tempoBpm;
  const totalSeconds = Math.min(18, track.melodyNotes.length * noteDuration);
  const totalSamples = Math.floor(totalSeconds * sampleRate);
  const samples = new Float32Array(totalSamples);

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const noteIndex = Math.floor(t / noteDuration) % track.melodyNotes.length;
    const noteTime = t % noteDuration;
    const freq = track.melodyNotes[noteIndex];

    const attack = Math.min(1, noteTime / 0.03);
    const decay = Math.exp(-noteTime * 3.4);
    const env = attack * decay;

    let lead = Math.sin(2 * Math.PI * freq * t);
    if (track.waveform === 'triangle') {
      lead = 0.7 * lead + 0.3 * Math.sin(2 * Math.PI * freq * 2 * t) * 0.4;
    } else {
      lead += 0.25 * Math.sin(2 * Math.PI * freq * 2 * t);
    }

    const bassIndex = Math.floor(t / (noteDuration * 2)) % track.bassNotes.length;
    const bassFreq = track.bassNotes[bassIndex];
    const bass = 0.24 * Math.sin(2 * Math.PI * bassFreq * t) * Math.exp(-(t % (noteDuration * 2)) * 1.2);

    // Crossfade end to loop smoothly
    const loopFade =
      t < 0.08
        ? t / 0.08
        : t > totalSeconds - 0.12
          ? Math.max(0, (totalSeconds - t) / 0.12)
          : 1;

    samples[i] = (lead * env * 0.28 + bass) * loopFade;
  }

  return encodeWavBase64(samples, sampleRate);
}

const trackCache = new Map<string, string>();
let activeHowl: Howl | null = null;
let activeTrackId: string | null = null;

export function playMusicTrack(trackId: string): void {
  if (activeTrackId === trackId && activeHowl?.playing()) {
    return;
  }
  stopMusicTrack();

  const track = getMusicTrack(trackId);
  let wavUri = trackCache.get(track.id);
  if (!wavUri) {
    wavUri = synthesizeTrackWav(track);
    trackCache.set(track.id, wavUri);
  }

  activeTrackId = track.id;
  activeHowl = new Howl({
    src: [wavUri],
    loop: true,
    volume: 0.45,
  });
  activeHowl.play();
}

export function stopMusicTrack(): void {
  if (activeHowl) {
    activeHowl.stop();
    activeHowl.unload();
    activeHowl = null;
  }
  activeTrackId = null;
}

export function getActiveTrackId(): string | null {
  return activeTrackId;
}

let sfxCtx: AudioContext | null = null;
function getSfxContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sfxCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      sfxCtx = new AudioCtx();
    }
  }
  if (sfxCtx && sfxCtx.state === 'suspended') {
    void sfxCtx.resume();
  }
  return sfxCtx;
}

export function playPopSound(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(70, now + 0.09);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

export function playChimeSound(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.07);
    gain.gain.setValueAtTime(0.12, now + idx * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.07);
    osc.stop(now + idx * 0.07 + 0.46);
  });
}

export function playSliceSound(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.19);
}
