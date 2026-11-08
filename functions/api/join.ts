import { codeMatches, json, mintToken, spokenForm, type Env } from '../_lib/tokens'

interface JoinRequest {
  code?: unknown
  name?: unknown
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Without these the comparison would run against the string "undefined",
  // which anyone could type. Refuse to hand out tokens instead.
  if (!env.GUEST_CODE || !env.HOST_CODE) {
    return json({ error: 'codes_not_configured' }, 500)
  }

  const body = (await request.json().catch(() => ({}))) as JoinRequest

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (name.length < 1 || name.length > 40) {
    return json({ error: 'invalid_name' }, 400)
  }

  const code = typeof body.code === 'string' ? body.code.trim() : ''
  const host = codeMatches(code, env.HOST_CODE)
  if (!host && !codeMatches(spokenForm(code), spokenForm(env.GUEST_CODE))) {
    return json({ error: 'wrong_code' }, 403)
  }

  // The guest never picks their own id: guest ids are readable by everyone,
  // so a chosen id would let anyone post as somebody else.
  const guestId = crypto.randomUUID()

  return json({
    guestId,
    name,
    host,
    token: await mintToken(env, { sub: guestId, name, host }),
  })
}
