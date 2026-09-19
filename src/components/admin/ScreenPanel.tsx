import { event } from '../../../event.config'
import { copy } from '../../copy'
import { updateSettings } from '../../lib/admin'
import type { Settings } from '../../lib/database.types'

const SPEEDS = [3000, 6000, 10000, 15000]

export function ScreenPanel({ settings }: { settings: Settings | null }) {
  if (!settings) return null

  return (
    <div className="flex flex-col gap-6 px-4 pb-24">
      <div className="flex flex-wrap gap-3">
        <Toggle
          on={!settings.screen_paused}
          onClick={() => void updateSettings({ screen_paused: !settings.screen_paused })}
        >
          {settings.screen_paused ? copy.admin.resume : copy.admin.pause}
        </Toggle>

        {settings.screen_pinned_photo_id && (
          <Toggle on onClick={() => void updateSettings({ screen_pinned_photo_id: null })}>
            {copy.admin.unpin}
          </Toggle>
        )}

        <Toggle
          on={settings.screen_show_qr}
          onClick={() => void updateSettings({ screen_show_qr: !settings.screen_show_qr })}
        >
          {settings.screen_show_qr ? copy.admin.hideQr : copy.admin.showQr}
        </Toggle>
      </div>

      <div>
        <p className="mb-3 text-sm text-toile">{copy.admin.speed}</p>
        <div className="flex gap-2">
          {SPEEDS.map((ms) => (
            <button
              key={ms}
              onClick={() => void updateSettings({ screen_slide_ms: ms })}
              className={`rounded-full px-4 py-2 text-sm ${
                settings.screen_slide_ms === ms ? 'bg-blush text-wine' : 'bg-cellar text-paper/70'
              }`}
            >
              {ms / 1000}s
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-start gap-3 rounded-lg bg-cellar-soft p-4">
        <input
          type="checkbox"
          checked={settings.moderation_enabled}
          onChange={() => void updateSettings({ moderation_enabled: !settings.moderation_enabled })}
          className="mt-1 size-5 accent-[var(--color-blush)]"
        />
        <span>
          <span className="block">{copy.admin.moderationMode}</span>
          <span className="block text-sm text-toile-dim">{copy.admin.moderationModeHelp}</span>
        </span>
      </label>

      <p className="text-sm text-toile-dim">
        Abrí la pantalla del salón en {event.domain}/screen con el mismo código que escanean
        los invitados.
      </p>
    </div>
  )
}

function Toggle({
  children,
  on,
  onClick,
}: {
  children: React.ReactNode
  on: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-5 py-3 ${
        on ? 'border border-toile/40 text-paper' : 'bg-blush text-wine'
      }`}
    >
      {children}
    </button>
  )
}
