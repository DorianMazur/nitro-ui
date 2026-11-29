import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { z } from 'zod'

const argumentsSchema = z.tuple([
  z.string(), z.string(), z.enum(['com.margelo.reactnitro.example.baseline', 'com.margelo.reactnitro.example.candidate']), z.string(),
]).rest(z.string())
const [checkout, serial, applicationId, output, controlFixture] = argumentsSchema.parse(process.argv.slice(2))
const resultSchema = z.object({
  startedAt: z.number(), endedAt: z.number(), mmkvReadMs: z.number().positive(), renderUpdateMs: z.number().positive(),
})
const sampleSchema = z.looseObject({
  type: z.string(), timestamp: z.number(), metrics: z.record(z.string(), z.number()),
})
const sessionSchema = z.looseObject({ sessionId: z.string().uuid(), samples: z.array(sampleSchema) })
const app = resolve(checkout, 'apps/example')
const devicePort = 9875

async function adb(...command: string[]) {
  const proc = Bun.spawn(['adb', '-s', serial, ...command], { stdout: 'pipe', stderr: 'inherit' })
  const stream = new Response(proc.stdout)
  const output = await stream.text()
  const code = await proc.exited
  if (code !== 0) throw new Error(`adb ${command.join(' ')} exited with ${code}`)
  return output.trim()
}

async function readSdkSession() {
  const directory = 'files/margelo-analytics/current'
  const files = await adb('shell', 'run-as', applicationId, 'ls', directory)
  if (files === '') return
  const name = /^session-([a-f0-9-]+)\.json$/.exec(files)
  if (name === null) throw new Error(`Unexpected active SDK session files: ${files}`)
  const content = await adb('exec-out', 'run-as', applicationId, 'cat', `${directory}/${files}`)
  // The SDK writes its first session file asynchronously, in place.
  if (!content.endsWith('}')) return
  const json: unknown = JSON.parse(content)
  const session = sessionSchema.parse(json)
  if (session.sessionId !== name[1]) throw new Error('SDK filename and session ID disagree')
  return session
}

async function readMetrics(result: z.infer<typeof resultSchema>) {
  const deadline = performance.now() + 15_000
  while (performance.now() < deadline) {
    const sdk = await readSdkSession()
    if (sdk !== undefined) {
      const before = sdk.samples.findLast((s) => s.type === 'cpu' && s.timestamp <= result.startedAt)
      const after = sdk.samples.find((s) => s.type === 'cpu' && s.timestamp >= result.endedAt)
      const memory = sdk.samples.find((s) => s.type === 'memory' && s.timestamp === after?.timestamp)
      if (before !== undefined && after !== undefined && memory !== undefined) {
        const start = z.number().nonnegative().parse(before.metrics.cpuTotalTimeMs)
        const end = z.number().positive().parse(after.metrics.cpuTotalTimeMs)
        const processCpuMs = end - start
        if (processCpuMs <= 0) throw new Error('SDK process CPU counter did not advance')
        const processPssBytes = z.number().positive().parse(memory.metrics.processPssBytes)
        return {
          metrics: { mmkvReadMs: result.mmkvReadMs, renderUpdateMs: result.renderUpdateMs, processCpuMs: processCpuMs, processPssBytes: processPssBytes },
          window: { startedAt: result.startedAt, endedAt: result.endedAt, sdkStartedAt: before.timestamp, sdkEndedAt: after.timestamp },
          sdk: sdk,
        }
      }
    }
    await Bun.sleep(100)
  }
  throw new Error('SDK did not persist CPU and memory samples bracketing this workload')
}

const hostPath = Bun.resolveSync('react-nitro-harness/host', app)
const harness: typeof import('../../packages/react-nitro-harness/src/host') = await import(hostPath)
const staging = join(app, '.nitro/performance')
const runs = join(staging, '.runs')
await mkdir(runs, { recursive: true })
const run = await mkdtemp(join(runs, 'launch-'))
let result: Awaited<ReturnType<typeof readMetrics>> | undefined
const receiver = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  async fetch(request) {
    const url = new URL(request.url)
    if (request.method !== 'POST') return new Response(null, { status: 405 })
    if (url.pathname === '/api/v1/sessions') return new Response(null, { status: 201 })
    if (url.pathname !== '/result') return new Response(null, { status: 404 })
    const json: unknown = await request.json()
    const timings = resultSchema.parse(json)
    result = await readMetrics(timings)
    return new Response('OK')
  },
})
let harnessPort: number | undefined
try {
  const fixture = controlFixture ?? join(staging, 'workloads.android.harness.tsx')
  const target = join(run, 'workloads.android.harness.tsx')
  await copyFile(fixture, target)
  const summary = await harness.runHarness({
    root: run, entry: join(app, 'src/index.tsx'), platform: 'android', patterns: [], ignored: [],
    testNamePattern: undefined, launchTimeout: 90_000, testTimeout: 60_000,
    async launch(serverURL, port) {
      harnessPort = port
      await adb('reverse', `tcp:${devicePort}`, `tcp:${receiver.port}`)
      await adb('reverse', `tcp:${port}`, `tcp:${port}`)
      const component = `${applicationId}/com.margelo.reactnitro.example.MainActivity`
      await adb('shell', 'am', 'start', '-W', '-S', '-n', component, '--es', 'ReactNitroDevServerURL', serverURL)
    },
  })
  if (summary.files.failed || summary.tests.passed !== 1 || result === undefined) throw new Error('Incomplete Android benchmark')
  const serialized = JSON.stringify(result)
  await Bun.write(output, serialized)
} finally {
  receiver.stop(true)
  await rm(run, { recursive: true })
  if (harnessPort !== undefined) {
    await adb('reverse', '--remove', `tcp:${harnessPort}`)
    await adb('reverse', '--remove', `tcp:${devicePort}`)
  }
}
