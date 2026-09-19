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
    <main className="relative isolate mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <ToileBackdrop />
      <Wordmark className="text-5xl text-blush" />

      <p className="mt-2 text-sm tracking-wide text-toile-dim">{event.dateLabel}</p>

      <hr className="my-8 border-0 border-t border-toile/30" />

      <h1 className="text-[2rem] text-paper">
        {hostOnly ? copy.admin.heading : copy.join.heading}
      </h1>

      {!hostOnly && (
        <p className="mt-3 max-w-[52ch] text-paper/70">{copy.join.subheading}</p>
      )}

      <form onSubmit={submit} className="mt-10 flex flex-col gap-5">
        {!codeCameFromQr && (
          <label className="flex flex-col gap-2">
            <span className="text-sm text-toile">
              {hostOnly ? copy.admin.codePrompt : copy.join.codeLabel}
            </span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={hostOnly ? copy.join.hostCodePlaceholder : copy.join.codePlaceholder}
              autoCapitalize="none"
              autoComplete="off"
              required
              className="rounded-lg border border-toile/25 bg-cellar-soft px-4 py-3 text-paper
                         placeholder:text-paper/30 focus:border-toile"
            />
          </label>
        )}

        <label className="flex flex-col gap-2">
          <span className="text-sm text-toile">{copy.join.namePrompt}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={copy.join.namePlaceholder}
            maxLength={40}
            autoComplete="name"
            required
            className="rounded-lg border border-toile/25 bg-cellar-soft px-4 py-3 text-paper
                       placeholder:text-paper/30 focus:border-toile"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-blush">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-full bg-blush px-6 py-4 text-lg text-wine
                     transition-opacity disabled:opacity-50"
        >
          {busy ? copy.join.checking : copy.join.submit}
        </button>
      </form>

      {!hostOnly && (
        <p className="mt-10 text-sm text-toile-dim">{copy.join.privacy}</p>
      )}
    </main>
  )
}
