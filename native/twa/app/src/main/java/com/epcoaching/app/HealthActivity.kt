package com.epcoaching.app

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController

/**
 * Relie la montre, la bague et le téléphone, sans écran à nous : le téléphone
 * montre SES demandes, puis l'appli s'ouvre sur un bouton « Relier ». La clé
 * part dans le fragment de l'adresse, qui n'est jamais envoyé à un serveur.
 */
class HealthActivity : ComponentActivity() {
    private val phone = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { askHealth() }
    private val health = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { finishLink() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        if (Build.VERSION.SDK_INT >= 29) phone.launch(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION)) else askHealth()
    }

    private fun askHealth() {
        when (Health.status(this)) {
            HealthConnectClient.SDK_AVAILABLE -> health.launch(Health.READ + Health.BACKGROUND)
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata")).setPackage("com.android.vending"))
                } catch (_: ActivityNotFoundException) { }
                finish()
            }
            else -> finishLink()
        }
    }

    private fun finishLink() {
        val store = Store(this)
        store.linked = true
        SyncWorker.everyHour(this)
        // Le temps de toucher « Relier » dans l'appli.
        SyncWorker.now(this, delaySeconds = 25)
        startActivity(Intent(this, Launcher::class.java).setAction(Intent.ACTION_VIEW).setData(Uri.parse("$SITE/go/applis#${store.key}")))
        finish()
    }
}
