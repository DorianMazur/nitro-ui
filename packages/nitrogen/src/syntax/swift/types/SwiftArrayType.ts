import type { Language } from "../../../getPlatformSpecs.js";
import { ArrayType } from "../../types/ArrayType.js";
import type { GetCodeOptions } from "../../types/Type.js";


export class SwiftArrayType extends ArrayType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return `swift::Array<${this.itemType.getCode(language, options)}>`
      default:
        return super.getCode(language, options)
    }
  }
}
