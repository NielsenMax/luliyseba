import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { useChallengeProgress, type ChallengeProgress } from '../../lib/stats'
import {
  claimFirstShowing,
  inGuestOrder,
  isWinningPlace,
  useMissionTurn,
  useRoscaPlace,
  useMyMissionPhotos,
  useRoscaPlacesTaken,
} from '../../lib/rosca'
import type { Challenge, Photo } from '../../lib/database.types'
import { IconCamera, IconLibrary } from '../icons'
import { Empty } from './Feed'
import { MissionPhotosSheet, MissionStill } from './MissionPhotos'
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

  const photosCounted = [...progress.values()].reduce((sum, mission) => sum + mission.mine, 0)
  const myPhotos = useMyMissionPhotos(guestId, photosCounted)
  const photosOf = (mission: Challenge) => myPhotos.filter((photo) => photo.challenge_id === mission.id)
  const [opened, setOpened] = useState<Challenge | null>(null)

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
        <Envelope>
          <h2 className="text-[1.9rem] leading-tight">
            {isWinningPlace(finish.place) ? copy.hunt.finishedTitle : copy.hunt.lateCard}
          </h2>
          {isWinningPlace(finish.place) && (
            <p className="stamped mt-1 text-4xl">{copy.rosca.place(finish.place)}</p>
          )}
          <button
            onClick={() => setShowingFinish(true)}
            className="mt-6 w-full rounded-full bg-burgundy px-4 py-3.5 text-cream"
          >
            {copy.hunt.openFinish}
          </button>
        </Envelope>
      )}

      {missions.length === 0 && <Empty>{copy.hunt.empty}</Empty>}

      {current && (
        <CurrentMission
          key={current.id}
          mission={current}
          behind={toDo.length - 1}
          onShoot={() => onShoot(current.id)}
          onPick={() => onPick(current.id)}
          onSkip={toDo.length > 1 ? skip : undefined}
        />
      )}

      {missions.length > 0 && !current && !finish && (
        <Envelope>
          <h2 className="text-[1.9rem] leading-tight">{copy.hunt.waitingTitle}</h2>
          <p className="mt-2 text-burgundy/75">{copy.hunt.waitingForUploads}</p>
        </Envelope>
      )}

      <TakenMissions
        missions={taken}
        sending={(mission) => !counted(mission)}
        photosOf={photosOf}
        onOpen={setOpened}
      />

      {opened && (
        <MissionPhotosSheet
          mission={opened}
          photos={photosOf(opened)}
          onRemoved={reload}
          onClose={() => setOpened(null)}
        />
      )}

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
  /** Other missions still to do, drawn as envelopes under this one. */
  behind: number
  onShoot: () => void
  onPick: () => void
  onSkip?: () => void
}

function CurrentMission({ mission, behind, onShoot, onPick, onSkip }: CurrentMissionProps) {
  return (
    <>
      <Envelope behind={behind}>
        {mission.title && <h2 className="text-[1.9rem] leading-tight">{mission.title}</h2>}
        <p className={mission.title ? 'mt-2 text-burgundy/75' : 'text-xl'}>{mission.prompt}</p>

        {/* On a narrow phone the two stack, each the full width, rather than
            breaking "Sacar la foto" over two lines. */}
        <div className="mt-7 flex flex-wrap gap-2">
          <button
            onClick={onShoot}
            className="flex flex-[2_1_auto] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-burgundy px-4 py-3.5 text-cream"
          >
            <IconCamera className="size-5" />
            {copy.hunt.shoot}
          </button>
          <button
            onClick={onPick}
            className="flex flex-[1_1_auto] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-burgundy/40 px-4 py-3.5"
          >
            <IconLibrary className="size-5" />
            {copy.upload.pick}
          </button>
        </div>
      </Envelope>

      {onSkip && (
        <div className="px-5 pt-4">
          <button onClick={onSkip} className="w-full rounded-full border border-airmail/50 py-3.5 text-airmail">
            {copy.hunt.skip}
          </button>
        </div>
      )}
    </>
  )
}

/** Whatever the Rosca asks of the guest right now arrives in this envelope:
 *  a mission, the wait for the last uploads, or their place. */
function Envelope({ behind = 0, children }: { behind?: number; children: ReactNode }) {
  return (
    <section className="px-5 pt-2">
      <div className="relative pb-4">
        {behind > 1 && (
          <div aria-hidden className="absolute inset-x-6 bottom-0 top-8 rounded-[4px] bg-cream/25" />
        )}
        {behind > 0 && (
          <div aria-hidden className="absolute inset-x-3 bottom-2 top-4 rounded-[4px] bg-cream/50" />
        )}
        <article className="airmail deal relative px-5 pb-5 pt-6 text-burgundy">{children}</article>
      </div>
    </section>
  )
}

interface TakenMissionsProps {
  missions: Challenge[]
  sending: (mission: Challenge) => boolean
  photosOf: (mission: Challenge) => Photo[]
  onOpen: (mission: Challenge) => void
}

function TakenMissions({ missions, sending, photosOf, onOpen }: TakenMissionsProps) {
  if (missions.length === 0) return null

  return (
    <section className="px-5 pb-6 pt-6" aria-label={copy.hunt.taken}>
      <p className="pb-2 text-sm text-airmail-dim">{copy.hunt.takenHint}</p>
      <ul className="divide-y divide-airmail/15">
        {missions.map((mission) => {
          const [first] = photosOf(mission)
          return (
            <li key={mission.id}>
              <button
                onClick={() => onOpen(mission)}
                disabled={!first}
                className="flex w-full items-center gap-3 py-2 text-left"
              >
                {first ? (
                  <MissionStill photo={first} className="size-11 shrink-0 rounded-md bg-burgundy-soft object-cover" />
                ) : (
                  <span aria-hidden className="size-11 shrink-0 rounded-md bg-burgundy-soft" />
                )}
                <span className="min-w-0 flex-1 truncate text-cream/70">{mission.title ?? mission.prompt}</span>
                <span className="stamp-mark postal-label shrink-0 text-[0.55rem] text-kraft">
                  {sending(mission) ? copy.hunt.sending : copy.hunt.done}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
