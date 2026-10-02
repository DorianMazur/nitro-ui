import type { Language } from "../../../getPlatformSpecs.js";
import { AnyJSONType } from "../../types/AnyJSONType.js";

export class SwiftAnyJSONType extends AnyJSONType {
  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `NitroModulesAppleSwift::AnyJSON`
      default:
        return super.getCode(language)
    }
  }
}
