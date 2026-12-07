import type { ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'

const openRouter = 'https://openrouter.ai/api/v1'

function json(response: ServerResponse, status: number, payload: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload))
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 32_768) return undefined
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return undefined
  }
}

export function registerLocalApi(server: Pick<ViteDevServer, 'middlewares'>, configuredKey?: string) {
  const apiKey = configuredKey?.trim()
  let modelIds = new Set<string>()

  server.middlewares.use('/api', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const route = request.url?.split('?')[0]

    if (!['/health', '/openrouter/connect', '/openrouter/stream'].includes(route ?? '')) {
      json(response, 404, { error: 'Unknown API route' })
      return
    }

    const method = route === '/health' ? 'GET' : 'POST'
    if (request.method !== method) {
      response.setHeader('Allow', method)
      json(response, 405, { error: `Use ${method}` })
      return
    }
    if (route === '/health') {
      json(response, 200, { status: 'ok' })
      return
    }
    if (request.headers['sec-fetch-site'] === 'cross-site' ||
        (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`)) {
      json(response, 403, { error: 'Use the local arena to access this route.' })
      return
    }
    if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
      json(response, 415, { error: 'Expected JSON.' })
      return
    }

    const controller = new AbortController()
    response.on('close', () => controller.abort())
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90_000)])
    try {
      const body = await readJson(request)
      if (!body || typeof body !== 'object') {
        json(response, 400, { error: 'Invalid request body.' })
        return
      }
      if (!apiKey || !/^[!-~]{1,512}$/.test(apiKey)) {
        json(response, 503, { error: 'Set OPENROUTER_API_KEY in .env and restart the app.' })
        return
      }
      if (route === '/openrouter/connect') {
        const headers = { Authorization: `Bearer ${apiKey}` }
        const auth = await fetch(`${openRouter}/key`, { headers, signal, redirect: 'error' })
        await auth.body?.cancel()
        if (auth.status === 401 || auth.status === 403) {
          json(response, 401, { error: 'OpenRouter rejected this API key.' })
          return
        }
        if (!auth.ok) throw new Error('Key check failed')

        const catalog = await fetch(`${openRouter}/models`, { headers, signal, redirect: 'error' })
        if (!catalog.ok) throw new Error('Catalog request failed')
        const { data } = await catalog.json() as { data: Array<{
          id: string
          name: string
          pricing?: { prompt?: string; completion?: string }
          architecture?: { output_modalities?: string[] }
        }> }
        const models = data
          .filter(model => model.id !== 'openrouter/free' && model.id !== 'openrouter/auto' &&
            (model.architecture?.output_modalities?.includes('text') ?? true))
          .map(({ id, name, pricing }) => ({
            id, name, free: Number(pricing?.prompt) === 0 && Number(pricing?.completion) === 0,
          }))
        modelIds = new Set(models.map(model => model.id))
        json(response, 200, { models })
        return
      }

      if (!('model' in body) || typeof body.model !== 'string' || !modelIds.has(body.model) ||
          !('prompt' in body) || typeof body.prompt !== 'string' || !body.prompt.trim()) {
        json(response, 400, { error: 'Select a catalog model and provide a prompt.' })
        return
      }
      const upstream = await fetch(`${openRouter}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: body.model,
          messages: [{ role: 'user', content: body.prompt }],
          stream: true,
        }),
        signal,
        redirect: 'error',
      })
      if (!upstream.ok || !upstream.body || !upstream.headers.get('content-type')?.includes('text/event-stream')) {
        await upstream.body?.cancel()
        if (upstream.status === 429) {
          const retryAfter = upstream.headers.get('retry-after')
          const seconds = retryAfter && /^\d+$/.test(retryAfter)
            ? Number(retryAfter)
            : retryAfter ? Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000) : NaN
          const guidance = Number.isFinite(seconds) && seconds > 0
            ? `Wait about ${seconds} seconds, then select Resume series.`
            : 'Wait before selecting Resume series. If your daily quota is exhausted, resume after it resets.'
          json(response, 429, { error: `OpenRouter rate-limited this request (HTTP 429). ${guidance}` })
          return
        }
        const status = [401, 402, 403].includes(upstream.status) ? upstream.status : 502
        json(response, status, { error: `OpenRouter could not stream a reply (HTTP ${upstream.status}).` })
        return
      }
      response.writeHead(200, { 'Content-Type': 'text/event-stream' })
      await pipeline(Readable.fromWeb(upstream.body as unknown as NodeReadableStream<Uint8Array>), response, { signal })
    } catch {
      if (response.destroyed) return
      if (response.headersSent) {
        response.destroy()
      } else {
        json(response, 502, { error: 'Could not reach OpenRouter. Try again.' })
      }
    }
  })
}
