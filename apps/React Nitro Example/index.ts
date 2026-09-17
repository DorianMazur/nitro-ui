import { NitroModulesProxy } from "./NitroModulesProxy"
import './installGlobals'

const hybridExample = NitroModulesProxy.createHybridObject('ExampleObject')
const deviceName = hybridExample.getDeviceName()
const time = performance.now()

export default `Phone Name: ${deviceName} (at ${time})`
