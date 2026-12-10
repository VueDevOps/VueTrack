package je.vu.vuetrack.sms

data class SmsParseResult(
    val trackingNumbers: List<String> = emptyList(),
    val pickupCodes: List<String> = emptyList(),
)

object SmsParser {
    // Helthjem-style SSCC / tracking refs often start with 37 and are 18 digits.
    private val trackingRegex = Regex("""\b(37\d{16})\b""")

    // Prefer explicit pickup-code language — bare "kode"/"code" matches too many unrelated SMS.
    private val pickupNearKeyword = Regex(
        """(?i)(?:hentekode|hente\s*kode|pickup(?:\s*code)?|door\s*code|låskode|laskode|pin\s*kode)\s*[:\-]?\s*([A-Z0-9]{4,10})""",
    )

    private val helthjemHint = Regex("""(?i)helthjem|hentested|hentekode|postnord|porterbuddy""")

    fun parse(body: String): SmsParseResult {
        val tracking = trackingRegex.findAll(body).map { it.groupValues[1] }.distinct().toList()
        val pickup = pickupNearKeyword.findAll(body)
            .map { it.groupValues[1].uppercase() }
            .filter { it.length in 4..10 && !it.all { ch -> ch.isDigit() && it.length == 18 } }
            .distinct()
            .toList()
        val looksRelevant =
            helthjemHint.containsMatchIn(body) || tracking.isNotEmpty() || pickup.isNotEmpty()
        if (!looksRelevant) return SmsParseResult()
        return SmsParseResult(trackingNumbers = tracking, pickupCodes = pickup)
    }
}
