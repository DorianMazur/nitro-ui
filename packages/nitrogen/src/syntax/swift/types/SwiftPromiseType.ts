import type { Language } from "../../../getPlatformSpecs.js";
import { PromiseType } from "../../types/PromiseType.js";
import type { GetCodeOptions } from "../../types/Type.js";

export class SwiftPromiseType extends PromiseType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'swift':
        return `bridge.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }
}
