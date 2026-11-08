import { useState, type FormEvent } from 'react'
import { event } from '../../event.config'
import { copy } from '../copy'
import { join, knownPassword, leave, type Session } from '../lib/session'
import { supabase } from '../lib/supabase'
import { Wordmark } from '../components/Wordmark'
import { Stamp } from '../components/Stamp'
import { PostmarkBackdrop } from '../components/PostmarkBackdrop'

interface Props {
  onJoined: (session: Session) => void
  hostOnly?: boolean
}

export function Join({ onJoined, hostOnly = false }: Props) {
  const [code, setCode] = useState(() => (hostOnly ? '' : knownPassword()))
  const [askForCode, setAskForCode] = useState(() => hostOnly || code === '')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
      if (reason === 'wrong_code') setAskForCode(true)
      setBusy(false)
    }
  }

  return (
    <main
      className="relative isolate mx-auto flex min-h-dvh max-w-md flex-col justify-center px-7 py-10"
      style={{ paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom))' }}
    >
      <PostmarkBackdrop />

      <div className="flex flex-col items-center text-center">
        <Stamp
          monogram={copy.join.monogram}
          year={event.date.slice(0, 4)}
          className="w-24 text-airmail"
        />

        <Wordmark className="mt-6 text-5xl text-cream" />
        <p className="stamped postal-label mt-3 text-[0.7rem] text-airmail">{event.dateLabel}</p>
      </div>

      <h1 className="mt-9 text-center text-[1.45rem] text-cream">
        {hostOnly ? copy.admin.heading : copy.join.heading}
      </h1>

      {!hostOnly && <p className="mt-3 text-center text-airmail">{copy.join.subheading}</p>}

      <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
        {askForCode && (
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={hostOnly ? copy.join.hostCodePlaceholder : copy.join.passwordPlaceholder}
            aria-label={hostOnly ? copy.admin.codePrompt : copy.join.passwordLabel}
            autoCapitalize="none"
            autoComplete="off"
            required
            className="stamped rounded-lg border border-airmail/30 bg-burgundy-deep px-5 py-4
                       text-center text-cream placeholder:text-airmail-dim focus:border-airmail"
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
          className="rounded-lg border border-airmail/30 bg-burgundy-deep px-5 py-4
                     text-center text-cream placeholder:text-airmail-dim focus:border-airmail"
        />

        {error && (
          <p role="alert" className="text-center text-sm text-kraft">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="postal-label mt-2 rounded-lg bg-cream py-4 text-sm text-burgundy
                     transition-opacity disabled:opacity-50"
        >
          {busy ? copy.join.checking : copy.join.submit}
        </button>
      </form>

      {!hostOnly && (
        <p className="mt-8 text-center text-sm text-airmail-dim">{copy.join.privacy}</p>
      )}
    </main>
  )
}
