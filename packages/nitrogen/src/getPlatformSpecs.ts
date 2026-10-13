import type { ClassDeclaration, Type } from 'ts-morph'
import { Node } from 'ts-morph'
import { getDirectBaseTypes, getHybridObjectNitroModuleConfig } from './utils.js'
import { getHybridObjectDecoratorOptions } from './getHybridObjectDecoratorOptions.js'
import { NitroConfig } from './config/NitroConfig.js'
import { getHybridClassMetadata } from './getHybridClassMetadata.js'
import {
  platformSchema,
  platformOptionsSchemas,
  type Platform,
  type HybridObjectPlatformOptions,
  type HybridObjectPlatforms,
} from './HybridObjectPlatformOptions.js'

export type {
  Platform,
  Language,
  HybridObjectPlatformOptions,
  HybridObjectPlatforms,
} from './HybridObjectPlatformOptions.js'

/** Resolve native implementations within the project owning the spec. */
function resolvePlatformImplementation(
  options: HybridObjectPlatformOptions,
  type: Type
): HybridObjectPlatformOptions {
  if (options.implementation == null || options.language === 'swift') {
    return options
  }
  const config = getHybridObjectNitroModuleConfig(type) ?? NitroConfig.current

  switch (options.language) {
    case 'c++':
      return {
        ...options,
        implementation: {
          ...options.implementation,
          namespace: config
            .getCxxNamespace('c++', ...options.implementation.namespace)
            .split('::'),
        },
      }
    case 'kotlin':
      return {
        ...options,
        implementation: {
          ...options.implementation,
          package: config.getAndroidPackageDirectory(
            ...options.implementation.package
          ),
        },
      }
  }
}

/** Matches the root HybridObject class, excluding derived specs. */
export function isHybridObjectBaseClass(type: Type): boolean {
  const symbol = type.getSymbol() ?? type.getAliasSymbol()
  return symbol?.getName() === 'HybridObject'
}

/** Matches direct and indirect HybridObject descendants, excluding the root class. */
export function isSomeHybridObject(type: Type): boolean {
  return getDirectBaseTypes(type).some(
    (base) => isHybridObjectBaseClass(base) || isSomeHybridObject(base)
  )
}

export function isDirectlyAnyHybridObject(type: Type): boolean {
  const symbol = type.getSymbol() ?? type.getAliasSymbol()
  return symbol?.getName() === 'AnyHybridObject'
}

export function isHybridView(type: Type): boolean {
  // HybridViews are type aliases for `HybridView`, and `Props & Methods` are just intersected together.
  const unionTypes = type.getIntersectionTypes()
  for (const union of unionTypes) {
    const symbol = union.getSymbol()
    if (symbol == null) return false
    return symbol.getName() === 'HybridViewTag'
  }
  return false
}

/** Returns the platform options declared on this class, including shared defaults. */
export function getHybridObjectPlatforms(
  declaration: ClassDeclaration
): HybridObjectPlatforms {
  const name = declaration.getName()
  if (name == null) {
    throw new Error('HybridObject classes must have a name.')
  }
  if (declaration.getTypeParameters().length > 0) {
    throw new Error(`${name}: Generic HybridObject specs are not supported.`)
  }
  const decoratorOptions =
    getHybridClassMetadata(declaration)?.platforms ??
    getHybridObjectDecoratorOptions(declaration, name)
  if (decoratorOptions == null) {
    throw new Error(
      `${name}: Declare \`@Shared(...)\`, \`@iOS(...)\` or \`@Android(...)\` on this class in its original \`.nitro.d.ts\` spec.`
    )
  }

  const platforms = platformSchema.options.filter(
    (platform) => decoratorOptions[platform] != null
  )
  const entries = platforms.map(
    (platform): [Platform, HybridObjectPlatformOptions] => {
      const options = platformOptionsSchemas[platform].parse(
        decoratorOptions[platform]
      )
      return [
        platform,
        resolvePlatformImplementation(options, declaration.getType()),
      ]
    }
  )
  return Object.fromEntries(entries)
}

export function getHybridObjectPlatformsForType(
  type: Type
): HybridObjectPlatforms {
  const symbol = type.getSymbol()
  const declaration = symbol?.getDeclarations().find(Node.isClassDeclaration)
  if (declaration == null) {
    throw new Error(
      `Cannot find the HybridObject declaration for ${type.getText()}.`
    )
  }
  return getHybridObjectPlatforms(declaration)
}
