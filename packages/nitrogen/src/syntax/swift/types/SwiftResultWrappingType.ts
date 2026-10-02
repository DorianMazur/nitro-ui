import type { Language } from "../../../getPlatformSpecs.js";
import { ResultWrappingType } from "../../types/ResultWrappingType.js";
import type { GetCodeOptions } from "../../types/Type.js";

export class SwiftResultWrappingType extends ResultWrappingType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return `Result<${this.result.getCode('c++', options)}>`
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        return super.getCode(language)
    }
  }
}
