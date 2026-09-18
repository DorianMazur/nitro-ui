import { serve } from 'bun'
import { dev } from 'rolldown/experimental'
import { inputOptions } from './bundle'
import type { Update } from './client'
import { startTerminal } from './terminal'
import { refreshPlugin } from './refreshPlugin'

let code = ''
const clients = new Map<string, { updates: Update[]; lastSeen: number }>()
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
      if (update.type !== 'Noop') clients.get(clientId)?.updates.push(update)
    }
  },
})
await engine.run()

const server = serve({
  port: 8081,
  async fetch(request) {
    const url = new URL(request.url)
    const clientId = url.searchParams.get('clientId')
    const headers = { 'Cache-Control': 'no-store' }

    if (url.pathname === '/app.js') {
      if (!clientId) return new Response('Missing clientId', { status: 400 })
      for (const [id, client] of clients) {
        if (Date.now() - client.lastSeen > 30_000 || id === clientId) {
          clients.delete(id)
          await engine.removeClient(id)
        }
      }
      clients.set(clientId, { updates: [], lastSeen: Date.now() })
      await engine.registerClient(clientId)
      await engine.ensureLatestBuildOutput()
      await engine.notifyPayloadDelivered('app.js')
      return new Response(code, { headers: { ...headers, 'Content-Type': 'application/javascript' } })
    }

    if (url.pathname === '/updates') {
      const client = clientId && clients.get(clientId)
      if (!client) return Response.json([{ type: 'FullReload' }], { headers })
      client.lastSeen = Date.now()
      const after = Number(url.searchParams.get('after'))
      client.updates = client.updates.filter((update) => update.type !== 'Patch' || update.seq > after)
      for (const update of client.updates) {
        if (update.type === 'Patch') await engine.notifyPayloadDelivered(update.filename)
      }
      return Response.json(client.updates, { headers })
    }

    return new Response('Not found', { status: 404 })
  },
})

startTerminal(process.argv[2]!, () => {
  for (const client of clients.values()) client.updates = [{ type: 'FullReload' }]
}, async () => {
  await server.stop(true)
  await engine.close()
})
