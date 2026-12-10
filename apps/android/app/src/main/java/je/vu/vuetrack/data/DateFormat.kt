package je.vu.vuetrack.data

import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

object DateFormat {
    private val zone: ZoneId = ZoneId.systemDefault()
    private val timeFmt = DateTimeFormatter.ofPattern("HH:mm", Locale.getDefault())
    private val dayMonthFmt = DateTimeFormatter.ofPattern("d MMM", Locale.getDefault())
    private val dayMonthYearFmt = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.getDefault())

    private fun parseInstant(value: String?): Instant? {
        if (value.isNullOrBlank()) return null
        return runCatching { OffsetDateTime.parse(value).toInstant() }
            .recoverCatching { Instant.parse(value) }
            .recoverCatching {
                // Date-only (ETA)
                LocalDate.parse(value).atStartOfDay(zone).toInstant()
            }
            .getOrNull()
    }

    private fun dayLabel(instant: Instant, now: Instant = Instant.now()): String {
        val date = instant.atZone(zone).toLocalDate()
        val today = now.atZone(zone).toLocalDate()
        return when (ChronoUnit.DAYS.between(date, today)) {
            0L -> "Today"
            1L -> "Yesterday"
            else -> {
                val zoned = instant.atZone(zone)
                if (date.year == today.year) zoned.format(dayMonthFmt)
                else zoned.format(dayMonthYearFmt)
            }
        }
    }

    /** e.g. "Today · 16:32", "9 Dec · 16:32" */
    fun formatDateTime(value: String?): String {
        val instant = parseInstant(value) ?: return ""
        val zoned = instant.atZone(zone)
        return "${dayLabel(instant)} · ${zoned.format(timeFmt)}"
    }

    fun formatDate(value: String?): String {
        val instant = parseInstant(value) ?: return ""
        return dayLabel(instant)
    }

    fun formatLastUpdate(value: String?): String {
        val formatted = formatDateTime(value)
        return if (formatted.isEmpty()) "" else "Updated $formatted"
    }
}
