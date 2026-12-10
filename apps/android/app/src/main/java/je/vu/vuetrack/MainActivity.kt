package je.vu.vuetrack

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import je.vu.vuetrack.push.FcmRegistrar
import je.vu.vuetrack.ui.ParcelDetailScreen
import je.vu.vuetrack.ui.ParcelsScreen
import je.vu.vuetrack.ui.SettingsScreen
import je.vu.vuetrack.ui.SignInScreen
import je.vu.vuetrack.ui.theme.BgDark
import je.vu.vuetrack.ui.theme.VueTrackTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var pendingAuthUri by mutableStateOf<Uri?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        pendingAuthUri = intent?.data

        val app = application as VueTrackApp

        setContent {
            VueTrackTheme {
                val navController = rememberNavController()
                val snackbar = remember { SnackbarHostState() }
                val scope = rememberCoroutineScope()
                val token by app.sessionStore.tokenFlow.collectAsState(initial = null)
                val email by app.sessionStore.emailFlow.collectAsState(initial = null)

                LaunchedEffect(pendingAuthUri) {
                    val uri = pendingAuthUri ?: return@LaunchedEffect
                    val magicToken = uri.getQueryParameter("token")
                    if (!magicToken.isNullOrBlank()) {
                        try {
                            val result = app.apiClient.verifyMagicToken(magicToken)
                            app.sessionStore.saveSession(result.token, result.user.email)
                            FcmRegistrar.registerIfPossible(app.apiClient, app.sessionStore)
                            snackbar.showSnackbar("Signed in as ${result.user.email}")
                        } catch (err: Exception) {
                            snackbar.showSnackbar(err.message ?: "Magic link failed")
                        }
                    }
                    pendingAuthUri = null
                }

                LaunchedEffect(token) {
                    if (!token.isNullOrBlank()) {
                        // Best-effort; placeholder google-services.json will no-op with a log.
                        FcmRegistrar.registerIfPossible(app.apiClient, app.sessionStore)
                    }
                }

                Scaffold(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(BgDark),
                    snackbarHost = { SnackbarHost(snackbar) },
                    containerColor = BgDark,
                ) { padding ->
                    NavHost(
                        navController = navController,
                        startDestination = if (token.isNullOrBlank()) "sign_in" else "parcels",
                        modifier = Modifier.padding(padding),
                    ) {
                        composable("sign_in") {
                            SignInScreen(
                                api = app.apiClient,
                                onVerified = { sessionToken, userEmail ->
                                    app.sessionStore.saveSession(sessionToken, userEmail)
                                    runCatching {
                                        FcmRegistrar.registerIfPossible(app.apiClient, app.sessionStore)
                                    }
                                    snackbar.showSnackbar("Signed in as $userEmail")
                                },
                            )
                        }
                        composable("parcels") {
                            val session = token
                            if (session.isNullOrBlank()) {
                                LaunchedEffect(Unit) {
                                    navController.navigate("sign_in") {
                                        popUpTo(0)
                                    }
                                }
                            } else {
                                ParcelsScreen(
                                    api = app.apiClient,
                                    sessionToken = session,
                                    onOpenParcel = { id -> navController.navigate("parcel/$id") },
                                    onOpenSettings = { navController.navigate("settings") },
                                )
                            }
                        }
                        composable(
                            "parcel/{id}",
                            arguments = listOf(navArgument("id") { type = NavType.StringType }),
                        ) { entry ->
                            val session = token ?: return@composable
                            ParcelDetailScreen(
                                api = app.apiClient,
                                sessionToken = session,
                                parcelId = entry.arguments?.getString("id").orEmpty(),
                                onBack = { navController.popBackStack() },
                            )
                        }
                        composable("settings") {
                            SettingsScreen(
                                email = email,
                                sessionStore = app.sessionStore,
                                onBack = { navController.popBackStack() },
                                onSignedOut = {
                                    scope.launch {
                                        navController.navigate("sign_in") {
                                            popUpTo(0)
                                        }
                                    }
                                },
                            )
                        }
                    }
                }

                LaunchedEffect(token) {
                    if (token.isNullOrBlank()) {
                        navController.navigate("sign_in") { popUpTo(0) }
                    } else {
                        navController.navigate("parcels") { popUpTo(0) }
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        pendingAuthUri = intent.data
    }
}
