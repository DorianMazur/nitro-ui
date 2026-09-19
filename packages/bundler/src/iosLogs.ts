import { spawn } from 'bun'
import { writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'

type LogEntry = { eventMessage?: string; messageType: string; category: string }

let session: AbortController | undefined

/** Replaces the CLI's log session after a successful build. Returns its cleanup function. */
export async function startIOSLogs(device: string, executable: string, consoleFile: string, shutdown: AbortSignal) {
  session?.abort()
  const controller = new AbortController()
  session = controller
  const signal = AbortSignal.any([shutdown, controller.signal])

  try {
    // File redirection lets the CLI stop reading without terminating the app.
    await writeFile(consoleFile, '')
    spawn(['tail', '-f', '-n', '+1', consoleFile], {
      signal, stdin: 'ignore', stdout: 'inherit', stderr: 'inherit',
      onExit() {
        if (signal.aborted === false) console.error('iOS console reader stopped.')
      },
    })

    const predicate = `processImagePath == ${JSON.stringify(executable)} AND (
      senderImagePath BEGINSWITH ${JSON.stringify(`${dirname(executable)}/`)} OR messageType >= 16
    )`
    const logs = spawn([
      'xcrun', 'simctl', 'spawn', device, 'log', 'stream',
      '--style', 'ndjson', '--level', 'debug', '--type', 'log', '--predicate', predicate,
    ], { signal, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
    const errors = new Response(logs.stderr).text()
    const lines = createInterface({ input: Readable.from(logs.stdout) })[Symbol.asyncIterator]()

    // Wait for log stream's startup line before launching the app.
    if ((await lines.next()).done === true) throw new Error((await errors).trim() || 'Could not start iOS log capture.')

    async function forward() {
      for await (const line of lines) {
        if (line.startsWith('{') === false) continue
        const { eventMessage, messageType, category } = JSON.parse(line) as LogEntry
        if (eventMessage == null) continue
        const source = category === 'JavaScript' ? 'JS' : 'iOS'
        console.log(`[${source}] ${messageType.toLowerCase()} ${eventMessage}`)
      }
      if (signal.aborted === false) throw new Error((await errors).trim() || 'iOS log stream stopped.')
    }

    forward().catch((error) => {
      if (signal.aborted === false) console.error(error)
    })
    return () => controller.abort()
  } catch (error) {
    controller.abort()
    throw error
  }
}
