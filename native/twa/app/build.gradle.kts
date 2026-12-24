plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// La clé de signature ne vit jamais dans le dépôt (il est public) :
// EP_KEYSTORE, EP_KEYSTORE_PASS au moment de construire.
val store: String? = System.getenv("EP_KEYSTORE")

android {
    namespace = "com.epcoaching.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.epcoaching.app"
        minSdk = 26
        targetSdk = 36
        versionCode = (System.getenv("EP_VERSION") ?: "1").toInt()
        versionName = "1.$versionCode"
    }
    signingConfigs {
        if (store != null) create("release") {
            storeFile = file(store)
            storePassword = System.getenv("EP_KEYSTORE_PASS")
            keyAlias = "ep"
            keyPassword = System.getenv("EP_KEYSTORE_PASS")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            if (store != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
    implementation("com.google.androidbrowserhelper:locationdelegation:1.1.2")
    implementation("androidx.activity:activity-ktx:1.11.0")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("androidx.work:work-runtime-ktx:2.10.5")
}
