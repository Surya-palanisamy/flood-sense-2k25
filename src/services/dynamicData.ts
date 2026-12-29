export interface DynamicArea {
  name: string
  district: string
  coordinates: [number, number]
  severity: "Critical" | "High" | "Medium" | "Low"
  riskLevel: "Critical" | "High" | "Medium" | "Low"
  rainfallTodayMm: number
  rainfallTomorrowMm: number
  currentPrecipitationMm: number
  precipitationProbability: number
  temperatureC: number
  humidity: number
  windKmh: number
  weatherCode: number
  estimatedWaterLevel: number
  predictedWaterLevel: number
  mlPredictedLevel?: number
  mlRiskLevel?: string
  recommendation?: string
}

export interface DynamicAlert {
  id: string
  type: string
  location: string
  district: string
  severity: "Critical" | "High" | "Medium" | "Low"
  time: string
  coordinates: [number, number]
  description: string
  rainfallTodayMm: number
  precipitationProbability: number
}

export interface DynamicFloodData {
  updatedAt: string
  source: string
  areas: DynamicArea[]
  alerts: DynamicAlert[]
}

export interface ForecastDay {
  date: string
  weatherCode: number
  temperatureMax: number
  temperatureMin: number
  precipitationSum: number
  precipitationProbabilityMax: number
  windSpeedMax: number
}

export interface ForecastHour {
  time: string
  temperature: number
  precipitation: number
  precipitationProbability: number
  weatherCode: number
}

export interface WeatherForecastData {
  timezone: string
  currentTime: string | null
  daily: ForecastDay[]
  hourlyNext24: ForecastHour[]
  source: string
}

export async function fetchWeatherForecast(
  coords: { lat: number; lon: number },
  pastDays = 7,
  forecastDays = 7
): Promise<WeatherForecastData> {
  const params = new URLSearchParams({
    lat: String(coords.lat),
    lng: String(coords.lon),
    past: String(pastDays),
    days: String(forecastDays),
  })
  const res = await fetch(`/api/weather/forecast?${params.toString()}`)
  if (!res.ok) throw new Error(`Weather forecast unavailable (${res.status})`)
  return (await res.json()) as WeatherForecastData
}

export async function fetchDynamicFloods(): Promise<DynamicFloodData> {
  const res = await fetch("/api/floods/dynamic")
  if (!res.ok) throw new Error(`Dynamic flood data unavailable (${res.status})`)
  return (await res.json()) as DynamicFloodData
}

export interface PlannedRoute {
  geometry: [number, number][]
  distanceKm: number
  durationMin: number
  riskLevel: string
  zonesHit: string[]
}

export async function planSafeRoute(
  from: [number, number],
  to: [number, number]
): Promise<{ routes: PlannedRoute[]; recommendedIndex: number; source: string; updatedAt: string }> {
  const params = new URLSearchParams({
    fromLat: String(from[0]),
    fromLng: String(from[1]),
    toLat: String(to[0]),
    toLng: String(to[1]),
  })
  const res = await fetch(`/api/routes/plan?${params.toString()}`)
  if (!res.ok) {
    const data = await res.json().catch(() => ({} as { message?: string }))
    throw new Error(data.message || `Route planning unavailable (${res.status})`)
  }
  return res.json()
}
