import { useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { updateSettings } from '../../lib/admin'
import { addChallenge, setChallengeStatus } from '../../lib/challenges'
import { IconButton } from './IconButton'
import { IconCheck, IconHide, IconPause, IconPin, IconPlay, IconPlus, IconQr, IconShow } from '../icons'
import type { Challenge, Settings } from '../../lib/database.types'

const SPEEDS = [3000, 6000, 10000, 15000]

const ORDER: Record<Challenge['status'], number> = { suggested: 0, active: 1, retired: 2 }

interface Props {
  settings: Settings | null
  challenges: Challenge[]
  hostId: string
}

export function ScreenPanel({ settings, challenges, hostId }: Props) {
  const [prompt, setPrompt] = useState('')
  if (!settings) return null

  const ranked = [...challenges].sort((a, b) => ORDER[a.status] - ORDER[b.status])

  return (
    <div className="flex flex-col gap-9 px-4 pb-10">
      <section>
        <div className="flex flex-wrap gap-2">
          <IconButton
            icon={settings.screen_paused ? <IconPlay /> : <IconPause />}
            label={settings.screen_paused ? copy.admin.resume : copy.admin.pause}
            onClick={() => void updateSettings({ screen_paused: !settings.screen_paused })}
          />

          {settings.screen_pinned_photo_id && (
            <IconButton
              icon={<IconPin />}
              label={copy.admin.unpin}
              tone="active"
              onClick={() => void updateSettings({ screen_pinned_photo_id: null })}
            />
          )}

          <IconButton
            icon={<IconQr />}
            label={copy.admin.qr}
            tone={settings.screen_show_qr ? 'active' : 'plain'}
            onClick={() => void updateSettings({ screen_show_qr: !settings.screen_show_qr })}
          />

          <IconButton
            icon={<IconShow />}
            label={copy.admin.moderation}
            tone={settings.moderation_enabled ? 'active' : 'plain'}
            onClick={() => void updateSettings({ moderation_enabled: !settings.moderation_enabled })}
          />
        </div>

        <p className="mt-3 text-sm text-airmail-dim">
          {settings.moderation_enabled ? copy.admin.moderationModeHelp : copy.admin.qrHelp}
        </p>
      </section>

      <section>
        <p className="postal-label mb-2 text-[0.6rem] text-airmail">{copy.admin.speed}</p>
        <div className="flex gap-2">
          {SPEEDS.map((ms) => (
            <button
              key={ms}
              onClick={() => void updateSettings({ screen_slide_ms: ms })}
              className={`h-12 flex-1 rounded-2xl text-sm tabular-nums ${
                settings.screen_slide_ms === ms
                  ? 'bg-cream text-burgundy'
                  : 'bg-burgundy-soft text-cream/70'
              }`}
            >
              {ms / 1000}s
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="postal-label mb-2 text-[0.6rem] text-airmail">{copy.admin.moment}</p>
        <div className="flex flex-wrap gap-2">
          <Moment
            label={copy.admin.momentNone}
            on={!settings.current_moment}
            onClick={() => void updateSettings({ current_moment: null })}
          />
          {event.moments.map((name) => (
            <Moment
              key={name}
              label={name}
              on={settings.current_moment === name}
              onClick={() => void updateSettings({ current_moment: name })}
            />
          ))}
        </div>
        <p className="mt-3 text-sm text-airmail-dim">{copy.admin.momentHelp}</p>
      </section>

      <section>
        <p className="postal-label mb-2 text-[0.6rem] text-airmail">{copy.admin.challenges}</p>
        <p className="mb-3 text-sm text-airmail-dim">{copy.admin.challengesHelp}</p>

        <ul className="flex flex-col divide-y divide-airmail/15">
          {ranked.map((challenge) => (
            <li key={challenge.id} className="flex items-center justify-between gap-3 py-3">
              <span
                className={`min-w-0 flex-1 ${
                  challenge.status === 'active' ? 'text-cream' : 'text-cream/50'
                }`}
              >
                {challenge.title && <span className="block">{challenge.title}</span>}
                <span className={challenge.title ? 'block text-sm text-airmail' : undefined}>
                  {challenge.prompt}
                </span>
                {challenge.status === 'suggested' && (
                  <span className="postal-label ml-2 text-[0.55rem] text-kraft">
                    {copy.admin.suggested}
                  </span>
                )}
              </span>

              <div className="flex shrink-0 gap-2">
                {challenge.status !== 'active' && (
                  <button
                    onClick={() => void setChallengeStatus(challenge.id, 'active')}
                    aria-label={copy.admin.activate}
                    className="grid size-11 place-items-center rounded-full border border-cream text-cream"
                  >
                    <IconCheck className="size-5" />
                  </button>
                )}
                {challenge.status !== 'retired' && (
                  <button
                    onClick={() => void setChallengeStatus(challenge.id, 'retired')}
                    aria-label={copy.admin.retire}
                    className="grid size-11 place-items-center rounded-full border border-airmail/40 text-airmail"
                  >
                    <IconHide className="size-5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex gap-2">
          <input
            value={prompt}
            onChange={(typed) => setPrompt(typed.target.value)}
            placeholder={copy.admin.challengePlaceholder}
            maxLength={120}
            className="min-w-0 flex-1 rounded-lg border border-airmail/30 bg-burgundy-deep px-4 py-3
                       text-cream placeholder:text-airmail-dim focus:border-airmail"
          />
          <button
            onClick={() => void addChallenge(prompt, hostId).then(() => setPrompt(''))}
            disabled={prompt.trim().length < 3}
            aria-label={copy.admin.addChallenge}
            className="grid size-12 shrink-0 place-items-center rounded-lg bg-cream text-burgundy disabled:opacity-40"
          >
            <IconPlus />
          </button>
        </div>
      </section>

      <p className="text-sm text-airmail-dim">
        Abrí la pantalla del salón en {event.domain}/screen. Entrá con el código de anfitrión si
        querés que además agrupe las caras.
      </p>
    </div>
  )
}

function Moment({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`postal-label rounded-full px-4 py-3 text-[0.6rem] ${
        on ? 'bg-cream text-burgundy' : 'bg-burgundy-soft text-airmail'
      }`}
    >
      {label}
    </button>
  )
}
