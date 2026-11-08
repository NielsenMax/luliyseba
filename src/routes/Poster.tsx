import { copy } from '../copy'
import { useJoinQr } from '../lib/qr'
import { Wordmark } from '../components/Wordmark'

/**
 * The card for the tables, printed on cream with the QR in the same bordó the
 * QR already uses. Sized in millimetres rather than to the paper, so it comes
 * out as an A6 card with a cut line on whatever sheet the printer holds.
 */
export function Poster() {
  const { dataUrl } = useJoinQr()

  return (
    <main className="poster-page min-h-dvh bg-burgundy-deep px-4 py-8">
      <article className="poster mx-auto flex h-[148mm] w-[105mm] flex-col items-center bg-cream px-[9mm] py-[8mm] text-center text-burgundy">
        <Wordmark className="text-5xl" />

        <h1 className="mt-[6mm] text-[1.35rem] leading-snug">{copy.poster.headline}</h1>
        <p className="mt-[3mm] text-[0.85rem] leading-snug">{copy.poster.pitch}</p>
        <p className="mt-[2mm] text-[0.85rem] italic leading-snug">{copy.poster.prize}</p>

        {dataUrl ? (
          <img src={dataUrl} alt="" className="mt-[5mm] w-[40mm]" style={{ imageRendering: 'pixelated' }} />
        ) : (
          <p className="mt-[5mm] text-sm">{copy.admin.noCode}</p>
        )}

        <div className="mt-auto border-t border-burgundy/30 pt-[4mm]">
          <p className="stamped text-[0.8rem]">{copy.poster.notPlaying}</p>
          <p className="mt-1 text-[0.75rem] leading-snug">{copy.poster.joinAnyway}</p>
        </div>
      </article>

      <button
        onClick={() => window.print()}
        className="poster-print postal-label mx-auto mt-6 block rounded-full bg-cream px-6 py-3 text-[0.65rem] text-burgundy"
      >
        {copy.poster.print}
      </button>
    </main>
  )
}
