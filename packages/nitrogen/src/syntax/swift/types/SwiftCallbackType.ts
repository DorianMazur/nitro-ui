import type { Language } from "../../../getPlatformSpecs.js";
import { CallbackType } from "../../types/CallbackType.js";
import type { GetCodeOptions } from "../../types/Type.js";

export class SwiftCallbackType extends CallbackType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }
}
