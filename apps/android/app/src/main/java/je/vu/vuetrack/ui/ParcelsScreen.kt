package je.vu.vuetrack.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import je.vu.vuetrack.data.ApiClient
import je.vu.vuetrack.data.DateFormat
import je.vu.vuetrack.data.ParcelDto
import je.vu.vuetrack.data.sortParcelsFurthestFirst
import je.vu.vuetrack.ui.components.StatusPill
import je.vu.vuetrack.ui.theme.BgPanel
import je.vu.vuetrack.ui.theme.Danger
import je.vu.vuetrack.ui.theme.TextMuted
import kotlinx.coroutines.launch

@Composable
fun ParcelsScreen(
    api: ApiClient,
    sessionToken: String,
    onOpenParcel: (String) -> Unit,
    onOpenSettings: () -> Unit,
) {
    var parcels by remember { mutableStateOf<List<ParcelDto>>(emptyList()) }
    var tracking by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    val scope = rememberCoroutineScope()

    fun refresh() {
        scope.launch {
            loading = true
            error = null
            try {
                parcels = sortParcelsFurthestFirst(api.listParcels(sessionToken))
            } catch (err: Exception) {
                error = err.message
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(sessionToken) { refresh() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Parcels", fontSize = 28.sp)
            IconButton(onClick = onOpenSettings) {
                Icon(Icons.Outlined.Settings, contentDescription = "Settings")
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedTextField(
                value = tracking,
                onValueChange = { tracking = it },
                label = { Text("Tracking number") },
                singleLine = true,
                modifier = Modifier.weight(1f),
            )
            Button(
                onClick = {
                    scope.launch {
                        try {
                            api.addParcel(sessionToken, tracking.trim())
                            tracking = ""
                            refresh()
                        } catch (err: Exception) {
                            error = err.message
                        }
                    }
                },
                enabled = tracking.length >= 8,
            ) {
                Text("Track")
            }
        }

        if (error != null) Text(error!!, color = Danger)
        if (loading) Text("Loading…", color = TextMuted)

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(parcels, key = { it.id }) { parcel ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = BgPanel),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { onOpenParcel(parcel.id) },
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(parcel.label ?: parcel.trackingNumber, fontSize = 16.sp)
                            Text(parcel.trackingNumber, color = TextMuted, fontSize = 13.sp)
                            if (!parcel.pickupCode.isNullOrBlank()) {
                                Text("Pickup: ${parcel.pickupCode}", color = TextMuted, fontSize = 13.sp)
                            }
                            StatusPill(parcel.lastStatus)
                            DateFormat.formatLastUpdate(parcel.lastEventAt ?: parcel.updatedAt)
                                .takeIf { it.isNotEmpty() }
                                ?.let { Text(it, color = TextMuted, fontSize = 12.sp) }
                        }
                        IconButton(
                            onClick = {
                                scope.launch {
                                    try {
                                        api.deleteParcel(sessionToken, parcel.id)
                                        refresh()
                                    } catch (err: Exception) {
                                        error = err.message
                                    }
                                }
                            },
                        ) {
                            Icon(Icons.Outlined.Delete, contentDescription = "Remove", tint = Danger.copy(alpha = 0.85f))
                        }
                    }
                }
            }
        }
    }
}
