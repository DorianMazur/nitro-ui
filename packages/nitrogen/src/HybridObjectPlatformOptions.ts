import { z } from 'zod'

export const platformSchema = z.enum(['ios', 'android'])
export type Platform = z.infer<typeof platformSchema>

/** Platforms with a working native generator. Keep shared defaults within this set. */
export const supportedPlatforms: readonly Platform[] = ['ios']

const languageSchema = z.enum(['c++', 'swift', 'kotlin'])
export type Language = z.infer<typeof languageSchema>

const nativeNameSchema = z.string().min(1)
const swiftImplementationSchema = z.strictObject({
  className: nativeNameSchema,
})
const cppIncludeSchema = z.string().refine(
  (include) => {
    const isSystem = include.startsWith('<') && include.endsWith('>')
    const isLocal = include.startsWith('"') && include.endsWith('"')
    const name = include.slice(1, -1)
    return (
      (isSystem || isLocal) &&
      name.length > 0 &&
      !['<', '>', '"', '\r', '\n'].some((character) => name.includes(character))
    )
  },
  'Use a complete C++ include, such as <Library/HybridImage.hpp> or "HybridImage.hpp".'
)
const cppImplementationSchema = z.strictObject({
  namespace: z.array(nativeNameSchema).default([]),
  include: cppIncludeSchema,
  className: nativeNameSchema,
})
const kotlinImplementationSchema = z.strictObject({
  package: z.array(nativeNameSchema).default([]),
  className: nativeNameSchema,
})

const concreteImplementationOptions = {
  allowInheritance: z.literal(false).default(false),
  allowMultipleImplementations: z.never().optional(),
}
const multipleImplementationOptions = {
  allowInheritance: z.boolean().default(false),
  allowMultipleImplementations: z.literal(true),
  implementation: z.never().optional(),
}
export const platformOptionsSchema = z.union([
  z.strictObject({
    ...concreteImplementationOptions,
    language: z.literal('swift'),
    implementation: swiftImplementationSchema,
  }),
  z.strictObject({
    ...concreteImplementationOptions,
    language: z.literal('c++'),
    implementation: cppImplementationSchema,
  }),
  z.strictObject({
    ...concreteImplementationOptions,
    language: z.literal('kotlin'),
    implementation: kotlinImplementationSchema,
  }),
  z.strictObject({
    ...multipleImplementationOptions,
    language: z.literal('swift'),
  }),
  z.strictObject({
    ...multipleImplementationOptions,
    language: z.literal('c++'),
  }),
  z.strictObject({
    ...multipleImplementationOptions,
    language: z.literal('kotlin'),
  }),
])
export type HybridObjectPlatformOptions = z.infer<typeof platformOptionsSchema>
export type HybridObjectPlatforms = Partial<
  Record<Platform, HybridObjectPlatformOptions>
>

export const platformOptionsSchemas = {
  ios: platformOptionsSchema.refine((options) => options.language !== 'kotlin', {
    path: ['language'],
    message: 'iOS supports only Swift and C++ implementations.',
  }),
  android: platformOptionsSchema.refine((options) => options.language !== 'swift', {
    path: ['language'],
    message: 'Android supports only Kotlin and C++ implementations.',
  }),
}
