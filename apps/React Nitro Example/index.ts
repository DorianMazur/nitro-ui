import { NitroModulesProxy } from "./NitroModulesProxy"

const hybridExample = NitroModulesProxy.createHybridObject('ExampleObject')
const message = hybridExample.getDeviceName()
export default message
