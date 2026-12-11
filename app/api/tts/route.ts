import { createHash } from 'node:crypto'
import { createAdminClient } from '../../../lib/supabase/admin'

const BUCKET_NAME = 'audio-briefings'

const voiceMap = {
  yujie: 'female-yujie',
  shaonv: 'female-shaonv',
  qingse: 'male-qn-qingse',
  jingying: 'male-qn-jingying',
  // Backward-compatible aliases
  female: 'female-yujie',
  male: 'male-qn-qingse',
} as const

type VoiceChoice = keyof typeof voiceMap

const toneMap = {
  neutral: { pitch: 0, emotion: undefined as string | undefined },
  lively: { pitch: 1, emotion: 'happy' as string | undefined },
  calm: { pitch: -1, emotion: 'calm' as string | undefined },
} as const

type ToneChoice = keyof typeof toneMap

function cleanSpokenText(raw: string) {
  return raw
    .replace(/\[\d+\]/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[【】「」『』]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400)
}

async function ensureAudioBucket() {
  const admin = createAdminClient()
  const { data: buckets } = await admin.storage.listBuckets()
  if (buckets?.some((b) => b.name === BUCKET_NAME)) return
  await admin.storage.createBucket(BUCKET_NAME, {
    public: true,
    allowedMimeTypes: ['audio/mpeg'],
    fileSizeLimit: 8 * 1024 * 1024,
  })
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    text?: unknown
    voice?: unknown
    tone?: unknown
  } | null

  const rawText = typeof body?.text === 'string' ? body.text : ''
  const text = cleanSpokenText(rawText)
  if (!text) {
    return Response.json({ error: '没有可朗读的文本内容。' }, { status: 400 })
  }

  const rawVoice = typeof body?.voice === 'string' ? body.voice : 'yujie'
  const voice: VoiceChoice =
    rawVoice in voiceMap ? (rawVoice as VoiceChoice) : 'yujie'
  const rawTone = typeof body?.tone === 'string' ? body.tone : 'neutral'
  const tone: ToneChoice =
    rawTone in toneMap ? (rawTone as ToneChoice) : 'neutral'

  const voiceId = voiceMap[voice]
  const toneConfig = toneMap[tone]
  const folder = `v2/${voice}-${tone}`
  const hash = createHash('sha256')
    .update(`minimax:v2:${voiceId}:${tone}:${text}`)
    .digest('hex')
    .slice(0, 28)
  const filePath = `${folder}/${hash}.mp3`

  try {
    const admin = createAdminClient()
    await ensureAudioBucket()

    // Check if MP3 already exists in Supabase Storage cache
    const { data: existingFiles } = await admin.storage
      .from(BUCKET_NAME)
      .list(folder, { search: `${hash}.mp3`, limit: 1 })

    if (existingFiles?.some((f) => f.name === `${hash}.mp3`)) {
      const { data: pub } = admin.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath)
      return Response.json({ url: pub.publicUrl, cached: true })
    }

    const apiKey = process.env.MINIMAX_API_KEY?.trim()
    if (!apiKey) {
      return Response.json(
        {
          error:
            '尚未配置 MiniMax 语音密钥（MINIMAX_API_KEY），配置后即可收听真人级主播语音。',
        },
        { status: 503 },
      )
    }

    const endpoint =
      process.env.MINIMAX_API_URL?.trim() ||
      'https://api.minimaxi.com/v1/t2a_v2'

    const ttsRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'speech-02-turbo',
        text,
        stream: false,
        voice_setting: {
          voice_id: voiceId,
          speed: 1.0,
          vol: 1.0,
          pitch: toneConfig.pitch,
          ...(toneConfig.emotion ? { emotion: toneConfig.emotion } : {}),
        },
        audio_setting: {
          sample_rate: 32000,
          bitrate: 128000,
          format: 'mp3',
          channel: 1,
        },
        output_format: 'hex',
      }),
      signal: AbortSignal.timeout(25_000),
    })

    const payload = (await ttsRes.json().catch(() => null)) as {
      data?: { audio?: string }
      base_resp?: { status_code?: number; status_msg?: string }
    } | null

    const hexAudio = payload?.data?.audio
    if (!ttsRes.ok || !hexAudio) {
      const msg =
        payload?.base_resp?.status_msg ||
        `MiniMax 语音返回 HTTP ${ttsRes.status}`
      return Response.json({ error: `语音合成失败：${msg}` }, { status: 502 })
    }

    const mp3Buffer = Buffer.from(hexAudio, 'hex')
    const { error: uploadError } = await admin.storage
      .from(BUCKET_NAME)
      .upload(filePath, mp3Buffer, {
        contentType: 'audio/mpeg',
        upsert: true,
        cacheControl: '31536000',
      })

    if (uploadError) {
      // Fallback: return inline data URL if storage upload failed
      return Response.json({
        url: `data:audio/mpeg;base64,${mp3Buffer.toString('base64')}`,
        cached: false,
      })
    }

    const { data: pub } = admin.storage.from(BUCKET_NAME).getPublicUrl(filePath)
    return Response.json({ url: pub.publicUrl, cached: false })
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : '语音服务暂时不可用，请稍后重试。',
      },
      { status: 502 },
    )
  }
}
