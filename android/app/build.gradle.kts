plugins {
    id("com.android.application")
}

android {
    namespace = "com.siko.shepherd"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.siko.shepherd"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    // Separate server environments. The staging app has its own application ID
    // and cannot be mistaken for the production app on an Android device.
    flavorDimensions += "environment"
    productFlavors {
        create("staging") {
            dimension = "environment"
            applicationIdSuffix = ".staging"
            versionNameSuffix = "-staging"
            buildConfigField(
                "String",
                "GAME_URL",
                "\"https://shepherd-api-gameplay.dvzvb6emu37s.workers.dev/\""
            )
            resValue("string", "app_name", "سگ باهوش و محاسبه بقا (آزمایشی)")
        }
        create("production") {
            dimension = "environment"
            buildConfigField(
                "String",
                "GAME_URL",
                "\"https://shepherd-api.dvzvb6emu37s.workers.dev/\""
            )
            resValue("string", "app_name", "سگ باهوش و محاسبه بقا")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false

            // Configure a private release keystore through environment variables.
            // Never commit keystore files or passwords to this repository.
            val storePath = System.getenv("SHEPHERD_KEYSTORE_PATH")
            val storePasswordValue = System.getenv("SHEPHERD_KEYSTORE_PASSWORD")
            val keyAliasValue = System.getenv("SHEPHERD_KEY_ALIAS")
            val keyPasswordValue = System.getenv("SHEPHERD_KEY_PASSWORD")

            if (!storePath.isNullOrBlank() &&
                !storePasswordValue.isNullOrBlank() &&
                !keyAliasValue.isNullOrBlank() &&
                !keyPasswordValue.isNullOrBlank()
            ) {
                signingConfig = signingConfigs.create("releaseUpload") {
                    storeFile = file(storePath)
                    storePassword = storePasswordValue
                    keyAlias = keyAliasValue
                    keyPassword = keyPasswordValue
                }
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
