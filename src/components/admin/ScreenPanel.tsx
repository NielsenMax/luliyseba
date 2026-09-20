import { event } from '../../../event.config'
import { copy } from '../../copy'
import { updateSettings } from '../../lib/admin'
import { IconButton } from './IconButton'
import { IconPause, IconPin, IconPlay, IconQr, IconShow } from '../icons'
import type { Settings } from '../../lib/database.types'

const SPEEDS = [3000, 6000, 10000, 15000]

export function ScreenPanel({ settings }: { settings: Settings | null }) {
  if (!settings) return null

  return (
    <div className="flex flex-col gap-7 px-4">
      <div className="flex flex-wrap gap-2">
        <IconButton
          icon={settings.screen_paused ? <IconPlay /> : <IconPause />}
          label={settings.screen_paused ? copy.admin.resume : copy.admin.pause}
          tone={settings.screen_paused ? 'active' : 'plain'}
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
          label={settings.screen_show_qr ? copy.admin.hideQr : copy.admin.showQr}
          tone={settings.screen_show_qr ? 'active' : 'plain'}
          onClick={() => void updateSettings({ screen_show_qr: !settings.screen_show_qr })}
        />

        <IconButton
          icon={<IconShow />}
          label={copy.admin.moderationMode}
          tone={settings.moderation_enabled ? 'active' : 'plain'}
          onClick={() =>
            void updateSettings({ moderation_enabled: !settings.moderation_enabled })
          }
        />
      </div>

      {settings.moderation_enabled && (
        <p className="-mt-4 text-sm text-toile-dim">{copy.admin.moderationModeHelp}</p>
      )}

      <div>
        <p className="mb-2 text-sm text-toile">{copy.admin.speed}</p>
        <div className="flex gap-2">
          {SPEEDS.map((ms) => (
            <button
              key={ms}
              onClick={() => void updateSettings({ screen_slide_ms: ms })}
              className={`h-12 flex-1 rounded-2xl text-sm tabular-nums ${
                settings.screen_slide_ms === ms ? 'bg-blush text-wine' : 'bg-cellar text-paper/70'
              }`}
            >
              {ms / 1000}s
            </button>
          ))}
        </div>
      </div>

      <p className="text-sm text-toile-dim">
        Abrí la pantalla del salón en {event.domain}/screen con el mismo código que escanean
        los invitados.
      </p>
    </div>
  )
}
