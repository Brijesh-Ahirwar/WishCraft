import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Plus,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { ShareModal } from '../components/ShareModal';
import { useAuth } from '../context/AuthContext';
import { THEMES } from '../data/themes';
import {
  deleteCard,
  listUserCards,
  toggleCardPublished,
  updateUserDisplayName,
} from '../lib/firestoreService';
import type { BirthdayCard, ThemeId } from '../types/wishcraft';
import { filterAndSortCards } from '../utils/wishcraftLogic';

export function DashboardPage() {
  const { authReady, user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [cards, setCards] = useState<BirthdayCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [themeFilter, setThemeFilter] = useState<ThemeId | 'all'>('all');

  const [shareCard, setShareCard] = useState<BirthdayCard | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');

  useEffect(() => {
    if (authReady && !user) {
      navigate('/auth?redirect=/dashboard', { replace: true });
    }
  }, [authReady, user, navigate]);

  useEffect(() => {
    if (profile?.displayName) setNameInput(profile.displayName);
  }, [profile?.displayName]);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setLoading(true);
    listUserCards(user.uid)
      .then((list) => {
        if (active) setCards(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
          Loading dashboard...
        </div>
      </div>
    );
  }

  if (!user) return null;

  const filteredCards = filterAndSortCards(cards, search, statusFilter, themeFilter);
  const publishedCount = cards.filter((c) => c.published).length;
  const draftCount = cards.length - publishedCount;

  const handleTogglePublish = async (card: BirthdayCard) => {
    const nextState = await toggleCardPublished(card, user.email || '');
    setCards((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, published: nextState } : c)),
    );
  };

  const handleDelete = async (card: BirthdayCard) => {
    await deleteCard(card, user.uid, user.email || '');
    setCards((prev) => prev.filter((c) => c.id !== card.id));
  };

  const handleCopyLink = async (card: BirthdayCard) => {
    const url = `${window.location.origin}/birthday/${card.slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(card.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    await updateUserDisplayName(user.uid, nameInput.trim());
    await refreshProfile();
    setEditingName(false);
  };

  return (
    <div className="min-h-screen bg-[#080711] text-white flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-6 py-10">
        {/* Welcome & Create CTA */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-white/10">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Welcome, {profile?.displayName || user.displayName || 'Creator'}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              {!editingName ? (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="text-violet-300 hover:text-white underline"
                >
                  Edit display name
                </button>
              ) : (
                <form onSubmit={(e) => void handleSaveName(e)} className="inline-flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    maxLength={80}
                    aria-label="Display name"
                    className="rounded bg-[#111025] border border-white/20 px-2.5 py-1 text-xs text-white"
                  />
                  <button type="submit" className="text-emerald-400 font-semibold">
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="text-slate-400"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          </div>

          <Link
            to="/create"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white shadow-lg shadow-purple-500/20 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Create Birthday
          </Link>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-3 gap-4 py-6 border-b border-white/10">
          <div>
            <div className="text-xs text-slate-400">Total Surprises</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{cards.length}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Published Live</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
              {publishedCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Saved Drafts</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-300">
              {draftCount}
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="py-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by recipient, sender, or slug..."
              aria-label="Search birthday websites"
              className="w-full rounded-xl bg-[#111025] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111025] border border-white/10">
              {(['all', 'published', 'draft'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                    statusFilter === status
                      ? 'bg-[#8B5CF6] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by theme"
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value as ThemeId | 'all')}
              className="rounded-xl bg-[#111025] border border-white/10 px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#8B5CF6]"
            >
              <option value="all">All Themes</option>
              <option value="classic">Classic Celebration</option>
              <option value="romantic">Romantic Memories</option>
              <option value="bff">Best Friend Forever</option>
              <option value="galaxy">Galaxy Dreams</option>
              <option value="cute">Cute & Sweet</option>
            </select>
          </div>
        </div>

        {/* Cards List */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl bg-[#111025] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl bg-[#111025] border border-white/10 p-12 text-center">
            <h2 className="font-display text-xl font-semibold">
              {cards.length === 0 ? 'No birthday surprises yet' : 'No matching surprises found'}
            </h2>
            <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
              {cards.length === 0
                ? 'Start the guided builder to create an interactive 7-scene birthday website with photos and music.'
                : 'Try adjusting your search query or filters.'}
            </p>
            {cards.length === 0 && (
              <Link
                to="/create"
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
              >
                <Plus className="w-4 h-4" />
                Create Your First Surprise
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCards.map((card) => {
              const theme = THEMES[card.themeId] || THEMES.classic;
              const coverImg = card.photos[0]?.url || theme.imageUrl;
              return (
                <article
                  key={card.id}
                  className="rounded-2xl bg-[#111025] border border-white/10 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/9] bg-[#080711] overflow-hidden relative">
                      <img
                        src={coverImg}
                        alt={card.recipientName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111025] via-transparent to-transparent" />
                    </div>

                    <div className="p-5">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className={card.published ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
                          {card.published ? 'Published' : 'Draft'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{theme.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{card.birthdayDate || 'No date'}</span>
                      </div>

                      <h2 className="mt-1.5 font-display text-xl font-semibold text-white">
                        For {card.recipientName}
                      </h2>
                      <p className="mt-1 text-xs text-slate-400 font-mono truncate">
                        /birthday/{card.slug}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/edit/${card.id}`}
                        aria-label={`Edit ${card.recipientName}'s surprise`}
                        className="p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-200"
                      >
                        <Edit3 className="w-4 h-4" />
                      </Link>
                      {card.published && (
                        <>
                          <Link
                            to={`/birthday/${card.slug}`}
                            aria-label={`Open ${card.recipientName}'s public page`}
                            className="p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-200"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleCopyLink(card)}
                            aria-label={`Copy link for ${card.recipientName}`}
                            className="p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-200"
                          >
                            {copiedId === card.id ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareCard(card)}
                            aria-label={`Share QR code for ${card.recipientName}`}
                            className="p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-200"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDelete(card)}
                        aria-label={`Delete ${card.recipientName}'s surprise`}
                        className="p-2 rounded-lg border border-rose-500/20 hover:bg-rose-500/10 text-rose-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(card)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium text-white"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {card.published ? 'Unpublish' : 'Publish'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <ShareModal
        isOpen={Boolean(shareCard)}
        onClose={() => setShareCard(null)}
        recipientName={shareCard?.recipientName || ''}
        slug={shareCard?.slug || ''}
      />
    </div>
  );
}
