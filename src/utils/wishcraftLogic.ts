import type { BirthdayCard, CardDraft, ThemeId } from '../types/wishcraft';

const VALID_ID_CHARS = /[^a-z0-9-]/g;

export function sanitizeText(input: string, maxLength: number): string {
  const cleaned = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLength);
}

export function generateSlug(recipientName: string, uniqueSuffix?: string): string {
  const base = recipientName
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(VALID_ID_CHARS, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const safeBase = base.length >= 2 ? base.slice(0, 40) : 'celebration';
  const suffix = (uniqueSuffix ?? Math.random().toString(36).slice(2, 7))
    .toLowerCase()
    .replace(VALID_ID_CHARS, '')
    .slice(0, 12);

  const combined = `${safeBase}-${suffix || 'wish'}`;
  return combined.slice(0, 100);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]{3,100}$/.test(slug);
}

export function validateWizardStep(
  step: number,
  draft: CardDraft,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (step === 1) {
    const allowed: ThemeId[] = ['classic', 'romantic', 'bff', 'galaxy', 'cute'];
    if (!allowed.includes(draft.themeId)) {
      errors.themeId = 'Please select one of the five themes.';
    }
  }

  if (step === 2) {
    if (!draft.recipientName.trim()) {
      errors.recipientName = 'Recipient name is required.';
    } else if (draft.recipientName.trim().length > 80) {
      errors.recipientName = 'Recipient name must be 80 characters or fewer.';
    }

    if (!draft.senderName.trim()) {
      errors.senderName = 'Sender name is required.';
    } else if (draft.senderName.trim().length > 80) {
      errors.senderName = 'Sender name must be 80 characters or fewer.';
    }

    if (!draft.relationship.trim()) {
      errors.relationship = 'Relationship is required.';
    } else if (draft.relationship.trim().length > 60) {
      errors.relationship = 'Relationship must be 60 characters or fewer.';
    }

    if (!draft.birthdayDate.trim()) {
      errors.birthdayDate = 'Birthday date is required.';
    }
  }

  if (step === 4) {
    if (!draft.wishes.trim() && !draft.letter.trim()) {
      errors.letter = 'Please write either birthday wishes or a personal letter.';
    }
  }

  if (step === 6) {
    if (draft.slug && !isValidSlug(draft.slug)) {
      errors.slug = 'URL slug may only use lowercase letters, numbers, and hyphens (min 3 characters).';
    }
    if (draft.passwordPlain && draft.passwordPlain.length < 4) {
      errors.passwordPlain = 'Optional password must be at least 4 characters.';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function isCardExpired(expiresAt: string, now = new Date()): boolean {
  if (!expiresAt) return false;
  const parsed = new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) return false;
  // Expires at end of chosen date in UTC
  const endOfDay = new Date(`${expiresAt.slice(0, 10)}T23:59:59.999Z`);
  if (!Number.isNaN(endOfDay.getTime()) && expiresAt.length === 10) {
    return now.getTime() > endOfDay.getTime();
  }
  return now.getTime() > parsed.getTime();
}

export function getCountdownBreakdown(
  birthdayDate: string,
  now = new Date(),
): {
  isBirthdayToday: boolean;
  isPast: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  if (!birthdayDate) {
    return { isBirthdayToday: true, isPast: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const parts = birthdayDate.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { isBirthdayToday: true, isPast: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const [year, month, day] = parts;
  const target = new Date(year, month - 1, day, 0, 0, 0, 0);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  if (target.getTime() === todayStart.getTime()) {
    return { isBirthdayToday: true, isPast: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { isBirthdayToday: false, isPast: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { isBirthdayToday: false, isPast: false, days, hours, minutes, seconds };
}

export function filterAndSortCards(
  cards: BirthdayCard[],
  search: string,
  statusFilter: 'all' | 'published' | 'draft',
  themeFilter: ThemeId | 'all',
): BirthdayCard[] {
  const q = search.trim().toLowerCase();
  return cards.filter((card) => {
    if (statusFilter === 'published' && !card.published) return false;
    if (statusFilter === 'draft' && card.published) return false;
    if (themeFilter !== 'all' && card.themeId !== themeFilter) return false;
    if (!q) return true;
    return (
      card.recipientName.toLowerCase().includes(q) ||
      card.senderName.toLowerCase().includes(q) ||
      card.slug.toLowerCase().includes(q) ||
      card.relationship.toLowerCase().includes(q)
    );
  });
}

export function buildWhatsAppShareUrl(recipientName: string, publicUrl: string): string {
  const text = `I crafted an interactive birthday surprise for ${recipientName} on WishCraft. Open your gift here: ${publicUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function normalizeImageMimeType(mimeType: string, fileName = ''): string {
  const lowerMime = mimeType.trim().toLowerCase();
  if (lowerMime === 'image/jpg' || lowerMime === 'image/pjpeg') {
    return 'image/jpeg';
  }
  if (['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(lowerMime)) {
    return lowerMime;
  }
  if (!lowerMime || lowerMime === 'application/octet-stream') {
    const ext = fileName.trim().toLowerCase().split('.').pop() || '';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (ext === 'png') return 'image/png';
    if (ext === 'webp') return 'image/webp';
    if (ext === 'gif') return 'image/gif';
  }
  return lowerMime;
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number,
  fileName = '',
): { ok: boolean; normalizedMime?: string; error?: string } {
  const normalizedMime = normalizeImageMimeType(mimeType, fileName);
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(normalizedMime)) {
    return { ok: false, error: 'Only JPEG, PNG, WebP, or GIF images are supported.' };
  }
  if (sizeBytes <= 0) {
    return { ok: false, error: 'Selected image file is empty.' };
  }
  const maxBytes = 10 * 1024 * 1024; // 10MB pre-compression ceiling
  if (sizeBytes > maxBytes) {
    return { ok: false, error: 'Image must be 10 MB or smaller.' };
  }
  return { ok: true, normalizedMime };
}

