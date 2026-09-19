import { stdin } from 'node:process'
import { emitKeypressEvents, type Key } from 'node:readline'
import { openIOS } from './ios'

export function startTerminal(entry: string, reload: () => void, close: () => Promise<void>) {
  const controller = new AbortController()
  let building = false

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

  // Quit also cancels an active Xcode build and restores terminal input.
  async function stop() {
    if (controller.signal.aborted === true) return
    controller.abort()
    stdin.off('keypress', onKey)
    if (stdin.isTTY === true) stdin.setRawMode(false)
    stdin.pause()
    await close()
    process.exit(0)
  }

  async function onKey(text: string, key: Key) {
    if (text === 'q' || (key.ctrl === true && key.name === 'c')) return stop()
    if (text === 'c') console.clear()
    if (text === '?' || text === 'c') return help()
    if (text === 'r') {
      reload()
      console.log('Reload requested.')
    }
    if (text !== 'i' || building === true) return
    building = true
    try {
      await openIOS(entry, controller.signal)
    } catch (error) {
      if (controller.signal.aborted === false) console.error(error)
    } finally {
      building = false
    }
  }

  if (stdin.isTTY === true) {
    emitKeypressEvents(stdin)
    stdin.setRawMode(true)
    stdin.on('keypress', onKey)
    stdin.resume()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  help()
}
