import type { Language } from "../../../getPlatformSpecs.js";
import { StringType } from "../../types/StringType.js";

export class SwiftStringType extends StringType {
  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `swift::String`
      default:
        return super.getCode(language)
    }
  }
}
