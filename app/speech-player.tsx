'use client'

import { useEffect, useState } from 'react'

const rates = [1, 1.25, 1.5] as const

export function SpeechPlayer({
  text,
  label = '听语音版',
  compact = false,
}: {
  text: string
  label?: string
  compact?: boolean
}) {
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [rateIndex, setRateIndex] = useState(0)
  const [supported, setSupported] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false)
      return
    }
    return () => {
      window.speechSynthesis.cancel()
    }
  }, [])

  function startSpeech(rate: number) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const synth = window.speechSynthesis
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'zh-CN'
    utterance.rate = rate
    const zhVoice = synth
      .getVoices()
      .find((voice) => voice.lang.toLowerCase().startsWith('zh'))
    if (zhVoice) utterance.voice = zhVoice
    utterance.onend = () => setState('idle')
    utterance.onerror = () => setState('idle')
    setState('playing')
    synth.speak(utterance)
  }

  function handleToggle() {
    if (!supported) return
    const synth = window.speechSynthesis
    if (state === 'idle') {
      startSpeech(rates[rateIndex])
      return
    }
    if (state === 'playing') {
      synth.pause()
      setState('paused')
      return
    }
    synth.resume()
    setState('playing')
  }

  function handleStop() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    setState('idle')
  }

  function cycleRate() {
    const next = (rateIndex + 1) % rates.length
    setRateIndex(next)
    if (state === 'playing') {
      startSpeech(rates[next])
    }
  }

  if (!supported || !text.trim()) return null

  return (
    <div className={compact ? 'speech-bar speech-bar-compact' : 'speech-bar'}>
      <button
        type="button"
        className="speech-btn"
        aria-pressed={state === 'playing'}
        onClick={handleToggle}
      >
        {state === 'idle'
          ? `🎧 ${label}`
          : state === 'playing'
            ? '⏸ 暂停朗读'
            : '▶ 继续朗读'}
      </button>
      {state !== 'idle' && (
        <>
          <button
            type="button"
            className="speech-rate-btn"
            onClick={cycleRate}
            aria-label="切换朗读倍速"
          >
            {rates[rateIndex]}x
          </button>
          <button
            type="button"
            className="speech-stop-btn"
            onClick={handleStop}
            aria-label="停止朗读"
          >
            停止
          </button>
        </>
      )}
    </div>
  )
}
