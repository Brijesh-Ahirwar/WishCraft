export type ThemeId = 'classic' | 'romantic' | 'bff' | 'galaxy' | 'cute';

export type AnimationIntensity = 'subtle' | 'balanced' | 'vibrant';

export interface PhotoItem {
  id: string;
  url: string;
  storagePath: string;
  caption: string;
}

export interface CardCustomization {
  backgroundStyle: 'nebula' | 'velvet' | 'starlight' | 'aurora';
  accentColor: string;
  animationIntensity: AnimationIntensity;
  showCountdown: boolean;
}

export interface BirthdayCard {
  id: string;
  ownerUid: string;
  slug: string;
  recipientName: string;
  senderName: string;
  relationship: string;
  birthdayDate: string;
  introText: string;
  themeId: ThemeId;
  wishes: string;
  letter: string;
  memoriesText: string;
  photos: PhotoItem[];
  musicId: string;
  customization: CardCustomization;
  published: boolean;
  hasPassword: boolean;
  passwordHash: string;
  expiresAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CardDraft {
  id?: string;
  slug: string;
  recipientName: string;
  senderName: string;
  relationship: string;
  birthdayDate: string;
  introText: string;
  themeId: ThemeId;
  wishes: string;
  letter: string;
  memoriesText: string;
  photos: PhotoItem[];
  musicId: string;
  customization: CardCustomization;
  published: boolean;
  passwordPlain: string;
  hasPassword: boolean;
  passwordHash: string;
  expiresAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  profileImage?: string;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action:
    | 'card_created'
    | 'card_updated'
    | 'card_published'
    | 'card_unpublished'
    | 'card_deleted'
    | 'user_registered'
    | 'user_status_changed';
  targetId: string;
  targetLabel: string;
  createdAt?: unknown;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  primaryColor: string;
  secondaryColor: string;
  surfaceBg: string;
  accentGradient: string;
  particleColors: string[];
  confettiColors: string[];
  balloonColors: string[];
  cakePrimary: string;
  cakeFrosting: string;
  letterPaperBg: string;
  letterInkColor: string;
  sceneWelcomeTag: string;
  sceneFinalHeadline: string;
}
