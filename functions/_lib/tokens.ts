import { SignJWT, jwtVerify, importJWK, type JWK, type CryptoKey } from 'jose'

export interface Env {
  MEDIA: R2Bucket
  GUEST_CODE: string
  HOST_CODE: string
  SIGNING_KEY_JWK: string
  SUPABASE_URL: string
}

export interface GuestClaims {
  sub: string
  name: string
  host: boolean
}

const TOKEN_LIFETIME = '180d'

let cachedKeys: { privateKey: CryptoKey; publicKey: CryptoKey; kid: string } | null = null

/** WebCrypto keys carry their allowed operations, so verifying needs the public
 *  half derived from the same JWK: an ECDSA private key cannot verify. */
async function keys(env: Env) {
  if (!cachedKeys) {
    const jwk = JSON.parse(env.SIGNING_KEY_JWK) as JWK
    if (!jwk.kid) throw new Error('SIGNING_KEY_JWK is missing its kid')

    const { d: _private, key_ops: _ops, ext: _ext, ...publicJwk } = jwk
    cachedKeys = {
      privateKey: (await importJWK({ ...jwk, key_ops: ['sign'] }, 'ES256')) as CryptoKey,
      publicKey: (await importJWK({ ...publicJwk, key_ops: ['verify'] }, 'ES256')) as CryptoKey,
      kid: jwk.kid,
    }
  }
  return cachedKeys
}

export async function mintToken(env: Env, claims: GuestClaims): Promise<string> {
  const { privateKey, kid } = await keys(env)
  return new SignJWT({ role: 'authenticated', name: claims.name, host: claims.host })
    .setProtectedHeader({ alg: 'ES256', kid, typ: 'JWT' })
    .setSubject(claims.sub)
    .setAudience('authenticated')
    .setIssuer(`${env.SUPABASE_URL}/auth/v1`)
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .sign(privateKey)
}

export async function readToken(request: Request, env: Env): Promise<GuestClaims | null> {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null

  const { publicKey } = await keys(env)
  try {
    const { payload } = await jwtVerify(header.slice(7), publicKey, {
      audience: 'authenticated',
      issuer: `${env.SUPABASE_URL}/auth/v1`,
    })
    return {
      sub: payload.sub as string,
      name: payload.name as string,
      host: payload.host === true,
    }
  } catch {
    return null
  }
}

/** Timing-safe so the codes can't be recovered one character at a time. */
export function codeMatches(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0)
  }
  return diff === 0
}

/** The guest password is said out loud at the party, so it is compared the way
 *  people type what they heard: "La Santina", "lasantina" and "la santína" are
 *  one answer. The host code stays exact. */
export function spokenForm(code: string): string {
  return code.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, '').toLowerCase()
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
