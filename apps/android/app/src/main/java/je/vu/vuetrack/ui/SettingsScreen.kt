package je.vu.vuetrack.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import je.vu.vuetrack.VueTrackApp
import je.vu.vuetrack.data.SessionStore
import je.vu.vuetrack.push.FcmRegistrar
import je.vu.vuetrack.ui.theme.AccentGreen
import je.vu.vuetrack.ui.theme.TextMuted
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun SettingsScreen(
    email: String?,
    sessionStore: SessionStore,
    onBack: () -> Unit,
    onSignedOut: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var smsGranted by remember {
        mutableStateOf(hasSmsPermissions(context))
    }
    var status by remember { mutableStateOf<String?>(null) }
    var scanning by remember { mutableStateOf(false) }
    var pendingScan by remember { mutableStateOf(false) }

    fun runInboxScan() {
        scanning = true
        status = "Scanning SMS inbox…"
        scope.launch {
            try {
                val app = context.applicationContext as VueTrackApp
                val message = withContext(Dispatchers.IO) {
                    app.smsIngestor.scanInbox(context)
                }
                status = message
            } catch (err: Exception) {
                status = err.message ?: "SMS scan failed"
            } finally {
                scanning = false
            }
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { result ->
        smsGranted = hasSmsPermissions(context)
        val granted = result[Manifest.permission.READ_SMS] == true ||
            result[Manifest.permission.RECEIVE_SMS] == true
        if (pendingScan && smsGranted) {
            pendingScan = false
            runInboxScan()
        } else {
            status = if (granted || smsGranted) {
                "SMS permission granted"
            } else {
                "SMS permission denied"
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        IconButton(onClick = onBack) {
            Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back")
        }
        Text("Settings", fontSize = 28.sp)
        Text("Signed in as ${email ?: "…"}", color = TextMuted)

        Text("SMS auto-add", fontSize = 18.sp)
        Text(
            "New Helthjem-like SMS can auto-add tracking numbers and pickup codes. You can also scan older messages.",
            color = TextMuted,
        )
        Text(
            if (smsGranted) "SMS access: on" else "SMS access: off",
            color = if (smsGranted) AccentGreen else TextMuted,
        )
        Button(
            onClick = {
                permissionLauncher.launch(smsPermissionList())
            },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (smsGranted) "SMS permission OK" else "Enable SMS permission")
        }
        OutlinedButton(
            enabled = !scanning,
            onClick = {
                if (smsGranted) {
                    runInboxScan()
                } else {
                    pendingScan = true
                    permissionLauncher.launch(smsPermissionList())
                }
            },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (scanning) "Scanning…" else "Scan messages for packages")
        }

        Text("Push notifications", fontSize = 18.sp)
        Text(
            "Registers this phone with Firebase Cloud Messaging for parcel alerts.",
            color = TextMuted,
        )
        Button(
            onClick = {
                scope.launch {
                    val app = context.applicationContext as VueTrackApp
                    val result = FcmRegistrar.registerIfPossible(app.apiClient, sessionStore)
                    status = result.message
                }
            },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text("Register push token")
        }

        if (status != null) {
            Text(
                status!!,
                color = if (
                    status!!.startsWith("Push token") ||
                    status!!.contains("added")
                ) {
                    AccentGreen
                } else {
                    TextMuted
                },
            )
        }

        Button(
            onClick = {
                scope.launch {
                    sessionStore.clear()
                    onSignedOut()
                }
            },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text("Sign out")
        }
    }
}

private fun smsPermissionList(): Array<String> = buildList {
    add(Manifest.permission.RECEIVE_SMS)
    add(Manifest.permission.READ_SMS)
    if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
}.toTypedArray()

private fun hasSmsPermissions(context: android.content.Context): Boolean {
    val read = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) ==
        PackageManager.PERMISSION_GRANTED
    val receive = ContextCompat.checkSelfPermission(context, Manifest.permission.RECEIVE_SMS) ==
        PackageManager.PERMISSION_GRANTED
    return read || receive
}
