import { useEffect, type ReactNode } from 'react'
import { copy } from '../copy'
import { IconClose } from './icons'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Anything that asks a guest for words comes up from the bottom edge, which is
 *  the only part of a phone their thumb reaches without shifting grip. */
export function Sheet({ title, onClose, children }: Props) {
  useEffect(() => {
    function onKey(pressed: KeyboardEvent) {
      if (pressed.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-40 flex flex-col">
      <button
        aria-label={copy.photo.cancel}
        onClick={onClose}
        className="flex-1 bg-burgundy-deep/70 backdrop-blur-sm"
      />

      <div
        className="sheet rounded-t-3xl border-t border-airmail/20 bg-burgundy-deep px-5 pt-4"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between pb-4">
          <h2 className="postal-label text-[0.7rem] text-airmail">{title}</h2>
          <button onClick={onClose} aria-label={copy.gallery.close} className="p-1 text-airmail">
            <IconClose className="size-6" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
