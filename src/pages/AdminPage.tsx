import { ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import {
  adminListActivity,
  adminListCards,
  adminListUsers,
  adminSetUserStatus,
  deleteCard,
} from '../lib/firestoreService';
import type { ActivityLog, BirthdayCard, UserProfile } from '../types/wishcraft';

export function AdminPage() {
  const { authReady, user, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [cards, setCards] = useState<BirthdayCard[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [serverVerified, setServerVerified] = useState(false);

  useEffect(() => {
    if (authReady && !user) {
      navigate('/auth?redirect=/admin', { replace: true });
    }
  }, [authReady, user, navigate]);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadAdminData = async () => {
      setLoading(true);
      try {
        const token = await user.getIdToken();
        const verifyRes = await fetch('/api/admin/verify', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!verifyRes.ok) {
          if (active) setServerVerified(false);
          return;
        }
        if (active) setServerVerified(true);

        const [u, c, l] = await Promise.all([
          adminListUsers(),
          adminListCards(),
          adminListActivity(),
        ]);
        if (!active) return;
        setUsers(u);
        setCards(c);
        setLogs(l);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadAdminData();
    return () => {
      active = false;
    };
  }, [authReady, user, isAdmin]);

  if (!authReady || loading) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
          Verifying administrator access...
        </div>
      </div>
    );
  }

  if (!user || !isAdmin || !serverVerified) {
    return (
      <div className="min-h-screen bg-[#080711] text-white flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#111025] border border-white/10 p-8 text-center">
            <h1 className="font-display text-2xl font-bold">Administrator Access Required</h1>
            <p className="mt-3 text-sm text-slate-300">
              Admin privileges are cryptographically verified on the server. Sign in with an authorised administrator account to continue.
            </p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block px-5 py-2.5 rounded-lg bg-[#8B5CF6] text-sm font-semibold text-white"
            >
              Return to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const publishedPages = cards.filter((c) => c.published).length;
  const draftPages = cards.length - publishedPages;

  const handleToggleUserStatus = async (target: UserProfile) => {
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    await adminSetUserStatus(target, nextStatus, user.uid, user.email || '');
    setUsers((prev) =>
      prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u)),
    );
  };

  const handleAdminDeleteCard = async (card: BirthdayCard) => {
    await deleteCard(card, user.uid, user.email || '');
    setCards((prev) => prev.filter((c) => c.id !== card.id));
  };

  return (
    <div className="min-h-screen bg-[#080711] text-white flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-6 py-10 space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-violet-300">
              <ShieldCheck className="w-4 h-4" />
              Server-Verified Admin Console
            </div>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
              Platform Overview
            </h1>
          </div>
          <Link
            to="/dashboard"
            className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            Creator Dashboard
          </Link>
        </div>

        {/* KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Users', value: users.length },
            { label: 'Total Birthday Pages', value: cards.length },
            { label: 'Published Pages', value: publishedPages },
            { label: 'Draft Pages', value: draftPages },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-[#111025] border border-white/10 p-5"
            >
              <div className="text-xs text-slate-400">{stat.label}</div>
              <div className="mt-2 font-mono text-3xl font-bold tabular-nums">{stat.value}</div>
            </div>
          ))}
        </section>

        {/* User Management Table */}
        <section className="rounded-2xl bg-[#111025] border border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10">
            <h2 className="font-display text-lg font-semibold">User Management</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3.5 font-medium text-white">{u.displayName}</td>
                    <td className="px-6 py-3.5 text-slate-300 font-mono text-xs">{u.email}</td>
                    <td className="px-6 py-3.5 text-xs">
                      <span
                        className={
                          u.status === 'active' ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'
                        }
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {u.uid !== user.uid && (
                        <button
                          type="button"
                          onClick={() => void handleToggleUserStatus(u)}
                          className="px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Restore'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Birthday Pages & Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-2xl bg-[#111025] border border-white/10 overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10">
              <h2 className="font-display text-lg font-semibold">Birthday Websites</h2>
            </div>
            <div className="divide-y divide-white/5">
              {cards.map((c) => (
                <div key={c.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-white truncate">
                      For {c.recipientName} <span className="text-slate-400 font-normal">by {c.senderName}</span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono truncate">
                      {c.published ? 'Published' : 'Draft'} · /birthday/{c.slug}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {c.published && (
                      <Link
                        to={`/birthday/${c.slug}`}
                        className="px-3 py-1.5 rounded-lg border border-white/15 text-xs hover:bg-white/5"
                      >
                        Open
                      </Link>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete ${c.recipientName}'s card`}
                      onClick={() => void handleAdminDeleteCard(c)}
                      className="p-2 rounded-lg border border-rose-500/20 text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {cards.length === 0 && (
                <div className="px-6 py-8 text-sm text-slate-400">No birthday cards created yet.</div>
              )}
            </div>
          </section>

          <section className="lg:col-span-5 rounded-2xl bg-[#111025] border border-white/10 overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10">
              <h2 className="font-display text-lg font-semibold">Recent Activity</h2>
            </div>
            <div className="divide-y divide-white/5">
              {logs.map((log) => (
                <div key={log.id} className="px-6 py-3.5 text-xs">
                  <div className="font-medium text-white">{log.action.replace(/_/g, ' ')}</div>
                  <div className="mt-0.5 text-slate-400 truncate">
                    {log.actorEmail} · {log.targetLabel}
                  </div>
                </div>
              ))}
              {logs.length === 0 && (
                <div className="px-6 py-8 text-sm text-slate-400">No recent activity logged.</div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
