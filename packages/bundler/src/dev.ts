import { serve } from 'bun'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { watch } from 'rolldown'
import { bundle, bundleOptions } from './bundle'

const [entry, file, globals] = process.argv.slice(2)

const { output } = await bundle(globals)
await Bun.write(file, `${output[0].code}
  (async () => {
    const version = await (await fetch('http://localhost:8081/version')).text()
    const timer = setInterval(async () => {
      if (await (await fetch('http://localhost:8081/version')).text() !== version) {
        clearInterval(timer)
        globalThis.__reload()
      }
    }, 1000)
    const response = await fetch('http://localhost:8081/main.js')
    globalThis.eval(await response.text())
  })().catch(console.error)
`)

const outputFile = join(tmpdir(), `react-nitro-${process.pid}.js`)
let version = ''
await new Promise<void>((resolve, reject) => {
  watch(bundleOptions(entry, outputFile)).on('event', async (event) => {
    if (event.code === 'BUNDLE_END') {
      await event.result.close()
      version = Bun.hash(await Bun.file(outputFile).arrayBuffer()).toString()
      resolve()
    } else if (event.code === 'ERROR') {
      await event.result.close()
      console.error(event.error)
      reject(event.error)
    }
  })
})

serve({
  port: 8081,
  fetch(request) {
    if (new URL(request.url).pathname === '/version') {
      return new Response(version, { headers: { 'Cache-Control': 'no-store' } })
    }
    return new Response(Bun.file(outputFile), {
      headers: {
        'Content-Type': 'application/javascript',
        'Cache-Control': 'no-store',
      },
    })
  },
})
