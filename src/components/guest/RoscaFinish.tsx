import { event } from '../../../event.config'
import { copy } from '../../copy'
import { isWinningPlace, type RoscaPlace } from '../../lib/rosca'
import { PostmarkBackdrop } from '../PostmarkBackdrop'
import { Stamp } from '../Stamp'

interface Props {
  finish: RoscaPlace
  name: string
  onClose: () => void
}

/** Shown across the counter when the prize is collected, so the number is the
 *  largest thing on it and readable at arm's length. */
export function RoscaFinish({ finish, name, onClose }: Props) {
  const finishedAt = new Date(finish.finished_at).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.rosca.eyebrow}
      className="fixed inset-0 z-50 isolate flex flex-col items-center justify-center overflow-y-auto bg-burgundy-deep px-8 text-center"
      style={{
        paddingTop: 'calc(2rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))',
      }}
    >
      <PostmarkBackdrop />

      <Stamp monogram={copy.join.monogram} year={event.date.slice(0, 4)} className="w-20 text-airmail" />
      <p className="postal-label mt-6 text-[0.7rem] text-airmail">{copy.rosca.eyebrow}</p>

      {isWinningPlace(finish.place) ? (
        <>
          <h1 className="mt-6 text-2xl text-cream">{copy.rosca.completed(name)}</h1>
          <p className="mt-8 text-airmail">{copy.rosca.youAre}</p>
          <p className="stamped text-7xl leading-none text-cream">{copy.rosca.place(finish.place)}</p>
          <p className="mx-auto mt-8 max-w-[28ch] text-lg text-cream">{copy.rosca.keep}</p>
        </>
      ) : (
        <>
          <h1 className="mt-6 text-2xl text-cream">{copy.rosca.late}</h1>
          <p className="mt-4 text-lg text-airmail">{copy.rosca.lateConsolation}</p>
        </>
      )}

      <p className="stamped mt-8 text-xs text-airmail-dim">{copy.rosca.finishedAt(finishedAt)}</p>

      <button
        onClick={onClose}
        className="postal-label mt-10 rounded-full border border-airmail/40 px-6 py-3 text-[0.65rem] text-airmail"
      >
        {copy.rosca.close}
      </button>
    </div>
  )
}
