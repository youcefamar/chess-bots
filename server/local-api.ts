import type { ViteDevServer } from 'vite'

export function registerLocalApi(server: Pick<ViteDevServer, 'middlewares'>) {
  server.middlewares.use('/api', (request, response) => {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')

    if (request.url?.split('?')[0] !== '/health') {
      response.writeHead(404).end(JSON.stringify({ error: 'Unknown API route' }))
      return
    }

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ error: 'Use GET' }))
      return
    }

    response.end(JSON.stringify({ status: 'ok' }))
  })
}
