package je.vu.vuetrack.push

import android.util.Log
import com.google.firebase.messaging.FirebaseMessaging
import je.vu.vuetrack.data.ApiClient
import je.vu.vuetrack.data.SessionStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.tasks.await

object FcmRegistrar {
    data class Result(
        val ok: Boolean,
        val message: String,
    )

    suspend fun registerIfPossible(api: ApiClient, sessionStore: SessionStore): Result {
        val session = sessionStore.tokenFlow.first()
            ?: return Result(false, "Not signed in")
        return try {
            val token = FirebaseMessaging.getInstance().token.await()
            if (token.isNullOrBlank()) {
                return Result(false, "Firebase returned an empty token")
            }
            api.registerFcmToken(session, token)
            Log.i("VueTrackFcm", "Registered FCM token with API")
            Result(true, "Push token registered")
        } catch (err: Exception) {
            val msg = err.message.orEmpty()
            Log.w("VueTrackFcm", "FCM registration skipped: $msg", err)
            val friendly = when {
                msg.contains("SECURITY_EXCEPTION", ignoreCase = true) ||
                    msg.contains("SERVICE_NOT_AVAILABLE", ignoreCase = true) ||
                    msg.contains("FIS_AUTH_ERROR", ignoreCase = true) ||
                    msg.contains("API key", ignoreCase = true) ||
                    msg.contains("FirebaseApp", ignoreCase = true) ||
                    msg.contains("missing", ignoreCase = true) ||
                    msg.contains("invalid", ignoreCase = true) ->
                    "Firebase isn’t configured. Replace apps/android/app/google-services.json with a real Firebase Android app file for package je.vu.vuetrack."
                else -> "FCM failed: ${msg.ifBlank { err.javaClass.simpleName }}"
            }
            Result(false, friendly)
        }
    }
}
