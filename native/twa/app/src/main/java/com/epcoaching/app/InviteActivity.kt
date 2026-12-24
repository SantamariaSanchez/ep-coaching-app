package com.epcoaching.app

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.text.Editable
import android.text.TextWatcher
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowInsets
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ListView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts

/** Inviter une amie : les contacts restent sur le téléphone, rien n'est envoyé au site. */
class InviteActivity : ComponentActivity() {
    private data class Person(val name: String, val number: String) { override fun toString() = name }

    private val ask = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (ok) show() else message(null) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED) show()
        else if (savedInstanceState == null) ask.launch(Manifest.permission.READ_CONTACTS)
    }

    private fun show() {
        val people = LinkedHashMap<String, Person>()
        contentResolver.query(Phone.CONTENT_URI, arrayOf(Phone.DISPLAY_NAME_PRIMARY, Phone.NUMBER), null, null, "${Phone.STARRED} DESC, ${Phone.DISPLAY_NAME_PRIMARY} COLLATE LOCALIZED ASC")?.use {
            while (it.moveToNext()) {
                val name = it.getString(0) ?: continue
                people.getOrPut(name) { Person(name, it.getString(1) ?: "") }
            }
        }
        val dp = resources.displayMetrics.density
        val adapter = ArrayAdapter(this, android.R.layout.simple_list_item_1, people.values.toList())
        val search = EditText(this).apply {
            hint = "Rechercher"
            isSingleLine = true
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
            setPadding((20 * dp).toInt(), (18 * dp).toInt(), (20 * dp).toInt(), (18 * dp).toInt())
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
                override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = adapter.filter.filter(s)
                override fun afterTextChanged(s: Editable?) {}
            })
        }
        val list = ListView(this).apply {
            this.adapter = adapter
            divider = null
            setOnItemClickListener { _, _, i, _ -> adapter.getItem(i)?.let { message(it.number) } }
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(search, MATCH_PARENT, (60 * dp).toInt())
            addView(list, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
            setOnApplyWindowInsetsListener { v, insets ->
                if (android.os.Build.VERSION.SDK_INT >= 30) {
                    val b = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                    v.setPadding(b.left, b.top, b.right, b.bottom)
                }
                insets
            }
        })
    }

    /** Le message s'ouvre dans son appli de SMS : c'est la personne qui envoie. */
    private fun message(number: String?) {
        val text = "Regarde l'appli que j'utilise pour la muscu : $SITE/s/ami/auth/client"
        val sms = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:${Uri.encode(number.orEmpty())}")).putExtra("sms_body", text)
        val share = Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)
        try { startActivity(if (number.isNullOrBlank()) share else sms) } catch (_: ActivityNotFoundException) { startActivity(share) }
        finish()
    }
}
