import { PerformanceAnalytics } from '@callstack/performance-analytics-react-nitro'
import { expect, it, render } from 'react-nitro-harness'
import { MMKV } from 'react-nitro-mmkv'
import { Text, View } from 'react-nitro-renderer'

const rows = Array.from({ length: 48 }, (_, index) => index)
const keys = Array.from({ length: 256 }, (_, index) => `item-${index}`)
const readPasses = 128
const resultHost = 'http://127.0.0.1:9875'

function Rows({ revision }: { revision: number }) {
  return (
    <View>
      {rows.map((row) => (
        <View key={row} layout={{ height: 16 }}>
          <Text>{`Row ${row}, revision ${revision}`}</Text>
        </View>
      ))}
    </View>
  )
}

it('measures MMKV reads and React commits on Android', async () => {
  const store = new MMKV({ id: 'adc-performance' })
  for (const [value, key] of keys.entries()) store.set(key, value)
  const tree = await render(<Rows revision={0} />)

  PerformanceAnalytics.init({
    host: resultHost,
    apiKey: 'ps_local_benchmark',
    sampleIntervalMs: 60_000,
    autoInjectFCP: false,
    enableTouchTracking: false,
  })
  // The SDK captures its first CPU and memory samples asynchronously upon setup.
  await new Promise<void>((resolve) => setTimeout(resolve, 1000))
  const startedAt = Date.now()
  const readStart = performance.now()
  let checksum = 0
  for (let pass = 0; pass < readPasses; pass++) {
    for (const key of keys) {
      const value = store.getNumber(key)
      if (value === undefined) throw new Error(`Missing MMKV key ${key}`)
      checksum += value
    }
  }
  const mmkvReadMs = performance.now() - readStart
  const expected = readPasses * keys.length * (keys.length - 1) / 2
  expect(checksum).toBe(expected)

  const renderStart = performance.now()
  for (let revision = 1; revision <= 12; revision++) {
    await tree.rerender(<Rows revision={revision} />)
  }
  const renderUpdateMs = performance.now() - renderStart
  const endedAt = Date.now()
  PerformanceAnalytics.flushNow()
  const body = JSON.stringify({ startedAt: startedAt, endedAt: endedAt, mmkvReadMs: mmkvReadMs, renderUpdateMs: renderUpdateMs })
  const response = await fetch(`${resultHost}/result`, { method: 'POST', body: body })
  expect(response.ok).toBe(true)
}, 60_000)
