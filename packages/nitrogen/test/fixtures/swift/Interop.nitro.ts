import type { AnyJSON, HybridObject } from 'nitro-modules'

export type Status = 'ok' | 'failed'

export interface NativeFields {
  x: number
  label: string
  tags: string[]
  status: Status
  URL?: string
}

export interface Payload {
  name: string
  tags: string[]
  metadata: Record<string, number>
  onChange: (value: string) => string
}

export interface Interop extends HybridObject<{ ios: 'swift' }> {
  title?: string
  echo(value: string): string
  echoStatus(value: Status): Status
  echoArray(values: string[]): string[]
  echoOptional(value?: string): string | undefined
  echoRecord(value: Record<string, number>): Record<string, number>
  echoJSON(value: AnyJSON): AnyJSON
  echoNull(value: null): null
  echoBuffer(value: ArrayBuffer): ArrayBuffer
  echoObject(value: Interop): Interop
  objectFromJSON(value: AnyJSON): Interop
  echoNativeFields(value: NativeFields): NativeFields
  echoPayload(value: Payload): Payload
  promiseVoid(): Promise<void>
  promiseNumber(): Promise<number>
  promiseBuffer(): Promise<ArrayBuffer>
  voidCallback(value: () => void): void
  nullCallback(value: () => null): void
  jsonCallback(value: (json: AnyJSON) => void): void
  numberCallback(value: (x: number) => number): void
  bufferCallback(value: (buffer: ArrayBuffer) => ArrayBuffer): void
  nestedCallback(value: (callback: () => void) => void): void
  promise(value: string): Promise<string>
  callback(value: (input: string) => string): (input: string) => string
  countCallback(value: (input: string) => number): void
  stringCallback(value: () => string): void
  mixedCallback(value: (a: string, b: number, c: string) => string): void
  unsupportedVariant(value: string | number): string | number
  bufferVariant(value: ArrayBuffer | string): ArrayBuffer | string
  unsupportedCallback(value: (input: string | number) => void): void
  otherUnsupportedCallback(value: (input: boolean | string) => void): void
}
