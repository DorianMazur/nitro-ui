import { PrototypeDataSource } from '../../../packages/react-nitro-renderer/src/specs/PrototypeDataSource.nitro'
import type { PrototypeRowValue } from '../../../packages/react-nitro-renderer/src/specs/PrototypeRow.nitro'

export function createPrototypeRows(count: number): PrototypeRowValue[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `row-${index}`,
    title: `Native item ${index + 1}`,
    subtitle: `Details for row ${index + 1}`,
    score: index,
  }))
}

export function createPrototypeSource(count = 2000): PrototypeDataSource {
  const rows = createPrototypeRows(count)
  const source = new PrototypeDataSource()
  source.replaceData(rows)
  return source
}

function requireCondition(condition: boolean, message: string): void {
  if (condition === false) throw new Error(message)
}

/** Reads native data from application logic, including after update/removal/disposal. */
export function checkPrototypeJSAccess(): void {
  const source = createPrototypeSource(3)
  const value = source.readItem(0)
  requireCondition(source.createdModels === 0, 'Reading a value created a model handle.')
  const model = source.getItem(0)
  const same = source.getItem(0)
  const sameModel = model.equals(same)
  requireCondition(sameModel, 'Repeated lookup changed native model identity.')
  requireCondition(source.createdModels === 1, 'Model lookup did not reuse its cached handle.')
  const originalTitle = model.title
  value.title = 'A local JavaScript edit'
  requireCondition(model.title === originalTitle, 'A JS value mutated the native record.')
  const next: PrototypeRowValue = {
    id: model.id,
    title: 'Updated native record',
    subtitle: model.subtitle,
    score: model.score + 1,
  }
  source.updateItem(0, next)
  const updated = source.getItem(0)
  const previousIdentity = model.equals(updated)
  requireCondition(previousIdentity === false, 'Updating a row mutated the previous handle.')
  requireCondition(updated.title === next.title, 'JS cannot read the updated native record.')
  source.removeItem(0)
  requireCondition(updated.title === next.title, 'Removal invalidated a retained native handle.')
  source.dispose()
  requireCondition(model.title === originalTitle, 'Disposal invalidated a retained old handle.')
  requireCondition(updated.title === next.title, 'Disposal invalidated a retained new handle.')
  const snapshot = updated.read()
  requireCondition(snapshot.title === next.title, 'Bulk reads failed after source disposal.')
  const serialized = JSON.stringify(snapshot)
  const containsTitle = serialized.includes(next.title)
  requireCondition(containsTitle, 'Bulk values cannot be used with ordinary JSON serialization.')
  const copied = { ...snapshot }
  requireCondition(copied.score === next.score, 'Bulk values cannot be copied with object spread.')
  requireCondition(value.title === 'A local JavaScript edit', 'JS value did not survive source disposal.')
}
