import { useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { updateSettings } from '../../lib/admin'
import { forgetAllFaces } from '../../lib/faces'
import { useJoinQr } from '../../lib/qr'
import { IconButton } from './IconButton'
import { IconFaces, IconHunt, IconQr, IconTrash, IconWrite } from '../icons'
import type { AlbumStats, Settings } from '../../lib/database.types'

interface Props {
  stats: AlbumStats | null
  settings: Settings | null
}

export function EventPanel({ stats, settings }: Props) {
  const [confirmingForget, setConfirmingForget] = useState(false)
  const [copied, setCopied] = useState(false)
  const { dataUrl, joinUrl } = useJoinQr()

  const numbers = [
    { label: copy.admin.stats.photos, value: String(stats?.photos ?? 0) },
    { label: copy.admin.stats.guests, value: String(stats?.guests ?? 0) },
    { label: copy.admin.stats.perMinute, value: ((stats?.recent ?? 0) / 10).toFixed(1) },
    { label: copy.admin.stats.storage, value: formatSize(stats?.bytes ?? 0) },
    { label: copy.admin.stats.messages, value: String(stats?.messages ?? 0) },
    { label: copy.admin.stats.likes, value: String(stats?.hearts ?? 0) },
  ]

  return (
    <div className="px-4 pb-10">
      <dl className="grid grid-cols-2 gap-x-6">
        {numbers.map(({ label, value }) => (
          <div key={label} className="border-b border-airmail/15 py-5">
            <dd className="text-4xl tabular-nums text-cream">{value}</dd>
            <dt className="postal-label mt-2 text-[0.65rem] text-airmail-dim">{label}</dt>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <p className="postal-label mb-2 text-[0.6rem] text-airmail">{copy.admin.invite}</p>
        <p className="mb-3 text-sm text-airmail-dim">{copy.admin.inviteHelp}</p>

        {dataUrl && joinUrl ? (
          <>
            <img
              src={dataUrl}
              alt=""
              className="w-40 rounded-sm"
              style={{ imageRendering: 'pixelated' }}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={dataUrl}
                download={`${event.shortTitle.replace(/\s+/g, '-').toLowerCase()}-qr.png`}
                className="flex min-w-[4.5rem] flex-col items-center gap-1 rounded-2xl border border-airmail/30 px-3 py-3 text-cream"
              >
                <IconQr />
                <span className="postal-label text-[0.65rem] leading-tight">
                  {copy.admin.downloadQr}
                </span>
              </a>

              <a
                href={`/cartel${new URL(joinUrl).hash}`}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-[4.5rem] flex-col items-center gap-1 rounded-2xl border border-airmail/30 px-3 py-3 text-cream"
              >
                <IconHunt />
                <span className="postal-label text-[0.65rem] leading-tight">{copy.admin.poster}</span>
              </a>

              <IconButton
                icon={<IconWrite />}
                label={copied ? copy.admin.copied : copy.admin.copyLink}
                tone={copied ? 'active' : 'plain'}
                onClick={() => {
                  void navigator.clipboard.writeText(joinUrl).then(() => setCopied(true))
                }}
              />
            </div>
          </>
        ) : (
          <p className="text-sm text-kraft">{copy.admin.noCode}</p>
        )}
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap gap-2">
          <IconButton
            icon={<IconFaces />}
            label={copy.admin.faces}
            tone={settings?.faces_enabled ? 'active' : 'plain'}
            onClick={() => void updateSettings({ faces_enabled: !settings?.faces_enabled })}
          />

          {settings?.faces_enabled && (
            <IconButton
              icon={<IconTrash />}
              label={copy.admin.facesForget}
              tone="danger"
              onClick={() => setConfirmingForget(true)}
            />
          )}
        </div>

        <p className="mt-3 text-sm text-airmail-dim">
          {settings?.faces_enabled
            ? (stats?.unprocessed ?? 0) > 0
              ? copy.admin.facesPending(stats?.unprocessed ?? 0)
              : copy.admin.facesDone
            : copy.admin.facesHelp}
        </p>

        {confirmingForget && (
          <div className="mt-4 rounded-2xl border border-kraft/40 p-4">
            <p className="text-sm text-cream/80">{copy.admin.facesForgetWarning}</p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => void forgetAllFaces().then(() => setConfirmingForget(false))}
                className="rounded-full bg-cream px-5 py-3 text-burgundy"
              >
                {copy.admin.emptyTrashConfirm}
              </button>
              <button
                onClick={() => setConfirmingForget(false)}
                className="rounded-full border border-airmail/40 px-5 py-3"
              >
                {copy.photo.cancel}
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="mt-10 text-sm text-airmail-dim">
        Para bajar todo en calidad original, corré <code>npm run download-all</code> desde la
        computadora.
      </p>
    </div>
  )
}

/** An album spends most of the night under a gigabyte, and "0.00 GB" tells the
 *  host nothing about whether the party is filling the bucket. */
function formatSize(bytes: number): string {
  if (bytes < 1e6) return `${Math.round(bytes / 1e3)} KB`
  if (bytes < 1e9) return `${Math.round(bytes / 1e6)} MB`
  return `${(bytes / 1e9).toFixed(1)} GB`
}
