import { useRef, useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { signGuestbook, takeOwnMessageDown } from '../../lib/messages'
import { enqueueNote } from '../../lib/upload-queue'
import type { Message } from '../../lib/database.types'
import { Sheet } from '../Sheet'
import { IconMic, IconTrash, IconVideo, IconWrite } from '../icons'
import { Empty } from './Feed'

const VOICE_FORMATS = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']

interface Props {
  messages: Message[]
  names: Map<string, string>
  guestId: string
}

export function Book({ messages, names, guestId }: Props) {
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const videoInput = useRef<HTMLInputElement>(null)
  const { recording, elapsed, error, start, stop } = useVoiceNote()

  async function sign() {
    setSending(true)
    await signGuestbook(guestId, text)
    setText('')
    setSending(false)
    setWriting(false)
  }

  return (
    <>
      <header
        className="sticky top-0 z-10 bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <h1 className="text-xl">{copy.book.title}</h1>
      </header>

      <p className="px-4 pb-4 text-sm text-airmail-dim">{copy.book.intro}</p>

      <div className="grid grid-cols-3 gap-2 px-4">
        <Action icon={<IconWrite />} label={copy.book.write} onClick={() => setWriting(true)} />

        <button
          onPointerDown={() => void start()}
          onPointerUp={stop}
          onPointerCancel={stop}
          onPointerLeave={stop}
          aria-label={copy.book.recordHold}
          className={`flex flex-col items-center gap-1.5 rounded-2xl border py-4 ${
            recording ? 'recording border-cream bg-cream text-burgundy' : 'border-airmail/30 text-cream'
          }`}
        >
          <IconMic />
          <span className="postal-label text-[0.6rem]">
            {recording ? copy.book.duration(elapsed) : copy.book.record}
          </span>
        </button>

        <Action
          icon={<IconVideo />}
          label={copy.book.video}
          onClick={() => videoInput.current?.click()}
        />
      </div>

      <p className="px-4 pt-2 text-center text-xs text-airmail-dim">
        {error ? copy.book.noMic : recording ? copy.book.recording : copy.book.recordHold}
      </p>

      {messages.length === 0 ? (
        <Empty>{copy.book.empty}</Empty>
      ) : (
        <ul className="flex flex-col gap-6 px-4 py-8">
          {messages.map((message) => (
            <li key={message.id} className="border-b border-airmail/10 pb-6">
              <div className="flex items-start justify-between gap-3">
                <p className="wordmark text-2xl text-cream">
                  {names.get(message.guest_id) ?? ''}
                </p>
                {message.guest_id === guestId && (
                  <button
                    onClick={() => void takeOwnMessageDown(message.id)}
                    aria-label={copy.book.remove}
                    className="shrink-0 p-1 text-kraft"
                  >
                    <IconTrash className="size-5" />
                  </button>
                )}
              </div>

              {message.kind === 'text' && (
                <p className="mt-2 whitespace-pre-wrap text-cream/90">{message.body}</p>
              )}

              {message.kind === 'audio' && message.media_key && (
                <div className="mt-3 flex items-center gap-3">
                  <audio controls preload="none" src={mediaUrl(message.media_key)} className="w-full" />
                  {message.duration_ms && (
                    <span className="stamped shrink-0 text-xs text-airmail-dim">
                      {copy.book.duration(message.duration_ms)}
                    </span>
                  )}
                </div>
              )}

              {message.kind === 'video' && message.media_key && (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={mediaUrl(message.media_key)}
                  className="mt-3 w-full rounded-xl"
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <input
        ref={videoInput}
        type="file"
        accept="video/*"
        capture="user"
        hidden
        onChange={(picked) => {
          const file = picked.target.files?.[0]
          if (file) void enqueueNote(file, file.type, null, 'video')
        }}
      />

      {writing && (
        <Sheet title={copy.book.title} onClose={() => setWriting(false)}>
          <textarea
            value={text}
            onChange={(typed) => setText(typed.target.value)}
            placeholder={copy.book.writePlaceholder}
            maxLength={600}
            rows={5}
            autoFocus
            className="w-full resize-none rounded-lg border border-airmail/30 bg-burgundy px-4 py-3
                       text-cream placeholder:text-airmail-dim focus:border-airmail"
          />
          <button
            onClick={() => void sign()}
            disabled={sending || text.trim().length === 0}
            className="postal-label mt-3 w-full rounded-lg bg-cream py-4 text-sm text-burgundy disabled:opacity-40"
          >
            {sending ? copy.book.sending : copy.book.send}
          </button>
        </Sheet>
      )}
    </>
  )
}

function Action({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 rounded-2xl border border-airmail/30 py-4 text-cream"
    >
      {icon}
      <span className="postal-label text-[0.6rem]">{label}</span>
    </button>
  )
}

/**
 * Hold to talk, let go to send — the gesture every guest already knows from
 * their messaging app. Chrome writes no duration into a webm it recorded live,
 * so the elapsed time is measured here rather than read back off the file.
 */
function useVoiceNote() {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const ticker = useRef(0)

  async function start() {
    if (recorder.current) return
    const format = VOICE_FORMATS.find((type) => MediaRecorder.isTypeSupported(type))
    if (!format) return setError(true)

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      return setError(true)
    }

    const chunks: Blob[] = []
    const startedAt = Date.now()
    const machine = new MediaRecorder(stream, { mimeType: format })

    machine.ondataavailable = (piece) => chunks.push(piece.data)
    machine.onstop = () => {
      window.clearInterval(ticker.current)
      for (const track of stream.getTracks()) track.stop()
      recorder.current = null
      setRecording(false)
      setElapsed(0)

      const length = Date.now() - startedAt
      if (length > 700) {
        void enqueueNote(new Blob(chunks, { type: format }), format.split(';')[0]!, length, 'audio')
      }
    }

    recorder.current = machine
    setError(false)
    setRecording(true)
    machine.start()

    ticker.current = window.setInterval(() => {
      const length = Date.now() - startedAt
      setElapsed(length)
      if (length >= event.upload.maxVoiceNoteMs) stop()
    }, 200)
  }

  function stop() {
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }

  return { recording, elapsed, error, start, stop }
}
