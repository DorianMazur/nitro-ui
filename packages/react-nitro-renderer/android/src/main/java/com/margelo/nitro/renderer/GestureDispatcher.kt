package com.margelo.nitro.renderer

import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View

interface AndroidGesture {
  fun onTouch(view: View, event: MotionEvent)

  fun cancel()

  fun onClick(): Boolean = false

  fun onLongClick(): Boolean = false
}

class GestureDispatcher(private val view: View, recognizers: Array<HybridGestureRecognizerSpec>) :
  View.OnTouchListener, View.OnAttachStateChangeListener {
  private val handlers: List<AndroidGesture> =
    recognizers.map { recognizer ->
      require(recognizer is AndroidGesture) { "Unsupported Android gesture recognizer." }
      recognizer
    }

  private val taps = handlers.filterIsInstance<HybridTapGestureRecognizer>()
  private val singles = taps.filter { it.numberOfTapsRequired == 1.0 && it.numberOfTouchesRequired == 1.0 }
  private val doubles = taps.filter { it.numberOfTapsRequired == 2.0 && it.numberOfTouchesRequired == 1.0 }
  private var pairedDetector: GestureDetector? = null
  private var pairing = false
  private var multiTouch = false

  private fun createPairedDetector() = GestureDetector(view.context, object : GestureDetector.SimpleOnGestureListener() {
    override fun onDown(event: MotionEvent) = true

    override fun onSingleTapConfirmed(event: MotionEvent): Boolean {
      for (tap in singles) tap.recognizeAt(view, event)
      return true
    }

    override fun onDoubleTapEvent(event: MotionEvent): Boolean {
      if (event.actionMasked == MotionEvent.ACTION_UP && !multiTouch) {
        for (tap in doubles) tap.recognizeAt(view, event)
      }
      return true
    }
  })

  private fun cancelPairedDetector() {
    val detector = pairedDetector ?: return
    val now = android.os.SystemClock.uptimeMillis()
    val cancel = MotionEvent.obtain(now, now, MotionEvent.ACTION_CANCEL, 0f, 0f, 0)
    detector.onTouchEvent(cancel)
    cancel.recycle()
    pairedDetector = null
    pairing = false
  }

  init {
    if (view is GestureHost) view.observeTouch = { event -> onTouch(view, event) }
    else view.setOnTouchListener(this)
    val clickable =
      handlers.any {
        it is HybridTapGestureRecognizer ||
          it is HybridLongPressGestureRecognizer && it.minimumPressDuration == 0.0
      }
    if (clickable) view.setOnClickListener { for (handler in handlers) handler.onClick() }
    val longClickable = handlers.any { it is HybridLongPressGestureRecognizer }
    if (longClickable)
      view.setOnLongClickListener {
        var handled = false
        for (handler in handlers) handled = handler.onLongClick() || handled
        handled
      }
    view.addOnAttachStateChangeListener(this)
  }

  override fun onTouch(v: View, event: MotionEvent): Boolean {
    if (!v.isEnabled) return false
    if (singles.isNotEmpty() && doubles.isNotEmpty()) {
      if (event.actionMasked == MotionEvent.ACTION_DOWN) {
        pairing = singles.any { it.isEnabled } && doubles.any { it.isEnabled }
        multiTouch = false
        if (!pairing) cancelPairedDetector()
      }
      if (pairing) {
        if (event.actionMasked == MotionEvent.ACTION_POINTER_DOWN) multiTouch = true
        val detector = pairedDetector ?: createPairedDetector().also { pairedDetector = it }
        detector.onTouchEvent(event)
      }
    }
    for (handler in handlers) {
      if (pairing && handler is HybridTapGestureRecognizer && (handler in singles || handler in doubles)) continue
      handler.onTouch(v, event)
    }
    return true
  }

  override fun onViewAttachedToWindow(v: View) {}

  override fun onViewDetachedFromWindow(v: View) {
    cancelPairedDetector()
    for (handler in handlers) handler.cancel()
  }

  fun detach() {
    cancelPairedDetector()
    for (handler in handlers) handler.cancel()
    if (view is GestureHost) view.observeTouch = null else view.setOnTouchListener(null)
    view.setOnClickListener(null)
    view.setOnLongClickListener(null)
    view.isClickable = false
    view.isLongClickable = false
    view.removeOnAttachStateChangeListener(this)
  }
}
