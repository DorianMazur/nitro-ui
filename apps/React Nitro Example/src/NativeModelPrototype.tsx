import { useCallback, useContext, useState } from 'react'
import { Text, View } from 'react-nitro-renderer'
import { RendererContext } from '../../../packages/react-nitro-renderer/src/contexts/RendererContext'
import { RootLayoutContext } from '../../../packages/react-nitro-renderer/src/contexts/RootLayoutContext'
import { ListHost } from '../../../packages/react-nitro-renderer/src/components/List/ListHost'
import type { PrototypeDataSource } from '../../../packages/react-nitro-renderer/src/specs/PrototypeDataSource.nitro'
import type { PrototypeRow, PrototypeRowValue } from '../../../packages/react-nitro-renderer/src/specs/PrototypeRow.nitro'
import type { ListView } from '../../../packages/react-nitro-renderer/src/specs/ListView.nitro'
import type { View as NativeView } from '../../../packages/react-nitro-renderer/src/specs/View.nitro'
import type { ReactRoot } from '../../../packages/react-nitro-renderer/src/types/ReactRoot'

export type PrototypeAccess = 'models' | 'values'
type Row = PrototypeRow | PrototypeRowValue
type Slot = {
  id: number
  row: Row
  index: number
  container: ReactRoot
  requestLayout: () => void
}

function RowContent({ row, index }: { row: Row; index: number }) {
  const id = row.id
  const title = row.title
  const subtitle = row.subtitle
  const score = row.score
  const details = Array.from({ length: score % 3 }, (_, line) => {
    return <Text key={line}>{`Additional native content ${line + 1}`}</Text>
  })
  return (
    <View layout={{ padding: 12, marginBottom: 1 }} style={{ backgroundColor: 0xe8f0ffff }}>
      <Text>{title}</Text>
      <Text>{subtitle}</Text>
      <Text>{`${id} · score ${score} · index ${index}`}</Text>
      {details}
    </View>
  )
}

/** Experimental portal binding. All row storage and snapshot metadata stay native. */
export function NativeModelPrototype({ source, access }: {
  source: PrototypeDataSource
  access: PrototypeAccess
}) {
  const context = useContext(RendererContext)
  if (context === undefined) throw new Error('NativeModelPrototype requires a Nitro root.')
  const renderer = context
  const [slots] = useState(() => {
    return new Map<number, Slot>()
  })
  const [, setRevision] = useState(0)
  const attach = useCallback((view: ListView | null) => {
    if (view === null) return
    let connected = true
    function bind(cellId: number, content: NativeView, row: Row, index: number) {
      if (connected === false) return
      renderer.flushSync(() => {
        const existing = slots.get(cellId)
        if (existing === undefined) {
          const container: ReactRoot = { rootView: content }
          slots.set(cellId, {
            id: cellId,
            row: row,
            index: index,
            container: container,
            requestLayout: () => renderer.requestPortalLayout(container),
          })
        } else {
          existing.row = row
          existing.index = index
        }
        setRevision(previous => previous + 1)
      })
    }
    if (access === 'models') {
      source.attachModels(view, bind)
    } else {
      source.attachValues(view, bind)
    }
    return () => {
      connected = false
      source.detach()
      slots.clear()
    }
  }, [source, access, renderer, slots])

  const portals = []
  for (const slot of slots.values()) {
    const content = (
      <RootLayoutContext.Provider value={slot.requestLayout}>
        <RowContent row={slot.row} index={slot.index} />
      </RootLayoutContext.Provider>
    )
    const key = slot.id.toString()
    const portal = renderer.createPortal(content, slot.container, key)
    portals.push(portal)
  }
  return <><ListHost ref={attach} layout={{ flex: 1, overflow: 'hidden' }} />{portals}</>
}
