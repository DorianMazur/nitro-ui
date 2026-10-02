import type { Language } from '../../../getPlatformSpecs.js'
import { ErrorType } from '../../types/ErrorType.js'

export class SwiftErrorType extends ErrorType {
  override getCode(language: Language): string {
    return language === 'swift' ? 'std.exception_ptr' : super.getCode(language)
  }
  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }
  toSwift(value: string): string {
    return `RuntimeError.from(cppError: ${value})`
  }
}
