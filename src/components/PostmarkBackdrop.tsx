/**
 * The cancellation lines and sparkles the invitation scatters over its burgundy
 * sections. Positions are fixed rather than random so the pattern does not
 * reshuffle on every render.
 */
const SPARKLES = [
  [8, 14], [23, 6], [37, 21], [61, 11], [78, 5], [91, 18],
  [5, 44], [29, 52], [52, 38], [71, 47], [95, 41],
  [14, 72], [33, 86], [48, 64], [66, 79], [88, 69], [97, 88],
] as const

export function PostmarkBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-25"
      >
        <g stroke="var(--color-airmail)" strokeWidth="0.15">
          <path d="M-5 18 L105 8" />
          <path d="M-5 26 L105 16" />
          <path d="M-5 84 L105 74" />
          <path d="M18 -5 L34 105" />
          <path d="M74 -5 L88 105" />
        </g>
      </svg>

      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <g fill="var(--color-cream)" opacity="0.28">
          {SPARKLES.map(([x, y]) => (
            <path
              key={`${x}-${y}`}
              transform={`translate(${x} ${y}) scale(0.5)`}
              d="M0-2Q.3-.3 2 0Q.3.3 0 2Q-.3.3-2 0Q-.3-.3 0-2Z"
            />
          ))}
        </g>
      </svg>
    </div>
  )
}
