import { NitroModules } from "nitro-modules"
import type { Application as TApplication } from "./specs/Application.nitro"

export const Application = NitroModules.createHybridObject<TApplication>('Application')
