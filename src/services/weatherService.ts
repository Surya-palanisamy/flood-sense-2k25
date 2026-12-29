// Live weather from Open-Meteo (no API key), via our backend /api/weather/current
// with a direct Open-Meteo fallback. The previous OpenWeatherMap key was invalid
// (401), which silently forced fake fallback data (rainfall stuck at 25mm).

export interface WeatherData {
  temp: number
  condition: string
  humidity: number
  rainfall: number
  rainfallToday?: number
  precipitationProbability?: number
  windSpeed?: number
  weatherCode?: number
  icon: string
  location: string
  coordinates?: {
    lat: number
    lon: number
  }
  updatedAt?: string
  source?: string
}

export interface Coordinates {
  lat: number
  lon: number
}

// Get user's current location (falls back to Chennai when denied/unavailable)
export function getCurrentLocation(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by your browser"))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        })
      },
      (error) => {
        console.error("Error getting location:", error)
        resolve({ lat: 13.0827, lon: 80.2707 })
      },
      { timeout: 10000, enableHighAccuracy: true },
    )
  })
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Nearest known city name (no external geocoding API/key needed)
export async function getCityFromCoordinates(lat: number, lon: number): Promise<string> {
  const cities = [
    { name: "Chennai", lat: 13.0827, lon: 80.2707 },
    { name: "Coimbatore", lat: 11.0168, lon: 76.9558 },
    { name: "Madurai", lat: 9.9252, lon: 78.1198 },
    { name: "Tiruchirappalli", lat: 10.7905, lon: 78.7047 },
    { name: "Salem", lat: 11.6643, lon: 78.146 },
    { name: "Tirunelveli", lat: 8.7139, lon: 77.7567 },
    { name: "Vellore", lat: 12.9165, lon: 79.1325 },
    { name: "Thanjavur", lat: 10.787, lon: 79.1378 },
  ]
  let closest = cities[0]
  let min = calculateDistance(lat, lon, closest.lat, closest.lon)
  for (const c of cities.slice(1)) {
    const d = calculateDistance(lat, lon, c.lat, c.lon)
    if (d < min) {
      min = d
      closest = c
    }
  }
  return min <= 150 ? closest.name : "Unknown Location"
}

const WMO_CONDITIONS: Record<number, string> = {
  0: "Clear Sky",
  1: "Mainly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Fog",
  51: "Light Drizzle",
  53: "Drizzle",
  55: "Heavy Drizzle",
  56: "Freezing Drizzle",
  57: "Freezing Drizzle",
  61: "Light Rain",
  63: "Rain",
  65: "Heavy Rain",
  66: "Freezing Rain",
  67: "Freezing Rain",
  71: "Light Snow",
  73: "Snow",
  75: "Heavy Snow",
  77: "Snow Grains",
  80: "Light Showers",
  81: "Rain Showers",
  82: "Violent Showers",
  85: "Snow Showers",
  86: "Snow Showers",
  95: "Thunderstorm",
  96: "Thunderstorm with Hail",
  99: "Thunderstorm with Hail",
}

function weatherCodeToIcon(code: number): string {
  if (code === 0) return "01d"
  if (code === 1 || code === 2) return "02d"
  if (code === 3) return "03d"
  if (code === 45 || code === 48) return "50d"
  if ([51, 53, 55, 56, 57].includes(code)) return "09d"
  if ([61, 63, 65, 80, 81, 82].includes(code)) return "10d"
  if ([66, 67].includes(code)) return "09d"
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "13d"
  if ([95, 96, 99].includes(code)) return "11d"
  return "02d"
}

interface OpenMeteoResponse {
  current?: {
    time?: string
    temperature_2m?: number
    relative_humidity_2m?: number
    precipitation?: number
    weather_code?: number
    wind_speed_10m?: number
  }
  daily?: {
    precipitation_sum?: number[]
    precipitation_probability_max?: number[]
  }
}

function normalizeOpenMeteo(data: OpenMeteoResponse, coords: Coordinates, locationName: string): WeatherData {
  const code = data.current?.weather_code ?? -1
  return {
    temp: Math.round(data.current?.temperature_2m ?? 0),
    condition: WMO_CONDITIONS[code] ?? "Unknown",
    humidity: Math.round(data.current?.relative_humidity_2m ?? 0),
    rainfall: data.current?.precipitation ?? 0,
    rainfallToday: data.daily?.precipitation_sum?.[0] ?? data.current?.precipitation ?? 0,
    precipitationProbability: data.daily?.precipitation_probability_max?.[0] ?? 0,
    windSpeed: Math.round((data.current?.wind_speed_10m ?? 0) * 10) / 10,
    weatherCode: code,
    icon: weatherCodeToIcon(code),
    location: locationName,
    coordinates: coords,
    updatedAt: data.current?.time,
    source: "Open-Meteo (live)",
  }
}

async function fetchOpenMeteoDirect(coords: Coordinates, locationName: string): Promise<WeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
    `&daily=precipitation_sum,precipitation_probability_max&timezone=auto&forecast_days=2`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`)
  const data = (await res.json()) as OpenMeteoResponse
  return normalizeOpenMeteo(data, coords, locationName)
}

export async function fetchWeatherData(city?: string, coordinates?: Coordinates): Promise<WeatherData> {
  let coords: Coordinates
  if (!coordinates) {
    try {
      coords = await getCurrentLocation()
    } catch (error) {
      console.error("Failed to get current location:", error)
      coords = { lat: 13.0827, lon: 80.2707 }
    }
  } else {
    coords = coordinates
  }

  const locationName = city || (await getCityFromCoordinates(coords.lat, coords.lon))

  // Preferred: our backend (cached Open-Meteo proxy at /api/weather/current)
  try {
    const res = await fetch(`/api/weather/current?lat=${coords.lat}&lng=${coords.lon}`)
    if (res.ok) {
      const data = await res.json()
      return {
        temp: Math.round(data.temp ?? 0),
        condition: data.condition ?? "Unknown",
        humidity: Math.round(data.humidity ?? 0),
        rainfall: data.rainfall ?? 0,
        rainfallToday: data.rainfallToday ?? data.rainfall ?? 0,
        precipitationProbability: data.precipitationProbability ?? 0,
        windSpeed: data.windSpeed ?? 0,
        weatherCode: data.weatherCode ?? -1,
        icon: data.icon || weatherCodeToIcon(data.weatherCode ?? -1),
        location: locationName,
        coordinates: coords,
        updatedAt: data.updatedAt,
        source: data.source || "Open-Meteo (live)",
      }
    }
    throw new Error(`Backend weather HTTP ${res.status}`)
  } catch (backendError) {
    console.warn("Backend weather unavailable, trying Open-Meteo directly:", backendError)
  }

  try {
    return await fetchOpenMeteoDirect(coords, locationName)
  } catch (error) {
    console.error("Error fetching live weather data:", error)
    // Honest fallback — never fake rainfall readings
    return {
      temp: 0,
      condition: "Weather unavailable",
      humidity: 0,
      rainfall: 0,
      rainfallToday: 0,
      precipitationProbability: 0,
      windSpeed: 0,
      weatherCode: -1,
      icon: "02d",
      location: locationName,
      coordinates: coords,
      source: "unavailable",
    }
  }
}

// Function to get weather icon URL
export function getWeatherIconUrl(icon: string): string {
  return `https://openweathermap.org/img/wn/${icon}@2x.png`
}
