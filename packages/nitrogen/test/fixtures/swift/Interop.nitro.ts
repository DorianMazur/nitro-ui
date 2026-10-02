import type { AnyJSON, HybridObject } from 'nitro-modules'

export interface Payload {
  name: string
  tags: string[]
  metadata: Record<string, number>
  onChange: (value: string) => string
}

export interface UnfinishedPayload {
  value: string | number
  tuple: [string, number]
}

export interface Interop extends HybridObject<{ ios: 'swift' }> {
  title?: string
  echo(value: string): string
  echoArray(values: string[]): string[]
  echoOptional(value?: string): string | undefined
  echoRecord(value: Record<string, number>): Record<string, number>
  echoJSON(value: AnyJSON): AnyJSON
  echoNull(value: null): null
  echoBuffer(value: ArrayBuffer): ArrayBuffer
  echoObject(value: Interop): Interop
  echoPayload(value: Payload): Payload
  promise(value: string): Promise<string>
  promiseArray(value: string[]): Promise<string[]>
  promiseOptional(value?: string): Promise<string | undefined>
  callback(value: (input: string) => string): (input: string) => string
  callbackArray(value: (input: string[]) => string[]): void
  callbackOptional(value: (input?: string) => string | undefined): void
  unsupportedTuple(value: [string, number]): [string, number]
  unsupportedVariant(value: string | number): string | number
  unsupportedCallback(value: (input: string | number) => void): void
  otherUnsupportedCallback(value: (input: boolean | string) => void): void
  unsupportedPayload(value: UnfinishedPayload): UnfinishedPayload
  unsupportedRecord(value: Record<string, string | number>): void
}
