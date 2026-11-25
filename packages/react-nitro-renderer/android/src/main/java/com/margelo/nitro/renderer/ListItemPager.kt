package com.margelo.nitro.renderer

import android.view.View
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.LinearSmoothScroller
import androidx.recyclerview.widget.OrientationHelper
import androidx.recyclerview.widget.RecyclerView
import kotlin.math.abs
import kotlin.math.roundToInt

internal class ListItemPager(
  private val list: RecyclerView,
  private val manager: LinearLayoutManager,
  private val continuesPreviousPage: (Int) -> Boolean,
  private val positionOfId: (Long) -> Int,
) : RecyclerView.OnScrollListener() {
  private var originId = RecyclerView.NO_ID
  private var originPosition = RecyclerView.NO_POSITION
  private var travel = 0
  private val threshold = (20 * list.resources.displayMetrics.density).roundToInt()
  private val horizontal: Boolean get() = manager.orientation == RecyclerView.HORIZONTAL
  private val fromRight: Boolean get() = horizontal && list.layoutDirection == View.LAYOUT_DIRECTION_RTL

  private val flingListener = object : RecyclerView.OnFlingListener() {
    override fun onFling(velocityX: Int, velocityY: Int): Boolean {
      if (originId == RecyclerView.NO_ID) return false
      val velocity = if (horizontal) velocityX else velocityY
      val direction = velocity.compareTo(0)
      settle(direction)
      return true
    }
  }

  init {
    list.addOnScrollListener(this)
    list.onFlingListener = flingListener
  }

  fun detach() {
    list.removeOnScrollListener(this)
    list.onFlingListener = null
    originId = RecyclerView.NO_ID
  }

  override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) {
    if (originId != RecyclerView.NO_ID) travel += if (horizontal) dx else dy
  }

  override fun onScrollStateChanged(recyclerView: RecyclerView, newState: Int) {
    when (newState) {
      RecyclerView.SCROLL_STATE_DRAGGING -> beginDrag()
      RecyclerView.SCROLL_STATE_IDLE -> {
        if (originId == RecyclerView.NO_ID) return
        val direction = if (abs(travel) >= threshold) travel.compareTo(0) else 0
        settle(direction)
      }
    }
  }

  private fun beginDrag() {
    travel = 0
    originId = RecyclerView.NO_ID
    val axis = OrientationHelper.createOrientationHelper(manager, manager.orientation)
    var shortest = Int.MAX_VALUE
    for (index in 0 until manager.childCount) {
      val child = manager.getChildAt(index) ?: continue
      val holder = list.getChildViewHolder(child)
      val position = holder.bindingAdapterPosition
      if (position == RecyclerView.NO_POSITION) continue
      val offset = if (fromRight) {
        axis.getDecoratedEnd(child) - axis.endAfterPadding
      } else {
        axis.getDecoratedStart(child) - axis.startAfterPadding
      }
      val distance = abs(offset)
      if (distance < shortest) {
        shortest = distance
        originId = holder.itemId
        originPosition = position
      }
    }
  }

  private fun settle(direction: Int) {
    val id = originId
    originId = RecyclerView.NO_ID
    val adapter = list.adapter ?: return
    val count = adapter.itemCount
    if (count == 0) return
    val position = if (originPosition in 0 until count && adapter.getItemId(originPosition) == id) {
      originPosition
    } else {
      positionOfId(id)
    }
    if (position == RecyclerView.NO_POSITION) return
    val step = if (fromRight) -direction else direction
    val target = pageStart(position, step, count)
    val scroller = object : LinearSmoothScroller(list.context) {
      override fun getVerticalSnapPreference(): Int = SNAP_TO_START
      override fun getHorizontalSnapPreference(): Int = if (fromRight) SNAP_TO_END else SNAP_TO_START
    }
    scroller.targetPosition = target
    manager.startSmoothScroll(scroller)
  }

  private fun pageStart(position: Int, step: Int, count: Int): Int {
    var start = position
    while (start > 0 && continuesPreviousPage(start)) start--
    if (step == 0) return start
    var candidate = start + step
    while (candidate in 0 until count) {
      if (candidate == 0 || !continuesPreviousPage(candidate)) return candidate
      candidate += step
    }
    return start
  }
}
