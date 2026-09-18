import type { Language } from '../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { Type, TypeKind } from './Type.js'

export class LazyJSONType implements Type {
  get canBePassedByReference(): boolean {
    return true
  }

  get kind(): TypeKind {
    return 'lazy-json'
  }
  get isEquatable(): boolean {
    return true
  }

  getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'LazyJSON'
      case 'swift':
        return 'LazyJSON'
      default:
        throw new Error(
          `Language ${language} is not yet supported for LazyJSON!`
        )
    }
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
  getRequiredImports(language: Language): SourceImport[] {
    const imports: SourceImport[] = []
    switch (language) {
      case 'c++':
        imports.push({
          language: 'c++',
          name: 'NitroModulesCxx/LazyJSON.hpp',
          space: 'system',
        })
        break
      case 'swift':
        imports.push({
          name: 'NitroModulesAppleSwift',
          language: 'swift',
          space: 'system',
        })
        break
    }
    return imports
  }
}
