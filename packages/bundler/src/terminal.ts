import { emitKeypressEvents, type Key } from 'node:readline'
import { openIOS } from './ios'

export function startTerminal(entry: string, reload: () => void, close: () => Promise<void>) {
  const controller = new AbortController()
  let opening = false

  function help() {
    console.log(`
                                    .                 ||    .
  ... ..    ....   ....     ....   .||.     .. ...   ...   .||.  ... ..    ...
   ||' '' .|...|| '' .||  .|   ''   ||       ||  ||   ||    ||    ||' '' .|  '|.
   ||     ||      .|' ||  ||        ||       ||  ||   ||    ||    ||     ||   ||
  .||.     '|...' '|..'|'  '|...'   '|.'    .||. ||. .||.   '|.' .||.     '|..|'

  › React Nitro waiting on http://localhost:8081

  i  Build and open iOS
  r  Reload apps
  c  Clear terminal
  ?  Show help
  q  Quit (or Ctrl+C)
`)
  }

  async function stop() {
    if (controller.signal.aborted) return
    controller.abort()
    process.stdin.off('keypress', onKey)
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    process.stdin.pause()
    await close()
    process.exit(0)
  }

  async function onKey(text: string, key: Key) {
    if (text === 'q' || (key.ctrl && key.name === 'c')) return stop()
    if (text === '?') help()
    if (text === 'c') {
      console.clear()
      help()
    }
    if (text === 'r') {
      reload()
      console.log('Reload requested.')
    }
    if (text === 'i' && !opening) {
      opening = true
      try {
        await openIOS(entry, controller.signal)
      } catch (error) {
        if (!controller.signal.aborted) console.error(error)
      } finally {
        opening = false
      }
    }
  }

  if (process.stdin.isTTY) {
    emitKeypressEvents(process.stdin)
    process.stdin.setRawMode(true)
    process.stdin.on('keypress', onKey)
    process.stdin.resume()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  help()
}
