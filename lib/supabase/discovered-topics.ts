import 'server-only'

import { createHash } from 'node:crypto'
import type { Candidate } from '../discovery/types'
import { createAdminClient } from './admin'
import { createClient } from './server'

type DiscoveredTopic = { id: string; candidate: Candidate }

export async function selectCandidate(candidate: Candidate) {
  const id = `news-${createHash('sha256').update(candidate.sources[0].url).digest('hex').slice(0, 20)}`
  const { error } = await createAdminClient()
    .from('hot_topics')
    .upsert(
      {
        id,
        title: candidate.title,
        video_url: candidate.video?.url ?? null,
        curated_at: new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Shanghai',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date()),
        candidate,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    )
  if (error) throw new Error('暂时没能保存这个选题，请重试。')
  return id
}

export async function listDiscoveredTopics(): Promise<DiscoveredTopic[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hot_topics')
    .select('id, candidate')
    .not('candidate', 'is', null)
    .order('curated_at', { ascending: false })
    .order('id')
    .limit(12)
  if (error) throw new Error('暂时无法读取已选热点。')
  return data
}

export async function readDiscoveredTopic(
  id: string,
): Promise<DiscoveredTopic | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hot_topics')
    .select('id, candidate')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error('暂时无法读取这条热点。')
  return data?.candidate ? data : null
}
