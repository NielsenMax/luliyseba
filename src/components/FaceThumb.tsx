import type { BBox } from '../lib/faces'

/** How much of the tile the face itself should take up. */
const FILL = 0.6

interface Props {
  src: string
  bbox: BBox
  /** The photo's width over its height, which is what turns a vertical offset
   *  in the photo into one in a square tile. */
  aspect: number
  className?: string
}

export function FaceThumb({ src, bbox, aspect, className = '' }: Props) {
  const zoom = FILL / bbox.width

  return (
    <div className={`relative overflow-hidden bg-burgundy-soft ${className}`}>
      <img
        src={src}
        alt=""
        loading="lazy"
        className="absolute max-w-none"
        style={{
          width: `${zoom * 100}%`,
          left: `${50 - (bbox.x + bbox.width / 2) * zoom * 100}%`,
          top: `${50 - (bbox.y + bbox.height / 2) * (zoom / aspect) * 100}%`,
        }}
      />
    </div>
  )
}
