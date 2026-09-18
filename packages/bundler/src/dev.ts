import { serve } from 'bun'
import { bundle } from './bundle'

const [entry, file, globals] = process.argv.slice(2)

const { output } = await bundle(globals)
await Bun.write(file, `${output[0].code}
  (async () => {
    const response = await fetch('http://localhost:8081/main.js')
    globalThis.eval(await response.text())
  })().catch(console.error)
`)

serve({
  port: 8081,
  async fetch() {
    const { output } = await bundle(entry)

    return new Response(output[0].code, {
      headers: {
        'Content-Type': 'application/javascript',
        'Cache-Control': 'no-store',
      },
    })
  },
})
