import type { Language } from "../../../getPlatformSpecs.js";
import { OptionalType } from "../../types/OptionalType.js";

export class SwiftOptionalType extends OptionalType {
  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `swift::Optional<${this.wrappingType.getCode(language)}>`
      default:
        return super.getCode(language)
    }
  }
}
