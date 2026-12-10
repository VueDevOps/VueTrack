package je.vu.vuetrack.data

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.defaultRequest
import io.ktor.client.request.delete
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.patch
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import je.vu.vuetrack.BuildConfig
import kotlinx.serialization.json.Json

class ApiException(message: String) : Exception(message)

class ApiClient(
    private val baseUrl: String = BuildConfig.API_BASE_URL,
) {
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    private val client = HttpClient(Android) {
        expectSuccess = false
        install(ContentNegotiation) {
            json(json)
        }
        defaultRequest {
            url(baseUrl)
        }
    }

    private suspend fun ensureSuccess(response: HttpResponse): HttpResponse {
        if (!response.status.isSuccess()) {
            val body = runCatching { response.bodyAsText() }.getOrDefault("")
            val message = runCatching {
                json.parseToJsonElement(body).toString()
            }.getOrDefault(body.ifBlank { "HTTP ${response.status.value}" })
            // Prefer API message field when present
            val parsedMessage = Regex("\"message\"\\s*:\\s*\"([^\"]+)\"").find(body)?.groupValues?.get(1)
            throw ApiException(parsedMessage ?: "Request failed (${response.status.value}): $message")
        }
        return response
    }

    suspend fun requestMobileCode(email: String) {
        val response = client.post("/v1/auth/mobile/request") {
            contentType(ContentType.Application.Json)
            setBody(MobileCodeRequest(email = email))
        }
        ensureSuccess(response)
    }

    suspend fun verifyMobileCode(email: String, code: String): MobileVerifyResponse {
        val response = client.post("/v1/auth/mobile/verify") {
            contentType(ContentType.Application.Json)
            setBody(MobileCodeVerifyRequest(email = email, code = code))
        }
        ensureSuccess(response)
        return response.body()
    }

    suspend fun verifyMagicToken(token: String): MobileVerifyResponse {
        val response = client.post("/v1/auth/mobile/verify") {
            contentType(ContentType.Application.Json)
            setBody(MobileVerifyRequest(token = token))
        }
        ensureSuccess(response)
        return response.body()
    }

    suspend fun me(sessionToken: String): MeResponse {
        val response = client.get("/v1/me") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
        }
        ensureSuccess(response)
        return response.body()
    }

    suspend fun listParcels(sessionToken: String): List<ParcelDto> {
        val response = client.get("/v1/parcels") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
        }
        ensureSuccess(response)
        return response.body<ParcelsResponse>().parcels
    }

    suspend fun getParcel(sessionToken: String, id: String): ParcelDto {
        val response = client.get("/v1/parcels/$id") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
        }
        ensureSuccess(response)
        return response.body()
    }

    suspend fun addParcel(
        sessionToken: String,
        trackingNumber: String,
        label: String? = null,
        pickupCode: String? = null,
    ): ParcelDto {
        val response = client.post("/v1/parcels") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
            contentType(ContentType.Application.Json)
            setBody(AddParcelRequest(trackingNumber, label, pickupCode))
        }
        ensureSuccess(response)
        return response.body()
    }

    suspend fun patchParcel(
        sessionToken: String,
        id: String,
        pickupCode: String? = null,
        label: String? = null,
    ): ParcelDto {
        val response = client.patch("/v1/parcels/$id") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
            contentType(ContentType.Application.Json)
            setBody(PatchParcelRequest(pickupCode = pickupCode, label = label))
        }
        ensureSuccess(response)
        return response.body()
    }

    suspend fun deleteParcel(sessionToken: String, id: String) {
        val response = client.delete("/v1/parcels/$id") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
        }
        ensureSuccess(response)
    }

    suspend fun registerFcmToken(sessionToken: String, fcmToken: String) {
        val response = client.post("/v1/devices") {
            header(HttpHeaders.Authorization, "Bearer $sessionToken")
            contentType(ContentType.Application.Json)
            setBody(RegisterDeviceRequest(channel = "fcm", endpointOrToken = fcmToken))
        }
        ensureSuccess(response)
    }
}
