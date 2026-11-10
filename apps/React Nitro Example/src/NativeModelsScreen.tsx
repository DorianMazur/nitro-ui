import { useCallback, useRef, useState } from 'react'
import { TapGestureRecognizer, Text, View, useSafeAreaInsets } from 'react-nitro-renderer'
import { NativeModelPrototype, type PrototypeAccess } from './NativeModelPrototype'
import {
  checkPrototypeJSAccess,
  createPrototypeSource,
} from './nativeModelExperiment'
import type { PrototypeDataSource } from '../../../packages/react-nitro-renderer/src/specs/PrototypeDataSource.nitro'

type Experiment = { source: PrototypeDataSource; access: PrototypeAccess; key: number }

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const gestures = useCallback(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = onPress
    return [tap]
  }, [onPress])
  return (
    <Text
      layout={{ padding: 8, marginRight: 4, marginBottom: 4 }}
      style={{ backgroundColor: 0xe3e6efff, cornerRadius: 5 }}
      gestureRecognizers={gestures}
    >
      {title}
    </Text>
  )
}

/** Isolated evaluation screen; the reviewed List API remains unchanged. */
export function NativeModelsScreen() {
  const insets = useSafeAreaInsets()
  const [experiment, setExperiment] = useState<Experiment>(() => {
    const source = createPrototypeSource()
    return { source: source, access: 'models', key: 0 }
  })
  const source = experiment.source
  const [, setRevision] = useState(0)
  const [jsStatus, setJSStatus] = useState('JS access: not checked')
  const [stats, setStats] = useState('Created native models: not read')
  const nextId = useRef(0)
  const modeLabel = experiment.access === 'models' ? 'Use value snapshots' : 'Use model handles'

  const switchAccess = useCallback(() => {
    const nextSource = createPrototypeSource()
    const access: PrototypeAccess = experiment.access === 'models' ? 'values' : 'models'
    setExperiment({ source: nextSource, access: access, key: experiment.key + 1 })
    setStats('Created native models: not read')
  }, [experiment.access, experiment.key])
  const resetSource = useCallback(() => {
    const nextSource = createPrototypeSource()
    setExperiment({ source: nextSource, access: experiment.access, key: experiment.key + 1 })
    setStats('Created native models: not read')
  }, [experiment.access, experiment.key])
  const update = useCallback(() => {
    if (source.count === 0) return
    const row = source.readItem(0)
    source.updateItem(0, { ...row, title: 'Updated native item', score: row.score + 1 })
    setRevision(previous => previous + 1)
  }, [source])
  const insert = useCallback(() => {
    const id = `inserted-${nextId.current}`
    nextId.current += 1
    source.insertItem(0, { id: id, title: 'Inserted native item', subtitle: 'Inserted from JS', score: 0 })
    setRevision(previous => previous + 1)
  }, [source])
  const remove = useCallback(() => {
    if (source.count === 0) return
    source.removeItem(0)
    setRevision(previous => previous + 1)
  }, [source])
  const move = useCallback(() => {
    if (source.count < 2) return
    source.moveItem(0, 1)
    setRevision(previous => previous + 1)
  }, [source])
  const checkJSAccess = useCallback(() => {
    checkPrototypeJSAccess()
    setJSStatus('JS access: passed')
  }, [])
  const readStats = useCallback(() => {
    const created = source.createdModels
    setStats(`Created native models: ${created}`)
  }, [source])

  return (
    <View layout={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View layout={{ paddingHorizontal: 12, paddingTop: 8 }}>
        <Text>{`${source.count} native rows`}</Text>
        <View layout={{ flexDirection: 'row', marginTop: 8 }}>
          <Button title={modeLabel} onPress={switchAccess} />
          <Button title="Reset source" onPress={resetSource} />
        </View>
        <View layout={{ flexDirection: 'row' }}>
          <Button title="Update first" onPress={update} />
          <Button title="Insert first" onPress={insert} />
        </View>
        <View layout={{ flexDirection: 'row' }}>
          <Button title="Remove first" onPress={remove} />
          <Button title="Move first" onPress={move} />
        </View>
        <View layout={{ flexDirection: 'row' }}>
          <Button title="Check JS access" onPress={checkJSAccess} />
          <Button title="Read stats" onPress={readStats} />
        </View>
        <Text>{jsStatus}</Text>
        <Text>{stats}</Text>

      </View>
      <NativeModelPrototype key={experiment.key} source={source} access={experiment.access} />
    </View>
  )
}
