export async function requestJsonCompletion(
  key: string,
  system: string,
  input: unknown,
  maxTokens: number,
  timeoutMs = 30_000,
) {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: 'deepseek-flash',
      thinking: { type: 'disabled' },
      temperature: 0.2,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: JSON.stringify(input) },
      ],
    }),
  }).catch(() => {
    throw new Error('AI 生成请求未完成，请保留当前资料并重试。')
  })

  if (response.status === 401) throw new Error('DeepSeek 密钥未通过验证。')
  if (response.status === 402)
    throw new Error('DeepSeek 账户余额不足，无法生成卡片。')
  if (!response.ok)
    throw new Error(`AI 生成服务返回错误（${response.status}），可以重试。`)

  try {
    const payload: {
      choices?: { finish_reason?: string; message?: { content?: string } }[]
    } = await response.json()
    const choice = payload.choices?.[0]
    const content = choice?.message?.content?.trim()
    return content && choice?.finish_reason !== 'length'
      ? JSON.parse(content)
      : null
  } catch {
    throw new Error('AI 返回的内容格式无效，请重试。')
  }
}
