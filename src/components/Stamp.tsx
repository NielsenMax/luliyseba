/**
 * The perforated frame from the invitation's opening screen. Teeth are walked
 * around the perimeter rather than written out so the count stays adjustable
 * and every edge keeps the same pitch.
 */
function perforated(width: number, height: number, across: number, down: number): string {
  const stepX = width / across
  const stepY = height / down
  const edge = (count: number, arc: string, radius: number) =>
    Array.from({ length: count }, () => `a ${radius} ${radius} 0 0 0 ${arc}`).join(' ')

  return [
    'M 0 0',
    edge(across, `${stepX} 0`, stepX / 2),
    edge(down, `0 ${stepY}`, stepY / 2),
    edge(across, `${-stepX} 0`, stepX / 2),
    edge(down, `0 ${-stepY}`, stepY / 2),
    'Z',
  ].join(' ')
}

const FRAME = perforated(120, 150, 8, 10)

interface Props {
  monogram: string
  year?: string
  className?: string
}

export function Stamp({ monogram, year, className = '' }: Props) {
  return (
    <div className={`relative ${className}`}>
      <svg
        viewBox="-6 -6 132 162"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        aria-hidden
        className="w-full"
      >
        <path d={FRAME} />
      </svg>

      <span className="postal-label absolute inset-x-0 bottom-[14%] text-center text-lg">
        {monogram}
      </span>

      {year && (
        <span className="stamped absolute right-[12%] top-[8%] text-[0.6rem] opacity-70">
          {year}
        </span>
      )}
    </div>
  )
}
