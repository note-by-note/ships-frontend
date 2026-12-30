// Site-wide content for the public pages: navigation, contact details and the
// instrument list. Anything the team has not confirmed yet is `null`, and the
// pages show a visible "to be confirmed" placeholder rather than a made-up value.

import type { PolicyKey } from './policy-languages';

export const SITE = {
  name: 'Note by Note',
  tagline: 'Free online music tutoring, run by students.',
  /** The live site's address, used for the sitemap and robots.txt. No slash at the end. */
  url: 'https://www.notebynote.ca',
  /** Shown on the Contact, FAQ and Partners pages, the home page and the footer. Set to null to hide it. */
  contactEmail: 'thenotebynote@gmail.com' as string | null,
  /**
   * The Formspree form the contact page sends messages to: the ID at the end
   * of the form's endpoint, https://formspree.io/f/<this part>. While null,
   * the contact page shows no form.
   */
  formspreeFormId: 'xoeeqooo' as string | null,
  /** Google Analytics 4 measurement ID. Set to null to turn Google Analytics off. */
  googleAnalyticsId: 'G-HGJBD8MB3Q' as string | null,
};

/** Our social pages, linked from the header, footer, home page and Contact page. */
export const SOCIAL_LINKS = [
  {
    icon: 'instagram',
    name: 'Instagram',
    handle: '@the.notebynote.project',
    href: 'https://www.instagram.com/the.notebynote.project/',
  },
  {
    icon: 'linkedin',
    name: 'LinkedIn',
    handle: 'Note by Note',
    href: 'https://www.linkedin.com/company/note-by-notee',
  },
] as const;

/**
 * Direct links to each application, used by every "Apply…" / "Volunteer…"
 * button. These are the starter forms' slugs (`npm run seed:forms`). A form's
 * slug can't change once made, so these only need updating if the team
 * replaces a form with a new one. If a form is closed, its page says so.
 */
export const APPLY_LINKS = {
  student: '/apply/student-application',
  mentor: '/apply/mentor-application',
  volunteer: '/apply/volunteer-application',
} as const;

export const NAV_LINKS = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/instruments', label: 'Instruments' },
  { href: '/find-a-mentor', label: 'Find a mentor' },
  { href: '/for-mentors', label: 'For mentors' },
  { href: '/about', label: 'About' },
  { href: '/partners', label: 'Partners' },
  { href: '/contact', label: 'Contact' },
];

export const FOOTER_LINKS = [
  {
    title: 'Students',
    links: [
      { href: APPLY_LINKS.student, label: 'Apply for lessons' },
      { href: '/how-it-works', label: 'How it works' },
      { href: '/instruments', label: 'Instruments' },
      { href: '/register?as=parent', label: 'Parent accounts' },
      { href: '/faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Volunteers',
    links: [
      { href: '/for-mentors', label: 'Mentoring' },
      { href: APPLY_LINKS.mentor, label: 'Volunteer as a mentor' },
      { href: APPLY_LINKS.volunteer, label: 'Join tech, marketing or outreach' },
      { href: '/apply', label: 'All applications' },
    ],
  },
  {
    title: 'Note by Note',
    links: [
      { href: '/about', label: 'About us' },
      { href: '/partners', label: 'Schools & partners' },
      { href: '/contact', label: 'Contact' },
    ],
  },
];

/** The policy pages, linked from the footer and from each other. */
export const POLICIES = [
  { href: '/code-of-conduct', label: 'Code of Conduct' },
  { href: '/terms', label: 'Terms of Use' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/parent-consent', label: 'Parent & guardian consent' },
];

/**
 * When each policy's own text last changed (shown in each language's date
 * format). Only change a policy's date when its text changes, and change its
 * translations too (`src/content/policies`). The API keeps versions of the
 * Code of Conduct, Terms and consent (`ships-api/src/util/agreements.ts`):
 * changing one enough that people should agree again means bumping both.
 */
export const POLICIES_UPDATED: Record<PolicyKey, string> = {
  conduct: '2026-10-29',
  terms: '2026-10-29',
  privacy: '2026-12-29',
  consent: '2026-10-29',
};

export type InstrumentFamily = 'Keys' | 'Strings' | 'Woodwinds' | 'Brass' | 'Percussion' | 'Theory';

/**
 * Mirrors the API's instrument list (`ships-api/src/schema/enums.ts`), so what
 * the site advertises matches what the application forms accept.
 */
/** A few words under instruments whose name doesn't say what's included. */
export const INSTRUMENT_HINTS: Record<string, string> = {
  Guitar: 'Any style',
  'Classical Guitar': 'Nylon strings',
  'Bass Guitar': 'Electric bass',
  Percussion: 'All-round school band percussion',
  'Drum Set': 'Drum kit',
  Glockenspiel: 'Bells',
  'Hand Drums': 'Cajón, congas, bongos, djembe',
  'Auxiliary Percussion': 'Tambourine, triangle, cymbals, bass drum',
  'Music Theory': 'For any instrument',
};

export const INSTRUMENT_FAMILIES: { family: InstrumentFamily; blurb: string; instruments: string[] }[] = [
  { family: 'Keys', blurb: 'A great place to start reading music.', instruments: ['Piano'] },
  {
    family: 'Strings',
    blurb: 'Bowed and plucked, from classical to campfire songs.',
    instruments: [
      'Violin',
      'Viola',
      'Cello',
      'String Bass',
      'Guitar',
      'Acoustic Guitar',
      'Classical Guitar',
      'Electric Guitar',
      'Bass Guitar',
      'Banjo',
      'Ukulele',
    ],
  },
  {
    family: 'Woodwinds',
    blurb: 'The voices of the band and the orchestra.',
    instruments: [
      'Flute',
      'Clarinet',
      'Bass Clarinet',
      'Oboe',
      'Bassoon',
      'Soprano Saxophone',
      'Alto Saxophone',
      'Tenor Saxophone',
    ],
  },
  {
    family: 'Brass',
    blurb: 'Bright, bold and at the heart of most school bands.',
    instruments: ['Trumpet', 'French Horn', 'Trombone', 'Euphonium', 'Tuba'],
  },
  {
    family: 'Percussion',
    blurb: 'Rhythm first, then everything else: drums, mallets and more.',
    instruments: [
      'Percussion',
      'Drum Set',
      'Snare Drum',
      'Timpani',
      'Xylophone',
      'Marimba',
      'Vibraphone',
      'Glockenspiel',
      'Hand Drums',
      'Auxiliary Percussion',
    ],
  },
  { family: 'Theory', blurb: 'How music works, for any instrument.', instruments: ['Music Theory'] },
];
