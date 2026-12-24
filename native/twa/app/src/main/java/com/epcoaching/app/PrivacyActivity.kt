package com.epcoaching.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startActivity(Intent(this, Launcher::class.java).setAction(Intent.ACTION_VIEW).setData(Uri.parse("$SITE/legal/confidentialite")))
        finish()
    }
}
