import { createHmac, timingSafeEqual } from 'node:crypto'

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function verifyApiJwt(token: string, secret: string): { sub: string; roles: string[] } | null {
  try {
    if (!secret) return null

    const parts = token.split('.')
    if (
      parts.length !== 3
      || parts.some(part => !part || !/^[A-Za-z0-9_-]+$/.test(part))
    ) return null

    const header: unknown = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0]!)))
    if (!isRecord(header) || header.alg !== 'HS256') return null

    const expected = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest()
    const actual = decodeBase64Url(parts[2]!)
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null

    const payload: unknown = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1]!)))
    if (
      !isRecord(payload)
      || typeof payload.sub !== 'string'
      || !payload.sub
      || !Array.isArray(payload.roles)
      || !payload.roles.every(role => typeof role === 'string')
      || typeof payload.exp !== 'number'
      || !Number.isFinite(payload.exp)
      || payload.exp <= Math.floor(Date.now() / 1000)
    ) return null

    return { sub: payload.sub, roles: payload.roles }
  } catch {
    return null
  }
}
