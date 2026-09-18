import { NitroModulesProxy } from "./NitroModulesProxy"

declare function setExampleText(text: string): void

const hybridExample = NitroModulesProxy.createHybridObject('ExampleObject')
const deviceName = hybridExample.getDeviceName()
const time = performance.now()

console.log(`Console test! Hello`)
console.log(time)
console.log(deviceName)

setInterval(() => {
  console.log(performance.now())
}, 20)

const message = `Phone Name: ${deviceName} (at ${time})`
setExampleText(message)
export default message
