package je.vu.vuetrack.data

import kotlinx.serialization.Serializable

@Serializable
data class UserDto(
    val id: String,
    val email: String,
    val name: String = "",
)

@Serializable
data class MeResponse(val user: UserDto)

@Serializable
data class MobileVerifyResponse(
    val token: String,
    val user: UserDto,
)

@Serializable
data class TrackingEventDto(
    val createdAt: String,
    val status: String? = null,
    val location: String? = null,
    val description: String? = null,
)

@Serializable
data class ServicePointDto(
    val name: String? = null,
    val address: String? = null,
)

@Serializable
data class TrackingSnapshotDto(
    val trackingNumber: String,
    val status: String,
    val estimatedDelivery: String? = null,
    val servicePoint: ServicePointDto? = null,
    val events: List<TrackingEventDto> = emptyList(),
    val url: String = "",
)

@Serializable
data class ParcelDto(
    val id: String,
    val trackingNumber: String,
    val label: String? = null,
    val pickupCode: String? = null,
    val lastStatus: String? = null,
    val lastEventAt: String? = null,
    val snapshot: TrackingSnapshotDto? = null,
    val updatedAt: String? = null,
)

@Serializable
data class ParcelsResponse(val parcels: List<ParcelDto>)

@Serializable
data class MagicLinkMetadata(
    val platform: String = "android",
)

@Serializable
data class MagicLinkRequest(
    val email: String,
    val callbackURL: String,
    val errorCallbackURL: String? = null,
    val metadata: MagicLinkMetadata = MagicLinkMetadata(),
)

@Serializable
data class AddParcelRequest(
    val trackingNumber: String,
    val label: String? = null,
    val pickupCode: String? = null,
)

@Serializable
data class PatchParcelRequest(
    val pickupCode: String? = null,
    val label: String? = null,
)

@Serializable
data class RegisterDeviceRequest(
    val channel: String = "fcm",
    val endpointOrToken: String,
)

@Serializable
data class MobileVerifyRequest(
    val token: String,
)

@Serializable
data class MobileCodeRequest(
    val email: String,
)

@Serializable
data class MobileCodeVerifyRequest(
    val email: String,
    val code: String,
)
