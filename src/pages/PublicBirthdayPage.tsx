import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BirthdayExperienceEngine } from '../components/BirthdayExperienceEngine';
import { getPublishedCardBySlug } from '../lib/firestoreService';
import type { BirthdayCard } from '../types/wishcraft';

export function PublicBirthdayPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const autostart = searchParams.get('autostart') === '1';

  const [card, setCard] = useState<BirthdayCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getPublishedCardBySlug(slug)
      .then((found) => {
        if (!active) return;
        setCard(found);
        if (found) {
          document.title = `Happy Birthday, ${found.recipientName} — WishCraft`;
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load surprise.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      document.title = 'WishCraft — Create Moments That Last Forever';
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-300">Unwrapping your birthday surprise...</p>
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#111025] border border-white/10 p-8 text-center">
          <h1 className="font-display text-2xl font-bold">Birthday Surprise Not Found</h1>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            {error || 'This link may be unpublished or the address might be typed incorrectly.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
            >
              Visit WishCraft
            </Link>
            <Link
              to="/birthday/riya-x82kq"
              className="px-5 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              View Live Demo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <BirthdayExperienceEngine card={card} autostart={autostart} />;
}
