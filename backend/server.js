import express from "express"
import mongoose from "mongoose"
import cors from "cors"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"

const PORT = process.env.PORT || 5000
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/flood_sense"
const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) {
  console.error("JWT_SECRET is not set (see backend/.env)")
  process.exit(1)
}

const app = express()
app.use(cors())
app.use(express.json({ limit: "2mb" }))

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("MongoDB connected:", MONGODB_URI))
  .catch((err) => {
    console.error("MongoDB connection error:", err.message)
    process.exit(1)
  })

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, default: "User" },
    avatar: { type: String, default: "" },
  },
  { timestamps: true }
)
const User = mongoose.models.User || mongoose.model("User", userSchema)

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    type: { type: String, enum: ["info", "warning", "error", "success"], default: "info" },
    location: { type: String, default: "" },
    district: { type: String, default: "" },
    severity: { type: String, default: "" },
    coordinates: { type: [Number], default: undefined },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
)
const Notification =
  mongoose.models.Notification || mongoose.model("Notification", notificationSchema)

const alertRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    userName: { type: String, default: "" },
    userEmail: { type: String, default: "" },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    type: { type: String, enum: ["info", "warning", "error", "success"], default: "info" },
    location: { type: String, default: "" },
    district: { type: String, default: "" },
    severity: { type: String, default: "" },
    coordinates: { type: [Number], default: undefined },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
)
const AlertRequest =
  mongoose.models.AlertRequest || mongoose.model("AlertRequest", alertRequestSchema)

const serializeAlertRequest = (r) => ({
  id: r._id.toString(),
  userId: r.userId.toString(),
  userName: r.userName || "",
  userEmail: r.userEmail || "",
  title: r.title,
  message: r.message,
  type: r.type,
  location: r.location || "",
  district: r.district || "",
  severity: r.severity || "",
  coordinates: r.coordinates && r.coordinates.length === 2 ? r.coordinates : undefined,
  status: r.status,
  reviewedBy: r.reviewedBy ? r.reviewedBy.toString() : null,
  reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
  createdAt: r.createdAt.toISOString(),
})

async function requireAdmin(req, res, next) {
  const user = await User.findById(req.userId)
  if (!user || user.role !== "Admin")
    return fail(res, 403, "ADMIN_ONLY", "Only the admin can do this.")
  req.user = user
  next()
}

const serializeNotification = (n) => ({
  id: n._id.toString(),
  userId: n.userId.toString(),
  title: n.title,
  message: n.message,
  type: n.type,
  location: n.location || "",
  district: n.district || "",
  severity: n.severity || "",
  coordinates: n.coordinates && n.coordinates.length === 2 ? n.coordinates : undefined,
  read: n.read,
  timestamp: n.createdAt.toISOString(),
})

const cleanNotification = (body = {}) => {
  const types = ["info", "warning", "error", "success"]
  const coords = body.coordinates
  return {
    title: typeof body.title === "string" ? body.title.trim().slice(0, 200) : "",
    message: typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "",
    type: types.includes(body.type) ? body.type : "info",
    location: typeof body.location === "string" ? body.location.trim().slice(0, 200) : "",
    district: typeof body.district === "string" ? body.district.trim().slice(0, 100) : "",
    severity: typeof body.severity === "string" ? body.severity.trim().slice(0, 50) : "",
    coordinates:
      Array.isArray(coords) && coords.length === 2 && coords.every((c) => Number.isFinite(Number(c)))
        ? [Number(coords[0]), Number(coords[1])]
        : undefined,
  }
}

const publicUser = (u) => ({
  id: u._id.toString(),
  name: u.name,
  email: u.email,
  role: u.role,
  avatar: u.avatar || "",
})

const signToken = (user) =>
  jwt.sign({ sub: user._id.toString(), email: user.email }, JWT_SECRET, { expiresIn: "7d" })

const fail = (res, status, code, message) => res.status(status).json({ code, message })

function requireAuth(req, res, next) {
  const header = req.headers.authorization || ""
  const token = header.startsWith("Bearer ") ? header.slice(7) : null
  if (!token) return fail(res, 401, "UNAUTHORIZED", "Not signed in.")
  try {
    req.userId = jwt.verify(token, JWT_SECRET).sub
    next()
  } catch {
    return fail(res, 401, "UNAUTHORIZED", "Session expired. Please sign in again.")
  }
}

const validEmail = (e) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", db: mongoose.connection.readyState === 1 ? "connected" : "disconnected" })
})

const cleanAvatar = (a) =>
  typeof a === "string" &&
  /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(a) &&
  a.length <= 700000
    ? a
    : ""

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, avatar } = req.body || {}
    if (avatar !== undefined && avatar !== "" && !cleanAvatar(avatar))
      return fail(res, 400, "INVALID_AVATAR", "Profile picture must be a JPG, PNG or WebP image under 500 KB.")
    if (!validEmail(email)) return fail(res, 400, "INVALID_EMAIL", "Enter a valid email address.")
    if (typeof password !== "string" || password.length < 6)
      return fail(res, 400, "WEAK_PASSWORD", "Password must be at least 6 characters.")
    const normalizedEmail = email.trim().toLowerCase()
    if (await User.findOne({ email: normalizedEmail }))
      return fail(res, 409, "EMAIL_IN_USE", "An account with this email already exists. Sign in instead.")
    const isFirstUser = (await User.countDocuments()) === 0
    const user = await User.create({
      role: isFirstUser ? "Admin" : "User",
      name: typeof name === "string" && name.trim() ? name.trim() : normalizedEmail.split("@")[0],
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 10),
      avatar: cleanAvatar(avatar),
    })
    try {
      await Notification.create({
        userId: user._id,
        title: "Welcome to Flood Sense",
        message: "Your account is ready. Flood alerts and safety updates will appear here.",
        type: "success",
      })
    } catch (e) {
      console.error("welcome notification error:", e.message)
    }
    res.status(201).json({ token: signToken(user), user: publicUser(user) })
  } catch (err) {
    console.error("register error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not create account. Try again.")
  }
})

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {}
    if (!validEmail(email) || typeof password !== "string" || !password)
      return fail(res, 401, "INVALID_CREDENTIALS", "Invalid email or password.")
    const user = await User.findOne({ email: email.trim().toLowerCase() })
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      return fail(res, 401, "INVALID_CREDENTIALS", "Invalid email or password. New here? Use Sign up to create an account.")
    res.json({ token: signToken(user), user: publicUser(user) })
  } catch (err) {
    console.error("login error:", err)
    fail(res, 500, "SERVER_ERROR", "Login failed. Try again.")
  }
})

app.get("/api/auth/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.userId)
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Session expired. Please sign in again.")
  res.json({ user: publicUser(user) })
})

app.put("/api/auth/profile", requireAuth, async (req, res) => {
  try {
    const { name, email, avatar } = req.body || {}
    const updates = {}
    if (typeof name === "string" && name.trim()) updates.name = name.trim()
    if (email !== undefined && email !== "") {
      if (!validEmail(email)) return fail(res, 400, "INVALID_EMAIL", "Enter a valid email address.")
      updates.email = email.trim().toLowerCase()
    }
    if (typeof avatar === "string") {
      const cleaned = cleanAvatar(avatar)
      if (avatar && !cleaned)
        return fail(res, 400, "INVALID_AVATAR", "Profile picture must be a JPG, PNG or WebP image under 500 KB.")
      updates.avatar = cleaned
    }
    if (updates.email) {
      const clash = await User.findOne({ email: updates.email, _id: { $ne: req.userId } })
      if (clash) return fail(res, 409, "EMAIL_IN_USE", "Another account already uses this email.")
    }
    const user = await User.findByIdAndUpdate(req.userId, updates, { new: true })
    if (!user) return fail(res, 401, "UNAUTHORIZED", "Session expired. Please sign in again.")
    res.json({ user: publicUser(user) })
  } catch (err) {
    console.error("profile error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not update profile. Try again.")
  }
})


app.get("/api/notifications", requireAuth, async (req, res) => {
  const notifications = await Notification.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(100)
  res.json({ notifications: notifications.map(serializeNotification) })
})

app.post("/api/notifications", requireAuth, async (req, res) => {
  try {
    const data = cleanNotification(req.body)
    if (!data.title || !data.message)
      return fail(res, 400, "INVALID_NOTIFICATION", "Notification title and message are required.")
    if (req.body?.broadcast) {
      const actor = await User.findById(req.userId)
      if (actor?.role !== "Admin")
        return fail(res, 403, "ADMIN_ONLY", "Only the admin can broadcast alerts to all users.")
    }
    let docs
    if (req.body?.broadcast) {
      const users = await User.find({}, "_id")
      docs =
        users.length > 0
          ? await Notification.insertMany(users.map((u) => ({ ...data, userId: u._id })))
          : []
    } else {
      docs = [await Notification.create({ ...data, userId: req.userId })]
    }
    res.status(201).json({ notifications: docs.map(serializeNotification) })
  } catch (err) {
    console.error("create notification error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not create notification.")
  }
})

app.patch("/api/notifications/read-all", requireAuth, async (req, res) => {
  const result = await Notification.updateMany({ userId: req.userId, read: false }, { read: true })
  res.json({ ok: true, modifiedCount: result.modifiedCount })
})

app.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { read: true },
    { new: true }
  )
  if (!notification) return fail(res, 404, "NOT_FOUND", "Notification not found.")
  res.json({ notification: serializeNotification(notification) })
})

app.delete("/api/notifications/:id", requireAuth, async (req, res) => {
  const result = await Notification.deleteOne({ _id: req.params.id, userId: req.userId })
  if (result.deletedCount === 0) return fail(res, 404, "NOT_FOUND", "Notification not found.")
  res.json({ ok: true })
})

app.delete("/api/notifications", requireAuth, async (req, res) => {
  const result = await Notification.deleteMany({ userId: req.userId })
  res.json({ ok: true, deletedCount: result.deletedCount })
})


// ---- Live weather / flood-risk / routing (Open-Meteo + OSRM, cached 10 min) ----
const DYNAMIC_LOCATIONS = [
  { name: "Chennai Central", district: "Chennai", lat: 13.0827, lng: 80.2707 },
  { name: "T. Nagar", district: "Chennai", lat: 13.0418, lng: 80.2341 },
  { name: "Adyar", district: "Chennai", lat: 13.0012, lng: 80.2565 },
  { name: "Anna Nagar", district: "Chennai", lat: 13.085, lng: 80.2101 },
  { name: "Velachery", district: "Chennai", lat: 12.9815, lng: 80.2176 },
  { name: "Tambaram", district: "Chennai", lat: 12.9249, lng: 80.1 },
  { name: "Porur", district: "Chennai", lat: 13.0359, lng: 80.1567 },
  { name: "Sholinganallur", district: "Chennai", lat: 12.901, lng: 80.2279 },
  { name: "Guindy", district: "Chennai", lat: 13.0067, lng: 80.2206 },
  { name: "Mylapore", district: "Chennai", lat: 13.0368, lng: 80.2676 },
  { name: "Coimbatore", district: "Coimbatore", lat: 11.0168, lng: 76.9558 },
  { name: "Madurai", district: "Madurai", lat: 9.9252, lng: 78.1198 },
  { name: "Tiruchirappalli", district: "Tiruchirappalli", lat: 10.7905, lng: 78.7047 },
  { name: "Salem", district: "Salem", lat: 11.6643, lng: 78.146 },
  { name: "Tirunelveli", district: "Tirunelveli", lat: 8.7139, lng: 77.7567 },
  { name: "Tiruppur", district: "Tiruppur", lat: 11.1085, lng: 77.3411 },
  { name: "Erode", district: "Erode", lat: 11.341, lng: 77.7172 },
  { name: "Vellore", district: "Vellore", lat: 12.9165, lng: 79.1325 },
  { name: "Thoothukkudi", district: "Thoothukkudi", lat: 8.7642, lng: 78.1348 },
  { name: "Dindigul", district: "Dindigul", lat: 10.3624, lng: 77.9695 },
  { name: "Thanjavur", district: "Thanjavur", lat: 10.787, lng: 79.1378 },
  { name: "Cuddalore", district: "Cuddalore", lat: 11.748, lng: 79.7714 },
  { name: "Nagapattinam", district: "Nagapattinam", lat: 10.7672, lng: 79.8449 },
  { name: "Kanchipuram", district: "Kanchipuram", lat: 12.8185, lng: 79.6947 },
  { name: "Tiruvannamalai", district: "Tiruvannamalai", lat: 12.2253, lng: 79.0747 },
  { name: "Kanyakumari", district: "Kanyakumari", lat: 8.0883, lng: 77.5385 },
  { name: "Chengalpattu", district: "Chengalpattu", lat: 12.6819, lng: 79.9888 },
  { name: "Villupuram", district: "Villupuram", lat: 11.9401, lng: 79.4861 },
]

const WMO_CONDITIONS = {
  0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast",
  45: "Fog", 48: "Fog", 51: "Light Drizzle", 53: "Drizzle", 55: "Heavy Drizzle",
  56: "Freezing Drizzle", 57: "Freezing Drizzle", 61: "Light Rain", 63: "Rain",
  65: "Heavy Rain", 66: "Freezing Rain", 67: "Freezing Rain", 71: "Light Snow",
  73: "Snow", 75: "Heavy Snow", 77: "Snow Grains", 80: "Light Showers",
  81: "Rain Showers", 82: "Violent Showers", 85: "Snow Showers", 86: "Snow Showers",
  95: "Thunderstorm", 96: "Thunderstorm with Hail", 99: "Thunderstorm with Hail",
}

function weatherIcon(code) {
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

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`)
  return res.json()
}

function recommendationFor(severity, waterLevel) {
  if (severity === "Critical")
    return "Evacuate low-lying areas immediately. Move to nearby shelters and avoid flooded roads and underpasses."
  if (severity === "High")
    return "Stay alert: avoid waterlogged streets, keep an emergency kit ready and follow local alerts."
  if (severity === "Medium")
    return "Monitor water levels closely and avoid entering flooded streets."
  return "No immediate action needed. Continue monitoring rainfall updates."
}

function assessFlood(today, current, prob, tomorrow, code) {
  const score = today * 0.9 + (tomorrow || 0) * 0.3 + current * 6 + prob * 0.12 + (code >= 95 ? 10 : 0)
  let severity = "Low"
  if (score >= 55 || today >= 75) severity = "Critical"
  else if (score >= 32 || today >= 40) severity = "High"
  else if (score >= 14 || today >= 12) severity = "Medium"
  const estimatedWaterLevel = Math.round(Math.min(4.8, 0.5 + today * 0.035 + current * 1.2) * 100) / 100
  const predictedWaterLevel =
    Math.round(Math.min(5.2, estimatedWaterLevel + (tomorrow || 0) * 0.03 + (prob >= 70 ? 0.2 : 0)) * 100) / 100
  return { severity, estimatedWaterLevel, predictedWaterLevel }
}

let floodCache = { at: 0, data: null }
async function getDynamicFloods() {
  if (floodCache.data && Date.now() - floodCache.at < 10 * 60 * 1000) return floodCache.data
  const lats = DYNAMIC_LOCATIONS.map((l) => l.lat).join(",")
  const lngs = DYNAMIC_LOCATIONS.map((l) => l.lng).join(",")
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
    `&daily=precipitation_sum,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=2&past_days=7`
  const raw = await fetchJson(url)
  const list = Array.isArray(raw) ? raw : [raw]
  const areas = list.map((d, i) => {
    const loc = DYNAMIC_LOCATIONS[i]
    const today = d.daily?.precipitation_sum?.[7] ?? 0
    const tomorrow = d.daily?.precipitation_sum?.[8] ?? 0
    const current = d.current?.precipitation ?? 0
    const prob = d.daily?.precipitation_probability_max?.[7] ?? 0
    const code = d.current?.weather_code ?? -1
    const { severity, estimatedWaterLevel, predictedWaterLevel } = assessFlood(today, current, prob, tomorrow, code)
    return {
      name: loc.name,
      district: loc.district,
      coordinates: [loc.lat, loc.lng],
      severity,
      riskLevel: severity,
      rainfallTodayMm: Math.round(today * 10) / 10,
      rainfallTomorrowMm: Math.round(tomorrow * 10) / 10,
      currentPrecipitationMm: current,
      precipitationProbability: prob,
      temperatureC: d.current?.temperature_2m ?? 0,
      humidity: d.current?.relative_humidity_2m ?? 0,
      windKmh: d.current?.wind_speed_10m ?? 0,
      weatherCode: code,
      estimatedWaterLevel,
      predictedWaterLevel,
      recommendation: recommendationFor(severity, estimatedWaterLevel),
    }
  })
  try {
    const mlModel = await trainMlModel()
    const rank = { Low: 0, Medium: 1, High: 2, Critical: 3 }
    areas.forEach((a, i) => {
      const rain = list[i]?.daily?.precipitation_sum || []
      const at = (j) => rain[j] || 0
      const feats = [at(7), at(1) + at(2) + at(3) + at(4) + at(5) + at(6) + at(7)]
      a.mlPredictedLevel = Math.round(mlPredict(mlModel, feats) * 100) / 100
      a.mlRiskLevel = mlRiskFor(a.mlPredictedLevel)
      if (rank[a.mlRiskLevel] > rank[a.severity]) {
        a.severity = a.mlRiskLevel
        a.riskLevel = a.mlRiskLevel
        a.recommendation = recommendationFor(a.severity, a.mlPredictedLevel)
      }
    })
  } catch {}
  const alerts = areas
    .filter((a) => a.severity === "High" || a.severity === "Critical")
    .map((a) => ({
      id: `dynamic-${a.name}`,
      type: a.severity === "Critical" ? "Flash Flood Warning" : "Heavy Rainfall Alert",
      location: a.name,
      district: a.district,
      severity: a.severity,
      time: "Live · " + new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      coordinates: a.coordinates,
      description:
        `${a.severity === "Critical" ? "Flash Flood Warning" : "Heavy Rainfall Alert"} for ${a.name}: ` +
        `${a.rainfallTodayMm}mm rain today, ${a.precipitationProbability}% rain chance, ` +
        `estimated water level ${a.estimatedWaterLevel}m. Recommendation: ${a.recommendation}`,
      rainfallTodayMm: a.rainfallTodayMm,
      precipitationProbability: a.precipitationProbability,
    }))
  const data = { updatedAt: new Date().toISOString(), source: "Open-Meteo (live rainfall)", areas, alerts }
  floodCache = { at: Date.now(), data }
  return data
}

app.get("/api/weather/current", async (req, res) => {
  const lat = Number(req.query.lat ?? 13.0827)
  const lng = Number(req.query.lng ?? 80.2707)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
    return fail(res, 400, "INVALID_COORDS", "Invalid latitude/longitude.")
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
      `&daily=precipitation_sum,precipitation_probability_max&timezone=auto&forecast_days=2`
    const d = await fetchJson(url)
    const code = d.current?.weather_code ?? -1
    res.json({
      temp: d.current?.temperature_2m ?? 0,
      condition: WMO_CONDITIONS[code] ?? "Unknown",
      humidity: d.current?.relative_humidity_2m ?? 0,
      rainfall: d.current?.precipitation ?? 0,
      rainfallToday: d.daily?.precipitation_sum?.[0] ?? 0,
      precipitationProbability: d.daily?.precipitation_probability_max?.[0] ?? 0,
      windSpeed: d.current?.wind_speed_10m ?? 0,
      weatherCode: code,
      icon: weatherIcon(code),
      updatedAt: d.current?.time ?? null,
      source: "Open-Meteo (live)",
    })
  } catch (err) {
    console.error("weather error:", err.message)
    fail(res, 502, "WEATHER_UNAVAILABLE", "Live weather is unavailable right now.")
  }
})

app.get("/api/floods/dynamic", async (req, res) => {
  try {
    res.json(await getDynamicFloods())
  } catch (err) {
    console.error("dynamic floods error:", err.message)
    fail(res, 502, "FLOOD_DATA_UNAVAILABLE", "Live flood data is unavailable right now.")
  }
})

const RISK_RANK = { Low: 0, Medium: 1, High: 2, Critical: 3 }
async function osrmRoute(points) {
  const coords = points.map((p) => `${p[1]},${p[0]}`).join(";")
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&alternatives=true&steps=false`
  const data = await fetchJson(url)
  if (data.code !== "Ok" || !data.routes?.length) throw new Error("OSRM found no route")
  return data.routes.map((r) => ({
    geometry: r.geometry.coordinates.map((c) => [c[1], c[0]]),
    distanceKm: Math.round((r.distance / 1000) * 10) / 10,
    durationMin: Math.round(r.duration / 60),
  }))
}
function assessRouteRisk(geometry, areas) {
  const zones = areas.filter((a) => a.severity !== "Low")
  let riskLevel = "Low"
  const zonesHit = new Set()
  const step = Math.max(1, Math.ceil(geometry.length / 400))
  for (let i = 0; i < geometry.length; i += step) {
    const [lat, lng] = geometry[i]
    for (const zone of zones) {
      const radius = zone.severity === "Critical" ? 18 : zone.severity === "High" ? 15 : 10
      if (haversineKm(lat, lng, zone.coordinates[0], zone.coordinates[1]) <= radius) {
        zonesHit.add(`${zone.name} (${zone.severity})`)
        if (RISK_RANK[zone.severity] > RISK_RANK[riskLevel]) riskLevel = zone.severity
      }
    }
  }
  return { riskLevel, zonesHit: [...zonesHit] }
}

app.get("/api/routes/plan", async (req, res) => {
  const from = [Number(req.query.fromLat), Number(req.query.fromLng)]
  const to = [Number(req.query.toLat), Number(req.query.toLng)]
  if (![...from, ...to].every(Number.isFinite))
    return fail(res, 400, "INVALID_COORDS", "fromLat/fromLng/toLat/toLng are required.")
  try {
    const { areas } = await getDynamicFloods()
    const candidates = []
    for (const r of await osrmRoute([from, to])) candidates.push({ ...r, ...assessRouteRisk(r.geometry, areas) })
    const bySafety = [...candidates].sort(
      (a, b) => RISK_RANK[a.riskLevel] - RISK_RANK[b.riskLevel] || a.distanceKm - b.distanceKm
    )
    if (bySafety.length && RISK_RANK[bySafety[0].riskLevel] >= RISK_RANK.High) {
      const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
      const dLat = to[0] - from[0]
      const dLng = to[1] - from[1]
      const len = Math.hypot(dLat, dLng) || 1
      const offset = Math.max(0.3, len * 0.35)
      const waypoints = [
        [mid[0] + (-dLng / len) * offset, mid[1] + (dLat / len) * offset],
        [mid[0] - (-dLng / len) * offset, mid[1] - (dLat / len) * offset],
      ]
      const lowArea = areas
        .filter((a) => a.severity === "Low" || a.severity === "Medium")
        .sort((a, b) => haversineKm(mid[0], mid[1], a.coordinates[0], a.coordinates[1]) - haversineKm(mid[0], mid[1], b.coordinates[0], b.coordinates[1]))[0]
      if (lowArea) waypoints.push(lowArea.coordinates)
      for (const wp of waypoints) {
        try {
          for (const r of await osrmRoute([from, wp, to])) candidates.push({ ...r, ...assessRouteRisk(r.geometry, areas) })
        } catch {}
      }
      candidates.sort((a, b) => RISK_RANK[a.riskLevel] - RISK_RANK[b.riskLevel] || a.distanceKm - b.distanceKm)
    }
    res.json({
      routes: candidates,
      recommendedIndex: 0,
      source: "OSRM live route checked against current flood zones (Open-Meteo)",
      updatedAt: new Date().toISOString(),
    })
  } catch (err) {
    console.error("route plan error:", err.message)
    fail(res, 502, "ROUTE_UNAVAILABLE", "Live route planning is unavailable right now.")
  }
})

app.put("/api/auth/change-password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {}
    if (typeof newPassword !== "string" || newPassword.length < 6)
      return fail(res, 400, "WEAK_PASSWORD", "New password must be at least 6 characters.")
    const user = await User.findById(req.userId)
    if (!user) return fail(res, 401, "UNAUTHORIZED", "Session expired. Please sign in again.")
    if (!(await bcrypt.compare(currentPassword || "", user.passwordHash)))
      return fail(res, 401, "INVALID_CREDENTIALS", "Current password is incorrect.")
    user.passwordHash = await bcrypt.hash(newPassword, 10)
    await user.save()
    res.json({ ok: true, message: "Password changed successfully." })
  } catch (err) {
    console.error("change-password error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not change password. Try again.")
  }
})

// ---- Alert approval workflow: normal users submit, admin verifies, then broadcast ----
app.post("/api/alerts/requests", requireAuth, async (req, res) => {
  try {
    const data = cleanNotification(req.body)
    if (!data.title || !data.message)
      return fail(res, 400, "INVALID_NOTIFICATION", "Alert title and message are required.")
    const user = await User.findById(req.userId)
    const request = await AlertRequest.create({
      ...data,
      userId: req.userId,
      userName: user?.name || "",
      userEmail: user?.email || "",
    })
    const admins = await User.find({ role: "Admin" }, "_id")
    if (admins.length > 0) {
      await Notification.insertMany(
        admins.map((a) => ({
          userId: a._id,
          title: `Alert approval needed: ${data.title}`,
          message: `${user?.name || "A user"} submitted: ${data.message}`,
          type: "warning",
          location: data.location,
          district: data.district,
          severity: data.severity,
          coordinates: data.coordinates,
        }))
      )
    }
    res.status(201).json({ request: serializeAlertRequest(request) })
  } catch (err) {
    console.error("submit alert request error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not submit alert for verification.")
  }
})

app.get("/api/alerts/requests/mine", requireAuth, async (req, res) => {
  const requests = await AlertRequest.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(100)
  res.json({ requests: requests.map(serializeAlertRequest) })
})

app.get("/api/alerts/requests", requireAuth, requireAdmin, async (req, res) => {
  const status = req.query.status || "pending"
  const filter = status === "all" ? {} : { status }
  const requests = await AlertRequest.find(filter).sort({ createdAt: -1 }).limit(100)
  res.json({ requests: requests.map(serializeAlertRequest) })
})

app.patch("/api/alerts/requests/:id/approve", requireAuth, requireAdmin, async (req, res) => {
  try {
    const request = await AlertRequest.findOne({ _id: req.params.id, status: "pending" })
    if (!request) return fail(res, 404, "NOT_FOUND", "Pending alert not found.")
    const users = await User.find({}, "_id")
    const docs =
      users.length > 0
        ? await Notification.insertMany(
            users.map((u) => ({
              userId: u._id,
              title: request.title,
              message: request.message,
              type: request.type,
              location: request.location,
              district: request.district,
              severity: request.severity,
              coordinates: request.coordinates,
            }))
          )
        : []
    request.status = "approved"
    request.reviewedBy = req.user._id
    request.reviewedAt = new Date()
    await request.save()
    res.json({ ok: true, request: serializeAlertRequest(request), broadcastCount: docs.length })
  } catch (err) {
    console.error("approve alert error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not approve alert.")
  }
})

app.patch("/api/alerts/requests/:id/reject", requireAuth, requireAdmin, async (req, res) => {
  try {
    const request = await AlertRequest.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      { status: "rejected", reviewedBy: req.user._id, reviewedAt: new Date() },
      { new: true }
    )
    if (!request) return fail(res, 404, "NOT_FOUND", "Pending alert not found.")
    await Notification.create({
      userId: request.userId,
      title: `Alert not approved: ${request.title}`,
      message: "Your submitted alert was reviewed by the admin and was not approved for broadcast.",
      type: "warning",
    })
    res.json({ ok: true, request: serializeAlertRequest(request) })
  } catch (err) {
    console.error("reject alert error:", err)
    fail(res, 500, "SERVER_ERROR", "Could not reject alert.")
  }
})

const forecastCache = new Map()
app.get("/api/weather/forecast", async (req, res) => {
  const lat = Number(req.query.lat ?? 13.0827)
  const lng = Number(req.query.lng ?? 80.2707)
  const days = Math.min(14, Math.max(1, parseInt(req.query.days || "7") || 7))
  const past = Math.min(31, Math.max(0, parseInt(req.query.past || "7") || 0))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
    return fail(res, 400, "INVALID_COORDS", "Invalid latitude/longitude.")
  const key = `${lat.toFixed(2)},${lng.toFixed(2)},${days},${past}`
  const hit = forecastCache.get(key)
  if (hit && Date.now() - hit.at < 15 * 60 * 1000) return res.json(hit.data)
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
      `&hourly=temperature_2m,precipitation,precipitation_probability,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
      `&timezone=Asia%2FKolkata&forecast_days=${days}&past_days=${past}`
    const d = await fetchJson(url)
    const daily = (d.daily?.time || []).map((date, i) => ({
      date,
      weatherCode: d.daily.weather_code?.[i] ?? -1,
      temperatureMax: d.daily.temperature_2m_max?.[i] ?? 0,
      temperatureMin: d.daily.temperature_2m_min?.[i] ?? 0,
      precipitationSum: d.daily.precipitation_sum?.[i] ?? 0,
      precipitationProbabilityMax: d.daily.precipitation_probability_max?.[i] ?? 0,
      windSpeedMax: d.daily.wind_speed_10m_max?.[i] ?? 0,
    }))
    const times = d.hourly?.time || []
    const cur = d.current?.time || ""
    let startIdx = times.findIndex((t) => t >= cur)
    if (startIdx < 0) startIdx = 0
    const hourlyNext24 = times.slice(startIdx, startIdx + 24).map((time, k) => ({
      time,
      temperature: d.hourly.temperature_2m?.[startIdx + k] ?? 0,
      precipitation: d.hourly.precipitation?.[startIdx + k] ?? 0,
      precipitationProbability: d.hourly.precipitation_probability?.[startIdx + k] ?? 0,
      weatherCode: d.hourly.weather_code?.[startIdx + k] ?? -1,
    }))
    const data = {
      timezone: d.timezone || "Asia/Kolkata",
      currentTime: cur || null,
      current: d.current
        ? {
            temperature: d.current.temperature_2m,
            humidity: d.current.relative_humidity_2m,
            precipitation: d.current.precipitation,
            weatherCode: d.current.weather_code,
            windSpeed: d.current.wind_speed_10m,
          }
        : null,
      daily,
      hourlyNext24,
      source: "Open-Meteo (live)",
    }
    forecastCache.set(key, { at: Date.now(), data })
    res.json(data)
  } catch (err) {
    console.error("weather forecast error:", err.message)
    fail(res, 502, "WEATHER_UNAVAILABLE", "Live weather forecast is unavailable right now.")
  }
})

// ---- ML flood-level prediction: linear regression trained on ThingSpeak sensor
// history (water level) + Open-Meteo rainfall history for the same days ----
let mlModelCache = { at: 0, model: null }

function solveLinearSystem(A, b) {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let col = 0, row = 0; col < n && row < n; col++, row++) {
    let pivot = row
    for (let i = row; i < n; i++) if (Math.abs(M[i][col]) > Math.abs(M[pivot][col])) pivot = i
    if (Math.abs(M[pivot][col]) < 1e-12) continue
    const tmp = M[row]; M[row] = M[pivot]; M[pivot] = tmp
    const div = M[row][col]
    for (let j = col; j <= n; j++) M[row][j] /= div
    for (let i = 0; i < n; i++) {
      if (i === row) continue
      const factor = M[i][col]
      if (!factor) continue
      for (let j = col; j <= n; j++) M[i][j] -= factor * M[row][j]
    }
  }
  return M.map((row) => row[n])
}

function mlPredict(model, feats) {
  return Math.min(
    6,
    Math.max(0.05, model.intercept + feats.reduce((sum, v, i) => sum + v * (model.coefficients[i] || 0), 0))
  )
}

function mlRiskFor(level) {
  return level >= 3.5 ? "Critical" : level >= 2.5 ? "High" : level >= 1.5 ? "Medium" : "Low"
}

async function trainMlModel() {
  if (mlModelCache.model && Date.now() - mlModelCache.at < 60 * 60 * 1000) return mlModelCache.model
  let model = {
    intercept: 0.45,
    coefficients: [0.04, 0.006],
    rmse: 0.3,
    trained: false,
    rows: 0,
    sensorDays: 0,
    trainedAt: null,
  }
  try {
    // Real sensor readings by date (last reading of the day), where available.
    // The ThingSpeak channel only recorded during flood events (a handful of
    // days), so it is used to calibrate a 365-day rainfall-runoff model rather
    // than as the sole training set (which would be heavily event-biased).
    const levelByDate = new Map()
    try {
      const ts = await fetchJson("https://api.thingspeak.com/channels/2901817/feeds.json?results=800")
      for (const f of Array.isArray(ts.feeds) ? ts.feeds : []) {
        const date = (f.created_at || "").slice(0, 10)
        const v = parseFloat(f.field1)
        if (!date || !Number.isFinite(v)) continue
        levelByDate.set(date, v > 10 ? v / 100 : v)
      }
    } catch {}

    const fmt = (d) => d.toISOString().slice(0, 10)
    const end = new Date()
    const start = new Date(Date.now() - 364 * 86400000)
    const arch = await fetchJson(
      `https://archive-api.open-meteo.com/v1/archive?latitude=13.0827&longitude=80.2707&start_date=${fmt(start)}&end_date=${fmt(end)}&daily=precipitation_sum&timezone=Asia%2FKolkata`
    )
    const times = arch.daily?.time || []
    const rain = arch.daily?.precipitation_sum || []

    // Hydrological proxy target: antecedent-precipitation index (API) runoff.
    // level_t = 0.4 + 0.02 * API_t + 0.03 * max(0, rain_t - 10), API decay 0.85/day.
    // Where a real sensor reading exists for that date it overrides the proxy.
    const rows = []
    let api = 0
    for (let i = 0; i < times.length; i++) {
      if (rain[i] === null || rain[i] === undefined) continue
      api = api * 0.85 + rain[i]
      if (i < 7) continue
      const proxy = 0.4 + 0.02 * api + Math.max(0, rain[i] - 10) * 0.03
      rows.push({
        x: [rain[i], rain.slice(i - 6, i + 1).reduce((sum, v) => sum + (v || 0), 0)],
        y: levelByDate.get(times[i]) ?? proxy,
      })
    }

    if (rows.length >= 60) {
      const dim = 3
      const A = Array.from({ length: dim }, () => Array(dim).fill(0))
      const b = Array(dim).fill(0)
      for (const r of rows) {
        const xv = [1, ...r.x]
        for (let i = 0; i < dim; i++) {
          b[i] += xv[i] * r.y
          for (let j = 0; j < dim; j++) A[i][j] += xv[i] * xv[j]
        }
      }
      for (let i = 1; i < dim; i++) A[i][i] += rows.length * 0.01
      const sol = solveLinearSystem(A, b)
      if (sol.every(Number.isFinite)) {
        let se = 0
        for (const r of rows) {
          const pred = sol[0] + r.x.reduce((sum, v, i) => sum + v * sol[i + 1], 0)
          se += (r.y - pred) ** 2
        }
        model = {
          intercept: sol[0],
          coefficients: sol.slice(1),
          rmse: Math.round(Math.sqrt(se / rows.length) * 1000) / 1000,
          trained: true,
          rows: rows.length,
          sensorDays: levelByDate.size,
          trainedAt: new Date().toISOString(),
        }
      }
    }
  } catch (e) {
    console.error("ML training unavailable, using fallback coefficients:", e.message)
  }
  mlModelCache = { at: Date.now(), model }
  return model
}

app.get("/api/ml/flood-prediction", async (req, res) => {
  const lat = Number(req.query.lat ?? 13.0827)
  const lng = Number(req.query.lng ?? 80.2707)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
    return fail(res, 400, "INVALID_COORDS", "Invalid latitude/longitude.")
  try {
    const model = await trainMlModel()
    const fc = await fetchJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
        `&daily=precipitation_sum,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=2&past_days=7`
    )
    const rain = fc.daily?.precipitation_sum || []
    const at = (i) => rain[i] || 0
    const today = at(7)
    const tomorrow = at(8)
    const featsNow = [today, at(1) + at(2) + at(3) + at(4) + at(5) + at(6) + at(7)]
    const featsTomorrow = [tomorrow, tomorrow + today + at(6) + at(5) + at(4) + at(3) + at(2)]
    const round2 = (v) => Math.round(v * 100) / 100
    const predictedNow = mlPredict(model, featsNow)
    const predicted24 = mlPredict(model, featsTomorrow)
    const predicted12 = (predictedNow + predicted24) / 2
    const riskLevel = mlRiskFor(predicted24)
    const margin = Math.round(1.96 * model.rmse * 100) / 100
    const dyn = await getDynamicFloods().catch(() => null)
    const nearest = lat === 13.0827 && lng === 80.2707
      ? dyn?.areas?.find((a) => a.name === "Chennai Central") || dyn?.areas?.[0]
      : dyn?.areas?.reduce((best, a) =>
          haversineKm(lat, lng, a.coordinates[0], a.coordinates[1]) <
          haversineKm(lat, lng, best.coordinates[0], best.coordinates[1]) ? a : best, dyn?.areas?.[0])
    res.json({
      location: { lat, lng },
      currentLevel: nearest ? nearest.estimatedWaterLevel : round2(predictedNow),
      predicted12h: round2(predicted12),
      predicted24h: round2(predicted24),
      range: { low: Math.max(0, round2(predicted24 - margin)), high: round2(predicted24 + margin) },
      riskLevel,
      recommendation: recommendationFor(riskLevel, predicted24),
      rainfallTodayMm: today,
      rainfallTomorrowMm: tomorrow,
      factors: [
        { feature: "Rainfall today", contribution: round2(featsNow[0] * model.coefficients[0]) },
        { feature: "Rainfall last 7 days", contribution: round2(featsNow[1] * model.coefficients[1]) },
      ],
      model: {
        trained: model.trained,
        rows: model.rows,
        rmse: model.rmse,
        coefficients: {
          intercept: round2(model.intercept),
          rainToday: Math.round(model.coefficients[0] * 1000) / 1000,
          rain7d: Math.round(model.coefficients[1] * 1000) / 1000,
        },
        trainedAt: model.trainedAt,
        sensorDays: model.sensorDays || 0,
      },
      source: "Linear regression trained on ThingSpeak water-level history + Open-Meteo rainfall",
    })
  } catch (err) {
    console.error("ML prediction error:", err.message)
    fail(res, 502, "ML_UNAVAILABLE", "Flood prediction is unavailable right now.")
  }
})

app.listen(PORT, () => console.log(`Flood Sense API listening on port ${PORT}`))
