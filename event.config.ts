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

  /** The host advances these from the console; a wedding never runs on time. */
  moments: ['Llegada', 'Ceremonia', 'Brindis', 'Fiesta', 'Madrugada'] as const,

  screen: {
    slideDurationMs: 6000,
    crossfadeMs: 900,
    /** Photos kept in memory so a dropped connection never blanks the projector. */
    bufferSize: 60,
    /** Every nth slide steps aside for a message, a consigna or the podium. */
    interstitialEvery: 7,
    /** A liked photo is drawn this many extra times for each like it holds. */
    likeWeight: 1.5,
    /** Slides that must pass before a photo may come round again. */
    repeatGuard: 12,
  },

  rosca: {
    /** Places that win. Everyone after still gets a number, and a screen that
     *  says they arrived late. */
    winningPlaces: 30,
  },

  upload: {
    /** Longest edge of the web copy. Keeps venue-wifi uploads near 1 MB. */
    maxEdgePx: 2048,
    jpegQuality: 0.85,
    /** Voice notes are a guestbook entry, not a podcast. */
    maxVoiceNoteMs: 60_000,
  },

  faces: {
    /** tinyFaceDetector resolves faces within a band around its input size, so
     *  no single value covers a wedding: measured on one selfie, 320 scored
     *  0.98 and 608 found nothing, while a four-person group shot needs 608 and
     *  comes back short at 416. Each photo is read at both and the results
     *  merged. Multiples of 32. */
    inputSizes: [320, 608],
    minConfidence: 0.4,
    /** Photos per sweep tick, so the slideshow it runs behind never stutters. */
    batchSize: 2,
  },
} as const
