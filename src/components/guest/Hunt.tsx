import { useEffect, useMemo, useRef, useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { useChallengeProgress, type ChallengeProgress } from '../../lib/stats'
import {
  claimFirstShowing,
  inGuestOrder,
  isWinningPlace,
  useMissionTurn,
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
  challengesWaiting: string[]
  onShoot: (challengeId: string) => void
  onPick: (challengeId: string) => void
}

export function Hunt({
  challenges,
  guestId,
  name,
  uploadsPending,
  challengesWaiting,
  onShoot,
  onPick,
}: Props) {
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
  const sent = useMissionsSent(challengesWaiting, progress)
  const counted = (mission: Challenge) => (progress.get(mission.id)?.mine ?? 0) > 0
  const taken = missions.filter((mission) => counted(mission) || sent.has(mission.id))
  const toDo = missions.filter((mission) => !taken.includes(mission))
  const complete = missions.length > 0 && missions.every(counted)
  const { current, skip } = useMissionTurn(guestId, toDo)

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
              {copy.hunt.progress(taken.length, missions.length)}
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

      {missions.length === 0 && <Empty>{copy.hunt.empty}</Empty>}

      {current && (
        <CurrentMission
          key={current.id}
          mission={current}
          onShoot={() => onShoot(current.id)}
          onPick={() => onPick(current.id)}
          onSkip={toDo.length > 1 ? skip : undefined}
        />
      )}

      {missions.length > 0 && !current && !finish && (
        <p className="px-4 text-sm text-airmail">{copy.hunt.waitingForUploads}</p>
      )}

      <TakenMissions missions={taken} sending={(mission) => !counted(mission)} />

      {showingFinish && finish && (
        <RoscaFinish finish={finish} name={name} onClose={() => setShowingFinish(false)} />
      )}
    </>
  )
}

/**
 * A photo leaves the queue the moment it lands, a beat before the next count
 * from the database includes it; holding its mission until that count keeps it
 * from flashing back. One the queue gave up on drops out at the same count and
 * is there to do again.
 */
function useMissionsSent(
  challengesWaiting: string[],
  progress: ReadonlyMap<string, ChallengeProgress>,
): ReadonlySet<string> {
  const [countedFrom, setCountedFrom] = useState(progress)
  const [sent, setSent] = useState<ReadonlySet<string>>(() => new Set(challengesWaiting))

  if (countedFrom !== progress) {
    setCountedFrom(progress)
    setSent(new Set(challengesWaiting))
  } else if (challengesWaiting.some((id) => !sent.has(id))) {
    setSent(new Set([...sent, ...challengesWaiting]))
  }

  return sent
}

interface CurrentMissionProps {
  mission: Challenge
  onShoot: () => void
  onPick: () => void
  onSkip?: () => void
}

function CurrentMission({ mission, onShoot, onPick, onSkip }: CurrentMissionProps) {
  return (
    <section className="mx-4 rounded-3xl border border-cream/40 px-5 py-6">
      <p className="postal-label text-[0.6rem] text-airmail">{copy.hunt.yourMission}</p>
      {mission.title && <h2 className="mt-2 text-3xl text-cream">{mission.title}</h2>}
      <p className={mission.title ? 'mt-1 text-airmail' : 'mt-2 text-xl text-cream'}>
        {mission.prompt}
      </p>

      <div className="mt-6 flex gap-2">
        <button
          onClick={onShoot}
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-cream px-4 py-3 text-burgundy"
        >
          <IconCamera className="size-5" />
          {copy.hunt.shoot}
        </button>
        <button
          onClick={onPick}
          aria-label={copy.hunt.fromRoll}
          className="grid size-12 shrink-0 place-items-center rounded-full border border-airmail/40 text-airmail"
        >
          <IconLibrary className="size-5" />
        </button>
      </div>

      {onSkip && (
        <button onClick={onSkip} className="mt-5 text-sm text-airmail">
          {copy.hunt.skip} →
        </button>
      )}
    </section>
  )
}

interface TakenMissionsProps {
  missions: Challenge[]
  sending: (mission: Challenge) => boolean
}

function TakenMissions({ missions, sending }: TakenMissionsProps) {
  if (missions.length === 0) return null

  return (
    <section className="px-4 pb-6 pt-8">
      <h2 className="postal-label pb-2 text-[0.6rem] text-airmail">{copy.hunt.taken}</h2>
      <ul className="divide-y divide-airmail/15">
        {missions.map((mission) => (
          <li key={mission.id} className="flex items-baseline justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-cream/70">{mission.title ?? mission.prompt}</span>
            <span className="stamp-mark postal-label shrink-0 text-[0.55rem] text-kraft">
              {sending(mission) ? copy.hunt.sending : copy.hunt.done}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
