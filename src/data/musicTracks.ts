export interface MusicTrack {
  id: string;
  title: string;
  composer: string;
  mood: string;
  durationLabel: string;
  tempoBpm: number;
  melodyNotes: number[];
  bassNotes: number[];
  waveform: 'sine' | 'triangle';
}

export const MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'midnight-chimes',
    title: 'Midnight Chimes (Birthday Waltz)',
    composer: 'WishCraft Studio Originals',
    mood: 'Warm · Cinematic',
    durationLabel: '0:24 loop',
    tempoBpm: 108,
    // Gentle Happy Birthday inspired warm arpeggio in C major (frequencies in Hz)
    melodyNotes: [
      261.63, 261.63, 293.66, 261.63, 349.23, 329.63,
      261.63, 261.63, 293.66, 261.63, 392.0, 349.23,
      261.63, 261.63, 523.25, 440.0, 349.23, 329.63, 293.66,
      466.16, 466.16, 440.0, 349.23, 392.0, 349.23,
    ],
    bassNotes: [130.81, 164.81, 196.0, 174.61, 130.81, 196.0, 174.61, 130.81],
    waveform: 'sine',
  },
  {
    id: 'velvet-nocturne',
    title: 'Velvet Rose Nocturne',
    composer: 'WishCraft Studio Originals',
    mood: 'Romantic · Tender',
    durationLabel: '0:22 loop',
    tempoBpm: 84,
    melodyNotes: [
      329.63, 392.0, 493.88, 523.25, 493.88, 392.0,
      349.23, 440.0, 523.25, 587.33, 523.25, 440.0,
      293.66, 349.23, 440.0, 493.88, 440.0, 349.23,
      261.63, 329.63, 392.0, 493.88, 392.0, 329.63,
    ],
    bassNotes: [164.81, 174.61, 146.83, 130.81],
    waveform: 'sine',
  },
  {
    id: 'starlight-echoes',
    title: 'Starlight Nebula Drift',
    composer: 'WishCraft Studio Originals',
    mood: 'Cosmic · Dreamy',
    durationLabel: '0:26 loop',
    tempoBpm: 92,
    melodyNotes: [
      220.0, 261.63, 329.63, 440.0, 523.25, 493.88, 392.0, 329.63,
      196.0, 246.94, 293.66, 392.0, 493.88, 440.0, 349.23, 293.66,
      174.61, 220.0, 261.63, 349.23, 440.0, 392.0, 329.63, 261.63,
    ],
    bassNotes: [110.0, 98.0, 87.31, 130.81],
    waveform: 'triangle',
  },
  {
    id: 'golden-confetti',
    title: 'Golden Confetti Bounce',
    composer: 'WishCraft Studio Originals',
    mood: 'Upbeat · Joyful',
    durationLabel: '0:20 loop',
    tempoBpm: 124,
    melodyNotes: [
      392.0, 440.0, 493.88, 523.25, 587.33, 523.25, 493.88, 440.0,
      392.0, 523.25, 659.25, 587.33, 523.25, 493.88, 440.0, 392.0,
      349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 493.88, 523.25,
    ],
    bassNotes: [196.0, 130.81, 174.61, 196.0],
    waveform: 'triangle',
  },
  {
    id: 'pastel-musicbox',
    title: 'Pastel Music Box',
    composer: 'WishCraft Studio Originals',
    mood: 'Sweet · Delicate',
    durationLabel: '0:20 loop',
    tempoBpm: 100,
    melodyNotes: [
      523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46,
      523.25, 659.25, 783.99, 1046.5, 987.77, 880.0, 783.99, 659.25,
    ],
    bassNotes: [261.63, 293.66, 261.63, 196.0],
    waveform: 'sine',
  },
];

export function getMusicTrack(id: string): MusicTrack {
  return MUSIC_TRACKS.find((t) => t.id === id) ?? MUSIC_TRACKS[0];
}
