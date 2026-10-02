import type { Language } from "../../../getPlatformSpecs.js";
import { escapeCppName } from "../../helpers.js";
import { ResultWrappingType } from "../../types/ResultWrappingType.js";
import type { GetCodeOptions } from "../../types/Type.js";

export class SwiftResultWrappingType extends ResultWrappingType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return `Result<${this.result.getCode('c++', options)}>`
      case 'swift':
        // We need to use the specialized C++ template name
        const cppCode = this.getCode('c++')
        return escapeCppName(cppCode)
      default:
        return super.getCode(language)
    }
  }
}
