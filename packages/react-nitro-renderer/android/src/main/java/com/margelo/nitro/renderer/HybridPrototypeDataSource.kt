package com.margelo.nitro.renderer

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync
import java.lang.ref.WeakReference

class HybridPrototypeDataSource private constructor() : HybridPrototypeDataSourceSpec(), AutoCloseable {
  private class Entry(val value: PrototypeRowValue, val version: Long) {
    var model: HybridPrototypeRow? = null
  }

  private class Update(val index: Int, val previous: Entry, val value: PrototypeRowValue)

  private val rows = mutableListOf<Entry>()
  private val entriesById = mutableMapOf<String, Entry>()
  private var appliedRows: List<Entry> = emptyList()
  private var inFlightRows: List<Entry> = emptyList()
  private var activeCatalog: Map<String, Entry> = emptyMap()
  private var view: HybridListViewSpec? = null
  private var modelRenderer: Callback<(Double, HybridViewSpec, HybridPrototypeRowSpec, Double) -> Unit>? = null
  private var valueRenderer: Callback<(Double, HybridViewSpec, PrototypeRowValue, Double) -> Unit>? = null
  private var nextVersion = 1L
  private var generation = 0L
  private var materializedModels = 0L
  private var applying = false
  private var hasPending = false
  private var pendingAnimated = false
  private var closed = false

  init {
    RuntimeResources.register(this)
  }

  override val count: Double get() = rows.size.toDouble()
  override val createdModels: Double get() = materializedModels.toDouble()

  override fun replaceData(values: Array<PrototypeRowValue>) {
    ensureActive()
    val ids = HashSet<String>()
    for (value in values) {
      validateValue(value)
      require(ids.add(value.id)) { "Duplicate prototype row id: ${value.id}" }
    }
    val next = values.map { value ->
      val existing = entriesById[value.id]
      if (existing != null && existing.value == value) existing else createEntry(value)
    }
    rows.clear()
    rows.addAll(next)
    entriesById.clear()
    for (entry in rows) entriesById[entry.value.id] = entry
    publish(false)
  }

  override fun insertItem(index: Double, value: PrototypeRowValue) {
    ensureActive()
    val position = checkedIndex(index, true)
    validateValue(value)
    require(entriesById.containsKey(value.id) == false) { "Duplicate prototype row id: ${value.id}" }
    val entry = createEntry(value)
    rows.add(position, entry)
    entriesById[value.id] = entry
    publish(true)
  }

  override fun updateItem(index: Double, value: PrototypeRowValue) {
    ensureActive()
    val position = checkedIndex(index, false)
    validateValue(value)
    val previous = rows[position]
    require(value.id == previous.value.id || entriesById.containsKey(value.id) == false) {
      "Duplicate prototype row id: ${value.id}"
    }
    if (previous.value == value) return
    val entry = createEntry(value)
    rows[position] = entry
    entriesById.remove(previous.value.id)
    entriesById[value.id] = entry
    publish(true)
  }

  override fun updateItems(updates: Array<PrototypeRowUpdate>) {
    ensureActive()
    if (updates.isEmpty()) return
    val positions = HashSet<Int>()
    val previousIds = HashSet<String>()
    val nextIds = HashSet<String>()
    val planned = updates.map { update ->
      val position = checkedIndex(update.index, false)
      require(positions.add(position)) { "A prototype batch must update each index only once." }
      validateValue(update.value)
      val previous = rows[position]
      previousIds.add(previous.value.id)
      require(nextIds.add(update.value.id)) { "Duplicate prototype row id: ${update.value.id}" }
      Update(position, previous, update.value)
    }
    for (update in planned) {
      require(entriesById.containsKey(update.value.id) == false || previousIds.contains(update.value.id)) {
        "Duplicate prototype row id: ${update.value.id}"
      }
    }
    for (update in planned) entriesById.remove(update.previous.value.id)
    for (update in planned) {
      val entry = if (update.previous.value == update.value) update.previous else createEntry(update.value)
      rows[update.index] = entry
      entriesById[update.value.id] = entry
    }
    publish(true)
  }

  override fun removeItem(index: Double) {
    ensureActive()
    val position = checkedIndex(index, false)
    val removed = rows.removeAt(position)
    entriesById.remove(removed.value.id)
    publish(true)
  }

  override fun moveItem(fromIndex: Double, toIndex: Double) {
    ensureActive()
    val from = checkedIndex(fromIndex, false)
    val to = checkedIndex(toIndex, false)
    if (from == to) return
    val moved = rows.removeAt(from)
    rows.add(to, moved)
    publish(true)
  }

  override fun getItem(index: Double): HybridPrototypeRowSpec {
    ensureActive()
    val position = checkedIndex(index, false)
    return materialize(rows[position])
  }

  override fun readItem(index: Double): PrototypeRowValue {
    ensureActive()
    val position = checkedIndex(index, false)
    return rows[position].value
  }

  override fun attachModels(
    view: HybridListViewSpec,
    renderer: Callback<(Double, HybridViewSpec, HybridPrototypeRowSpec, Double) -> Unit>,
  ) {
    ensureActive()
    detach()
    this.view = view
    modelRenderer = renderer
    publish(false)
  }

  override fun attachValues(
    view: HybridListViewSpec,
    renderer: Callback<(Double, HybridViewSpec, PrototypeRowValue, Double) -> Unit>,
  ) {
    ensureActive()
    detach()
    this.view = view
    valueRenderer = renderer
    publish(false)
  }

  override fun detach() {
    generation += 1
    val attached = view
    view = null
    modelRenderer = null
    valueRenderer = null
    appliedRows = emptyList()
    inFlightRows = emptyList()
    activeCatalog = emptyMap()
    applying = false
    hasPending = false
    attached?.clearDataSource()
  }

  private fun publish(animated: Boolean) {
    val attached = view ?: return
    if (applying) {
      hasPending = true
      pendingAnimated = animated
      return
    }
    applying = true
    generation += 1
    val currentGeneration = generation
    inFlightRows = rows.toList()
    val catalog = appliedRows.associateBy { it.value.id }.toMutableMap()
    for (entry in inFlightRows) catalog[entry.value.id] = entry
    activeCatalog = catalog
    val descriptors = inFlightRows.map { entry ->
      ListItemDescriptor(entry.value.id, "row", entry.version.toDouble(), null, null)
    }
    val nativeItems = descriptors.toTypedArray()
    val owner = WeakReference(this)
    val renderer = Callback.native { cellId: Double, container: HybridViewSpec, itemId: String, index: Double ->
      val source = owner.get()
      if (source != null && source.generation == currentGeneration) {
        source.render(cellId, container, itemId, index)
      }
    }
    val completion = Callback.native {
      val source = owner.get()
      if (source != null && source.generation == currentGeneration) source.complete()
    }
    attached.applySnapshot(nativeItems, animated, renderer, completion)
  }

  private fun render(cellId: Double, container: HybridViewSpec, itemId: String, index: Double) {
    val entry = activeCatalog[itemId]
    check(entry != null) { "Native list requested a row outside the prototype snapshot: $itemId" }
    val models = modelRenderer
    if (models != null) {
      val model = materialize(entry)
      models.callSync(cellId, container, model, index)
    } else {
      valueRenderer?.callSync(cellId, container, entry.value, index)
    }
  }

  private fun complete() {
    appliedRows = inFlightRows
    inFlightRows = emptyList()
    activeCatalog = appliedRows.associateBy { it.value.id }
    applying = false
    if (hasPending) {
      val animated = pendingAnimated
      hasPending = false
      publish(animated)
    }
  }

  private fun materialize(entry: Entry): HybridPrototypeRow {
    val existing = entry.model
    if (existing != null) return existing
    val model = HybridPrototypeRow(entry.value)
    entry.model = model
    materializedModels += 1
    return model
  }

  private fun createEntry(value: PrototypeRowValue): Entry {
    val entry = Entry(value, nextVersion)
    nextVersion += 1
    return entry
  }

  private fun validateValue(value: PrototypeRowValue) {
    require(value.score.isFinite()) { "Prototype row score must be finite." }
  }

  private fun checkedIndex(index: Double, insertion: Boolean): Int {
    val maximum = if (insertion) rows.size else rows.size - 1
    require(index.isFinite() && index % 1.0 == 0.0 && index >= 0 && index <= maximum) {
      "Prototype row index $index is outside 0...$maximum."
    }
    return index.toInt()
  }

  private fun ensureActive() {
    check(closed == false) { "Prototype data source is closed." }
  }

  override fun close() {
    if (closed) return
    closed = true
    detach()
    rows.clear()
    entriesById.clear()
    RuntimeResources.unregister(this)
  }

  override fun dispose() {
    close()
    super.dispose()
  }

  companion object : HybridPrototypeDataSourceSpec.Companion {
    override fun constructor(): HybridPrototypeDataSource = HybridPrototypeDataSource()
  }
}
