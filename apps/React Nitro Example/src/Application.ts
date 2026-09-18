import { NitroModulesProxy } from "./NitroModulesProxy"
import type { Application as TApplication } from "react-nitro-renderer"

export const Application = NitroModulesProxy.createHybridObject('Application') as TApplication
