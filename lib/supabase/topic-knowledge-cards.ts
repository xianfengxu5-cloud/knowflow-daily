import 'server-only'

import { proposeTopicVisual } from '../deepseek/topic-visual'
import { wttSnapshotTopicId } from '../discovery/douyin-snapshot'
import { isCitedTopicVisual } from '../discovery/topic-visual'
import {
  readBriefingStageResult,
  runBriefingStage,
} from './briefing-stage-cache'
import { readTopicEvidence, type SavedKnowledgeCard } from './knowledge-cards'

const resultTtlMs = 30 * 24 * 60 * 60_000
const focus =
  'WTT 混双的积分直通和外卡有什么区别，王楚钦和孙颖莎为何持外卡参赛？'

function scopeFor(topicId: string, saved: SavedKnowledgeCard) {
  return `knowledge-card:v1:${topicId}:${saved.createdAt}:${saved.card.followUpCheckedAt ?? ''}`
}

function readKnowledgeVisual(value: unknown, saved: SavedKnowledgeCard) {
  const sourceIds = new Set(saved.card.sources.map(({ id }) => id))
  return isCitedTopicVisual(value, sourceIds) &&
    value.kind === 'flow' &&
    value.rows.length === 3 &&
    /^积分通道/.test(value.rows[0].label) &&
    /^外卡通道/.test(value.rows[1].label) &&
    /王楚钦.*孙颖莎|孙颖莎.*王楚钦/.test(value.rows[2].label)
    ? value
    : undefined
}

export async function prepareSavedKnowledgeCard(
  topicId: string,
  title: string,
  saved: SavedKnowledgeCard,
  key: string,
) {
  return runBriefingStage(scopeFor(topicId, saved), resultTtlMs, async () => {
    const evidence = await readTopicEvidence(
      topicId,
      true,
      AbortSignal.timeout(4_000),
    )
    const { visual } = await proposeTopicVisual(
      title,
      saved.card,
      evidence,
      key,
      focus,
    )
    const knowledgeCard = readKnowledgeVisual(visual, saved)
    if (!knowledgeCard) throw new Error('知识卡的参赛路径或引用未通过检查。')
    return { knowledgeCard }
  })
}

export async function readSavedKnowledgeCard(
  topicId: string,
  saved: SavedKnowledgeCard,
) {
  if (topicId !== wttSnapshotTopicId) return undefined
  const data = (await readBriefingStageResult(scopeFor(topicId, saved))) as
    | { knowledgeCard?: unknown }
    | undefined
  return readKnowledgeVisual(data?.knowledgeCard, saved)
}
