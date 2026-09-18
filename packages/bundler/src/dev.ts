import { serve } from 'bun'
import { dev } from 'rolldown/experimental'
import { bundle, bundleOptions } from './bundle'
import type { Update } from './client'

const [entry, file, globals] = process.argv.slice(2)

const bootstrap = await Promise.all([globals, `${import.meta.dir}/client.ts`].map((entry) => bundle(entry)))
await Bun.write(file, bootstrap.map(({ output }) => output[0].code).join('\n'))

let code = ''
const clients = new Map<string, { updates: Update[]; lastSeen: number }>()
const { output, ...input } = bundleOptions(entry, 'main.js')
const engine = await dev({
  ...input,
  preserveEntrySignatures: false,
  experimental: { devMode: { implement: '', skipCommonRuntimeInjection: true, lazy: false } },
}, {
  ...output,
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
    for (const { clientId, update } of result.updates) {
      if (update.type !== 'Noop') clients.get(clientId)?.updates.push(update)
    }
  },
})
await engine.run()

serve({
  port: 8081,
  async fetch(request) {
    const url = new URL(request.url)
    const clientId = url.searchParams.get('clientId')
    const headers = { 'Cache-Control': 'no-store' }

    if (url.pathname === '/main.js') {
      const scriptHeaders = { ...headers, 'Content-Type': 'application/javascript' }
      if (!clientId) return new Response(bootstrap[1].output[0].code, { headers: scriptHeaders })
      for (const [id, client] of clients) {
        if (Date.now() - client.lastSeen > 30_000 || id === clientId) {
          clients.delete(id)
          await engine.removeClient(id)
        }
      }
      clients.set(clientId, { updates: [], lastSeen: Date.now() })
      await engine.registerClient(clientId)
      await engine.ensureLatestBuildOutput()
      await engine.notifyPayloadDelivered('main.js')
      return new Response(code, { headers: scriptHeaders })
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
