import { serve, type ServerWebSocket } from 'bun'
import { dev } from 'rolldown/experimental'
import { inputOptions } from './bundle'
import type { Update } from './client'
import { startTerminal } from './terminal'
import { refreshPlugin } from './refreshPlugin'

let code = ''
type Client = { id: string; ready: boolean; updates: Update[] }
const clients = new Map<string, ServerWebSocket<Client>>()
function sendUpdate(socket: ServerWebSocket<Client>, update: Update) {
  if (socket.data.ready) socket.send(JSON.stringify(update))
  else socket.data.updates.push(update)
}

const engine = await dev({
  ...inputOptions,
  input: process.argv[2],
  plugins: [refreshPlugin],
  transform: { define: { 'process.env.NODE_ENV': '"development"' } },
  preserveEntrySignatures: false,
  experimental: { devMode: { implement: '', skipCommonRuntimeInjection: true, lazy: false } },
}, {
  file: 'app.js',
  // Rolldown emits the HMR graph only in ESM mode. The result is a single script.
  format: 'esm',
  codeSplitting: false,
  banner: '(() => {',
  footer: '})();',
}, {
  watch: { skipWrite: true },
  onOutput(result) {
    if (result instanceof Error) return console.error(result)
    code = result.output[0].code
  },
  onHmrUpdates(result) {
    if (result instanceof Error) return console.error(result)
    if (result.updates.some(({ update }) => update.type !== 'Noop')) console.log('Update ready.')
    for (const { clientId, update } of result.updates) {
      const socket = clients.get(clientId)
      if (socket && update.type !== 'Noop') sendUpdate(socket, update)
    }
  },
})
await engine.run()

const server = serve({
  port: 8081,
  async fetch(request, server) {
    const url = new URL(request.url)

    if (url.pathname === '/hmr') {
      const id = crypto.randomUUID()
      await engine.registerClient(id)
      if (server.upgrade(request, { data: { id, ready: false, updates: [] } })) return
      await engine.removeClient(id)
      return new Response('WebSocket upgrade failed', { status: 400 })
    }

    if (url.pathname === '/app.js') {
      const clientId = url.searchParams.get('clientId')
      if (!clientId || !clients.has(clientId)) return new Response('Unknown client', { status: 400 })
      await engine.ensureLatestBuildOutput()
      await engine.notifyPayloadDelivered('app.js')
      return new Response(code, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }

    return new Response('Not found', { status: 404 })
  },
  websocket: {
    data: {} as Client,
    idleTimeout: 0,
    open(socket) {
      clients.set(socket.data.id, socket)
      socket.send(JSON.stringify({ type: 'Connected', clientId: socket.data.id }))
    },
    async message(socket, message) {
      if (message === 'ready') {
        socket.data.ready = true
        for (const update of socket.data.updates) socket.send(JSON.stringify(update))
        socket.data.updates = []
      } else {
        await engine.notifyPayloadDelivered(message.toString())
      }
    },
    async close(socket) {
      clients.delete(socket.data.id)
      await engine.removeClient(socket.data.id)
    },
  },
})

startTerminal(process.argv[2]!, () => {
  for (const socket of clients.values()) sendUpdate(socket, { type: 'FullReload' })
}, async () => {
  await server.stop(true)
  await engine.close()
})
