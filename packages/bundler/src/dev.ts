import { serve, type ServerWebSocket } from 'bun'
import { dev } from 'rolldown/experimental'
import { inputOptions } from './bundle'
import type { Update } from './hmr'
import { startTerminal } from './terminal'
import { refreshPlugin } from './refreshPlugin'

type Client = { id: string; ready: boolean; updates: Update[] }

const entry = process.argv[2]!
let code: string | Error = ''
const clients = new Map<string, ServerWebSocket<Client>>()

// Queue patches until the client has finished loading its first bundle.
function sendUpdate(socket: ServerWebSocket<Client>, update: Update) {
  if (socket.data.ready === true) socket.send(JSON.stringify(update))
  else socket.data.updates.push(update)
}

const engine = await dev({
  ...inputOptions,
  input: entry,
  plugins: [refreshPlugin],
  transform: { define: { __DEV__: 'true', 'process.env.NODE_ENV': '"development"' } },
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
    if (result instanceof Error) {
      code = result
      return console.error(result)
    }
    const recovering = code instanceof Error
    code = result.output[0].code
    // A failed first build needs a full bundle before HMR can work.
    if (recovering === true) reload()
  },
  onHmrUpdates(result) {
    if (result instanceof Error) return console.error(result)
    if (result.updates.some(({ update }) => update.type !== 'Noop') === true) console.log('Update ready.')
    for (const { clientId, update } of result.updates) {
      const socket = clients.get(clientId)
      if (socket != null && update.type !== 'Noop') sendUpdate(socket, update)
    }
  },
})
await engine.run()

const server = serve<Client>({
  port: 8081,
  async fetch(request, server) {
    const url = new URL(request.url)

    if (url.pathname === '/hmr') {
      const id = crypto.randomUUID()
      await engine.registerClient(id)
      if (server.upgrade(request, { data: { id, ready: false, updates: [] } }) === true) return
      await engine.removeClient(id)
      return new Response('WebSocket upgrade failed', { status: 400 })
    }

    if (url.pathname === '/app.js') {
      const clientId = url.searchParams.get('clientId')
      if (clientId == null || clients.has(clientId) === false) return new Response('Unknown client', { status: 400 })
      await engine.ensureLatestBuildOutput()
      if (code instanceof Error) return new Response(code.message, { status: 500 })
      await engine.notifyPayloadDelivered('app.js')
      return new Response(code, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }

    return new Response('Not found', { status: 404 })
  },
  websocket: {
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

function reload() {
  for (const socket of clients.values()) sendUpdate(socket, { type: 'FullReload' })
}

startTerminal(entry, reload, async () => {
  await server.stop(true)
  await engine.close()
})
