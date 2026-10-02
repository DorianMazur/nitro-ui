// Run as main.js in the built example app with the local test server on port 18736.
const nitro = globalThis.NitroModulesProxy
const create = (name) => nitro.createHybridObject(name)
const logger = create('Logger')
const networking = create('Networking')
const timers = create('Timers')
const application = create('Application')
const ui = create('UIManager')
const address = 'http://127.0.0.1:18736'
function assert(value, message) {
  if (!value) throw new Error(message)
}
function throws(run, message) {
  let caught = false
  try {
    run()
  } catch (_) {
    caught = true
  }
  assert(caught, message)
}
const label = ui.createLabel()
const text = 'Hello \u0000 Swift 👋 café 日本語'
label.text = text
assert(label.text === text, 'Swift String/Optional round trip')
label.text = undefined
assert(label.text === undefined, 'Optional.none round trip')
label.setFrame({ x: 2, y: 3, width: 100, height: 40 })
assert(
  label.getFrame().width === 100,
  'Swift struct and inherited method dispatch'
)
label.setBackgroundColor(0xff0080ff)
assert(label.backgroundColor === 0xff0080ff, 'Swift optional number result')
throws(() => label.setBackgroundColor(-1), 'Swift error must reach JS')
throws(
  () => networking.createWebSocket('https://invalid.example'),
  'Non-void Swift error must reach JS'
)
const view = ui.createView()
view.appendChild(label)
view.removeChild(label)
assert(Number.isFinite(create('Performance').now()), 'Primitive result')

const controller = application.createViewController()
const subscription = controller.addOnKeyPressedListener(
  'x',
  ['command', 'shift'],
  () => {}
)
subscription.remove()

let resolveScene
const scene = new Promise((resolve) => {
  resolveScene = resolve
})
application.registerRoot((scene) => {
  const window = application.createWindow(scene, controller)
  assert(Array.isArray(scene.windows), 'Array of Swift hybrid objects')
  assert(
    window.screen.size.width > 0,
    'Hybrid object and Swift struct property'
  )
  resolveScene()
  return window
})

const timer = new Promise((resolve) => timers.setTimeout(resolve, 10))
const request = networking
  .fetch(address + '/payload')
  .then(async (response) => {
    assert(
      response.status === 200 && response.ok,
      'Promise<Swift hybrid object>'
    )
    assert(
      response.headers['x-nitrogen'] === 'direct-swift',
      'Native dictionary result'
    )
    assert(response.type === 'basic', 'Enum result')
    assert((await response.text()) === text, 'Promise<Swift String>')
    const binary = await (
      await networking.fetch(address + '/payload')
    ).arrayBuffer()
    assert(binary.byteLength > text.length, 'Promise<ArrayBuffer>')
    const bad = await networking.fetch(address + '/payload')
    let rejected = false
    try {
      await bad.json()
    } catch (_) {
      rejected = true
    }
    assert(rejected, 'Promise rejection must reach JS')
  })
Promise.all([timer, request, scene])
  .then(() => {
    logger.info('NITROGEN_SMOKE PASS')
    return networking.fetch(address + '/PASS')
  })
  .catch((error) => {
    logger.error('NITROGEN_SMOKE FAIL: ' + error.stack)
    networking.fetch(
      address + '/FAIL?error=' + encodeURIComponent(String(error))
    )
  })
;('NITROGEN_SMOKE synchronous checks passed')
