import type {} from '../../packages/bundler/src/client'
import { Application } from './Application'
import { message } from './message'

Application.registerRoot((scene) => {
  console.log(`Scene created!`, scene)

  const viewController = Application.createViewController()
  const label = Application.createLabel()
  label.text = message
  import.meta.hot?.accept('./message', ({ message }) => {
    label.text = message
  })
  label.frame = { x: 50, y: 100, width: 200, height: 30 }
  viewController.view.setBackgroundColor(0xffffffff)
  viewController.view.addSubView(label)

  return Application.createWindow(scene, viewController)
})
const time = performance.now()

console.log(`Console test! Hello`)
console.log(time)

setInterval(() => {
  console.log(performance.now())
}, 20)

export default `JS started at ${time}`
