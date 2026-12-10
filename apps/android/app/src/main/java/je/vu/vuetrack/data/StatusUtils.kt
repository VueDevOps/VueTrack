package je.vu.vuetrack.data

import androidx.compose.ui.graphics.Color

enum class StatusTone {
    Early, Muted, Transit, Delivery, Pickup, Done, Problem, Unknown
}

/** Higher = further along. Picked-up stays at the bottom of furthest-first lists. */
private val ranks = mapOf(
    "REGISTERED" to 10,
    "WAITING_FOR_PACKAGE" to 10,
    "ANNOUNCED" to 10,
    "RECEIVED" to 20,
    "PICKED_UP" to 1,
    "COLLECTED" to 1,
    "HANDED_OVER" to 25,
    "IN_TRANSIT" to 40,
    "IN_TRANSPORT" to 40,
    "OUT_FOR_DELIVERY" to 70,
    "AT_PICKUP_POINT" to 80,
    "READY_FOR_PICKUP" to 80,
    "AWAITING_PICKUP" to 80,
    "DELIVERED" to 100,
    "RETURNING" to 15,
    "PROBLEM" to 0,
)

fun normalizeStatus(status: String?): String =
    (status ?: "UNKNOWN").trim().uppercase().replace(Regex("\\s+"), "_")

fun statusRank(status: String?): Int {
    val key = normalizeStatus(status)
    ranks[key]?.let { return it }
    return when {
        key.contains("DELIVER") && !key.contains("OUT_FOR") -> 100
        key.contains("PICKUP") || key.contains("PICK_UP") || key.contains("READY_FOR") -> 80
        key.contains("OUT_FOR") -> 70
        key.contains("TRANSIT") || key.contains("TRANSPORT") -> 40
        key.contains("PICKED") || key.contains("COLLECT") -> 1
        key.contains("RECEIVED") || key.contains("REGISTER") -> 20
        key.contains("RETURN") || key.contains("PROBLEM") || key.contains("FAIL") -> 5
        else -> 30
    }
}

/** True when Helthjem has typically issued a door / pickup code. */
fun isPickupReadyStatus(status: String?): Boolean {
    val key = normalizeStatus(status)
    if (key.contains("DELIVER") && !key.contains("OUT_FOR")) return false
    return key.contains("AT_PICKUP") ||
        key.contains("READY_FOR_PICKUP") ||
        key.contains("AWAITING_PICKUP") ||
        (key.contains("PICKUP") && !key.contains("PICKED_UP"))
}

fun statusTone(status: String?): StatusTone {
    val key = normalizeStatus(status)
    return when {
        key.contains("DELIVER") && !key.contains("OUT_FOR") -> StatusTone.Done
        key.contains("PICKUP") || key.contains("PICK_UP") || key.contains("READY_FOR") ->
            StatusTone.Pickup
        key.contains("OUT_FOR") -> StatusTone.Delivery
        key.contains("TRANSIT") || key.contains("TRANSPORT") -> StatusTone.Transit
        key.contains("PICKED") || key.contains("COLLECT") -> StatusTone.Muted
        key.contains("REGISTER") || key.contains("RECEIVED") || key.contains("ANNOUNCED") ->
            StatusTone.Early
        key.contains("RETURN") || key.contains("PROBLEM") || key.contains("FAIL") ->
            StatusTone.Problem
        else -> StatusTone.Unknown
    }
}

fun statusLabel(status: String?): String =
    normalizeStatus(status)
        .lowercase()
        .split("_")
        .joinToString(" ") { part -> part.replaceFirstChar { it.titlecase() } }

fun toneColor(tone: StatusTone): Color = when (tone) {
    StatusTone.Early -> Color(0xFF8B9BB4)
    StatusTone.Muted -> Color(0xFF5C6B82)
    StatusTone.Transit -> Color(0xFF3B82F6)
    StatusTone.Delivery -> Color(0xFF8B5CF6)
    StatusTone.Pickup -> Color(0xFFF59E0B)
    StatusTone.Done -> Color(0xFF10B981)
    StatusTone.Problem -> Color(0xFFEF4444)
    StatusTone.Unknown -> Color(0xFF8B9BB4)
}

fun toneAlpha(tone: StatusTone): Float = when (tone) {
    StatusTone.Muted -> 0.55f
    StatusTone.Early -> 0.85f
    else -> 1f
}

fun sortParcelsFurthestFirst(parcels: List<ParcelDto>): List<ParcelDto> =
    parcels.sortedWith(
        compareByDescending<ParcelDto> { statusRank(it.lastStatus) }
            .thenByDescending { it.trackingNumber },
    )

fun sortEventsFurthestFirst(events: List<TrackingEventDto>): List<TrackingEventDto> =
    events.sortedWith(
        compareByDescending<TrackingEventDto> { statusRank(it.status) }
            .thenByDescending { it.createdAt },
    )
