package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

class HybridPinchGestureRecognizer : HybridPinchGestureRecognizerSpec(), AndroidGesture {
  override var scale = 1.0
    private set
  override var location = Point(0.0, 0.0)
    private set
  override var numberOfTouches = 0.0
    private set
  override var isEnabled = true
  override var state = GestureRecognizerState.POSSIBLE
    private set
  override var onPinch: Callback<(HybridPinchGestureRecognizerSpec) -> Unit>? = null
  private var detector: ScaleGestureDetector? = null

  private fun emit(next: GestureRecognizerState) {
    state = next
    onPinch?.callOnUI(this)
  }

  private fun createDetector(view: View): ScaleGestureDetector {
    val density = view.resources.displayMetrics.density.toDouble()
    val listener = object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
      override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
        scale = 1.0
        location = Point(detector.focusX / density, detector.focusY / density)
        emit(GestureRecognizerState.BEGAN)
        return true
      }

      override fun onScale(detector: ScaleGestureDetector): Boolean {
        scale *= detector.scaleFactor.toDouble()
        location = Point(detector.focusX / density, detector.focusY / density)
        emit(GestureRecognizerState.CHANGED)
        return true
      }

      override fun onScaleEnd(detector: ScaleGestureDetector) {
        emit(GestureRecognizerState.ENDED)
      }
    }
    return ScaleGestureDetector(view.context, listener).apply {
      isQuickScaleEnabled = false
      isStylusScaleEnabled = false
    }
  }

  override fun onTouch(view: View, event: MotionEvent) {
    if (!isEnabled || event.actionMasked == MotionEvent.ACTION_CANCEL) {
      cancel()
      return
    }
    numberOfTouches = event.pointerCount.toDouble()
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      state = GestureRecognizerState.POSSIBLE
      scale = 1.0
      if (detector == null) detector = createDetector(view)
    }
    if (event.actionMasked == MotionEvent.ACTION_POINTER_DOWN) {
      view.parent?.requestDisallowInterceptTouchEvent(true)
    }
    detector?.onTouchEvent(event)
    if (event.actionMasked == MotionEvent.ACTION_UP) {
      numberOfTouches = 0.0
    }
  }

  override fun cancel() {
    if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED) {
      emit(GestureRecognizerState.CANCELLED)
    }
    detector = null
    numberOfTouches = 0.0
  }

  override fun dispose() {
    onPinch = null
    cancel()
    super.dispose()
  }

  companion object : HybridPinchGestureRecognizerSpec.Companion {
    override fun constructor() = HybridPinchGestureRecognizer()
  }
}
