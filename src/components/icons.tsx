/**
 * Drawn at the same weight as the toile vignette on the invitation, so the
 * controls read as part of the same engraving rather than a borrowed icon set.
 */
function Glyph({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`size-6 ${className}`}
    >
      {children}
    </svg>
  )
}

type IconProps = { className?: string }

export function IconLibrary({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <rect x="3" y="7" width="14" height="14" rx="2.5" />
      <path d="M7 4h11a3 3 0 0 1 3 3v10" />
      <circle cx="7.6" cy="11.4" r="1.4" />
      <path d="M3.4 18.2 8 14l3.2 3 2.4-2.1 3 2.8" />
    </Glyph>
  )
}

export function IconClose({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Glyph>
  )
}

export function IconCheck({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Glyph>
  )
}

export function IconShow({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Glyph>
  )
}

export function IconHide({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M3 3l18 18" />
      <path d="M10.2 6a9.3 9.3 0 0 1 1.8-.2c6 0 9.5 6.2 9.5 6.2a16 16 0 0 1-2.8 3.5" />
      <path d="M6.5 8A16 16 0 0 0 2.5 12s3.5 6.2 9.5 6.2a9 9 0 0 0 3.4-.7" />
      <path d="M9.9 10a3 3 0 0 0 4.2 4.2" />
    </Glyph>
  )
}

export function IconTrash({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M4 7h16" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
      <path d="M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7" />
      <path d="M10.5 11v6M13.5 11v6" />
    </Glyph>
  )
}

export function IconPin({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M12 21v-6" />
      <path d="M8 3h8l-1 6 2.5 2.5V15H6.5v-3.5L9 9Z" />
    </Glyph>
  )
}

export function IconRestore({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
      <path d="M3.5 4.5V10H9" />
    </Glyph>
  )
}

export function IconBlock({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m6 6 12 12" />
    </Glyph>
  )
}

export function IconPause({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M9.5 5v14M14.5 5v14" />
    </Glyph>
  )
}

export function IconPlay({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M7 4.8v14.4l12-7.2Z" />
    </Glyph>
  )
}

export function IconQr({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <path d="M13.5 13.5h3v3h-3zM19.5 13.5h1M13.5 19.5h1M17 19.5h3.5v-3" />
    </Glyph>
  )
}

export function IconGrid({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13" y="3.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="3.5" y="13" width="7.5" height="7.5" rx="1.5" />
      <rect x="13" y="13" width="7.5" height="7.5" rx="1.5" />
    </Glyph>
  )
}

export function IconPeople({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <circle cx="9.5" cy="8" r="3.2" />
      <path d="M3.5 20a6 6 0 0 1 12 0" />
      <path d="M16 5.2a3.2 3.2 0 0 1 0 5.9" />
      <path d="M17.5 14.6a6 6 0 0 1 3 5.4" />
    </Glyph>
  )
}

export function IconScreen({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <rect x="2.5" y="4" width="19" height="13" rx="2" />
      <path d="M9 20.5h6M12 17v3.5" />
    </Glyph>
  )
}

export function IconStats({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </Glyph>
  )
}
