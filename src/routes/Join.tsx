import { useState, type FormEvent } from 'react'
import { event } from '../../event.config'
import { copy } from '../copy'
import { join, leave, type Session } from '../lib/session'
import { supabase } from '../lib/supabase'
import { Wordmark } from '../components/Wordmark'
import { ToileBackdrop } from '../components/ToileBackdrop'

function codeFromUrl(): string {
  return new URLSearchParams(location.hash.replace(/^#/, '')).get('c') ?? ''
}

interface Props {
  onJoined: (session: Session) => void
  hostOnly?: boolean
}

export function Join({ onJoined, hostOnly = false }: Props) {
  const [code, setCode] = useState(codeFromUrl)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const codeCameFromQr = !hostOnly && codeFromUrl() !== ''

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault()
    setBusy(true)
    setError(null)

    try {
      const session = await join(code, name)

      if (hostOnly && !session.host) {
        leave()
        setError(copy.admin.notHost)
        setBusy(false)
        return
      }

      await supabase
        .from('guests')
        .upsert({ id: session.guestId, display_name: session.name })
      onJoined(session)
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : 'wrong_code'
      setError(reason === 'offline' ? copy.join.offline : copy.join.wrongCode)
      setBusy(false)
    }
  }

  return (
    <main
      className="relative isolate mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10"
      style={{ paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom))' }}
    >
      <ToileBackdrop />

      <Wordmark className="text-5xl text-blush" />
      <p className="mt-3 text-sm text-toile-dim">{event.dateLabel}</p>

      <h1 className="mt-10 text-[1.9rem] text-paper">
        {hostOnly ? copy.admin.heading : copy.join.heading}
      </h1>

      {!hostOnly && <p className="mt-3 text-paper/70">{copy.join.subheading}</p>}

      <form onSubmit={submit} className="mt-8 flex flex-col gap-4">
        {!codeCameFromQr && (
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={hostOnly ? copy.join.hostCodePlaceholder : copy.join.codePlaceholder}
            aria-label={hostOnly ? copy.admin.codePrompt : copy.join.codeLabel}
            autoCapitalize="none"
            autoComplete="off"
            required
            className="rounded-2xl border border-toile/25 bg-cellar-soft px-5 py-4 text-lg
                       text-paper placeholder:text-paper/35 focus:border-toile"
          />
        )}

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={copy.join.namePrompt}
          aria-label={copy.join.namePrompt}
          maxLength={40}
          autoComplete="name"
          required
          className="rounded-2xl border border-toile/25 bg-cellar-soft px-5 py-4 text-lg
                     text-paper placeholder:text-paper/35 focus:border-toile"
        />

        {error && (
          <p role="alert" className="text-sm text-blush">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-full bg-blush py-5 text-lg font-medium text-wine
                     transition-opacity disabled:opacity-50"
        >
          {busy ? copy.join.checking : copy.join.submit}
        </button>
      </form>

      {!hostOnly && (
        <p className="mt-8 text-sm text-toile-dim">{copy.join.privacy}</p>
      )}
    </main>
  )
}
