import path from 'path'
import {
  Node,
  Project,
  SyntaxKind,
  type Identifier,
  type SourceFile,
} from 'ts-morph'
import { createHybridClassMetadata } from './createHybridClassMetadata.js'
import { createFileMetadataString } from './syntax/helpers.js'
import { indent } from './utils.js'

interface HybridClassTypesOptions {
  sourceFile: SourceFile
  classNames: readonly string[]
}

/** Move relative references into the adjacent generated directory. */
function moveModuleSpecifier(specifier: string): string {
  if (!specifier.startsWith('.')) return specifier
  return path.posix.join('..', specifier)
}

/** Drop decorator-only imports without rewriting authored type re-exports. */
function removeUnusedImports(sourceFile: SourceFile): void {
  for (const declaration of sourceFile.getImportDeclarations()) {
    if (declaration.getImportClause() == null) continue
    const isUsed = (name: Identifier): boolean =>
      name.findReferencesAsNodes().some(
        (reference) =>
          reference.getFirstAncestorByKind(SyntaxKind.ImportDeclaration) !==
          declaration
      )
    for (const specifier of declaration.getNamedImports()) {
      const name = specifier.getAliasNode() ?? specifier.getNameNode()
      if (Node.isIdentifier(name) && !isUsed(name)) specifier.remove()
    }
    const defaultImport = declaration.getDefaultImport()
    if (defaultImport != null && !isUsed(defaultImport)) {
      declaration.removeDefaultImport()
    }
    const namespaceImport = declaration.getNamespaceImport()
    if (namespaceImport != null && !isUsed(namespaceImport)) {
      declaration.removeNamespaceImport()
    }
    if (
      declaration.getNamedImports().length === 0 &&
      declaration.getDefaultImport() == null &&
      declaration.getNamespaceImport() == null
    ) {
      declaration.remove()
    }
  }
}

export function createHybridClassTypes({
  sourceFile,
  classNames,
}: HybridClassTypesOptions): string {
  // Work on a separate AST so generation never modifies the authored spec.
  const project = new Project({ useInMemoryFileSystem: true })
  const generated = project.createSourceFile('/types.ts', sourceFile.getFullText())
  for (const name of ['HybridClasses', 'NitroMetadata']) {
    if (sourceFile.getLocals().some((symbol) => symbol.getName() === name)) {
      throw new Error(
        `${sourceFile.getBaseName()}: ${name} is reserved for generated HybridObject types.`
      )
    }
  }
  for (const statement of generated.getStatements()) {
    if (Node.isAmbientable(statement)) statement.setHasDeclareKeyword(true)
    if (Node.isClassDeclaration(statement)) {
      for (const decorator of statement.getDecorators()) decorator.remove()
      statement.setIsExported(false)
    }
  }
  // Import types only: this companion contains declarations, never runtime work.
  for (const declaration of generated.getImportDeclarations()) {
    const specifier = moveModuleSpecifier(declaration.getModuleSpecifierValue())
    declaration.setModuleSpecifier(specifier)
    if (declaration.getImportClause() != null) {
      for (const specifier of declaration.getNamedImports()) {
        specifier.setIsTypeOnly(false)
      }
      declaration.setIsTypeOnly(true)
    }
  }
  for (const declaration of generated.getExportDeclarations()) {
    const specifier = declaration.getModuleSpecifierValue()
    if (specifier != null) {
      declaration.setModuleSpecifier(moveModuleSpecifier(specifier))
    }
  }
  for (const declaration of generated.getDescendantsOfKind(
    SyntaxKind.ImportEqualsDeclaration
  )) {
    const reference = declaration.getModuleReference()
    if (Node.isExternalModuleReference(reference)) {
      const expression = reference.getExpression()
      if (Node.isStringLiteral(expression)) {
        expression.setLiteralValue(
          moveModuleSpecifier(expression.getLiteralText())
        )
      }
      declaration.setIsTypeOnly(true)
    }
  }
  for (const importType of generated.getDescendantsOfKind(SyntaxKind.ImportType)) {
    const argument = importType.getArgument()
    if (Node.isLiteralTypeNode(argument)) {
      const literal = argument.getLiteral()
      if (Node.isStringLiteral(literal)) {
        literal.setLiteralValue(moveModuleSpecifier(literal.getLiteralText()))
      }
    }
  }

  const classTypes = classNames.map((name) => `${name}: typeof ${name}`)
  const classMap = `
export type HybridClasses = {
  ${indent(classTypes.join('\n'), '  ')}
}
`.trim()
  generated.addStatements(classMap)
  removeUnusedImports(generated)
  const declarationsCode = generated.getFullText().trim()
  const metadataCode = createHybridClassMetadata({
    sourceFile: sourceFile,
    classNames: classNames,
  })
  const code = `
${createFileMetadataString('types.ts')}

${indent(declarationsCode, '')}

${indent(metadataCode, '')}
`.trim()
  return code
}
