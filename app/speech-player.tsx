'use client'

import { useEffect, useRef, useState } from 'react'

type VoiceKey = 'yujie' | 'shaonv' | 'qingse' | 'jingying'
type ToneKey = 'neutral' | 'lively' | 'calm'

const voiceOptions: { key: VoiceKey; label: string }[] = [
  { key: 'shaonv', label: '清亮女声' },
  { key: 'qingse', label: '青年男声' },
  { key: 'jingying', label: '沉稳男主播' },
  { key: 'yujie', label: '知性女主播' },
]

const toneOptions: { key: ToneKey; label: string }[] = [
  { key: 'neutral', label: '自然日常' },
  { key: 'lively', label: '轻松活力' },
  { key: 'calm', label: '沉稳播报' },
]

const rateOptions = [0.85, 1, 1.25, 1.5] as const
const PREF_KEY = 'knowflow_tts_pref_v2'

export function SpeechPlayer({
  text,
  label = '听语音版',
  compact = false,
}: {
  text: string
  label?: string
  compact?: boolean
}) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused'>(
    'idle',
  )
  const [voice, setVoice] = useState<VoiceKey>('shaonv')
  const [tone, setTone] = useState<ToneKey>('neutral')
  const [rate, setRate] = useState<number>(1)
  const [showSettings, setShowSettings] = useState(false)
  const [error, setError] = useState('')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const urlCache = useRef<Record<string, string>>({})

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREF_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as {
          voice?: VoiceKey
          tone?: ToneKey
          rate?: number
        }
        if (saved.voice && voiceOptions.some((o) => o.key === saved.voice)) {
          setVoice(saved.voice)
        }
        if (saved.tone && toneOptions.some((o) => o.key === saved.tone)) {
          setTone(saved.tone)
        }
        if (
          typeof saved.rate === 'number' &&
          (rateOptions as readonly number[]).includes(saved.rate)
        ) {
          setRate(saved.rate)
        }
      }
    } catch {
      // ignore
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
      }
    }
  }, [])

  function persistPref(
    nextVoice: VoiceKey,
    nextTone: ToneKey,
    nextRate: number,
  ) {
    try {
      window.localStorage.setItem(
        PREF_KEY,
        JSON.stringify({ voice: nextVoice, tone: nextTone, rate: nextRate }),
      )
    } catch {
      // ignore
    }
  }

  async function playAudio(
    targetVoice: VoiceKey,
    targetTone: ToneKey,
    targetRate: number,
  ) {
    setError('')
    const cacheKey = `${targetVoice}:${targetTone}`
    let audioUrl = urlCache.current[cacheKey]

    if (!audioUrl) {
      setState('loading')
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voice: targetVoice,
            tone: targetTone,
          }),
        })
        const data = (await res.json().catch(() => null)) as {
          url?: string
          error?: string
        } | null
        if (!res.ok || !data?.url) {
          throw new Error(data?.error || '语音合成失败，请稍后重试。')
        }
        audioUrl = data.url
        urlCache.current[cacheKey] = audioUrl
      } catch (err) {
        setState('idle')
        setError(err instanceof Error ? err.message : '语音加载失败。')
        return
      }
    }

    if (!audioRef.current) {
      audioRef.current = new Audio()
      audioRef.current.onended = () => setState('idle')
      audioRef.current.onerror = () => {
        setState('idle')
        setError('音频播放失败，请稍后重试。')
      }
    }
    const audio = audioRef.current
    if (audio.src !== audioUrl) {
      audio.src = audioUrl
    }
    audio.playbackRate = targetRate
    try {
      await audio.play()
      setState('playing')
    } catch {
      setState('idle')
      setError('浏览器拦截了自动播放，请再点一次播放。')
    }
  }

  function handleToggle() {
    if (state === 'loading') return
    if (state === 'idle') {
      void playAudio(voice, tone, rate)
      return
    }
    const audio = audioRef.current
    if (!audio) return
    if (state === 'playing') {
      audio.pause()
      setState('paused')
    } else {
      audio.playbackRate = rate
      void audio.play()
      setState('playing')
    }
  }

  function handleStop() {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setState('idle')
  }

  function chooseVoice(nextVoice: VoiceKey) {
    setVoice(nextVoice)
    persistPref(nextVoice, tone, rate)
    if (state === 'playing' || state === 'paused') {
      void playAudio(nextVoice, tone, rate)
    }
  }

  function chooseTone(nextTone: ToneKey) {
    setTone(nextTone)
    persistPref(voice, nextTone, rate)
    if (state === 'playing' || state === 'paused') {
      void playAudio(voice, nextTone, rate)
    }
  }

  function chooseRate(nextRate: number) {
    setRate(nextRate)
    persistPref(voice, tone, nextRate)
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate
    }
  }

  if (!text.trim()) return null

  const activeVoiceLabel =
    voiceOptions.find((o) => o.key === voice)?.label ?? '知性女主播'

  return (
    <div className="speech-wrap">
      <div className={compact ? 'speech-bar speech-bar-compact' : 'speech-bar'}>
        <button
          type="button"
          className="speech-btn"
          aria-pressed={state === 'playing'}
          disabled={state === 'loading'}
          onClick={handleToggle}
        >
          {state === 'loading'
            ? '🎙️ 合成主播语音中…'
            : state === 'idle'
              ? `🎧 ${label}`
              : state === 'playing'
                ? '⏸ 暂停播报'
                : '▶ 继续播报'}
        </button>
        <button
          type="button"
          className="speech-rate-btn"
          aria-expanded={showSettings}
          onClick={() => setShowSettings((prev) => !prev)}
        >
          🎚️ {activeVoiceLabel} · {rate}x
        </button>
        {(state === 'playing' || state === 'paused') && (
          <button
            type="button"
            className="speech-stop-btn"
            onClick={handleStop}
            aria-label="停止播放"
          >
            停止
          </button>
        )}
      </div>

      {showSettings && (
        <section
          className="speech-settings-panel"
          aria-label="语音音色、语调与语速设置"
        >
          <div className="speech-setting-row">
            <span className="speech-setting-label">音色</span>
            <div className="speech-setting-pills">
              {voiceOptions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="speech-pill"
                  aria-pressed={voice === item.key}
                  onClick={() => chooseVoice(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="speech-setting-row">
            <span className="speech-setting-label">语调</span>
            <div className="speech-setting-pills">
              {toneOptions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="speech-pill"
                  aria-pressed={tone === item.key}
                  onClick={() => chooseTone(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="speech-setting-row">
            <span className="speech-setting-label">语速</span>
            <div className="speech-setting-pills">
              {rateOptions.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="speech-pill"
                  aria-pressed={rate === item}
                  onClick={() => chooseRate(item)}
                >
                  {item}x
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {error && <p className="speech-error">{error}</p>}
    </div>
  )
}
