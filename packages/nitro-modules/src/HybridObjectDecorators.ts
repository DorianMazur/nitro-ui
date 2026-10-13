import type { HybridObjectPlatformOptions } from './HybridObjectPlatformOptions'

// A full ClassDecoratorContext requires a public constructor. Specs can also
// have protected or private constructors, so only constrain the decorator kind.
type HybridObjectDecorator = (
  target: unknown,
  context?: Pick<ClassDecoratorContext, 'kind'>
) => void

/**
 * Selects the iOS implementation of a declared HybridObject class.
 * Nitrogen reads this literal configuration from the original `.nitro.d.ts` file.
 * Declaration files are never executed; Nitrogen reads the decorator as metadata.
 */
export function iOS(
  _options: HybridObjectPlatformOptions<'c++' | 'swift'>
): HybridObjectDecorator {
  return () => {}
}

/**
 * Selects the Android implementation of a declared HybridObject class.
 * Nitrogen reads this literal configuration from the original `.nitro.d.ts` file.
 * Declaration files are never executed; Nitrogen reads the decorator as metadata.
 */
export function Android(
  _options: HybridObjectPlatformOptions<'c++' | 'kotlin'>
): HybridObjectDecorator {
  return () => {}
}

/**
 * Selects C++ defaults for every platform supported by Nitrogen (currently iOS).
 * An explicit platform decorator replaces all shared options for that platform,
 * regardless of decorator order. Only one Shared decorator is allowed per class.
 * The implementation and inheritance rules match the platform decorators.
 * Nitrogen reads this literal configuration from the original `.nitro.d.ts` file.
 * Declaration files are never executed; Nitrogen reads the decorator as metadata.
 *
 * @example
 * ```ts
 * @Shared({
 *   language: 'c++',
 *   implementation: {
 *     include: '<Image/HybridImage.hpp>',
 *     className: 'HybridImage',
 *   },
 * })
 * export declare class Image extends HybridObject {
 *   constructor()
 *   readonly width: number
 * }
 * ```
 */
export function Shared(
  _options: HybridObjectPlatformOptions<'c++'>
): HybridObjectDecorator {
  return () => {}
}
