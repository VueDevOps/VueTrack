package je.vu.vuetrack

import android.app.Application
import je.vu.vuetrack.data.ApiClient
import je.vu.vuetrack.data.SessionStore
import je.vu.vuetrack.sms.SmsIngestor

class VueTrackApp : Application() {
    lateinit var apiClient: ApiClient
        private set
    lateinit var sessionStore: SessionStore
        private set
    lateinit var smsIngestor: SmsIngestor
        private set

    override fun onCreate() {
        super.onCreate()
        apiClient = ApiClient()
        sessionStore = SessionStore(this)
        smsIngestor = SmsIngestor(apiClient, sessionStore)
    }
}
