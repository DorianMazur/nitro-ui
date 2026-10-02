import { NamedWrappingType } from '../types/NamedWrappingType.js'
import type { Type } from '../types/Type.js'

/** Swift's concrete interop representation can differ from its public protocol API. */
export interface SwiftType extends Type {
  fromSwift(value: string): string
  toSwift(value: string): string
}

export function fromSwift(type: Type, value: string): string {
  if (type instanceof NamedWrappingType) return fromSwift(type.type, value)
  return 'fromSwift' in type ? (type as SwiftType).fromSwift(value) : value
}

export function toSwift(type: Type, value: string): string {
  if (type instanceof NamedWrappingType) return toSwift(type.type, value)
  return 'toSwift' in type ? (type as SwiftType).toSwift(value) : value
}

export function needsSwiftConversion(type: Type): boolean {
  return (
    fromSwift(type, 'value') !== 'value' || toSwift(type, 'value') !== 'value'
  )
}
