import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  MessageCircle,
  Pause,
  Play,
  Trash2,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { BirthdayExperienceEngine } from '../components/BirthdayExperienceEngine';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { MUSIC_TRACKS } from '../data/musicTracks';
import { THEME_LIST, THEMES } from '../data/themes';
import { playMusicTrack, stopMusicTrack } from '../lib/audioEngine';
import { getCardById, saveCard } from '../lib/firestoreService';
import { deleteCardPhoto, uploadCardPhoto } from '../lib/storage';
import type { BirthdayCard, CardDraft, ThemeId } from '../types/wishcraft';
import { buildWhatsAppShareUrl, generateSlug, validateWizardStep } from '../utils/wishcraftLogic';

const STEPS = [
  { num: 1, label: 'Template' },
  { num: 2, label: 'Details' },
  { num: 3, label: 'Photos' },
  { num: 4, label: 'Message' },
  { num: 5, label: 'Music' },
  { num: 6, label: 'Customise' },
  { num: 7, label: 'Preview' },
  { num: 8, label: 'Publish' },
];

export function WizardPage() {
  const { id: editId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { authReady, user } = useAuth();

  const initialTheme = (searchParams.get('theme') as ThemeId) || 'galaxy';
  const validInitialTheme: ThemeId = THEMES[initialTheme] ? initialTheme : 'galaxy';

  const [cardId] = useState(() => editId || uuidv4());
  const [step, setStep] = useState(1);
  const [loadingExisting, setLoadingExisting] = useState(Boolean(editId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Photo upload state
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');

  // Music audition state
  const [auditionId, setAuditionId] = useState<string | null>(null);

  // Published result state
  const [publishedCard, setPublishedCard] = useState<BirthdayCard | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [draft, setDraft] = useState<CardDraft>({
    id: cardId,
    slug: '',
    recipientName: '',
    senderName: '',
    relationship: 'Best Friend',
    birthdayDate: new Date().toISOString().slice(0, 10),
    introText: '',
    themeId: validInitialTheme,
    wishes: '',
    letter: '',
    memoriesText: '',
    photos: [],
    musicId: 'midnight-chimes',
    customization: {
      backgroundStyle: 'nebula',
      accentColor: THEMES[validInitialTheme].primaryColor,
      animationIntensity: 'balanced',
      showCountdown: false,
    },
    published: false,
    passwordPlain: '',
    hasPassword: false,
    passwordHash: '',
    expiresAt: '',
  });

  useEffect(() => {
    if (authReady && !user) {
      navigate('/auth?redirect=/create', { replace: true });
    }
  }, [authReady, user, navigate]);

  useEffect(() => {
    if (!editId || !user) return;
    let active = true;
    setLoadingExisting(true);
    getCardById(editId)
      .then((existing) => {
        if (!active) return;
        if (existing) {
          setDraft({
            id: existing.id,
            slug: existing.slug,
            recipientName: existing.recipientName,
            senderName: existing.senderName,
            relationship: existing.relationship,
            birthdayDate: existing.birthdayDate,
            introText: existing.introText,
            themeId: existing.themeId,
            wishes: existing.wishes,
            letter: existing.letter,
            memoriesText: existing.memoriesText,
            photos: existing.photos || [],
            musicId: existing.musicId || 'midnight-chimes',
            customization: existing.customization,
            published: existing.published,
            passwordPlain: '',
            hasPassword: existing.hasPassword,
            passwordHash: existing.passwordHash,
            expiresAt: existing.expiresAt || '',
          });
        }
      })
      .finally(() => {
        if (active) setLoadingExisting(false);
      });
    return () => {
      active = false;
    };
  }, [editId, user]);

  useEffect(() => {
    return () => {
      stopMusicTrack();
    };
  }, []);

  useEffect(() => {
    if (!publishedCard) return;
    const url = `${window.location.origin}/birthday/${publishedCard.slug}`;
    QRCode.toDataURL(url, { width: 280, margin: 2 })
      .then((d) => setQrDataUrl(d))
      .catch(() => {});
  }, [publishedCard]);

  if (!authReady || loadingExisting) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
          Loading studio...
        </div>
      </div>
    );
  }

  if (!user) return null;

  const updateDraft = <K extends keyof CardDraft>(key: K, value: CardDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleNext = () => {
    const result = validateWizardStep(step, draft);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (step === 2 && !draft.slug) {
      updateDraft('slug', generateSlug(draft.recipientName));
    }
    stopMusicTrack();
    setAuditionId(null);
    setStep((s) => Math.min(8, s + 1));
  };

  const handleBack = () => {
    setErrors({});
    stopMusicTrack();
    setAuditionId(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadError('');

    try {
      const remaining = 15 - draft.photos.length;
      if (remaining <= 0) {
        setUploadError('Maximum 15 photographs per surprise.');
        return;
      }

      const selected = Array.from(files).slice(0, remaining);
      for (const file of selected) {
        try {
          setUploadProgress(5);
          const uploaded = await uploadCardPhoto(user.uid, cardId, file, (pct) => {
            setUploadProgress(pct);
          });
          setDraft((prev) => ({
            ...prev,
            photos: [...prev.photos, uploaded],
          }));
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Photo upload failed.';
          setUploadError(`${file.name}: ${msg}`);
        } finally {
          setUploadProgress(null);
        }
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleDeletePhoto = async (index: number) => {
    const target = draft.photos[index];
    if (target?.storagePath) {
      await deleteCardPhoto(target.storagePath);
    }
    setDraft((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const movePhoto = (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= draft.photos.length) return;
    setDraft((prev) => {
      const next = [...prev.photos];
      const [item] = next.splice(index, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, photos: next };
    });
  };

  const toggleAudition = (trackId: string) => {
    if (auditionId === trackId) {
      stopMusicTrack();
      setAuditionId(null);
    } else {
      playMusicTrack(trackId);
      setAuditionId(trackId);
    }
  };

  const handlePersist = async (publishNow: boolean) => {
    setSaveError('');
    setSaving(true);
    try {
      const saved = await saveCard(
        user.uid,
        user.email || 'user@wishcraft.app',
        {
          ...draft,
          slug: draft.slug || generateSlug(draft.recipientName),
          published: publishNow,
        },
        publishedCard?.id || editId,
      );
      setPublishedCard(saved);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save surprise.');
    } finally {
      setSaving(false);
    }
  };

  // Full-screen Preview Mode in Step 7
  if (step === 7) {
    const previewCard: BirthdayCard = {
      id: cardId,
      ownerUid: user.uid,
      slug: draft.slug || generateSlug(draft.recipientName || 'friend'),
      recipientName: draft.recipientName || 'Friend',
      senderName: draft.senderName || user.displayName || 'You',
      relationship: draft.relationship || 'Friend',
      birthdayDate: draft.birthdayDate,
      introText: draft.introText,
      themeId: draft.themeId,
      wishes: draft.wishes,
      letter: draft.letter,
      memoriesText: draft.memoriesText,
      photos: draft.photos,
      musicId: draft.musicId,
      customization: draft.customization,
      published: draft.published,
      hasPassword: Boolean(draft.passwordPlain || draft.hasPassword),
      passwordHash: draft.passwordHash,
      expiresAt: draft.expiresAt,
    };

    return (
      <div className="relative">
        <BirthdayExperienceEngine
          card={previewCard}
          previewMode
          onExitPreview={() => setStep(6)}
        />
        <div className="fixed bottom-16 right-6 z-40">
          <button
            type="button"
            onClick={() => setStep(8)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white shadow-2xl"
          >
            Continue to Publish
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const publicUrl = publishedCard
    ? `${window.location.origin}/birthday/${publishedCard.slug}`
    : '';

  return (
    <div className="min-h-screen bg-[#080711] text-white flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-5xl px-6 py-10">
        {/* Stepper Header */}
        <div className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
                {editId ? 'Edit Birthday Surprise' : 'Create a Birthday Surprise'}
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Step {step} of 8 · {STEPS[step - 1].label}
              </p>
            </div>
            <Link
              to="/dashboard"
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              Back to Dashboard
            </Link>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {STEPS.map((s) => (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num <= step) setStep(s.num);
                }}
                disabled={s.num > step}
                className={`px-2 py-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                  step === s.num
                    ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                    : s.num < step
                      ? 'bg-[#111025] border-white/15 text-slate-200 hover:border-white/30'
                      : 'bg-[#080711] border-white/5 text-slate-500 cursor-not-allowed'
                }`}
              >
                {s.num}. {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Wizard Card Body */}
        <div className="rounded-2xl bg-[#111025] border border-white/10 p-6 md:p-8">
          {/* STEP 1: SELECT TEMPLATE */}
          {step === 1 && (
            <div>
              <h2 className="font-display text-xl font-semibold">Select a Visual Template</h2>
              <p className="mt-1 text-sm text-slate-400">
                Choose the aesthetic world that best fits your recipient.
              </p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {THEME_LIST.map((t) => {
                  const selected = draft.themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        updateDraft('themeId', t.id);
                        updateDraft('customization', {
                          ...draft.customization,
                          accentColor: t.primaryColor,
                        });
                      }}
                      className={`text-left rounded-xl overflow-hidden border transition-all ${
                        selected
                          ? 'border-[#EC4899] ring-2 ring-[#EC4899]/40 bg-[#181534]'
                          : 'border-white/10 bg-[#080711] hover:border-white/25'
                      }`}
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <img
                          src={t.imageUrl}
                          alt={t.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-semibold text-white text-sm">
                            {t.name}
                          </span>
                          {selected && <Check className="w-4 h-4 text-pink-400 shrink-0" />}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{t.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: PERSONAL DETAILS */}
          {step === 2 && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h2 className="font-display text-xl font-semibold">Personal Details</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Tell us who we are celebrating.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="recipientName" className="block text-xs font-medium text-slate-300">
                    Recipient Name *
                  </label>
                  <input
                    id="recipientName"
                    type="text"
                    maxLength={80}
                    value={draft.recipientName}
                    onChange={(e) => updateDraft('recipientName', e.target.value)}
                    placeholder="e.g. Riya"
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  {errors.recipientName && (
                    <p className="mt-1 text-xs text-rose-400">{errors.recipientName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="senderName" className="block text-xs font-medium text-slate-300">
                    Your Name (Sender) *
                  </label>
                  <input
                    id="senderName"
                    type="text"
                    maxLength={80}
                    value={draft.senderName}
                    onChange={(e) => updateDraft('senderName', e.target.value)}
                    placeholder="e.g. Aarav"
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  {errors.senderName && (
                    <p className="mt-1 text-xs text-rose-400">{errors.senderName}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="relationship" className="block text-xs font-medium text-slate-300">
                    Relationship *
                  </label>
                  <input
                    id="relationship"
                    type="text"
                    maxLength={60}
                    value={draft.relationship}
                    onChange={(e) => updateDraft('relationship', e.target.value)}
                    placeholder="Best Friend, Partner, Sister..."
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  {errors.relationship && (
                    <p className="mt-1 text-xs text-rose-400">{errors.relationship}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="birthdayDate" className="block text-xs font-medium text-slate-300">
                    Birthday Date *
                  </label>
                  <input
                    id="birthdayDate"
                    type="date"
                    value={draft.birthdayDate}
                    onChange={(e) => updateDraft('birthdayDate', e.target.value)}
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  {errors.birthdayDate && (
                    <p className="mt-1 text-xs text-rose-400">{errors.birthdayDate}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="introText" className="block text-xs font-medium text-slate-300">
                  Welcome Introduction
                </label>
                <textarea
                  id="introText"
                  rows={3}
                  maxLength={500}
                  value={draft.introText}
                  onChange={(e) => updateDraft('introText', e.target.value)}
                  placeholder="A short opening line displayed on the welcome screen..."
                  className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
            </div>
          )}

          {/* STEP 3: UPLOAD PHOTOS */}
          {step === 3 && (
            <div>
              <h2 className="font-display text-xl font-semibold">Upload Memory Photographs</h2>
              <p className="mt-1 text-sm text-slate-400">
                Add up to 15 photos. Images are automatically compressed and saved securely to your surprise.
              </p>

              <label className="mt-6 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/20 bg-[#080711] p-8 cursor-pointer hover:border-[#8B5CF6] transition-colors">
                <Upload className="w-7 h-7 text-violet-300 mb-3" />
                <span className="text-sm font-semibold text-white">
                  Choose photographs to upload
                </span>
                <span className="mt-1 text-xs text-slate-400">
                  JPEG, PNG, WebP, or GIF · Up to 10 MB per file
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
                  multiple
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />
              </label>

              {uploadProgress !== null && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-300 mb-1 tabular-nums">
                    <span>Uploading compressed photo...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#EC4899]"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
                  {uploadError}
                </div>
              )}

              {draft.photos.length > 0 && (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {draft.photos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="rounded-xl bg-[#080711] border border-white/10 overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
                        <img
                          src={photo.url}
                          alt={photo.caption || `Uploaded memory ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3 space-y-2.5">
                        <input
                          type="text"
                          maxLength={200}
                          value={photo.caption}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraft((prev) => ({
                              ...prev,
                              photos: prev.photos.map((p, i) =>
                                i === idx ? { ...p, caption: val } : p,
                              ),
                            }));
                          }}
                          placeholder="Add photo caption..."
                          className="w-full rounded-lg bg-[#111025] border border-white/10 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Move photo up"
                              disabled={idx === 0}
                              onClick={() => movePhoto(idx, -1)}
                              className="p-1.5 rounded border border-white/10 text-slate-300 hover:bg-white/5 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move photo down"
                              disabled={idx === draft.photos.length - 1}
                              onClick={() => movePhoto(idx, 1)}
                              className="p-1.5 rounded border border-white/10 text-slate-300 hover:bg-white/5 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove photo ${idx + 1}`}
                            onClick={() => void handleDeletePhoto(idx)}
                            className="p-1.5 rounded border border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: PERSONAL MESSAGE */}
          {step === 4 && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h2 className="font-display text-xl font-semibold">Personal Message & Memories</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Write the birthday wishes and envelope letter that appear in the final scenes.
                </p>
              </div>

              <div>
                <label htmlFor="wishes" className="block text-xs font-medium text-slate-300">
                  Birthday Wishes (Shown on Final Celebration)
                </label>
                <textarea
                  id="wishes"
                  rows={3}
                  maxLength={2000}
                  value={draft.wishes}
                  onChange={(e) => updateDraft('wishes', e.target.value)}
                  placeholder="Wishing you a year full of adventure, peace, and laughter..."
                  className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label htmlFor="letter" className="block text-xs font-medium text-slate-300">
                  Personal Letter (Sealed inside the Scene 6 Envelope) *
                </label>
                <textarea
                  id="letter"
                  rows={6}
                  maxLength={6000}
                  value={draft.letter}
                  onChange={(e) => updateDraft('letter', e.target.value)}
                  placeholder="Dear friend, looking back on all our favourite memories..."
                  className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                />
                {errors.letter && <p className="mt-1 text-xs text-rose-400">{errors.letter}</p>}
              </div>

              <div>
                <label htmlFor="memoriesText" className="block text-xs font-medium text-slate-300">
                  Shared Memories Highlight
                </label>
                <input
                  id="memoriesText"
                  type="text"
                  maxLength={2000}
                  value={draft.memoriesText}
                  onChange={(e) => updateDraft('memoriesText', e.target.value)}
                  placeholder="Late-night drives, monsoon coffee runs, and summer concerts..."
                  className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
            </div>
          )}

          {/* STEP 5: MUSIC */}
          {step === 5 && (
            <div>
              <h2 className="font-display text-xl font-semibold">Background Soundtrack</h2>
              <p className="mt-1 text-sm text-slate-400">
                Audition and choose an original WishCraft soundtrack loop for the birthday experience.
              </p>

              <div className="mt-6 space-y-3">
                {MUSIC_TRACKS.map((track) => {
                  const selected = draft.musicId === track.id;
                  const playing = auditionId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                        selected
                          ? 'bg-[#181534] border-[#8B5CF6]'
                          : 'bg-[#080711] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => toggleAudition(track.id)}
                          aria-label={playing ? `Pause ${track.title}` : `Preview ${track.title}`}
                          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
                        >
                          {playing ? (
                            <Pause className="w-4 h-4 text-pink-400" />
                          ) : (
                            <Play className="w-4 h-4 text-white ml-0.5" />
                          )}
                        </button>
                        <div>
                          <div className="font-display text-sm font-semibold text-white">
                            {track.title}
                          </div>
                          <div className="text-xs text-slate-400">
                            {track.composer} · {track.mood} · {track.durationLabel}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateDraft('musicId', track.id)}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                          selected
                            ? 'bg-[#8B5CF6] text-white'
                            : 'border border-white/15 text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        {selected ? 'Selected' : 'Select Track'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 6: CUSTOMISATION */}
          {step === 6 && (
            <div className="space-y-6 max-w-2xl">
              <div>
                <h2 className="font-display text-xl font-semibold">Customisation & Privacy</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Fine-tune animations, link slug, countdown lock, or passcode protection.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="custom-slug" className="block text-xs font-medium text-slate-300">
                    Public URL Slug
                  </label>
                  <input
                    id="custom-slug"
                    type="text"
                    maxLength={100}
                    value={draft.slug}
                    onChange={(e) =>
                      updateDraft(
                        'slug',
                        e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                      )
                    }
                    placeholder="riya-x82kq"
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 font-mono text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  {errors.slug && <p className="mt-1 text-xs text-rose-400">{errors.slug}</p>}
                </div>

                <div>
                  <label htmlFor="anim-intensity" className="block text-xs font-medium text-slate-300">
                    Particle Animation Intensity
                  </label>
                  <select
                    id="anim-intensity"
                    value={draft.customization.animationIntensity}
                    onChange={(e) =>
                      updateDraft('customization', {
                        ...draft.customization,
                        animationIntensity: e.target.value as 'subtle' | 'balanced' | 'vibrant',
                      })
                    }
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="subtle">Subtle & Calm</option>
                    <option value="balanced">Balanced</option>
                    <option value="vibrant">Vibrant Celebration</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="bg-style" className="block text-xs font-medium text-slate-300">
                    Backdrop Style
                  </label>
                  <select
                    id="bg-style"
                    value={draft.customization.backgroundStyle}
                    onChange={(e) =>
                      updateDraft('customization', {
                        ...draft.customization,
                        backgroundStyle: e.target.value as 'nebula' | 'velvet' | 'starlight' | 'aurora',
                      })
                    }
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="nebula">Deep Nebula</option>
                    <option value="velvet">Midnight Velvet</option>
                    <option value="starlight">Starlight Horizon</option>
                    <option value="aurora">Aurora Glow</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="accent-color" className="block text-xs font-medium text-slate-300">
                    Accent Color
                  </label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <input
                      id="accent-color"
                      type="color"
                      value={draft.customization.accentColor}
                      onChange={(e) =>
                        updateDraft('customization', {
                          ...draft.customization,
                          accentColor: e.target.value,
                        })
                      }
                      className="h-11 w-14 rounded-lg bg-[#080711] border border-white/15 p-1 cursor-pointer"
                    />
                    <span className="font-mono text-xs text-slate-300">
                      {draft.customization.accentColor}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="passwordPlain" className="block text-xs font-medium text-slate-300">
                    Optional Passcode Protection
                  </label>
                  <input
                    id="passwordPlain"
                    type="password"
                    value={draft.passwordPlain}
                    onChange={(e) => updateDraft('passwordPlain', e.target.value)}
                    placeholder={
                      draft.hasPassword ? 'Passcode set (enter new to replace)' : 'Leave blank for open link'
                    }
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  {errors.passwordPlain && (
                    <p className="mt-1 text-xs text-rose-400">{errors.passwordPlain}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="expiresAt" className="block text-xs font-medium text-slate-300">
                    Optional Expiration Date
                  </label>
                  <input
                    id="expiresAt"
                    type="date"
                    value={draft.expiresAt}
                    onChange={(e) => updateDraft('expiresAt', e.target.value)}
                    className="mt-1.5 w-full rounded-xl bg-[#080711] border border-white/15 px-4 py-3 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.customization.showCountdown}
                  onChange={(e) =>
                    updateDraft('customization', {
                      ...draft.customization,
                      showCountdown: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-[#8B5CF6]"
                />
                <span className="text-sm text-slate-200">
                  Show live countdown screen before the birthday date arrives
                </span>
              </label>
            </div>
          )}

          {/* STEP 8: PUBLISH */}
          {step === 8 && (
            <div>
              {!publishedCard ? (
                <div className="max-w-xl space-y-5">
                  <h2 className="font-display text-2xl font-bold">Ready to Save & Publish</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Publish immediately to generate your shareable public URL and QR code, or save as a private draft to finish later.
                  </p>

                  <div className="rounded-xl bg-[#080711] border border-white/10 p-5 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Recipient</span>
                      <span className="font-medium text-white">{draft.recipientName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Theme</span>
                      <span className="font-medium text-white">{THEMES[draft.themeId].name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Photos uploaded</span>
                      <span className="font-medium text-white tabular-nums">{draft.photos.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Public slug</span>
                      <span className="font-mono text-xs text-violet-300">{draft.slug}</span>
                    </div>
                  </div>

                  {saveError && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
                      {saveError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePersist(true)}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                    >
                      {saving ? 'Publishing...' : 'Publish Live Now'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePersist(false)}
                      className="px-5 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white disabled:opacity-60"
                    >
                      Save as Draft
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                  <div className="md:col-span-7 space-y-4">
                    <h2 className="font-display text-2xl font-bold">
                      {publishedCard.published
                        ? `${publishedCard.recipientName}'s Surprise is Live`
                        : 'Draft Saved to Your Dashboard'}
                    </h2>
                    <p className="text-sm text-slate-300">
                      {publishedCard.published
                        ? 'Anyone with this link can now experience all seven interactive scenes.'
                        : 'Your draft is private. You can publish it anytime from your dashboard.'}
                    </p>

                    {!publishedCard.published && (
                      <div className="flex flex-wrap gap-3 pt-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handlePersist(true)}
                          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                        >
                          {saving ? 'Publishing...' : 'Publish Live Now'}
                        </button>
                        <Link
                          to="/dashboard"
                          className="px-5 py-2.5 rounded-xl border border-white/15 text-sm font-medium text-slate-200 hover:bg-white/5"
                        >
                          Go to Dashboard
                        </Link>
                      </div>
                    )}

                    {publishedCard.published && (
                      <>
                        <div className="flex items-center gap-2 rounded-xl bg-[#080711] border border-white/10 px-4 py-3">
                          <span className="font-mono text-xs text-slate-200 truncate flex-1">
                            {publicUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(publicUrl);
                              setCopiedUrl(true);
                              window.setTimeout(() => setCopiedUrl(false), 2000);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium"
                          >
                            {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedUrl ? 'Copied' : 'Copy Link'}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-3 pt-2">
                          <Link
                            to={`/birthday/${publishedCard.slug}`}
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
                          >
                            Open Birthday Website
                          </Link>
                          <a
                            href={buildWhatsAppShareUrl(publishedCard.recipientName, publicUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white"
                          >
                            <MessageCircle className="w-4 h-4" />
                            Share on WhatsApp
                          </a>
                          <Link
                            to="/dashboard"
                            className="px-5 py-2.5 rounded-xl border border-white/15 text-sm font-medium text-slate-200 hover:bg-white/5"
                          >
                            Go to Dashboard
                          </Link>
                        </div>
                      </>
                    )}
                  </div>

                  {publishedCard.published && (
                    <div className="md:col-span-5 flex flex-col items-center rounded-2xl bg-[#080711] border border-white/10 p-6">
                      {qrDataUrl && (
                        <div className="bg-white p-3 rounded-xl">
                          <img src={qrDataUrl} alt="Birthday QR code" className="w-44 h-44" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!qrDataUrl) return;
                          const a = document.createElement('a');
                          a.href = qrDataUrl;
                          a.download = `wishcraft-${publishedCard.slug}-qr.png`;
                          a.click();
                        }}
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-white hover:bg-white/5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download QR PNG
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Wizard Footer Controls */}
          {!publishedCard && (
            <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleBack}
                disabled={step === 1}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-30"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>

              {step < 8 && (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white hover:opacity-95"
                >
                  {step === 6 ? (
                    <>
                      <Eye className="w-4 h-4" />
                      Full Experience Preview
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
