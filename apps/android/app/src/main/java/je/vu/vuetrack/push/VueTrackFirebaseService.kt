package je.vu.vuetrack.push

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import je.vu.vuetrack.MainActivity
import je.vu.vuetrack.R
import je.vu.vuetrack.VueTrackApp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

class VueTrackFirebaseService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Log.i("VueTrackFcm", "New FCM token")
        CoroutineScope(Dispatchers.IO).launch {
            runCatching { registerToken(token) }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val title = message.notification?.title ?: message.data["title"] ?: "VueTrack"
        val body = message.notification?.body ?: message.data["body"] ?: "Parcel update"
        showNotification(title, body, message.data["parcelId"])
    }

    private suspend fun registerToken(token: String) {
        val app = applicationContext as VueTrackApp
        val session = app.sessionStore.tokenFlow.first() ?: return
        app.apiClient.registerFcmToken(session, token)
    }

    private fun showNotification(title: String, body: String, parcelId: String?) {
        val manager = getSystemService(NotificationManager::class.java)
        val channelId = "vuetrack_updates"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(
                    channelId,
                    "Parcel updates",
                    NotificationManager.IMPORTANCE_HIGH,
                ),
            )
        }

        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
            parcelId?.takeIf { it.isNotBlank() }?.let { putExtra("parcelId", it) }
        }
        val pending = PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()

        manager.notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
    }
}
