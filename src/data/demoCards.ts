import type { BirthdayCard } from '../types/wishcraft';

export const DEMO_CARDS: Record<string, BirthdayCard> = {
  'riya-x82kq': {
    id: 'demo-riya-x82kq',
    ownerUid: 'demo-showcase',
    slug: 'riya-x82kq',
    recipientName: 'Riya',
    senderName: 'Aarav',
    relationship: 'Best Friend',
    birthdayDate: '2026-12-20',
    introText: 'Every chaotic coffee run, midnight walk, and spontaneous adventure has led to celebrating you today.',
    themeId: 'galaxy',
    wishes:
      'May this year bring bold leaps, peaceful mornings, unforgettable trips, and every quiet joy you rarely ask for out loud.',
    letter:
      'Dear Riya,\n\nLooking back through all our photos, it is remarkable how effortlessly you make every ordinary day feel cinematic. Whether we were getting lost before sunrise or laughing over cold espresso, you always turned small moments into lifelong memories.\n\nThank you for showing up with endless warmth, sharp wit, and unwavering kindness. Make your biggest wish tonight—you deserve every single star in the sky.\n\nAlways cheering for you,\nAarav',
    memoriesText: 'From monsoon rooftop conversations in Mumbai to stargazing in Spiti Valley.',
    photos: [
      {
        id: 'demo-p1',
        url: '/src/assets/images/theme_galaxy_1796900675709.jpg',
        storagePath: '',
        caption: 'Stargazing under the clear winter sky — 2025',
      },
      {
        id: 'demo-p2',
        url: '/src/assets/images/theme_bff_1796900679058.jpg',
        storagePath: '',
        caption: 'Postcards and instant prints from our summer trip',
      },
      {
        id: 'demo-p3',
        url: '/src/assets/images/theme_classic_1796900675232.jpg',
        storagePath: '',
        caption: 'Last year’s midnight candlelit dinner',
      },
    ],
    musicId: 'starlight-echoes',
    customization: {
      backgroundStyle: 'nebula',
      accentColor: '#8B5CF6',
      animationIntensity: 'vibrant',
      showCountdown: false,
    },
    published: true,
    hasPassword: false,
    passwordHash: '',
    expiresAt: '',
  },
  'demo-romantic': {
    id: 'demo-romantic',
    ownerUid: 'demo-showcase',
    slug: 'demo-romantic',
    recipientName: 'Elena',
    senderName: 'Julian',
    relationship: 'Partner',
    birthdayDate: '2026-12-24',
    introText: 'A quiet constellation of every reason I am grateful you were born.',
    themeId: 'romantic',
    wishes: 'May every morning feel unhurried and every dream you hold close bloom brighter this year.',
    letter:
      'My dearest Elena,\n\nI wanted to build something you could revisit whenever you need a reminder of how deeply loved you are. Thank you for the laughter in our kitchen, the patience in hard weeks, and the light you carry into every room.\n\nHappy birthday, my love.\nJulian',
    memoriesText: 'Autumn markets, handwritten notes, and Sunday mornings.',
    photos: [
      {
        id: 'demo-r1',
        url: '/src/assets/images/theme_romantic_1796900676476.jpg',
        storagePath: '',
        caption: 'Roses and letters from our anniversary evening',
      },
      {
        id: 'demo-r2',
        url: '/src/assets/images/theme_cute_1796900675707.jpg',
        storagePath: '',
        caption: 'Strawberry shortcake at the corner bakery',
      },
    ],
    musicId: 'velvet-nocturne',
    customization: {
      backgroundStyle: 'velvet',
      accentColor: '#EC4899',
      animationIntensity: 'balanced',
      showCountdown: false,
    },
    published: true,
    hasPassword: false,
    passwordHash: '',
    expiresAt: '',
  },
};
