export const event = {
  title: 'Boda Luli y Seba',
  shortTitle: 'Luli y Seba',
  couple: ['Luli', 'Seba'] as const,
  venue: 'La Santina',
  date: '2026-11-14',
  dateLabel: '14 de noviembre',
  domain: 'luliyseba.fernet.cc',

  // Sibling, not nested: Universal SSL covers *.fernet.cc one level only.
  mediaBaseUrl: 'https://luliyseba-media.fernet.cc',

  // Mirrors --color-burgundy and --color-cream in src/index.css, which owns the palette.
  manifest: {
    background: '#64252E',
    accent: '#F4EFE6',
  },

  screen: {
    slideDurationMs: 6000,
    crossfadeMs: 900,
    /** Photos kept in memory so a dropped connection never blanks the projector. */
    bufferSize: 60,
  },

  upload: {
    /** Longest edge of the web copy. Keeps venue-wifi uploads near 1 MB. */
    maxEdgePx: 2048,
    jpegQuality: 0.85,
  },
} as const
