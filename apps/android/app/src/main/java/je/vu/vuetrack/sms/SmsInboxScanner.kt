package je.vu.vuetrack.sms

import android.content.Context
import android.provider.Telephony
import android.util.Log

data class SmsInboxHit(
    val dateMillis: Long,
    val parsed: SmsParseResult,
)

data class SmsScanSummary(
    val messagesScanned: Int,
    val hits: List<SmsInboxHit>,
) {
    val matchingMessages: Int get() = hits.size
    val trackingNumbers: Set<String>
        get() = hits.flatMap { it.parsed.trackingNumbers }.toSet()
}

object SmsInboxScanner {
    /**
     * Scan inbox SMS (newest first while reading). Returns matching hits.
     * Caps to avoid long UI freezes on huge inboxes.
     */
    fun scan(context: Context, limit: Int = 500): SmsScanSummary {
        val hits = mutableListOf<SmsInboxHit>()
        var scanned = 0

        val uri = Telephony.Sms.Inbox.CONTENT_URI
        val projection = arrayOf(
            Telephony.Sms.BODY,
            Telephony.Sms.DATE,
        )

        context.contentResolver.query(
            uri,
            projection,
            null,
            null,
            "${Telephony.Sms.DATE} DESC",
        )?.use { cursor ->
            val bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY)
            val dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE)
            while (cursor.moveToNext() && scanned < limit) {
                scanned += 1
                val body = if (bodyIdx >= 0) cursor.getString(bodyIdx).orEmpty() else ""
                if (body.isBlank()) continue
                val parsed = SmsParser.parse(body)
                if (parsed.trackingNumbers.isEmpty() && parsed.pickupCodes.isEmpty()) continue
                val date = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L
                hits += SmsInboxHit(dateMillis = date, parsed = parsed)
                Log.i(
                    "VueTrackSms",
                    "Inbox hit tracking=${parsed.trackingNumbers} pickup=${parsed.pickupCodes}",
                )
            }
        }

        return SmsScanSummary(
            messagesScanned = scanned,
            hits = hits,
        )
    }
}
