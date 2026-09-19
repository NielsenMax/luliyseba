import { json, readToken, type Env } from '../_lib/tokens'

const MAX_KEYS_PER_CALL = 200

interface PurgeRequest {
  keys?: unknown
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const guest = await readToken(request, env)
  if (!guest?.host) return json({ error: 'not_allowed' }, 403)

  const body = (await request.json().catch(() => ({}))) as PurgeRequest
  const keys = Array.isArray(body.keys)
    ? body.keys.filter((k): k is string => typeof k === 'string')
    : []

  if (keys.length === 0) return json({ error: 'no_keys' }, 400)
  if (keys.length > MAX_KEYS_PER_CALL) return json({ error: 'too_many_keys' }, 400)

  await env.MEDIA.delete(keys)

  return json({ deleted: keys.length })
}
