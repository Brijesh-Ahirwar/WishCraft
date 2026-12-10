import {
  ArrowRight,
  ChevronDown,
  Globe,
  Image as ImageIcon,
  Lock,
  Music,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { ThreeParticleCanvas } from '../components/ThreeParticleCanvas';
import { useAuth } from '../context/AuthContext';
import { THEME_LIST } from '../data/themes';

const FEATURES = [
  {
    icon: Sparkles,
    title: '01. Seven-Scene Interactive Story',
    description:
      'Guide your recipient from a 3D particle welcome through balloon popping, microphone-reactive birthday candles, cake cutting, and a Polaroid gallery.',
  },
  {
    icon: ImageIcon,
    title: '02. Compressed Cloud Photo Galleries',
    description:
      'Upload and reorder up to 15 memories with captions. Photographs are resized in-browser and served securely over Firebase Cloud Storage.',
  },
  {
    icon: Music,
    title: '03. Original Soundtracks & Effects',
    description:
      'Pair every surprise with warm studio-synthesised loops and crisp celebratory sound effects powered by Howler.js.',
  },
  {
    icon: QrCode,
    title: '04. Instant URL & QR Keepsakes',
    description:
      'Publish in one click to receive a clean wishcraft link, downloadable PNG QR code for printed gifts, and direct WhatsApp sharing.',
  },
  {
    icon: Lock,
    title: '05. Passcode & Countdown Controls',
    description:
      'Protect private surprises with a server-hashed passcode, schedule an unlock countdown, or set an automatic expiration date.',
  },
  {
    icon: Globe,
    title: '06. Zero-Login Visitor Access',
    description:
      'Anyone you share the link with can open the full interactive experience on iPhone, Android, tablet, or desktop without creating an account.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Choose a Visual World',
    body: 'Pick from five distinct art-directed themes: Classic Celebration, Romantic Memories, Best Friend Forever, Galaxy Dreams, or Cute & Sweet.',
  },
  {
    step: '02',
    title: 'Add Photos, Letter & Music',
    body: 'Upload favourite photographs with captions, write your heartfelt letter, and audition curated background music.',
  },
  {
    step: '03',
    title: 'Preview & Publish Live',
    body: 'Walk through all seven interactive scenes in preview mode, then publish to generate your unique link and QR code.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'I built a Galaxy Dreams surprise for my sister while she was studying abroad. Watching her blow out the candles over video call made the entire room tear up.',
    name: 'Meera Kulkarni',
    role: 'Product Designer · Bengaluru',
  },
  {
    quote:
      'Printing the WishCraft QR code inside a handwritten card turned a simple dinner into a twenty-minute interactive walkthrough of our favourite travel photos.',
    name: 'Daniel & Sofia Mercer',
    role: 'Architects · London',
  },
  {
    quote:
      'Most birthday tools look cluttered or generic. WishCraft felt calm, cinematic, and personal from the very first balloon pop to the final letter.',
    name: 'Rohan Deshmukh',
    role: 'Software Engineer · Toronto',
  },
];

const FAQS = [
  {
    q: 'Do recipients need a WishCraft account to view their birthday surprise?',
    a: 'No. Every published surprise opens directly from its unique link on mobile or desktop without requiring sign-up or login.',
  },
  {
    q: 'Can I edit my birthday website after publishing it?',
    a: 'Yes. Open your Dashboard at any time to update photos, rewrite your letter, switch themes, change the passcode, or unpublish the link.',
  },
  {
    q: 'How does the candle-blowing interaction work if someone has no microphone?',
    a: 'Visitors can blow gently into their device microphone or tap the Blow Out Candles button—and even click individual flames—so every device works smoothly.',
  },
  {
    q: 'How are photographs stored and protected?',
    a: 'Photographs are compressed cleanly before upload and stored in Firebase Cloud Storage. Private drafts remain strictly invisible to anyone except you.',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#080711] text-white">
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-white/10">
        <ThreeParticleCanvas
          colors={['#8B5CF6', '#EC4899', '#6366F1', '#FDE68A']}
          intensity="balanced"
          className="absolute inset-0 z-0 opacity-55"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-6 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-violet-300">
              Interactive Birthday Experience Builder
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold leading-[1.08] tracking-tight text-balance">
              Make Their Birthday Unforgettable.
            </h1>
            <p className="mt-6 max-w-2xl text-base md:text-lg text-slate-300 leading-relaxed">
              Create beautiful interactive birthday surprises with personalised messages, memories,
              photographs, music and magical animations.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/create' : '/auth?redirect=/create'}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm md:text-base font-semibold text-white shadow-xl shadow-purple-500/25 hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                Create Your Surprise
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#templates"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/15 bg-[#111025] hover:bg-white/10 text-sm md:text-base font-medium text-white transition-colors whitespace-nowrap"
              >
                Explore Templates
              </a>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
              <span className="whitespace-nowrap">5 Bespoke Themes</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">7 Interactive Scenes</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="whitespace-nowrap">Instant QR & WhatsApp Sharing</span>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="relative w-full rounded-2xl overflow-hidden border border-white/10 bg-[#111025] shadow-2xl flex flex-col justify-between"
            >
              <div className="relative flex-1 min-h-[280px]">
                <img
                  src="/src/assets/images/hero_gift_box_1796900675515.jpg"
                  alt="Luminous crystal birthday gift box opening with golden particles"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080711] via-[#080711]/30 to-transparent" />
              </div>
              <div className="p-6 flex items-center justify-between gap-4 border-t border-white/10 bg-[#111025]">
                <div>
                  <div className="font-display text-base font-semibold text-white">
                    Preview Live Experience
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Galaxy Dreams · Riya&rsquo;s 7-Scene Keepsake
                  </div>
                </div>
                <Link
                  to="/birthday/riya-x82kq"
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                >
                  Open Demo
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* TEMPLATES SECTION */}
      <section id="templates" className="mx-auto max-w-7xl px-6 py-20 border-b border-white/10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-sm font-medium text-violet-300">Five Complete Worlds</p>
            <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
              Curated templates with distinct atmosphere
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-300 leading-relaxed">
            Every theme adapts all seven interactive scenes—from particle physics and cake frosting
            to stationery paper and celebration confetti.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {THEME_LIST.map((theme, idx) => (
            <article
              key={theme.id}
              className={`rounded-2xl bg-[#111025] border border-white/10 overflow-hidden flex flex-col justify-between ${
                idx === 0 ? 'lg:col-span-2' : ''
              }`}
            >
              <div className={`relative overflow-hidden ${idx === 0 ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}>
                <img
                  src={theme.imageUrl}
                  alt={theme.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111025] via-transparent to-transparent" />
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {theme.subtitle}
                  </div>
                  <h3 className="mt-1.5 font-display text-xl font-semibold text-white">
                    {theme.name}
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    {theme.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-4">
                  <Link
                    to={user ? `/create?theme=${theme.id}` : `/auth?redirect=/create?theme=${theme.id}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-white transition-colors"
                  >
                    Use This Template
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to={theme.id === 'romantic' ? '/birthday/demo-romantic' : '/birthday/riya-x82kq'}
                    className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
                  >
                    Live Preview
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-20 border-b border-white/10">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-medium text-pink-400">Built for Thoughtful Gifting</p>
          <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
            Everything required to craft a memorable surprise
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl bg-[#111025] border border-white/10 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mb-5">
                    <Icon className="w-5 h-5 text-violet-300" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">{feat.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20 border-b border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-indigo-300">How It Works</p>
            <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
              From idea to shareable link in three calm steps
            </h2>
            <p className="mt-4 text-sm md:text-base text-slate-300 leading-relaxed">
              Our guided creation studio saves drafts securely to your account so you can refine
              photos and letters across sessions before publishing.
            </p>
            <Link
              to={user ? '/create' : '/auth?redirect=/create'}
              className="mt-7 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
            >
              Start Building Now
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-5">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-[#111025] border border-white/10 p-6 flex items-start gap-5"
              >
                <span className="font-mono text-lg font-semibold text-violet-300 tabular-nums shrink-0">
                  {item.step}
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* EXPERIENCE PREVIEW & TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-6 py-20 border-b border-white/10">
        <div className="rounded-2xl bg-[#111025] border border-white/10 p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-16">
          <div className="lg:col-span-7">
            <p className="text-sm font-medium text-violet-300">Interactive Walkthrough</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
              Try a live 7-scene birthday website right now
            </h2>
            <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
              Pop balloons, blow out candles, slice the birthday cake, browse Polaroids, and unseal a
              personal letter in Riya&rsquo;s live showcase.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
            <Link
              to="/birthday/riya-x82kq"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
            >
              Launch Galaxy Demo
            </Link>
            <Link
              to="/birthday/demo-romantic"
              className="px-6 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white"
            >
              Launch Romantic Demo
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="rounded-2xl bg-[#111025] border border-white/10 p-6 flex flex-col justify-between"
            >
              <p className="text-sm text-slate-200 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
              <footer className="mt-6 pt-4 border-t border-white/10">
                <div className="font-display text-sm font-semibold text-white">{t.name}</div>
                <div className="text-xs text-slate-400 mt-0.5">{t.role}</div>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="mx-auto max-w-4xl px-6 py-20">
        <div className="text-center mb-10">
          <p className="text-sm font-medium text-violet-300">Questions & Answers</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl bg-[#111025] border border-white/10 overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left text-sm md:text-base font-medium text-white hover:bg-white/5 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <Footer />
    </div>
  );
}
