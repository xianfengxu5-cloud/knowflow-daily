import 'server-only'

import { createHmac, randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import { createAdminClient } from './admin'

type Stage<T> = { state: 'ready'; value: T } | { state: 'pending' | 'limited' }

export async function readBriefingStageResult(scope: string): Promise<unknown> {
  const { data, error } = await createAdminClient()
    .from('briefing_stage_cache')
    .select('result')
    .eq('scope', scope)
    .gt('expires_at', new Date().toISOString())
    .abortSignal(AbortSignal.timeout(1_000))
    .maybeSingle()
  return error ? undefined : data?.result
}

export function briefingIpKey(request: Request, key: string) {
  const ip =
    request.headers.get('cf-connecting-ip')?.trim() ??
    request.headers.get('x-nf-client-connection-ip')?.trim() ??
    ''
  // Use platform-supplied connection IP headers only. Do not use forwarded-for.
  return createHmac('sha256', key)
    .update(`briefing-ip:${isIP(ip) ? ip : 'unknown'}`)
    .digest('hex')
}

export async function runBriefingStage<T>(
  scope: string,
  ttlMs: number,
  run: () => Promise<T>,
  ipKey: string | null = null,
): Promise<Stage<T>> {
  const admin = createAdminClient()
  const owner = randomUUID()
  const { data, error } = await admin.rpc('claim_briefing_stage', {
    p_scope: scope,
    p_owner: owner,
    p_ip_key: ipKey,
  })
  if (error) throw new Error('暂时无法读取解读进度，请稍后重试。')
  if (data?.state === 'cached') return { state: 'ready', value: data.result }
  if (data?.state === 'pending' || data?.state === 'limited') {
    return { state: data.state }
  }
  if (data?.state !== 'claimed') throw new Error('解读进度状态异常。')

  try {
    const value = await run()
    const { data: saved, error: saveError } = await admin
      .from('briefing_stage_cache')
      .update({
        result: value,
        expires_at: new Date(Date.now() + ttlMs).toISOString(),
      })
      .eq('scope', scope)
      .eq('owner', owner)
      .select('scope')
      .maybeSingle()
    if (saveError || !saved) throw new Error('进度暂未保存，请稍后重试。')
    return { state: 'ready', value }
  } catch (error) {
    await admin
      .from('briefing_stage_cache')
      .delete()
      .eq('scope', scope)
      .eq('owner', owner)
      .is('result', null)
    throw error
  }
}
