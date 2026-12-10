package je.vu.vuetrack.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val BgDark = Color(0xFF020305)
val BgPanel = Color(0xFF0A0E17)
val TextMain = Color(0xFFE2E8F0)
val TextMuted = Color(0xFF8B9BB4)
val AccentBlue = Color(0xFF3B82F6)
val AccentViolet = Color(0xFF8B5CF6)
val AccentGreen = Color(0xFF10B981)
val Danger = Color(0xFFEF4444)

private val VueTrackColors = darkColorScheme(
    primary = AccentBlue,
    secondary = AccentViolet,
    tertiary = AccentGreen,
    background = BgDark,
    surface = BgPanel,
    onPrimary = Color.White,
    onSecondary = Color.White,
    onBackground = TextMain,
    onSurface = TextMain,
    error = Danger,
)

@Composable
fun VueTrackTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = VueTrackColors,
        content = content,
    )
}
