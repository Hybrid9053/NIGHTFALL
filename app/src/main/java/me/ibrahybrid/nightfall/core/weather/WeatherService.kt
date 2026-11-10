package me.ibrahybrid.nightfall.core.weather

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.*
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class Weather(val place: String, val tempC: Double, val feelsC: Double, val code: Int, val maxC: Double?, val minC: Double?, val rainChance: Int?, val fetchedAt: Long) {
    val description: String get() = describe(code)
}

data class Place(val label: String, val lat: Double, val lon: Double)

/**
 * Open-Meteo: free, no API key, no account. Only the city coordinates you chose are sent;
 * NIGHTFALL never uses GPS / location permission.
 */
class WeatherService {
    private val json = Json { ignoreUnknownKeys = true }
    @Volatile private var cache: Weather? = null

    suspend fun geocode(query: String): Place? = withContext(Dispatchers.IO) {
        val url = "https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=" + URLEncoder.encode(query.trim(), "UTF-8")
        val root = json.parseToJsonElement(get(url)).jsonObject
        val r = root["results"]?.jsonArray?.firstOrNull()?.jsonObject ?: return@withContext null
        val name = r["name"]?.jsonPrimitive?.content ?: query
        val country = r["country"]?.jsonPrimitive?.contentOrNull
        Place(listOfNotNull(name, country).joinToString(", "), r["latitude"]!!.jsonPrimitive.double, r["longitude"]!!.jsonPrimitive.double)
    }

    suspend fun current(place: String, lat: Double, lon: Double, maxAgeMs: Long = 30 * 60 * 1000): Weather = withContext(Dispatchers.IO) {
        cache?.let { if (it.place == place && System.currentTimeMillis() - it.fetchedAt < maxAgeMs) return@withContext it }
        val url = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
            "&current=temperature_2m,apparent_temperature,weather_code" +
            "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto"
        val root = json.parseToJsonElement(get(url)).jsonObject
        val cur = root["current"]!!.jsonObject
        val daily = root["daily"]?.jsonObject
        fun d(k: String) = daily?.get(k)?.jsonArray?.firstOrNull()?.jsonPrimitive?.doubleOrNull
        Weather(
            place = place,
            tempC = cur["temperature_2m"]!!.jsonPrimitive.double,
            feelsC = cur["apparent_temperature"]?.jsonPrimitive?.doubleOrNull ?: cur["temperature_2m"]!!.jsonPrimitive.double,
            code = cur["weather_code"]?.jsonPrimitive?.intOrNull ?: 0,
            maxC = d("temperature_2m_max"), minC = d("temperature_2m_min"),
            rainChance = d("precipitation_probability_max")?.toInt(),
            fetchedAt = System.currentTimeMillis(),
        ).also { cache = it }
    }

    fun cached(): Weather? = cache

    private fun get(url: String): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 10_000; c.readTimeout = 10_000
        c.setRequestProperty("User-Agent", "NIGHTFALL-Android")
        try {
            if (c.responseCode !in 200..299) error("Weather service returned ${c.responseCode}")
            return c.inputStream.bufferedReader().use { it.readText() }
        } finally { c.disconnect() }
    }
}

fun describe(code: Int): String = when (code) {
    0 -> "Clear sky"
    1 -> "Mainly clear"
    2 -> "Partly cloudy"
    3 -> "Overcast"
    45, 48 -> "Fog"
    51, 53, 55 -> "Drizzle"
    56, 57 -> "Freezing drizzle"
    61 -> "Light rain"
    63 -> "Rain"
    65 -> "Heavy rain"
    66, 67 -> "Freezing rain"
    71, 73, 75, 77 -> "Snow"
    80, 81 -> "Rain showers"
    82 -> "Heavy showers"
    85, 86 -> "Snow showers"
    95 -> "Thunderstorm"
    96, 99 -> "Thunderstorm with hail"
    else -> "—"
}
