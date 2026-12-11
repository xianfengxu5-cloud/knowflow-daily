'use client'

import type { TopicDomain } from '../discovery/categories'

export type ReadTopicRecord = {
  topicId: string
  title: string
  domain: TopicDomain
  concept?: string
  readAt: string
}

export type QuizRecord = {
  topicId: string
  title: string
  correct: boolean
  answeredAt: string
}

export type KnowledgeProfile = {
  reads: ReadTopicRecord[]
  quizzes: QuizRecord[]
  labsUsed: string[]
}

const STORAGE_KEY = 'knowflow_knowledge_profile_v1'
const EVENT_NAME = 'knowflow:profile-updated'

const emptyProfile: KnowledgeProfile = {
  reads: [],
  quizzes: [],
  labsUsed: [],
}

export function loadKnowledgeProfile(): KnowledgeProfile {
  if (typeof window === 'undefined') return emptyProfile
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyProfile
    const parsed = JSON.parse(raw) as Partial<KnowledgeProfile>
    return {
      reads: Array.isArray(parsed.reads) ? parsed.reads : [],
      quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
      labsUsed: Array.isArray(parsed.labsUsed) ? parsed.labsUsed : [],
    }
  } catch {
    return emptyProfile
  }
}

function saveKnowledgeProfile(profile: KnowledgeProfile) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
    window.dispatchEvent(new CustomEvent(EVENT_NAME))
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

export function recordTopicRead(entry: Omit<ReadTopicRecord, 'readAt'>) {
  const profile = loadKnowledgeProfile()
  const filtered = profile.reads.filter(
    (item) => item.topicId !== entry.topicId,
  )
  const next: KnowledgeProfile = {
    ...profile,
    reads: [{ ...entry, readAt: new Date().toISOString() }, ...filtered].slice(
      0,
      100,
    ),
  }
  saveKnowledgeProfile(next)
}

export function recordQuizResult(
  topicId: string,
  title: string,
  correct: boolean,
) {
  const profile = loadKnowledgeProfile()
  const filtered = profile.quizzes.filter((item) => item.topicId !== topicId)
  const next: KnowledgeProfile = {
    ...profile,
    quizzes: [
      { topicId, title, correct, answeredAt: new Date().toISOString() },
      ...filtered,
    ].slice(0, 100),
  }
  saveKnowledgeProfile(next)
}

export function recordLabUsed(labId: string) {
  const profile = loadKnowledgeProfile()
  if (profile.labsUsed.includes(labId)) return
  saveKnowledgeProfile({
    ...profile,
    labsUsed: [...profile.labsUsed, labId],
  })
}

export function clearKnowledgeProfile() {
  saveKnowledgeProfile(emptyProfile)
}

export function subscribeKnowledgeProfile(listener: () => void) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(EVENT_NAME, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(EVENT_NAME, listener)
    window.removeEventListener('storage', listener)
  }
}
