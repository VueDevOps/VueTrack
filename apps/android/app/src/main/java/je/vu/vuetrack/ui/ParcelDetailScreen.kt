package je.vu.vuetrack.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import je.vu.vuetrack.data.ApiClient
import je.vu.vuetrack.data.DateFormat
import je.vu.vuetrack.data.ParcelDto
import je.vu.vuetrack.data.sortEventsFurthestFirst
import androidx.compose.ui.draw.alpha
import je.vu.vuetrack.data.statusLabel
import je.vu.vuetrack.data.statusTone
import je.vu.vuetrack.data.toneAlpha
import je.vu.vuetrack.data.toneColor
import je.vu.vuetrack.ui.components.StatusPill
import je.vu.vuetrack.ui.theme.TextMuted

@Composable
fun ParcelDetailScreen(
    api: ApiClient,
    sessionToken: String,
    parcelId: String,
    onBack: () -> Unit,
) {
    var parcel by remember { mutableStateOf<ParcelDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(parcelId, sessionToken) {
        try {
            parcel = api.getParcel(sessionToken, parcelId)
        } catch (err: Exception) {
            error = err.message
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back")
            }
            Text("Parcel", fontSize = 22.sp)
        }

        if (error != null) Text(error!!, color = androidx.compose.ui.graphics.Color.Red)
        val current = parcel
        if (current == null) {
            Text("Loading…", color = TextMuted)
            return
        }

        Text(current.label ?: current.trackingNumber, fontSize = 24.sp)
        Text(current.trackingNumber, color = TextMuted)
        StatusPill(current.lastStatus)
        DateFormat.formatLastUpdate(current.lastEventAt ?: current.updatedAt)
            .takeIf { it.isNotEmpty() }
            ?.let { Text(it, color = TextMuted, fontSize = 13.sp) }
        if (!current.pickupCode.isNullOrBlank()) {
            Text("Pickup code: ${current.pickupCode}", fontSize = 16.sp)
        }
        current.snapshot?.servicePoint?.let { sp ->
            Text("Pickup: ${listOfNotNull(sp.name, sp.address).joinToString(" — ")}", color = TextMuted)
        }
        current.snapshot?.estimatedDelivery?.let { eta ->
            val nice = DateFormat.formatDate(eta).ifEmpty { eta }
            Text("ETA: $nice", color = TextMuted)
        }

        Text("Timeline", fontSize = 18.sp, modifier = Modifier.padding(top = 8.dp))
        Text("Furthest along at the top", color = TextMuted, fontSize = 13.sp)

        val events = sortEventsFurthestFirst(current.snapshot?.events.orEmpty())
        events.forEach { event ->
            val tone = statusTone(event.status)
            val color = toneColor(tone)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .alpha(toneAlpha(tone))
                    .padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(
                    modifier = Modifier
                        .padding(top = 6.dp)
                        .size(10.dp)
                        .background(color, CircleShape),
                )
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(statusLabel(event.status), color = color)
                    Text(
                        DateFormat.formatDateTime(event.createdAt).ifEmpty { event.createdAt },
                        color = TextMuted,
                        fontSize = 12.sp,
                    )
                    event.location?.let { Text(it) }
                    event.description?.let { Text(it, color = TextMuted) }
                }
            }
        }
    }
}
