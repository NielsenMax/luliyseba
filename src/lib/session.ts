const STORAGE_KEY = 'luliyseba.session'
const PASSWORD_KEY = 'luliyseba.password'

export interface Session {
  token: string
  guestId: string
  name: string
  host: boolean
}

let current: Session | null = readStored()

function readStored(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function getSession(): Session | null {
  return current
}

export function getToken(): string | null {
  return current?.token ?? null
}

/**
 * The party password arrives inside the QR link and is kept once it has let a
 * guest in, so that coming back from the home-screen icon or after leaving on
 * a shared phone asks for a name and nothing else.
 */
export function knownPassword(): string {
  const fromLink = new URLSearchParams(location.hash.replace(/^#/, '')).get('c')
  return fromLink ?? localStorage.getItem(PASSWORD_KEY) ?? ''
}

export type JoinFailure = 'wrong_code' | 'invalid_name' | 'offline'

export async function join(code: string, name: string): Promise<Session> {
  let response: Response
  try {
    response = await fetch('/api/join', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, name }),
    })
  } catch {
    throw new Error('offline' satisfies JoinFailure)
  }

  if (!response.ok) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: string }
    throw new Error(error ?? 'wrong_code')
  }

  const session = (await response.json()) as Session
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  if (!session.host) localStorage.setItem(PASSWORD_KEY, code)
  current = session
  return session
}

export function leave(): void {
  localStorage.removeItem(STORAGE_KEY)
  current = null
}
