import 'server-only'

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'
import type { ResearchGroup } from './research'

export function sealResearch(
  groups: ResearchGroup[],
  key: string,
  scope: string,
) {
  const iv = randomBytes(12)
  const secret = createHash('sha256')
    .update(`knowflow:research:${key}`)
    .digest()
  const cipher = createCipheriv('aes-256-gcm', secret, iv).setAAD(
    Buffer.from(scope),
  )
  const content = cipher.update(
    Buffer.from(JSON.stringify({ groups, issued: Date.now() }), 'utf8'),
  )
  return Buffer.concat([
    iv,
    content,
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString('base64url')
}

export function openResearch(value: unknown, key: string, scope: string) {
  if (typeof value !== 'string' || value.length > 350_000) return null
  try {
    const bytes = Buffer.from(value, 'base64url')
    const secret = createHash('sha256')
      .update(`knowflow:research:${key}`)
      .digest()
    const decipher = createDecipheriv(
      'aes-256-gcm',
      secret,
      bytes.subarray(0, 12),
    )
      .setAAD(Buffer.from(scope))
      .setAuthTag(bytes.subarray(-16))
    const content = Buffer.concat([
      decipher.update(bytes.subarray(12, -16)),
      decipher.final(),
    ])
    const { groups, issued }: { groups: ResearchGroup[]; issued: number } =
      JSON.parse(content.toString('utf8'))
    return Date.now() - issued < 15 * 60_000 ? groups : null
  } catch {
    return null
  }
}
