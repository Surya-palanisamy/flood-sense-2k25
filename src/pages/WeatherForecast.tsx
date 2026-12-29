"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CalendarDays, Clock, Droplets, History, MapPin, RefreshCw, Thermometer, Wind } from "lucide-react"
import { useAppContext } from "../context/AppContext"
import { useLanguage } from "../i18n/LanguageContext"
import { fetchWeatherData, getWeatherIconUrl, type WeatherData } from "../services/weatherService"
import { fetchWeatherForecast, type ForecastDay, type ForecastHour } from "../services/dynamicData"
import { tamilNaduDistricts } from "../services/mapService"
import LoadingSpinner from "../components/LoadingSpinner"

type Tab = "current" | "future" | "past"

const WMO_CONDITIONS: Record<number, string> = {
  0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast",
  45: "Fog", 48: "Fog", 51: "Light Drizzle", 53: "Drizzle", 55: "Heavy Drizzle",
  56: "Freezing Drizzle", 57: "Freezing Drizzle", 61: "Light Rain", 63: "Rain",
  65: "Heavy Rain", 66: "Freezing Rain", 67: "Freezing Rain", 71: "Light Snow",
  73: "Snow", 75: "Heavy Snow", 77: "Snow Grains", 80: "Light Showers",
  81: "Rain Showers", 82: "Violent Showers", 85: "Snow Showers", 86: "Snow Showers",
  95: "Thunderstorm", 96: "Thunderstorm with Hail", 99: "Thunderstorm with Hail",
}

function iconFor(code: number): string {
  if (code === 0) return "01d"
  if (code === 1 || code === 2) return "02d"
  if (code === 3) return "03d"
  if (code === 45 || code === 48) return "50d"
  if ([51, 53, 55, 56, 57, 66, 67].includes(code)) return "09d"
  if ([61, 63, 65, 80, 81, 82].includes(code)) return "10d"
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "13d"
  if ([95, 96, 99].includes(code)) return "11d"
  return "02d"
}

const fmtDay = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })
const fmtTime = (t: string) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })

function DayCard({ day, badge }: { day: ForecastDay; badge?: string }) {
  const { t } = useLanguage()
  return (
    <div className="bg-white rounded-xl shadow-sm p-4 border">
      <div className="flex items-center justify-between">
        <div className="font-medium">{fmtDay(day.date)}</div>
        {badge && (
          <span className="px-2 py-1 rounded-full text-xs bg-amber-100 text-amber-700">{badge}</span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <img src={getWeatherIconUrl(iconFor(day.weatherCode))} alt={WMO_CONDITIONS[day.weatherCode] ?? ""} className="w-10 h-10" />
        <span className="text-sm text-gray-600">{WMO_CONDITIONS[day.weatherCode] ?? "Unknown"}</span>
      </div>
      <div className="mt-3">
        <div className="text-2xl font-bold">{day.precipitationSum}mm</div>
        <div className="text-xs text-gray-500">{t("weather_rainfall")}</div>
        <div className="mt-2 h-2 rounded-full bg-gray-200 overflow-hidden">
          <div className="h-full bg-blue-500" style={{ width: `${Math.min(100, day.precipitationProbabilityMax)}%` }} />
        </div>
        <div className="text-xs text-gray-500 mt-1">{day.precipitationProbabilityMax}% {t("dash_rain_chance")}</div>
      </div>
      <div className="mt-3 text-sm text-gray-600 space-y-1">
        <div>Max {Math.round(day.temperatureMax)}°C · Min {Math.round(day.temperatureMin)}°C</div>
        <div>{t("dash_wind")} {Math.round(day.windSpeedMax)} km/h</div>
      </div>
    </div>
  )
}

export default function WeatherForecast() {
  const { userLocation, getUserLocation } = useAppContext()
  const { t } = useLanguage()
  const [tab, setTab] = useState<Tab>("current")
  const [coords, setCoords] = useState<{ lat: number; lon: number }>(() =>
    userLocation ? { lat: userLocation.lat, lon: userLocation.lng } : { lat: 13.0827, lon: 80.2707 }
  )
  const [selectedPlace, setSelectedPlace] = useState("Chennai")
  const manualRef = useRef(false)
  const [current, setCurrent] = useState<WeatherData | null>(null)
  const [daily, setDaily] = useState<ForecastDay[]>([])
  const [hourly, setHourly] = useState<ForecastHour[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const todayStr = useMemo(
    () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
    []
  )

  useEffect(() => {
    if (userLocation && !manualRef.current) {
      setCoords({ lat: userLocation.lat, lon: userLocation.lng })
      setSelectedPlace("My Location")
    }
  }, [userLocation])

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const [weather, forecast] = await Promise.all([
        fetchWeatherData(undefined, coords),
        fetchWeatherForecast(coords, 7, 7),
      ])
      setCurrent(weather)
      setDaily(forecast.daily)
      setHourly(forecast.hourlyNext24)
      if (weather.source === "unavailable") {
        setError("Live weather is unavailable right now. Showing whatever data could be loaded — please retry in a few minutes.")
      }
    } catch (e) {
      console.error("Failed to load weather forecast:", e)
      setError("Live weather data is unavailable right now. Please try again in a few minutes.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords])

  const pastDays = daily.filter((d) => d.date < todayStr)
  const futureDays = daily.filter((d) => d.date >= todayStr)
  const totalOf = (days: ForecastDay[]) => Math.round(days.reduce((s, d) => s + d.precipitationSum, 0) * 10) / 10
  const wettestOf = (days: ForecastDay[]) =>
    days.length ? days.reduce((a, b) => (b.precipitationSum > a.precipitationSum ? b : a)) : null

  const tabs: { id: Tab; label: string; icon: typeof Clock }[] = [
    { id: "current", label: t("weather_tab_current"), icon: Clock },
    { id: "future", label: t("weather_tab_future"), icon: CalendarDays },
    { id: "past", label: t("weather_tab_past"), icon: History },
  ]

  const statTile = (label: string, value: string, icon: React.ReactNode) => (
    <div className="bg-gray-50 border rounded-xl p-4">
      <div className="flex items-center gap-2 text-gray-500 text-sm">
        {icon}
        {label}
      </div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  )

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold">{t("weather_title")}</h1>
          <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
            <MapPin size={14} /> {current?.location || selectedPlace}
            {current?.updatedAt ? ` · updated ${fmtTime(current.updatedAt)}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="border rounded-lg p-2 bg-white"
            value={selectedPlace}
            onChange={(e) => {
              const name = e.target.value
              setSelectedPlace(name)
              if (name === "My Location") {
                manualRef.current = false
                void getUserLocation()
                if (userLocation) setCoords({ lat: userLocation.lat, lon: userLocation.lng })
                return
              }
              const district = tamilNaduDistricts.find((d) => d.name === name)
              if (district) {
                manualRef.current = true
                setCoords({ lat: district.coordinates[0], lon: district.coordinates[1] })
              }
            }}
          >
            <option>My Location</option>
            {tamilNaduDistricts.map((d) => (
              <option key={d.name}>{d.name}</option>
            ))}
          </select>
          <button
            onClick={() => void load()}
            disabled={loading}
            className="p-2 rounded-lg bg-white border hover:bg-gray-50 disabled:opacity-60"
            title="Refresh weather data"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</div>
      )}

      <div className="flex gap-2 mb-6 flex-wrap">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
              tab === id ? "bg-blue-600 text-white" : "bg-white border hover:bg-gray-50"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tab === "current" ? (
        <div className="space-y-6">
          {current ? (
            <>
              <div className="bg-white rounded-xl shadow-sm p-6 border">
                <div className="flex items-center gap-4">
                  <img src={getWeatherIconUrl(current.icon)} alt={current.condition} className="w-20 h-20" />
                  <div>
                    <div className="text-4xl font-bold">{current.temp}°C</div>
                    <div className="text-gray-600">{current.condition}</div>
                    <div className="text-sm text-gray-500">
                      {current.location}
                      {current.source ? ` · ${current.source}` : ""}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-6">
                  {statTile(t("dash_rainfall_today"), `${current.rainfallToday ?? current.rainfall} mm`, <Droplets size={16} />)}
                  {statTile(t("weather_rain_now"), `${current.rainfall} mm`, <Droplets size={16} />)}
                  {statTile(t("dash_rain_chance"), `${current.precipitationProbability ?? 0}%`, <Droplets size={16} />)}
                  {statTile(t("dash_humidity"), `${current.humidity}%`, <Droplets size={16} />)}
                  {statTile(t("dash_wind"), `${current.windSpeed ?? 0} km/h`, <Wind size={16} />)}
                  {statTile(t("weather_temperature"), `${current.temp}°C`, <Thermometer size={16} />)}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-6 border">
                <h2 className="font-semibold mb-3">{t("weather_next_24h")}</h2>
                {hourly.length === 0 ? (
                  <p className="text-sm text-gray-500">Hourly forecast unavailable.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 border-b">
                          <th className="py-2 pr-4">Time</th>
                          <th className="py-2 pr-4">{t("weather_conditions")}</th>
                          <th className="py-2 pr-4">{t("weather_rainfall")}</th>
                          <th className="py-2 pr-4">{t("dash_rain_chance")}</th>
                          <th className="py-2">{t("weather_temperature")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hourly.map((h) => (
                          <tr key={h.time} className="border-b last:border-0">
                            <td className="py-2 pr-4">{fmtTime(h.time)}</td>
                            <td className="py-2 pr-4">
                              <span className="flex items-center gap-2">
                                <img src={getWeatherIconUrl(iconFor(h.weatherCode))} alt="" className="w-6 h-6" />
                                {WMO_CONDITIONS[h.weatherCode] ?? "Unknown"}
                              </span>
                            </td>
                            <td className="py-2 pr-4">{h.precipitation} mm</td>
                            <td className="py-2 pr-4">{h.precipitationProbability}%</td>
                            <td className="py-2">{Math.round(h.temperature)}°C</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-gray-500">Current weather unavailable.</p>
          )}
        </div>
      ) : tab === "future" ? (
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm p-4 border text-sm text-gray-700">
            {t("weather_next_7_total")}: <b>{totalOf(futureDays)} mm</b>
            {wettestOf(futureDays) && (
              <>
                {" "}· {t("weather_wettest_day")} <b>{fmtDay(wettestOf(futureDays)!.date)}</b> ({wettestOf(futureDays)!.precipitationSum} mm)
              </>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {futureDays.map((d) => (
              <DayCard key={d.date} day={d} badge={d.date === todayStr ? "Today" : undefined} />
            ))}
          </div>
          {futureDays.length === 0 && <p className="text-gray-500">No future forecast data available.</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm p-4 border text-sm text-gray-700">
            {t("weather_last_7_total")}: <b>{totalOf(pastDays)} mm</b>
            {wettestOf(pastDays) && (
              <>
                {" "}· {t("weather_wettest_day")} <b>{fmtDay(wettestOf(pastDays)!.date)}</b> ({wettestOf(pastDays)!.precipitationSum} mm)
              </>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...pastDays].reverse().map((d) => (
              <DayCard key={d.date} day={d} />
            ))}
          </div>
          {pastDays.length === 0 && <p className="text-gray-500">No past weather data available.</p>}
        </div>
      )}

      <p className="text-xs text-gray-400 mt-6">Live data: Open-Meteo (rainfall, temperature, wind) — refreshed automatically, cached 15 minutes on the server.</p>
    </div>
  )
}
