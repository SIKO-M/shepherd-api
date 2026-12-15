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
