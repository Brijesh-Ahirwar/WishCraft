import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Lock,
  MailOpen,
  Mic,
  MicOff,
  RotateCcw,
  Scissors,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMusicTrack } from '../data/musicTracks';
import { THEMES } from '../data/themes';
import {
  playChimeSound,
  playMusicTrack,
  playPopSound,
  playSliceSound,
  stopMusicTrack,
} from '../lib/audioEngine';
import type { BirthdayCard, PhotoItem } from '../types/wishcraft';
import { getCountdownBreakdown, isCardExpired } from '../utils/wishcraftLogic';
import { ThreeParticleCanvas } from './ThreeParticleCanvas';

interface BirthdayExperienceEngineProps {
  card: BirthdayCard;
  previewMode?: boolean;
  onExitPreview?: () => void;
  autostart?: boolean;
}

const BALLOON_POSITIONS = [
  { id: 0, x: 14, delay: 0, label: 'Joy' },
  { id: 1, x: 30, delay: 0.4, label: 'Health' },
  { id: 2, x: 48, delay: 0.2, label: 'Love' },
  { id: 3, x: 64, delay: 0.6, label: 'Dreams' },
  { id: 4, x: 78, delay: 0.1, label: 'Laughter' },
  { id: 5, x: 88, delay: 0.5, label: 'Magic' },
];

export function BirthdayExperienceEngine({
  card,
  previewMode = false,
  onExitPreview,
  autostart = false,
}: BirthdayExperienceEngineProps) {
  const theme = THEMES[card.themeId] || THEMES.classic;
  const track = getMusicTrack(card.musicId);

  const [scene, setScene] = useState<number>(autostart ? 2 : 1);
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Password gate
  const [unlocked, setUnlocked] = useState(!card.hasPassword || previewMode);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);

  // Countdown gate
  const [countdownNow, setCountdownNow] = useState(() => new Date());
  const [bypassCountdown, setBypassCountdown] = useState(false);
  const countdown = getCountdownBreakdown(card.birthdayDate, countdownNow);

  // Scene 2: Balloons
  const [poppedBalloons, setPoppedBalloons] = useState<number[]>([]);

  // Scene 3: Candles + Mic
  const [litCandles, setLitCandles] = useState<boolean[]>([true, true, true, true, true]);
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState('');
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number>(0);

  // Scene 4: Cake cutting
  const [cakeCut, setCakeCut] = useState(false);

  // Scene 5: Gallery
  const [photoIndex, setPhotoIndex] = useState(0);

  // Scene 6: Envelope + Typewriter
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [typedLength, setTypedLength] = useState(0);

  const expired = !previewMode && isCardExpired(card.expiresAt);

  useEffect(() => {
    if (!card.customization.showCountdown) return;
    const timer = window.setInterval(() => setCountdownNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [card.customization.showCountdown]);

  useEffect(() => {
    return () => {
      stopMusicTrack();
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleMusic = useCallback(() => {
    if (musicPlaying) {
      stopMusicTrack();
      setMusicPlaying(false);
    } else {
      playMusicTrack(card.musicId);
      setMusicPlaying(true);
    }
  }, [musicPlaying, card.musicId]);

  const handleStartSurprise = () => {
    if (!musicPlaying) {
      playMusicTrack(card.musicId);
      setMusicPlaying(true);
    }
    confetti({
      particleCount: 60,
      spread: 75,
      origin: { y: 0.65 },
      colors: theme.confettiColors,
    });
    setScene(2);
  };

  const handlePopBalloon = (id: number) => {
    if (poppedBalloons.includes(id)) return;
    playPopSound();
    const next = [...poppedBalloons, id];
    setPoppedBalloons(next);
    confetti({
      particleCount: 35,
      spread: 60,
      origin: { x: Math.min(0.85, Math.max(0.15, (id + 1) / 7)), y: 0.45 },
      colors: theme.confettiColors,
    });
  };

  const extinguishAllCandles = useCallback(() => {
    setLitCandles([false, false, false, false, false]);
    playChimeSound();
    confetti({
      particleCount: 70,
      spread: 85,
      origin: { y: 0.55 },
      colors: theme.confettiColors,
    });
    if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setMicActive(false);
  }, [theme.confettiColors]);

  const toggleSingleCandle = (idx: number) => {
    setLitCandles((prev) => {
      const next = prev.map((v, i) => (i === idx ? false : v));
      if (next.every((v) => !v)) {
        window.setTimeout(() => extinguishAllCandles(), 50);
      }
      return next;
    });
  };

  const startMicrophoneBlow = async () => {
    setMicError('');
    if (micActive) {
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      setMicActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);

      let blowFrames = 0;
      const monitor = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((acc, v) => acc + v, 0) / dataArray.length;
        if (avg > 42) {
          blowFrames += 1;
          if (blowFrames >= 6) {
            void ctx.close();
            extinguishAllCandles();
            return;
          }
        } else {
          blowFrames = Math.max(0, blowFrames - 1);
        }
        micRafRef.current = requestAnimationFrame(monitor);
      };
      micRafRef.current = requestAnimationFrame(monitor);
    } catch {
      setMicError('Microphone access is unavailable. Use the button below to blow out the candles.');
      setMicActive(false);
    }
  };

  const handleCutCake = () => {
    if (cakeCut) return;
    setCakeCut(true);
    playSliceSound();
    confetti({
      particleCount: 95,
      spread: 100,
      origin: { y: 0.6 },
      colors: theme.confettiColors,
    });
  };

  // Typewriter effect for Scene 6
  const letterText = card.letter || card.wishes || `Happy Birthday, ${card.recipientName}!`;
  useEffect(() => {
    if (scene !== 6 || !envelopeOpen) return;
    if (typedLength >= letterText.length) return;
    const timer = window.setTimeout(() => {
      setTypedLength((prev) => Math.min(letterText.length, prev + 3));
    }, 22);
    return () => window.clearTimeout(timer);
  }, [scene, envelopeOpen, typedLength, letterText.length]);

  // Final celebration confetti burst on entering Scene 7
  useEffect(() => {
    if (scene !== 7) return;
    confetti({
      particleCount: 120,
      spread: 110,
      origin: { y: 0.5 },
      colors: theme.confettiColors,
    });
  }, [scene, theme.confettiColors]);

  const handleReplay = () => {
    setPoppedBalloons([]);
    setLitCandles([true, true, true, true, true]);
    setCakeCut(false);
    setPhotoIndex(0);
    setEnvelopeOpen(false);
    setTypedLength(0);
    setScene(1);
  };

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setVerifyingPassword(true);
    try {
      const res = await fetch('/api/cards/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: passwordInput,
          passwordHash: card.passwordHash,
        }),
      });
      const data = (await res.json()) as { valid?: boolean; error?: string };
      if (res.ok && data.valid) {
        setUnlocked(true);
      } else {
        setPasswordError(data.error || 'Incorrect passcode.');
      }
    } catch {
      setPasswordError('Could not verify passcode right now.');
    } finally {
      setVerifyingPassword(false);
    }
  };

  const galleryPhotos: PhotoItem[] =
    card.photos.length > 0
      ? card.photos
      : [
          {
            id: 'theme-fallback-1',
            url: theme.imageUrl,
            storagePath: '',
            caption: card.memoriesText || `Celebrating ${card.recipientName}`,
          },
        ];

  const activePhoto = galleryPhotos[Math.min(photoIndex, galleryPhotos.length - 1)];

  if (expired) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#111025] border border-white/10 p-8 text-center">
          <h1 className="font-display text-2xl font-bold">Surprise Link Expired</h1>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            This birthday experience was scheduled to expire on {card.expiresAt}.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
          >
            Create a New Surprise
          </Link>
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="relative min-h-screen bg-[#080711] text-white flex items-center justify-center p-6 overflow-hidden">
        <ThreeParticleCanvas colors={theme.particleColors} intensity="subtle" className="absolute inset-0" />
        <form
          onSubmit={(e) => void handleVerifyPassword(e)}
          className="relative z-10 max-w-md w-full rounded-2xl bg-[#111025]/95 border border-white/10 p-8 shadow-2xl"
        >
          <div className="w-11 h-11 rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 flex items-center justify-center mb-5">
            <Lock className="w-5 h-5 text-violet-300" />
          </div>
          <h1 className="font-display text-2xl font-bold">Protected Birthday Surprise</h1>
          <p className="mt-2 text-sm text-slate-300">
            Enter the passcode shared by {card.senderName} to open {card.recipientName}&rsquo;s gift.
          </p>
          <label htmlFor="card-passcode" className="block mt-5 text-xs font-medium text-slate-300">
            Passcode
          </label>
          <input
            id="card-passcode"
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            required
            placeholder="Enter passcode"
            className="mt-1.5 w-full rounded-lg bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
          />
          {passwordError && <p className="mt-2 text-xs text-rose-400">{passwordError}</p>}
          <button
            type="submit"
            disabled={verifyingPassword}
            className="mt-5 w-full py-3 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            {verifyingPassword ? 'Verifying...' : 'Unlock Surprise'}
          </button>
        </form>
      </div>
    );
  }

  if (
    card.customization.showCountdown &&
    !countdown.isBirthdayToday &&
    !countdown.isPast &&
    !previewMode &&
    !bypassCountdown
  ) {
    return (
      <div className="relative min-h-screen bg-[#080711] text-white flex items-center justify-center p-6 overflow-hidden">
        <ThreeParticleCanvas colors={theme.particleColors} intensity="balanced" className="absolute inset-0" />
        <div className="relative z-10 max-w-xl w-full rounded-2xl bg-[#111025]/95 border border-white/10 p-8 md:p-10 text-center">
          <p className="text-xs font-medium tracking-wide text-violet-300">{theme.sceneWelcomeTag}</p>
          <h1 className="mt-3 font-display text-3xl md:text-4xl font-bold">
            Counting down to {card.recipientName}&rsquo;s Birthday
          </h1>
          <p className="mt-3 text-sm text-slate-300">
            Crafted by {card.senderName} · Unlocks on {card.birthdayDate}
          </p>
          <div className="mt-8 grid grid-cols-4 gap-3">
            {[
              { label: 'Days', val: countdown.days },
              { label: 'Hours', val: countdown.hours },
              { label: 'Minutes', val: countdown.minutes },
              { label: 'Seconds', val: countdown.seconds },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-[#080711] border border-white/10 py-4 px-2">
                <div className="font-mono text-2xl md:text-3xl font-bold tabular-nums text-white">
                  {String(item.val).padStart(2, '0')}
                </div>
                <div className="mt-1 text-xs text-slate-400">{item.label}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setBypassCountdown(true)}
            className="mt-8 px-5 py-2.5 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium text-slate-300"
          >
            Open Early
          </button>
        </div>
      </div>
    );
  }

  const candlesRemaining = litCandles.filter(Boolean).length;

  return (
    <div
      data-testid="birthday-experience-engine"
      data-scene={scene}
      data-theme={card.themeId}
      className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between text-white"
      style={{ backgroundColor: theme.surfaceBg }}
    >
      {/* Persistent Three.js Particle Field & 3D Gift Model on Scene 1 */}
      <ThreeParticleCanvas
        colors={theme.particleColors}
        intensity={card.customization.animationIntensity}
        showGiftModel={scene === 1}
        className="absolute inset-0 z-0"
      />

      {/* Subtle radial atmosphere */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-45"
        style={{
          background: `radial-gradient(circle at 50% 35%, ${theme.primaryColor}26 0%, transparent 62%)`,
        }}
      />

      {/* Top Experience Bar (solid dark surface so WebGL never stalls) */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 md:px-8 py-4 border-b border-white/10 bg-[#080711]/85">
        <div className="flex items-center gap-4 min-w-0">
          {previewMode && onExitPreview ? (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Editor
            </button>
          ) : (
            <Link
              to="/"
              className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              WishCraft
            </Link>
          )}
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 truncate">
            <span>For {card.recipientName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Scene {scene} of 7</span>
            <span aria-hidden="true">·</span>
            <span>{theme.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={musicPlaying ? 'Mute background music' : 'Play background music'}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-[#111025] hover:bg-white/10 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            {musicPlaying ? <Volume2 className="w-4 h-4 text-violet-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            <span className="hidden md:inline">{musicPlaying ? track.title : 'Play Music'}</span>
          </button>
        </div>
      </header>

      {/* Main Scene Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-8 md:py-12">
        <AnimatePresence mode="wait">
          {/* SCENE 1: WELCOME */}
          {scene === 1 && (
            <motion.section
              key="scene-1"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4 }}
              className="mt-36 max-w-2xl w-full text-center rounded-2xl bg-[#111025]/92 border border-white/10 p-8 md:p-10 shadow-2xl"
            >
              <p className="text-xs font-medium tracking-wide text-violet-300">
                {theme.sceneWelcomeTag}
              </p>
              <h1 className="mt-4 font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-balance">
                Happy Birthday,{' '}
                <span className={`bg-gradient-to-r ${theme.accentGradient} bg-clip-text text-transparent`}>
                  {card.recipientName}
                </span>
              </h1>
              <p className="mt-5 text-base md:text-lg text-slate-300 leading-relaxed">
                {card.introText || 'Someone special crafted an interactive journey of memories and wishes just for you.'}
              </p>
              <p className="mt-4 text-sm text-slate-400">
                With love from {card.senderName} · {card.relationship}
              </p>
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={handleStartSurprise}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-base font-semibold text-white shadow-xl shadow-purple-500/25 hover:opacity-95 transition-opacity"
                >
                  Start Surprise
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.section>
          )}

          {/* SCENE 2: BALLOON POPPING */}
          {scene === 2 && (
            <motion.section
              key="scene-2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className="max-w-3xl w-full rounded-2xl bg-[#111025]/90 border border-white/10 p-6 md:p-10 text-center"
            >
              <p className="text-xs font-medium text-violet-300">Scene 2 · Pop the Balloons</p>
              <h2 className="mt-2 font-display text-2xl md:text-4xl font-bold">
                Tap every balloon to release your wishes
              </h2>
              <p className="mt-2 text-sm text-slate-300 tabular-nums">
                Popped {poppedBalloons.length} of {BALLOON_POSITIONS.length}
              </p>

              <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-5 min-h-[260px] items-center justify-items-center">
                {BALLOON_POSITIONS.map((b, idx) => {
                  const isPopped = poppedBalloons.includes(b.id);
                  const color = theme.balloonColors[idx % theme.balloonColors.length];
                  return (
                    <div key={b.id} className="flex flex-col items-center justify-center h-36">
                      {!isPopped ? (
                        <button
                          type="button"
                          aria-label={`Pop ${b.label} balloon`}
                          onClick={() => handlePopBalloon(b.id)}
                          className="group flex flex-col items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-2xl p-2 cursor-pointer"
                        >
                          <motion.div
                            animate={{ y: [0, -8, 0] }}
                            transition={{
                              repeat: Infinity,
                              duration: 2.6 + idx * 0.25,
                              delay: b.delay,
                              ease: 'easeInOut',
                            }}
                            whileTap={{ scale: 1.18 }}
                          >
                            <svg width="72" height="90" viewBox="0 0 72 90" aria-hidden="true">
                              <defs>
                                <radialGradient id={`bg-${b.id}`} cx="35%" cy="30%" r="65%">
                                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
                                  <stop offset="45%" stopColor={color} stopOpacity="1" />
                                  <stop offset="100%" stopColor="#080711" stopOpacity="0.4" />
                                </radialGradient>
                              </defs>
                              <ellipse cx="36" cy="36" rx="28" ry="34" fill={`url(#bg-${b.id})`} />
                              <polygon points="36,70 31,77 41,77" fill={color} />
                              <path
                                d="M36 77 Q32 83 36 89"
                                stroke="rgba(255,255,255,0.45)"
                                strokeWidth="1.5"
                                fill="none"
                              />
                            </svg>
                          </motion.div>
                          <span className="mt-1 text-xs font-medium text-slate-200">{b.label}</span>
                        </button>
                      ) : (
                        <motion.div
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="px-3 py-2 rounded-lg border border-white/10 bg-[#080711]/70 text-xs font-medium text-violet-200"
                        >
                          {b.label} unlocked
                        </motion.div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => setScene(3)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                >
                  {poppedBalloons.length === BALLOON_POSITIONS.length ? 'Bring Out the Cake' : 'Continue to Cake'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.section>
          )}

          {/* SCENE 3: BIRTHDAY CAKE & CANDLES */}
          {scene === 3 && (
            <motion.section
              key="scene-3"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className="max-w-2xl w-full rounded-2xl bg-[#111025]/90 border border-white/10 p-6 md:p-10 text-center"
            >
              <p className="text-xs font-medium text-violet-300">Scene 3 · Make a Wish</p>
              <h2 className="mt-2 font-display text-2xl md:text-4xl font-bold">
                {candlesRemaining > 0
                  ? 'Make a wish and blow out the candles'
                  : 'Your wish has been sent to the stars'}
              </h2>
              <p className="mt-2 text-sm text-slate-300 tabular-nums">
                {candlesRemaining > 0
                  ? `${candlesRemaining} candle${candlesRemaining === 1 ? '' : 's'} still lit — blow into your mic or click below`
                  : 'All 5 candles extinguished'}
              </p>

              {/* Handcrafted Layered SVG Cake */}
              <div className="mt-8 flex justify-center">
                <svg
                  width="280"
                  height="220"
                  viewBox="0 0 280 220"
                  role="img"
                  aria-label="Birthday cake with candles"
                >
                  {/* Plate */}
                  <ellipse cx="140" cy="196" rx="118" ry="14" fill="#1E1B4B" stroke="rgba(255,255,255,0.2)" />
                  {/* Bottom Cake Layer */}
                  <rect x="48" y="132" width="184" height="60" rx="14" fill={theme.cakePrimary} />
                  <path
                    d="M48 142 Q66 156 84 142 Q102 156 120 142 Q138 156 156 142 Q174 156 192 142 Q210 156 232 142 L232 132 L48 132 Z"
                    fill={theme.cakeFrosting}
                  />
                  {/* Top Cake Layer */}
                  <rect x="74" y="84" width="132" height="50" rx="12" fill={theme.cakePrimary} />
                  <path
                    d="M74 94 Q90 106 106 94 Q122 106 138 94 Q154 106 170 94 Q188 106 206 94 L206 84 L74 84 Z"
                    fill={theme.cakeFrosting}
                  />

                  {/* 5 Interactive Candles */}
                  {[92, 116, 140, 164, 188].map((cx, idx) => {
                    const isLit = litCandles[idx];
                    return (
                      <g
                        key={cx}
                        onClick={() => toggleSingleCandle(idx)}
                        className="cursor-pointer"
                      >
                        <rect x={cx - 4} y="48" width="8" height="36" rx="3" fill="#F8FAFC" />
                        <rect x={cx - 4} y="56" width="8" height="4" fill={theme.primaryColor} opacity="0.7" />
                        <rect x={cx - 4} y="68" width="8" height="4" fill={theme.secondaryColor} opacity="0.7" />
                        {isLit ? (
                          <g>
                            <ellipse cx={cx} cy="38" rx="7" ry="11" fill="#F59E0B" opacity="0.35" />
                            <path
                              d={`M${cx} 26 Q${cx + 6} 36 ${cx} 45 Q${cx - 6} 36 ${cx} 26 Z`}
                              fill="#FBBF24"
                            />
                            <path
                              d={`M${cx} 32 Q${cx + 3} 38 ${cx} 44 Q${cx - 3} 38 ${cx} 32 Z`}
                              fill="#FEF3C7"
                            />
                          </g>
                        ) : (
                          <path
                            d={`M${cx} 45 Q${cx + 4} 36 ${cx - 2} 28`}
                            stroke="rgba(255,255,255,0.4)"
                            strokeWidth="1.5"
                            fill="none"
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {micError && <p className="mt-2 text-xs text-amber-300">{micError}</p>}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {candlesRemaining > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void startMicrophoneBlow()}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white"
                    >
                      {micActive ? <MicOff className="w-4 h-4 text-rose-400" /> : <Mic className="w-4 h-4 text-violet-300" />}
                      {micActive ? 'Listening... Blow Now' : 'Use Microphone to Blow'}
                    </button>
                    <button
                      type="button"
                      onClick={extinguishAllCandles}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                    >
                      <Flame className="w-4 h-4" />
                      Blow Out Candles
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setScene(4)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                  >
                    Cut the Birthday Cake
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.section>
          )}

          {/* SCENE 4: CAKE CUTTING */}
          {scene === 4 && (
            <motion.section
              key="scene-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className="max-w-2xl w-full rounded-2xl bg-[#111025]/90 border border-white/10 p-6 md:p-10 text-center"
            >
              <p className="text-xs font-medium text-violet-300">Scene 4 · Cake Cutting</p>
              <h2 className="mt-2 font-display text-2xl md:text-4xl font-bold">
                {cakeCut ? 'Cheers to a sweet celebration' : 'Slice the birthday cake'}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                {cakeCut
                  ? `First slice dedicated to ${card.recipientName}.`
                  : 'Click the knife or the button below to cut the celebratory first slice.'}
              </p>

              <div className="mt-8 flex items-center justify-center min-h-[200px]">
                <div className="relative flex items-center justify-center">
                  <motion.div
                    animate={cakeCut ? { x: -14 } : { x: 0 }}
                    transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                  >
                    <svg width="200" height="160" viewBox="0 0 200 160" aria-hidden="true">
                      <ellipse cx="100" cy="142" rx="86" ry="12" fill="#1E1B4B" />
                      <rect x="30" y="64" width="140" height="74" rx="12" fill={theme.cakePrimary} />
                      <path
                        d="M30 74 Q48 88 66 74 Q84 88 102 74 Q120 88 138 74 Q156 88 170 74 L170 64 L30 64 Z"
                        fill={theme.cakeFrosting}
                      />
                    </svg>
                  </motion.div>
                  {cakeCut && (
                    <motion.div
                      initial={{ x: -20, y: -10, opacity: 0 }}
                      animate={{ x: 18, y: 8, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 160, damping: 16 }}
                      className="ml-2"
                    >
                      <svg width="78" height="90" viewBox="0 0 78 90" aria-hidden="true">
                        <polygon points="8,76 70,76 58,20 8,28" fill={theme.cakePrimary} />
                        <polygon points="8,28 58,20 52,12 8,20" fill={theme.cakeFrosting} />
                        <rect x="8" y="48" width="54" height="6" fill={theme.primaryColor} opacity="0.8" />
                      </svg>
                    </motion.div>
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-center">
                {!cakeCut ? (
                  <button
                    type="button"
                    onClick={handleCutCake}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                  >
                    <Scissors className="w-4 h-4" />
                    Cut the Cake
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setScene(5)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                  >
                    Explore Memory Gallery
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.section>
          )}

          {/* SCENE 5: MEMORY GALLERY */}
          {scene === 5 && (
            <motion.section
              key="scene-5"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className="max-w-3xl w-full rounded-2xl bg-[#111025]/90 border border-white/10 p-6 md:p-10 text-center"
            >
              <p className="text-xs font-medium text-violet-300">Scene 5 · Memory Gallery</p>
              <h2 className="mt-2 font-display text-2xl md:text-3xl font-bold">
                Captured moments together
              </h2>
              {card.memoriesText && (
                <p className="mt-2 text-sm text-slate-300 max-w-xl mx-auto">{card.memoriesText}</p>
              )}

              <div className="mt-7 flex items-center justify-center gap-4">
                <button
                  type="button"
                  aria-label="Previous memory photo"
                  disabled={galleryPhotos.length <= 1}
                  onClick={() =>
                    setPhotoIndex((prev) => (prev - 1 + galleryPhotos.length) % galleryPhotos.length)
                  }
                  className="p-3 rounded-full border border-white/15 bg-[#080711] hover:bg-white/10 disabled:opacity-30"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <motion.div
                  key={activePhoto.id}
                  initial={{ opacity: 0, scale: 0.96, rotate: -1.5 }}
                  animate={{ opacity: 1, scale: 1, rotate: -0.5 }}
                  transition={{ duration: 0.3 }}
                  className="w-full max-w-sm rounded-lg bg-white p-3.5 pb-6 text-slate-900 shadow-2xl"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded bg-slate-900">
                    <img
                      src={activePhoto.url}
                      alt={activePhoto.caption || `Birthday memory ${photoIndex + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="mt-4 text-sm font-medium text-slate-800 px-2">
                    {activePhoto.caption || `Memory ${photoIndex + 1} · For ${card.recipientName}`}
                  </p>
                </motion.div>

                <button
                  type="button"
                  aria-label="Next memory photo"
                  disabled={galleryPhotos.length <= 1}
                  onClick={() => setPhotoIndex((prev) => (prev + 1) % galleryPhotos.length)}
                  className="p-3 rounded-full border border-white/15 bg-[#080711] hover:bg-white/10 disabled:opacity-30"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {galleryPhotos.length > 1 && (
                <p className="mt-4 text-xs text-slate-400 tabular-nums">
                  Photo {photoIndex + 1} of {galleryPhotos.length}
                </p>
              )}

              <div className="mt-7 flex justify-center">
                <button
                  type="button"
                  onClick={() => setScene(6)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                >
                  Read Personal Letter
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.section>
          )}

          {/* SCENE 6: PERSONAL LETTER */}
          {scene === 6 && (
            <motion.section
              key="scene-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className="max-w-2xl w-full rounded-2xl bg-[#111025]/90 border border-white/10 p-6 md:p-10 text-center"
            >
              <p className="text-xs font-medium text-violet-300">Scene 6 · Personal Letter</p>
              <h2 className="mt-2 font-display text-2xl md:text-3xl font-bold">
                A letter from {card.senderName}
              </h2>

              {!envelopeOpen ? (
                <div className="mt-8 flex flex-col items-center">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      playChimeSound();
                      setEnvelopeOpen(true);
                    }}
                    className="w-full max-w-sm rounded-2xl border border-white/15 bg-gradient-to-br from-[#1C1838] to-[#111025] p-10 flex flex-col items-center gap-4 shadow-2xl cursor-pointer"
                  >
                    <div
                      className="w-16 h-16 rounded-full flex items-center justify-center shadow-lg"
                      style={{ backgroundColor: theme.primaryColor }}
                    >
                      <MailOpen className="w-7 h-7 text-white" />
                    </div>
                    <div>
                      <div className="font-display text-lg font-semibold text-white">
                        For {card.recipientName}
                      </div>
                      <div className="mt-1 text-xs text-slate-300">Tap to break the seal and read</div>
                    </div>
                  </motion.button>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 rounded-xl p-6 md:p-8 text-left shadow-2xl"
                  style={{
                    backgroundColor: theme.letterPaperBg,
                    color: theme.letterInkColor,
                  }}
                >
                  <p className="whitespace-pre-wrap text-sm md:text-base leading-relaxed font-sans">
                    {letterText.slice(0, typedLength)}
                    {typedLength < letterText.length && (
                      <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-current" />
                    )}
                  </p>

                  <div className="mt-6 pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-3">
                    {typedLength < letterText.length ? (
                      <button
                        type="button"
                        onClick={() => setTypedLength(letterText.length)}
                        className="text-xs font-medium underline opacity-75 hover:opacity-100"
                      >
                        Show full letter
                      </button>
                    ) : (
                      <span className="text-xs font-medium opacity-70">
                        Signed, {card.senderName}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setScene(7)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#080711] text-white text-xs font-semibold hover:opacity-90"
                    >
                      Final Celebration
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.section>
          )}

          {/* SCENE 7: FINAL CELEBRATION */}
          {scene === 7 && (
            <motion.section
              key="scene-7"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="max-w-2xl w-full rounded-2xl bg-[#111025]/92 border border-white/10 p-8 md:p-12 text-center shadow-2xl"
            >
              <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#8B5CF6] to-[#EC4899] flex items-center justify-center mb-5">
                <Heart className="w-7 h-7 text-white" />
              </div>
              <p className="text-xs font-medium text-violet-300">Happy Birthday, {card.recipientName}</p>
              <h2 className="mt-3 font-display text-3xl md:text-5xl font-bold tracking-tight text-balance">
                {theme.sceneFinalHeadline}
              </h2>
              {card.wishes && (
                <p className="mt-5 text-base md:text-lg text-slate-200 leading-relaxed">
                  &ldquo;{card.wishes}&rdquo;
                </p>
              )}
              <p className="mt-4 text-sm text-slate-400">
                Crafted with WishCraft by {card.senderName} · {card.relationship}
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white"
                >
                  <RotateCcw className="w-4 h-4" />
                  Replay Surprise
                </button>
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                >
                  Create Your Own Surprise
                </Link>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Scene Stepper */}
      <footer className="relative z-20 px-6 py-4 border-t border-white/10 bg-[#080711]/85 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScene(s)}
              aria-label={`Jump to scene ${s}`}
              className={`h-2 rounded-full transition-all ${
                scene === s ? 'w-7 bg-[#EC4899]' : 'w-2 bg-white/25 hover:bg-white/45'
              }`}
            />
          ))}
        </div>
        <span className="text-xs text-slate-400 tabular-nums">
          {scene} / 7
        </span>
      </footer>
    </div>
  );
}
