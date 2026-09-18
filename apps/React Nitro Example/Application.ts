import { NitroModulesProxy } from "./NitroModulesProxy"
import type { Application as TApplication } from "../../packages/react-nitro-renderer/src/specs/Application.nitro"

export const Application = NitroModulesProxy.createHybridObject('Application') as TApplication
