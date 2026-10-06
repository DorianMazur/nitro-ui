/** Emit each module once, using public access when a signature needs it. */
export function createSwiftImports(
  publicModules: string[],
  internalModules: string[] = []
): string {
  const publicImports = new Set(publicModules)
  const internalImports = new Set(internalModules)
  return [
    ...[...publicImports].map((name) => `public import ${name}`),
    ...[...internalImports]
      .filter((name) => !publicImports.has(name))
      .map((name) => `internal import ${name}`),
  ].join('\n')
}
