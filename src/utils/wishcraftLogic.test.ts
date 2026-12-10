import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppShareUrl,
  filterAndSortCards,
  generateSlug,
  getCountdownBreakdown,
  isCardExpired,
  isValidSlug,
  sanitizeText,
  validateImageFileMeta,
  validateWizardStep,
} from './wishcraftLogic';
import type { BirthdayCard, CardDraft } from '../types/wishcraft';

function makeDraft(overrides: Partial<CardDraft> = {}): CardDraft {
  return {
    slug: 'riya-x82kq',
    recipientName: 'Riya',
    senderName: 'Aarav',
    relationship: 'Best Friend',
    birthdayDate: '2026-12-20',
    introText: 'Happy birthday!',
    themeId: 'galaxy',
    wishes: 'All the best!',
    letter: 'Dear Riya, happy birthday!',
    memoriesText: 'Trips together',
    photos: [],
    musicId: 'midnight-chimes',
    customization: {
      backgroundStyle: 'nebula',
      accentColor: '#8B5CF6',
      animationIntensity: 'balanced',
      showCountdown: false,
    },
    published: false,
    passwordPlain: '',
    hasPassword: false,
    passwordHash: '',
    expiresAt: '',
    ...overrides,
  };
}

test('generateSlug creates safe lowercase URL slugs', () => {
  const slug = generateSlug('Riya Sharma!!', 'x82KQ');
  assert.equal(slug, 'riya-sharma-x82kq');
  assert.equal(isValidSlug(slug), true);

  const fallback = generateSlug('***', '9a');
  assert.equal(fallback, 'celebration-9a');
  assert.equal(isValidSlug(fallback), true);
});

test('sanitizeText trims control characters and enforces maxLength', () => {
  const result = sanitizeText('  Hello\u0000 World  ', 5);
  assert.equal(result, 'Hello');
});

test('validateWizardStep validates step 2 personal details', () => {
  const ok = validateWizardStep(2, makeDraft());
  assert.equal(ok.valid, true);

  const invalid = validateWizardStep(2, makeDraft({ recipientName: '', senderName: '' }));
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.recipientName);
  assert.ok(invalid.errors.senderName);
});

test('validateWizardStep validates step 6 custom slug and password length', () => {
  const badSlug = validateWizardStep(6, makeDraft({ slug: 'Invalid Slug!', passwordPlain: '12' }));
  assert.equal(badSlug.valid, false);
  assert.ok(badSlug.errors.slug);
  assert.ok(badSlug.errors.passwordPlain);
});

test('isCardExpired checks expiration dates accurately', () => {
  assert.equal(isCardExpired('', new Date('2026-12-10T12:00:00Z')), false);
  assert.equal(isCardExpired('2026-12-09', new Date('2026-12-10T01:00:00Z')), true);
  assert.equal(isCardExpired('2026-12-15', new Date('2026-12-10T01:00:00Z')), false);
});

test('getCountdownBreakdown handles today, future, and past dates', () => {
  const now = new Date(2026, 11, 10, 12, 0, 0);
  const today = getCountdownBreakdown('2026-12-10', now);
  assert.equal(today.isBirthdayToday, true);

  const future = getCountdownBreakdown('2026-12-12', now);
  assert.equal(future.isBirthdayToday, false);
  assert.equal(future.isPast, false);
  assert.equal(future.days, 1);
  assert.equal(future.hours, 12);

  const past = getCountdownBreakdown('2026-12-01', now);
  assert.equal(past.isPast, true);
});

test('filterAndSortCards filters by search, status, and theme', () => {
  const baseCard = (id: string, recipientName: string, published: boolean, themeId: BirthdayCard['themeId']): BirthdayCard => ({
    id,
    ownerUid: 'u1',
    slug: `${id}-slug`,
    recipientName,
    senderName: 'Alex',
    relationship: 'Friend',
    birthdayDate: '2026-12-20',
    introText: '',
    themeId,
    wishes: '',
    letter: 'Hello',
    memoriesText: '',
    photos: [],
    musicId: 'midnight-chimes',
    customization: {
      backgroundStyle: 'nebula',
      accentColor: '#8B5CF6',
      animationIntensity: 'balanced',
      showCountdown: false,
    },
    published,
    hasPassword: false,
    passwordHash: '',
    expiresAt: '',
  });

  const list = [
    baseCard('c1', 'Riya', true, 'galaxy'),
    baseCard('c2', 'Elena', false, 'romantic'),
    baseCard('c3', 'Maya', true, 'cute'),
  ];

  assert.equal(filterAndSortCards(list, '', 'published', 'all').length, 2);
  assert.equal(filterAndSortCards(list, '', 'draft', 'all').length, 1);
  assert.equal(filterAndSortCards(list, 'elena', 'all', 'romantic').length, 1);
  assert.equal(filterAndSortCards(list, 'maya', 'draft', 'all').length, 0);
});

test('buildWhatsAppShareUrl encodes recipient and URL safely', () => {
  const url = buildWhatsAppShareUrl('Riya', 'https://wishcraft.app/birthday/riya-x82kq');
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.ok(url.includes('Riya'));
  assert.ok(url.includes(encodeURIComponent('https://wishcraft.app/birthday/riya-x82kq')));
});

test('validateImageFileMeta restricts mime types, handles extensions, and checks file size', () => {
  assert.equal(validateImageFileMeta('image/jpeg', 1024 * 1024).ok, true);
  assert.equal(validateImageFileMeta('image/jpg', 1024 * 1024).normalizedMime, 'image/jpeg');
  assert.equal(validateImageFileMeta('', 2048, 'memory.PNG').normalizedMime, 'image/png');
  assert.equal(validateImageFileMeta('', 0, 'empty.jpg').ok, false);
  assert.equal(validateImageFileMeta('application/pdf', 1024).ok, false);
  assert.equal(validateImageFileMeta('image/png', 15 * 1024 * 1024).ok, false);
});

