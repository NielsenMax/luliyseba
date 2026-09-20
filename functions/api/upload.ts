import { json, readToken, type Env } from '../_lib/tokens'

const MAX_BYTES = 40 * 1024 * 1024

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/webm': 'weba',
  'audio/ogg': 'ogg',
}

const VARIANTS = ['web', 'original', 'message'] as const

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const guest = await readToken(request, env)
  if (!guest) return json({ error: 'not_allowed' }, 401)

  const itemId = request.headers.get('x-item-id')
  if (!itemId || !/^[0-9a-f-]{36}$/.test(itemId)) {
    return json({ error: 'invalid_item_id' }, 400)
  }

  const variant = request.headers.get('x-variant')
  if (!VARIANTS.includes(variant as (typeof VARIANTS)[number])) {
    return json({ error: 'invalid_variant' }, 400)
  }

  const contentType = request.headers.get('content-type') ?? ''
  const extension = EXTENSIONS[contentType]
  if (!extension) return json({ error: 'unsupported_type' }, 415)

  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_BYTES) return json({ error: 'too_large' }, 413)

  const body = await request.arrayBuffer()
  if (body.byteLength > MAX_BYTES) return json({ error: 'too_large' }, 413)

  const key = `${variant}/${itemId}.${extension}`
  await env.MEDIA.put(key, body, {
    httpMetadata: {
      contentType,
      // Short on purpose: the edge keeps serving a deleted object until its
      // TTL expires, and the host needs "empty the trash" to actually mean it.
      // Egress is free on R2, so re-fetching costs nothing but a round trip.
      cacheControl: 'public, max-age=300',
    },
    customMetadata: { guestId: guest.sub },
  })

  return json({ key, bytes: body.byteLength })
}
