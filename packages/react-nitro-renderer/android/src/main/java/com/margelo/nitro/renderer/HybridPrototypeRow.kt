package com.margelo.nitro.renderer

class HybridPrototypeRow(private val value: PrototypeRowValue) : HybridPrototypeRowSpec() {
  override val id: String get() = value.id
  override val title: String get() = value.title
  override val subtitle: String get() = value.subtitle
  override val score: Double get() = value.score

  override fun read(): PrototypeRowValue = value

  companion object : HybridPrototypeRowSpec.Companion
}
