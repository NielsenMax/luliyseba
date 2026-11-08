import { useEffect, useMemo, useRef, useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { useChallengeProgress } from '../../lib/stats'
import {
  claimFirstShowing,
  inGuestOrder,
  isWinningPlace,
  useRoscaPlace,
  useRoscaPlacesTaken,
} from '../../lib/rosca'
import type { Challenge } from '../../lib/database.types'
import { IconCamera, IconLibrary } from '../icons'
import { Empty } from './Feed'
import { RoscaFinish } from './RoscaFinish'

interface Props {
  challenges: Challenge[]
  guestId: string
  name: string
  uploadsPending: number
  onShoot: (challengeId: string) => void
  onPick: (challengeId: string) => void
}

export function Hunt({ challenges, guestId, name, uploadsPending, onShoot, onPick }: Props) {
  // Counted in the database: a mission somebody photographed at nine o'clock
  // is far outside the page of the feed this phone is holding at two.
  const { progress, reload } = useChallengeProgress()
  const pendingBefore = useRef(uploadsPending)

  useEffect(() => {
    if (uploadsPending < pendingBefore.current) reload()
    pendingBefore.current = uploadsPending
  }, [uploadsPending, reload])

  const missions = useMemo(
    () =>
      inGuestOrder(
        challenges.filter((challenge) => challenge.status === 'active'),
        guestId,
      ),
    [challenges, guestId],
  )
  const done = missions.filter((mission) => (progress.get(mission.id)?.mine ?? 0) > 0).length
  const complete = missions.length > 0 && done === missions.length

  const finish = useRoscaPlace(guestId, complete)
  const placesTaken = useRoscaPlacesTaken()
  const [showingFinish, setShowingFinish] = useState(false)

  useEffect(() => {
    if (finish && claimFirstShowing(guestId)) setShowingFinish(true)
  }, [finish, guestId])

  const closed = !finish && placesTaken >= event.rosca.winningPlaces

  return (
    <>
      <header
        className="sticky top-0 z-10 bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-xl">{copy.hunt.title}</h1>
          {missions.length > 0 && (
            <p className="stamped shrink-0 text-xs text-airmail">
              {copy.hunt.progress(done, missions.length)}
            </p>
          )}
        </div>
      </header>

      <p className="px-4 pb-4 text-sm text-airmail-dim">{copy.hunt.intro}</p>

      {closed && <p className="px-4 pb-4 text-sm text-kraft">{copy.hunt.closed}</p>}

      {finish && (
        <div className="px-4 pb-4">
          <button
            onClick={() => setShowingFinish(true)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-4 text-left text-burgundy"
          >
            <span className="stamped">
              {isWinningPlace(finish.place)
                ? copy.hunt.finishedCard(finish.place)
                : copy.hunt.lateCard}
            </span>
            <span className="postal-label shrink-0 text-[0.6rem]">{copy.hunt.openFinish}</span>
          </button>
        </div>
      )}

      {missions.length === 0 ? (
        <Empty>{copy.hunt.empty}</Empty>
      ) : (
        <ul className="flex flex-col gap-2 px-4 pb-6">
          {missions.map((mission) => {
            const counted = progress.get(mission.id)
            const cumplida = (counted?.mine ?? 0) > 0
            const photosTaken = counted?.photos ?? 0

            return (
              <li
                key={mission.id}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
                  cumplida ? 'border-airmail/15' : 'border-airmail/30'
                }`}
              >
                <span className="min-w-0 flex-1">
                  {cumplida && (
                    <span className="stamp-mark postal-label mb-1 inline-block text-[0.55rem] text-kraft">
                      {copy.hunt.done}
                    </span>
                  )}
                  {mission.title && (
                    <span className={`block ${cumplida ? 'text-cream/55' : 'text-cream'}`}>
                      {mission.title}
                    </span>
                  )}
                  <span
                    className={`block ${
                      mission.title ? 'text-sm text-airmail' : 'text-cream'
                    } ${cumplida ? 'opacity-55' : ''}`}
                  >
                    {mission.prompt}
                  </span>
                  {photosTaken > 0 && (
                    <span className="stamped mt-1 block text-[0.65rem] text-airmail-dim">
                      {copy.hunt.photosFor(photosTaken)}
                    </span>
                  )}
                </span>

                <button
                  onClick={() => onPick(mission.id)}
                  aria-label={copy.hunt.fromRoll}
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-airmail/40 text-airmail"
                >
                  <IconLibrary className="size-5" />
                </button>
                <button
                  onClick={() => onShoot(mission.id)}
                  aria-label={copy.hunt.shoot}
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-cream text-cream"
                >
                  <IconCamera className="size-5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {showingFinish && finish && (
        <RoscaFinish finish={finish} name={name} onClose={() => setShowingFinish(false)} />
      )}
    </>
  )
}
