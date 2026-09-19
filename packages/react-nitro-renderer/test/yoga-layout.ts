/// <reference path="../../ffigen/targets/yoga/smoke.globals.d.ts" />

import { calculateFlexLayout } from '../src/calculateFlexLayout'
import type { Frame } from '../src/specs/Frame'

function assertFrames(actual: Frame[], expected: Frame[]): void {
  const actualJSON = JSON.stringify(actual)
  const expectedJSON = JSON.stringify(expected)
  if (actualJSON !== expectedJSON) {
    throw new Error(`Expected ${expectedJSON}, received ${actualJSON}`)
  }
}

const children = [
  { width: 80, height: 40 },
  { width: 120, height: 60 },
  { width: 80, height: 80 },
]
const row = calculateFlexLayout({ width: 330, height: 80 }, children, 'row')
assertFrames(row, [
  { x: 0, y: 0, width: 80, height: 40 },
  { x: 80, y: 0, width: 120, height: 60 },
  { x: 200, y: 0, width: 80, height: 80 },
])

const column = calculateFlexLayout({ width: 330, height: 180 }, children, 'column')
assertFrames(column, [
  { x: 0, y: 0, width: 80, height: 40 },
  { x: 0, y: 40, width: 120, height: 60 },
  { x: 0, y: 100, width: 80, height: 80 },
])

const empty = calculateFlexLayout({ width: 330, height: 80 }, [], 'row')
assertFrames(empty, [])

// A subsequent layout must be independent of the already-freed Yoga trees.
const updated = calculateFlexLayout({ width: 150, height: 20 }, [
  { width: 50, height: 20 },
  { width: 100, height: 20 },
], 'row')
assertFrames(updated, [
  { x: 0, y: 0, width: 50, height: 20 },
  { x: 50, y: 0, width: 100, height: 20 },
])
print('Renderer Yoga layout: row, column, empty and repeated layouts passed')
