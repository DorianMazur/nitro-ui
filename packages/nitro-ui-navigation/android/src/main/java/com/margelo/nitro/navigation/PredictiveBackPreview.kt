package com.margelo.nitro.navigation

import android.animation.ValueAnimator
import android.view.View
import android.view.ViewGroup
import android.view.animation.PathInterpolator
import androidx.activity.BackEventCompat
import androidx.core.animation.doOnEnd

internal class PredictiveBackPreview(
  private val outgoing: View,
  private val incoming: ViewGroup,
  swipeEdge: Int,
) {
  private val translationX = outgoing.translationX
  private val translationZ = outgoing.translationZ
  private val scaleX = outgoing.scaleX
  private val scaleY = outgoing.scaleY
  private val alpha = outgoing.alpha
  private val incomingVisibility = incoming.visibility
  private val incomingAccessibility = incoming.importantForAccessibility
  private val incomingFocusability = incoming.descendantFocusability
  private val incomingEnabled = incoming.isEnabled
  private val direction = if (swipeEdge == BackEventCompat.EDGE_RIGHT) -1f else 1f
  private var progress = 0f
  private var animator: ValueAnimator? = null

  init {
    // Reveal the previous view without changing which fragment is active.
    incoming.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    incoming.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
    incoming.isEnabled = false
    outgoing.z = maxOf(outgoing.z, incoming.z + 1f)
    incoming.visibility = View.VISIBLE
  }

  fun setProgress(value: Float) {
    progress = value.coerceIn(0f, 1f)
    val scale = 1f - 0.1f * progress
    outgoing.translationX = translationX + direction * outgoing.width * 0.15f * progress
    outgoing.scaleX = scaleX * scale
    outgoing.scaleY = scaleY * scale
  }

  fun commit(onComplete: () -> Unit) = settle(1f, 0f, onComplete)

  fun cancel(onComplete: () -> Unit) = settle(0f, alpha, onComplete)

  private fun settle(target: Float, targetAlpha: Float, onComplete: () -> Unit) {
    val start = progress
    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = 180L
      interpolator = PathInterpolator(0.1f, 0.1f, 0f, 1f)
      addUpdateListener {
        val fraction = it.animatedFraction
        setProgress(start + (target - start) * fraction)
        outgoing.alpha = alpha + (targetAlpha - alpha) * fraction
      }
      doOnEnd {
        animator = null
        onComplete()
      }
    }
    animator?.start()
  }

  fun restore() {
    animator?.let {
      it.removeAllListeners()
      it.removeAllUpdateListeners()
      it.cancel()
    }
    animator = null
    outgoing.translationX = translationX
    outgoing.translationZ = translationZ
    outgoing.scaleX = scaleX
    outgoing.scaleY = scaleY
    outgoing.alpha = alpha
    incoming.visibility = incomingVisibility
    incoming.importantForAccessibility = incomingAccessibility
    incoming.descendantFocusability = incomingFocusability
    incoming.isEnabled = incomingEnabled
  }
}
