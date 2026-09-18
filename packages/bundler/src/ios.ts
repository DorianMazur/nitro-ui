import { spawn } from 'bun'
import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'

type Device = { name: string; udid: string; state: string }

export async function openIOS(entry: string, signal: AbortSignal) {
  async function run(cmd: string[]) {
    const child = spawn(cmd, {
      signal,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const [output, errors] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    if (await child.exited !== 0) throw new Error(output + errors || `${cmd[0]} failed.`)
    return output
  }

  const directory = dirname(dirname(resolve(entry)))
  const projects = (await readdir(directory)).filter((file) => file.endsWith('.xcodeproj'))
  if (projects.length !== 1) throw new Error('Expected one Xcode project next to src/.')
  const project = join(directory, projects[0]!)
  const scheme = basename(project, '.xcodeproj')
  const { devices } = JSON.parse(await run(['xcrun', 'simctl', 'list', 'devices', 'available', '--json'])) as {
    devices: Record<string, Device[]>
  }
  const iphones = Object.values(devices).flat().filter((device) => device.name.startsWith('iPhone'))
  const device = iphones.find((device) => device.state === 'Booted') ?? iphones[0]
  if (!device) throw new Error('Install an iPhone simulator in Xcode first.')

  const developer = (await run(['xcode-select', '-p'])).trim()
  const deviceHub = resolve(developer, '../Applications/DeviceHub.app')
  const simulator = existsSync(deviceHub) ? deviceHub : join(developer, 'Applications/Simulator.app')
  console.log(`Opening ${device.name}…`)
  if (device.state !== 'Booted') {
    await run(['xcrun', 'simctl', 'boot', device.udid])
    if (simulator === deviceHub) {
      await run(['open', '-a', simulator, `devices:///manage/select?id=${device.udid}`])
    } else {
      await run(['open', '-a', simulator, '--args', '-CurrentDeviceUDID', device.udid])
    }
  }
  await run(['xcrun', 'simctl', 'bootstatus', device.udid, '-b'])

  const derivedData = join(directory, '.nitro', 'ios')
  console.log('Building iOS…')
  await run([
    'xcrun', 'xcodebuild', '-quiet', '-project', project, '-scheme', scheme,
    '-configuration', 'Debug', '-destination', `id=${device.udid}`,
    '-derivedDataPath', derivedData, 'build',
  ])
  const app = join(derivedData, 'Build', 'Products', 'Debug-iphonesimulator', `${scheme}.app`)
  const bundleId = (await run(['plutil', '-extract', 'CFBundleIdentifier', 'raw', '-o', '-', join(app, 'Info.plist')])).trim()
  await run(['xcrun', 'simctl', 'install', device.udid, app])
  await run(['xcrun', 'simctl', 'launch', '--terminate-running-process', device.udid, bundleId])
  await run(['osascript', '-e', `tell application ${JSON.stringify(simulator)} to activate`])
  console.log('iOS app running.')
}
