package je.vu.vuetrack.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import android.util.Log
import je.vu.vuetrack.VueTrackApp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        val body = messages.joinToString(separator = "") { it.messageBody.orEmpty() }
        if (body.isBlank()) return

        val parsed = SmsParser.parse(body)
        if (parsed.trackingNumbers.isEmpty() && parsed.pickupCodes.isEmpty()) return

        Log.i("VueTrackSms", "Parsed SMS tracking=${parsed.trackingNumbers} pickup=${parsed.pickupCodes}")
        val pending = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                (context.applicationContext as VueTrackApp).smsIngestor.handle(parsed)
            } catch (err: Exception) {
                Log.e("VueTrackSms", "Ingest failed", err)
            } finally {
                pending.finish()
            }
        }
    }
}
