import { message } from './message'
import { Application } from 'react-nitro-renderer'

const createSecondViewController = () => {
  const viewController = Application.createViewController()
  const newLabel = Application.createLabel()
  newLabel.text = "Second screen!"
  newLabel.frame = { x: 100, y: 300, width: 200, height: 30 }
  viewController.view.setBackgroundColor(0xFF9999ff)
  viewController.view.addSubView(newLabel)
  return viewController
}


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

  setTimeout(() => {
    const newController = createSecondViewController()
    viewController.present(newController, true, () => {
      console.log(`Navigation completed!`)
    })
    setTimeout(() => {
      newController.dismiss(true, () => {
        console.log(`New Controller dismissed again`)
      })
    }, 3000)
  }, 5000)

  return Application.createWindow(scene, viewController)
})
const time = performance.now()

console.log(`Requesting fetch...`)
fetch('https://google.com')
  .then((res) => res.text())
  .then((text) => {
    console.log(`Fetch works!`)
    console.log(text)
  })
  .catch((err) => {
    console.log(`Fetch doesn't work!`)
    console.error(err)
  })

console.log(`Console test! Hello`)
console.log(time)

setInterval(() => {
  console.log(performance.now())
  queueMicrotask(() => {
    console.log('microtasks')
  })
  queueMicrotask(() => {
    console.log('microtasks')
  })
  queueMicrotask(() => {
    console.log('microtasks')
  })
}, 20)

export default `JS started at ${time}`
