import com.margelo.reactnitro.gradle.ReactNitroBundle
import org.gradle.process.CommandLineArgumentProvider

plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
  id("com.margelo.reactnitro")
}

val shopDemo = providers.gradleProperty("shopDemo").orNull == "true"

android {
  namespace = "com.margelo.reactnitro.example"
  compileSdk = 36
  ndkVersion = "29.0.14206865"
  if (shopDemo) sourceSets["main"].res.srcDir("src/shop/res")
  defaultConfig {
    applicationId = if (shopDemo) "com.margelo.reactnitro.shop" else "com.margelo.reactnitro.example"
    manifestPlaceholders["appLabel"] = if (shopDemo) "Shop Demo" else "React Nitro"
    manifestPlaceholders["appTheme"] = if (shopDemo) "@style/ShopTheme" else "@style/ReactNitroExampleTheme"
    manifestPlaceholders["launchTheme"] = if (shopDemo) "@style/ShopLaunchTheme" else "@style/ReactNitroExampleLaunchTheme"
    resValue("bool", "shop_edge_to_edge", shopDemo.toString())
    minSdk = 26
    targetSdk = 36
    versionCode = 1
    versionName = "1.0"
  }
  signingConfigs {
    getByName("debug") {
      storeFile = file("debug.keystore")
      storePassword = "android"
      keyAlias = "androiddebugkey"
      keyPassword = "android"
    }
  }
  buildTypes {
    getByName("debug") {
      signingConfig = signingConfigs.getByName("debug")
    }
    getByName("release") {
      // Caution! In production, you need to generate your own keystore file.
      // See https://developer.android.com/studio/publish/app-signing.
      signingConfig = signingConfigs.getByName("debug")
    }
  }
}

tasks.withType<ReactNitroBundle>().configureEach {
  inputs.property("shopDemo", shopDemo)
  if (shopDemo) {
    val shopEntry = CommandLineArgumentProvider { listOf("--entry", "src/shopIndex.tsx") }
    argumentProviders.add(shopEntry)
  }
}

dependencies {
  val runtime = project(":runtime")
  implementation(runtime)
}
