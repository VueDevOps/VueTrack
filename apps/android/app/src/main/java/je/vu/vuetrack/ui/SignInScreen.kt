package je.vu.vuetrack.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import je.vu.vuetrack.data.ApiClient
import je.vu.vuetrack.ui.theme.AccentGreen
import je.vu.vuetrack.ui.theme.Danger
import je.vu.vuetrack.ui.theme.TextMuted
import kotlinx.coroutines.launch

@Composable
fun SignInScreen(
    api: ApiClient,
    onVerified: suspend (sessionToken: String, email: String) -> Unit,
) {
    var email by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var sent by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("> VueTrack_", color = AccentGreen, fontFamily = FontFamily.Monospace)
        Text("Sign in", fontSize = 28.sp)
        Text(
            "We’ll email a 6-digit code. No link tapping required.",
            color = TextMuted,
        )

        if (!sent) {
            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            )
            Button(
                enabled = !loading && email.contains("@"),
                onClick = {
                    loading = true
                    error = null
                    scope.launch {
                        try {
                            api.requestMobileCode(email.trim())
                            sent = true
                        } catch (err: Exception) {
                            error = err.message ?: "Could not send code"
                        } finally {
                            loading = false
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(if (loading) "Sending…" else "Email code")
            }
        } else {
            Text("Code sent to $email", color = TextMuted)
            OutlinedTextField(
                value = code,
                onValueChange = { code = it.filter { ch -> ch.isDigit() }.take(6) },
                label = { Text("6-digit code") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            )
            Button(
                enabled = !loading && code.length == 6,
                onClick = {
                    loading = true
                    error = null
                    scope.launch {
                        try {
                            val result = api.verifyMobileCode(email.trim(), code)
                            onVerified(result.token, result.user.email)
                        } catch (err: Exception) {
                            error = err.message ?: "Invalid code"
                        } finally {
                            loading = false
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(if (loading) "Signing in…" else "Sign in")
            }
            OutlinedButton(
                onClick = {
                    sent = false
                    code = ""
                    error = null
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Use a different email")
            }
        }

        if (error != null) {
            Text(error!!, color = Danger)
        }
    }
}
