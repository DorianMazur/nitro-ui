package com.margelo.reactnitro.example

import android.os.Bundle
import androidx.core.view.WindowCompat
import com.margelo.reactnitro.runtime.NitroActivity

class MainActivity : NitroActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (resources.getBoolean(R.bool.shop_edge_to_edge)) {
      WindowCompat.setDecorFitsSystemWindows(window, false)
    }
  }
}
