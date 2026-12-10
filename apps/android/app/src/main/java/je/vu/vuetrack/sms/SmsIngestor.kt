package je.vu.vuetrack.sms

import android.content.Context
import android.util.Log
import je.vu.vuetrack.data.ApiClient
import je.vu.vuetrack.data.ApiException
import je.vu.vuetrack.data.ParcelDto
import je.vu.vuetrack.data.SessionStore
import je.vu.vuetrack.data.isPickupReadyStatus
import je.vu.vuetrack.data.statusRank
import kotlinx.coroutines.flow.first

data class SmsIngestSummary(
    val added: Int = 0,
    val updatedPickup: Int = 0,
    val skipped: Int = 0,
    val errors: Int = 0,
)

class SmsIngestor(
    private val api: ApiClient,
    private val sessionStore: SessionStore,
) {
    suspend fun handle(parsed: SmsParseResult): SmsIngestSummary {
        val token = sessionStore.tokenFlow.first() ?: return SmsIngestSummary(errors = 1)
        var added = 0
        var updatedPickup = 0
        var skipped = 0
        var errors = 0
        val pickup = parsed.pickupCodes.firstOrNull()

        for (tracking in parsed.trackingNumbers) {
            try {
                // Never invent a pickup code on create — Helthjem often texts tracking
                // before a door code exists. Attach pickup only after status is ready.
                val created = api.addParcel(token, tracking, pickupCode = null)
                added += 1
                Log.i("VueTrackSms", "Added parcel $tracking")
                if (pickup != null && maybeSetPickup(token, created, pickup)) {
                    updatedPickup += 1
                }
            } catch (err: ApiException) {
                val already = err.message?.contains("already tracked", ignoreCase = true) == true
                if (already) {
                    if (pickup != null) {
                        try {
                            val match = api.listParcels(token)
                                .firstOrNull { it.trackingNumber == tracking }
                            if (match != null && maybeSetPickup(token, match, pickup)) {
                                updatedPickup += 1
                            } else {
                                skipped += 1
                            }
                        } catch (patchErr: Exception) {
                            errors += 1
                            Log.w("VueTrackSms", "Pickup update failed for $tracking", patchErr)
                        }
                    } else {
                        skipped += 1
                    }
                } else {
                    errors += 1
                    Log.w("VueTrackSms", "Could not add $tracking: ${err.message}")
                }
            } catch (err: Exception) {
                errors += 1
                Log.w("VueTrackSms", "Could not add $tracking", err)
            }
        }

        // Pickup-only SMS: only attach to parcels that are actually ready for pickup.
        if (parsed.trackingNumbers.isEmpty() && pickup != null) {
            try {
                val target = api.listParcels(token)
                    .filter { it.pickupCode.isNullOrBlank() && isPickupReadyStatus(it.lastStatus) }
                    .maxByOrNull { statusRank(it.lastStatus) }
                if (target != null && maybeSetPickup(token, target, pickup)) {
                    updatedPickup += 1
                    Log.i("VueTrackSms", "Attached pickup $pickup to ${target.trackingNumber}")
                } else {
                    skipped += 1
                    Log.i(
                        "VueTrackSms",
                        "Skipped pickup $pickup — no ready-for-pickup parcel without a code",
                    )
                }
            } catch (err: Exception) {
                errors += 1
                Log.w("VueTrackSms", "Pickup-only attach failed", err)
            }
        }

        return SmsIngestSummary(
            added = added,
            updatedPickup = updatedPickup,
            skipped = skipped,
            errors = errors,
        )
    }

    private suspend fun maybeSetPickup(
        token: String,
        parcel: ParcelDto,
        pickup: String,
    ): Boolean {
        if (!parcel.pickupCode.isNullOrBlank()) return false
        if (!isPickupReadyStatus(parcel.lastStatus)) {
            Log.i(
                "VueTrackSms",
                "Not attaching pickup $pickup to ${parcel.trackingNumber} (status=${parcel.lastStatus})",
            )
            return false
        }
        api.patchParcel(token, parcel.id, pickupCode = pickup)
        Log.i("VueTrackSms", "Set pickup $pickup on ${parcel.trackingNumber}")
        return true
    }

    /**
     * Scan SMS inbox and ingest matching tracking / pickup codes.
     * Oldest matches first so pickup-only SMS can attach after packages are added.
     */
    suspend fun scanInbox(context: Context, limit: Int = 500): String {
        val summary = SmsInboxScanner.scan(context, limit)
        if (summary.matchingMessages == 0) {
            return "Scanned ${summary.messagesScanned} messages — no Helthjem tracking found"
        }

        var added = 0
        var updatedPickup = 0
        var skipped = 0
        var errors = 0
        val seenTracking = linkedSetOf<String>()

        for (hit in summary.hits.sortedBy { it.dateMillis }) {
            val tracking = hit.parsed.trackingNumbers.filter { seenTracking.add(it) }
            val parsed = hit.parsed.copy(trackingNumbers = tracking)
            if (parsed.trackingNumbers.isEmpty() && parsed.pickupCodes.isEmpty()) continue
            val result = handle(parsed)
            added += result.added
            updatedPickup += result.updatedPickup
            skipped += result.skipped
            errors += result.errors
        }

        return buildString {
            append("Scanned ${summary.messagesScanned} messages")
            append(" · ${summary.matchingMessages} matches")
            append(" · ${summary.trackingNumbers.size} tracking nos")
            append(" · added $added")
            if (updatedPickup > 0) append(" · pickup updated $updatedPickup")
            if (skipped > 0) append(" · skipped $skipped")
            if (errors > 0) append(" · errors $errors")
        }
    }
}
