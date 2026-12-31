import java.io.File
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) {
        keystorePropsFile.inputStream().use { load(it) }
    }
}
val relStorePath = System.getenv("LUCENT_KEYSTORE_PATH") ?: keystoreProps.getProperty("storeFile")
val relStorePass = System.getenv("LUCENT_KEYSTORE_PASSWORD") ?: keystoreProps.getProperty("storePassword")
val relKeyAlias = System.getenv("LUCENT_KEY_ALIAS") ?: keystoreProps.getProperty("keyAlias")
val relKeyPass = System.getenv("LUCENT_KEY_PASSWORD") ?: keystoreProps.getProperty("keyPassword")
val relStoreFile = relStorePath?.takeIf { it.isNotBlank() }?.let { raw ->
    val direct = File(raw)
    if (direct.isAbsolute) direct else rootProject.file(raw)
}
val hasReleaseSigning = relStoreFile != null &&
    relStoreFile.exists() &&
    !relStorePass.isNullOrBlank() &&
    !relKeyAlias.isNullOrBlank() &&
    !relKeyPass.isNullOrBlank()

android {
    namespace = "com.spotifybrowser.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.spotifybrowser.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 7
        versionName = "1.2.2"

        ndk {
            abiFilters += "arm64-v8a"
        }
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = relStoreFile!!
                storePassword = relStorePass
                keyAlias = relKeyAlias
                keyPassword = relKeyPass
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.8.2")
    implementation("androidx.lifecycle:lifecycle-process:2.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.media:media:1.7.0")
    testImplementation("junit:junit:4.13.2")
}
