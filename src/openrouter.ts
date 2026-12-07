export type CatalogModel = { id: string; name: string; free: boolean }

async function request(path: string, body: object) {
  const response = await fetch(`/api/openrouter/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = await response.json()
    throw new Error(detail.error)
  }
  return response
}

export async function connectOpenRouter(key: string): Promise<CatalogModel[]> {
  const response = await request('connect', { key })
  const { models } = await response.json()
  return models
}

export async function streamReply(model: string, prompt: string, onText: (text: string) => void) {
  const response = await request('stream', { model, prompt })
  const reader = response.body?.getReader()
  if (!reader) throw new Error('OpenRouter returned an empty stream.')

  const decoder = new TextDecoder()
  let pending = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) throw new Error('The OpenRouter stream ended before completion.')
      pending += decoder.decode(value, { stream: true })
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') return
        const event = JSON.parse(data)
        if (event.error || event.choices?.some((choice: { finish_reason?: string }) =>
          choice.finish_reason === 'error' || choice.finish_reason === 'length')) {
          throw new Error('OpenRouter interrupted the reply.')
        }
        const content = event.choices?.[0]?.delta?.content
        if (typeof content === 'string' && content) onText(content)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
