import type { AnyJSON, HybridObject } from 'nitro-modules'

export type Status = 'ok' | 'failed'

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
  echoPayload(value: Payload): Payload
  promiseVoid(): Promise<void>
  promiseNumber(): Promise<number>
  promiseBuffer(): Promise<ArrayBuffer>
  voidCallback(value: () => void): void
  nullCallback(value: () => null): void
  numberCallback(value: (x: number) => number): void
  bufferCallback(value: (buffer: ArrayBuffer) => ArrayBuffer): void
  nestedCallback(value: (callback: () => void) => void): void
  promise(value: string): Promise<string>
  callback(value: (input: string) => string): (input: string) => string
  unsupportedVariant(value: string | number): string | number
  unsupportedCallback(value: (input: string | number) => void): void
  otherUnsupportedCallback(value: (input: boolean | string) => void): void
}
