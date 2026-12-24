package com.epcoaching.app

import android.os.Bundle
import com.google.androidbrowserhelper.trusted.LauncherActivity

/** Ouvre l'appli en plein écran (moteur Chrome) et envoie les données de santé du jour. */
class Launcher : LauncherActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        SyncWorker.now(this)
    }
}
