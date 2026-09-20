import { useState } from 'react'
import { copy } from '../../copy'
import { suggestChallenge } from '../../lib/challenges'
import { useChallengeProgress } from '../../lib/stats'
import type { Challenge } from '../../lib/database.types'
import { Sheet } from '../Sheet'
import { IconCamera, IconLibrary, IconPlus } from '../icons'
import { Empty } from './Feed'

interface Props {
  challenges: Challenge[]
  guestId: string
  onShoot: (challengeId: string) => void
  onPick: (challengeId: string) => void
}

export function Hunt({ challenges, guestId, onShoot, onPick }: Props) {
  const [suggesting, setSuggesting] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [sent, setSent] = useState(false)

  // Counted in the database: a consigna somebody photographed at nine o'clock
  // is far outside the page of the feed this phone is holding at two.
  const progress = useChallengeProgress()

  const active = challenges.filter((challenge) => challenge.status === 'active')
  const suggested = challenges.filter((challenge) => challenge.status === 'suggested')
  const done = active.filter((challenge) => (progress.get(challenge.id)?.mine ?? 0) > 0).length

  async function send() {
    await suggestChallenge(prompt, guestId)
    setPrompt('')
    setSuggesting(false)
    setSent(true)
  }

  return (
    <>
      <header
        className="sticky top-0 z-10 bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-xl">{copy.hunt.title}</h1>
          <p className="stamped shrink-0 text-xs text-airmail">
            {copy.hunt.progress(done, active.length)}
          </p>
        </div>
      </header>

      <p className="px-4 pb-4 text-sm text-airmail-dim">{copy.hunt.intro}</p>

      {active.length === 0 ? (
        <Empty>{copy.hunt.empty}</Empty>
      ) : (
        <ul className="flex flex-col gap-2 px-4">
          {active.map((challenge) => {
            const counted = progress.get(challenge.id)
            const cumplida = (counted?.mine ?? 0) > 0
            const taken = counted?.photos ?? 0

            return (
              <li
                key={challenge.id}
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
                  <span className={`block ${cumplida ? 'text-cream/55' : 'text-cream'}`}>
                    {challenge.prompt}
                  </span>
                  {taken > 0 && (
                    <span className="stamped mt-1 block text-[0.65rem] text-airmail-dim">
                      {copy.hunt.photosFor(taken)}
                    </span>
                  )}
                </span>

                <button
                  onClick={() => onPick(challenge.id)}
                  aria-label={copy.hunt.fromRoll}
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-airmail/40 text-airmail"
                >
                  <IconLibrary className="size-5" />
                </button>
                <button
                  onClick={() => onShoot(challenge.id)}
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

      <div className="px-4 py-6">
        <button
          onClick={() => {
            setSent(false)
            setSuggesting(true)
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-airmail/40 py-4 text-airmail"
        >
          <IconPlus className="size-5" />
          <span className="postal-label text-[0.65rem]">{copy.hunt.suggest}</span>
        </button>

        {sent && <p className="mt-3 text-center text-sm text-kraft">{copy.hunt.suggestSent}</p>}
      </div>

      {suggested.length > 0 && (
        <section className="px-4 pb-4">
          <h2 className="postal-label text-[0.6rem] text-airmail-dim">{copy.hunt.suggested}</h2>
          <p className="mt-1 text-xs text-airmail-dim">{copy.hunt.suggestedHint}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {suggested.map((challenge) => (
              <li key={challenge.id} className="border-b border-airmail/10 pb-2 text-cream/60">
                {challenge.prompt}
              </li>
            ))}
          </ul>
        </section>
      )}

      {suggesting && (
        <Sheet title={copy.hunt.suggest} onClose={() => setSuggesting(false)}>
          <textarea
            value={prompt}
            onChange={(typed) => setPrompt(typed.target.value)}
            placeholder={copy.hunt.suggestPlaceholder}
            maxLength={120}
            rows={2}
            autoFocus
            className="w-full resize-none rounded-lg border border-airmail/30 bg-burgundy px-4 py-3
                       text-cream placeholder:text-airmail-dim focus:border-airmail"
          />
          <button
            onClick={() => void send()}
            disabled={prompt.trim().length < 3}
            className="postal-label mt-3 w-full rounded-lg bg-cream py-4 text-sm text-burgundy disabled:opacity-40"
          >
            {copy.hunt.suggest}
          </button>
        </Sheet>
      )}
    </>
  )
}
