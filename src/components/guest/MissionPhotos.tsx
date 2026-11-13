import { useState } from 'react'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { takeOwnPhotoDown } from '../../lib/photos'
import type { Challenge, Photo } from '../../lib/database.types'
import { Sheet } from '../Sheet'

export function MissionStill({ photo, className }: { photo: Photo; className: string }) {
  if (photo.kind === 'video') {
    return <video src={mediaUrl(photo.web_key)} muted playsInline preload="metadata" className={className} />
  }
  return <img src={mediaUrl(photo.web_key)} alt="" loading="lazy" className={className} />
}

interface SheetProps {
  mission: Challenge
  photos: Photo[]
  onRemoved: () => void
  onClose: () => void
}

/** The list the sheet was opened with stays until the next count reads it
 *  again; what this sheet took down is hidden from it in the meantime. */
export function MissionPhotosSheet({ mission, photos, onRemoved, onClose }: SheetProps) {
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  const shown = photos.filter((photo) => !gone.has(photo.id))

  function removed(photoId: string) {
    setGone(new Set([...gone, photoId]))
    onRemoved()
    if (shown.length === 1) onClose()
  }

  return (
    <Sheet title={mission.title ?? copy.hunt.taken} onClose={onClose}>
      <p className="pb-4 text-sm text-airmail-dim">{mission.prompt}</p>

      <ul className={`grid max-h-[60dvh] gap-3 overflow-y-auto ${shown.length > 1 ? 'grid-cols-2' : ''}`}>
        {shown.map((photo) => (
          <MissionPhoto key={photo.id} photo={photo} onRemoved={() => removed(photo.id)} />
        ))}
      </ul>

      {shown.length === 1 && shown[0]?.status === 'visible' && (
        <p className="pt-4 text-sm text-airmail-dim">{copy.hunt.lastPhoto}</p>
      )}
    </Sheet>
  )
}

type Step = 'idle' | 'asking' | 'removing' | 'failed'

function MissionPhoto({ photo, onRemoved }: { photo: Photo; onRemoved: () => void }) {
  const [step, setStep] = useState<Step>('idle')

  async function remove() {
    setStep('removing')
    try {
      await takeOwnPhotoDown(photo.id)
      onRemoved()
    } catch {
      setStep('failed')
    }
  }

  const outlined = 'flex-1 rounded-full border px-3 py-2.5 text-sm'

  return (
    <li>
      <MissionStill photo={photo} className="aspect-square w-full rounded-lg bg-burgundy-soft object-cover" />

      {/* The database lets a guest take down only what is already in the album. */}
      {photo.status === 'pending' ? (
        <p className="mt-2 text-xs text-airmail-dim">{copy.hunt.awaitingApproval}</p>
      ) : (
        <div className="mt-2 flex gap-2">
          {step === 'asking' ? (
            <>
              <button onClick={() => setStep('idle')} className={`${outlined} border-airmail/40 text-airmail`}>
                {copy.hunt.keepPhoto}
              </button>
              <button onClick={() => void remove()} className="flex-1 rounded-full bg-kraft px-3 py-2.5 text-sm text-burgundy-deep">
                {copy.hunt.confirmRemove}
              </button>
            </>
          ) : (
            <button
              onClick={() => setStep('asking')}
              disabled={step === 'removing'}
              className={`${outlined} border-kraft/60 text-kraft disabled:opacity-60`}
            >
              {step === 'removing' ? copy.hunt.removing : copy.hunt.remove}
            </button>
          )}
        </div>
      )}

      {step === 'failed' && <p className="mt-1.5 text-xs text-kraft">{copy.hunt.removeFailed}</p>}
    </li>
  )
}
