import { NitroModulesProxy } from "./NitroModulesProxy"

const hybridExample = NitroModulesProxy.createHybridObject('ExampleObject')
const deviceName = hybridExample.getDeviceName()
const time = performance.now()

console.log(`Console test! Hello`)
console.log(time)
console.log(deviceName)

setInterval(() => {
  console.log(performance.now())
}, 20)

export default `Phone Name: ${deviceName} (at ${time})`
