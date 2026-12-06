plugins {
    id("com.android.application")
}

// Push notifications need app/google-services.json from Firebase (see README).
// Without it the app still builds and works, just without push.
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

android {
    namespace = "ng.com.riseroom.app"
    compileSdk = 36

    defaultConfig {
        // The app's permanent Play Store ID. It can't be changed after the first upload.
        applicationId = "ng.com.riseroom.app"
        minSdk = 24          // Android 7.0 and newer
        targetSdk = 36       // Google Play requires API 36 for new apps
        versionCode = 68      // Raise by 1 for every upload to Play
        versionName = "3.2.7"
    }

    // Release signing for Google Play. Values come from GitHub secrets (see README)
    // or from keystore.properties on your own computer.
    signingConfigs {
        create("release") {
            val ks = System.getenv("RR_KEYSTORE_FILE")
            if (ks != null && file(ks).exists()) {
                storeFile = file(ks)
                storePassword = System.getenv("RR_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("RR_KEY_ALIAS")
                keyPassword = System.getenv("RR_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            val rel = signingConfigs.getByName("release")
            if (rel.storeFile != null) signingConfig = rel
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

}

dependencies {
    implementation("androidx.core:core:1.16.0")
    implementation("com.android.billingclient:billing:8.0.0") // Google Play in-app purchases
    implementation(platform("com.google.firebase:firebase-bom:34.0.0"))
    implementation("com.google.firebase:firebase-messaging")   // push notifications
    implementation("com.google.android.play:app-update:2.1.0") // update prompts
    implementation("com.google.android.play:review:2.0.2")     // rating card
}
