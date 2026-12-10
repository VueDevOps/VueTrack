package je.vu.vuetrack.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.draw.alpha
import je.vu.vuetrack.data.statusLabel
import je.vu.vuetrack.data.statusTone
import je.vu.vuetrack.data.toneAlpha
import je.vu.vuetrack.data.toneColor

@Composable
fun StatusPill(status: String?, modifier: Modifier = Modifier) {
    val tone = statusTone(status)
    val color = toneColor(tone)
    Text(
        text = statusLabel(status),
        color = color,
        fontSize = 12.sp,
        modifier = modifier
            .alpha(toneAlpha(tone))
            .background(color.copy(alpha = 0.16f), RoundedCornerShape(999.dp))
            .padding(horizontal = 10.dp, vertical = 4.dp),
    )
}
