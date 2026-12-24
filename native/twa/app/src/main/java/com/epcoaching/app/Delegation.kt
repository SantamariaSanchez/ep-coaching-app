package com.epcoaching.app

import com.google.androidbrowserhelper.locationdelegation.LocationDelegationExtraCommandHandler
import com.google.androidbrowserhelper.trusted.DelegationService

/** Notifications et localisation passent par l'appli : elles se règlent dans les réglages du téléphone. */
class Delegation : DelegationService() {
    override fun onCreate() {
        super.onCreate()
        registerExtraCommandHandler(LocationDelegationExtraCommandHandler())
    }
}
