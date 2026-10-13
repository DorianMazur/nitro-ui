import { mkdir, readdir, rename, rm, writeFile } from 'fs/promises'
import path from 'path'
import { cleanupHybridClassDirectories } from './cleanupHybridClassDirectories.js'
import { NitroConfig } from './config/NitroConfig.js'
import { createGitAttributes } from './createGitAttributes.js'
import {
  createHybridClassExports,
  type HybridClassModule,
} from './createHybridClassExports.js'

interface CreateHybridClassModulesOptions {
  modules: HybridClassModule[]
  baseDirectory: string
  outputDirectory: string
  ignorePaths: string[]
}

export async function createHybridClassModules({
  modules,
  baseDirectory,
  outputDirectory,
  ignorePaths,
}: CreateHybridClassModulesOptions): Promise<string[]> {
  const javascriptModules = createHybridClassExports(modules)
  const markAsGenerated = NitroConfig.current.getGitAttributesGeneratedFlag()
  const generatedFiles: string[] = []

  for (const module of javascriptModules) {
    const parentDirectory = path.dirname(module.directory)
    const directoryName = path.basename(module.directory)
    const existingDirectories = await readdir(parentDirectory, {
      withFileTypes: true,
    })
    const existingDirectory = existingDirectories.find(
      (entry) =>
        entry.isDirectory() &&
        entry.name !== directoryName &&
        entry.name.toLowerCase() === directoryName.toLowerCase()
    )
    if (existingDirectory != null) {
      // Adopt the requested casing before writing on case-insensitive filesystems.
      await rename(
        path.join(parentDirectory, existingDirectory.name),
        module.directory
      )
    }
    await mkdir(module.directory, { recursive: true })
    // Remove the previous generated entry and its CommonJS package boundary.
    for (const name of ['index.js', 'package.json']) {
      await rm(path.join(module.directory, name), { force: true })
    }
    for (const file of module.files) {
      const filePath = path.join(module.directory, file.name)
      await writeFile(filePath, [file.content, ''].join('\n'))
      generatedFiles.push(filePath)
    }
    const attributesFile = await createGitAttributes(
      markAsGenerated,
      module.directory
    )
    generatedFiles.push(attributesFile)
  }

  await cleanupHybridClassDirectories({ baseDirectory, ignorePaths })
  const buildFiles = generatedFiles.filter(
    (file) => !file.endsWith('.gitattributes')
  )
  const relativeBuildFiles = buildFiles.map((file) =>
    path.relative(outputDirectory, file).split(path.sep).join('/')
  )
  const tsconfig = {
    compilerOptions: { allowJs: true },
    files: relativeBuildFiles,
  }
  const tsconfigFile = path.join(outputDirectory, 'tsconfig.json')
  await mkdir(outputDirectory, { recursive: true })
  await writeFile(tsconfigFile, JSON.stringify(tsconfig, null, 2) + '\n')
  generatedFiles.push(tsconfigFile)
  return generatedFiles
}
