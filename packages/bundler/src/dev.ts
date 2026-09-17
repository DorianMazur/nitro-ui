import { serve } from 'bun'
import { bundle } from './bundle'


serve({
  port: 8081,
  async fetch() {
    const { output } = await bundle(process.argv[2])

    return new Response(output[0].code, {
      headers: {
        'Content-Type': 'application/javascript',
        'Cache-Control': 'no-store',
      },
    })
  },
})
