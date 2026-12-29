"use client"

import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  AlertCircle,
  Settings,
  Wrench,
  ThumbsUp,
  Sparkles,
} from "lucide-react"
import { useAppContext } from "../context/AppContext"
import { useLanguage } from "../i18n/LanguageContext"
import { fileToAvatarDataUrl } from "../services/api"

const features = [
  {
    icon: <Settings className="h-5 w-5 text-slate-400" />,
    title: "Real-time Flood Monitoring",
    description:
      "IoT sensors continuously track water levels, rainfall, and flow patterns to deliver instant situational updates.",
  },
  {
    icon: <Wrench className="h-5 w-5 text-slate-400" />,
    title: "Reliable & Resilient System",
    description:
      "Built with fault-tolerant hardware and secure cloud architecture that stays operational even during harsh conditions.",
  },
  {
    icon: <ThumbsUp className="h-5 w-5 text-slate-400" />,
    title: "Community-First Alerts",
    description: "Provides hyperlocal alerts and safety instructions so people receive the right guidance at the right time.",
  },
  {
    icon: <Sparkles className="h-5 w-5 text-slate-400" />,
    title: "Predictive AI Insights",
    description: "AI models forecast flood risks early, enabling smarter evacuation planning and faster emergency response.",
  },
]

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [isSignup, setIsSignup] = useState(false)
  const [name, setName] = useState("")
  const [avatarPreview, setAvatarPreview] = useState("")

  const { login, signup } = useAppContext()
  const { t } = useLanguage()
  const navigate = useNavigate()

  useEffect(() => {
    const savedEmail = localStorage.getItem("floodSenseEmail")
    if (savedEmail) {
      setEmail(savedEmail)
      setRememberMe(true)
    }
  }, [])

  const friendlyError = (err: unknown) => {
    const e = err as { code?: string; message?: string }
    switch (e?.code) {
      case "INVALID_CREDENTIALS":
        return "Invalid email or password. New here? Use Sign up below to create an account."
      case "EMAIL_IN_USE":
        return "An account with this email already exists. Sign in instead."
      case "WEAK_PASSWORD":
        return "Password is too weak - use at least 6 characters."
      case "INVALID_EMAIL":
        return "Enter a valid email address."
      case "UNAUTHORIZED":
        return "Your session has expired. Please sign in again."
      case "NETWORK_ERROR":
        return "Network error. Check your connection and try again."
      default:
        return e?.message ?? "An error occurred. Please try again."
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setAvatarPreview(await fileToAvatarDataUrl(file))
    } catch {
      setError("Could not read that image. Try a JPG or PNG.")
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      if (rememberMe) {
        localStorage.setItem("floodSenseEmail", email)
      } else {
        localStorage.removeItem("floodSenseEmail")
      }

      if (isSignup && !name.trim()) {
        setError("Please enter a username.")
        return
      }
      const success = isSignup
        ? await signup(email, password, name.trim(), avatarPreview || undefined)
        : await login(email, password)
      if (success) {
        navigate("/")
      } else {
        setError("Invalid email or password")
      }
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen login-stage text-slate-100">
      <div className="relative min-h-screen overflow-hidden">
        <div className="login-grid absolute inset-0"></div>
        <div className="login-orb float-slow"></div>
        <div className="login-orb secondary float-slower"></div>

        <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl items-center px-6 py-16">
          <div className="grid w-full gap-12 lg:grid-cols-[1fr_1fr] items-center">
            {/* Features Section */}
            <section className="login-fade">
              <div className="space-y-8">
                {features.map((feature) => (
                  <div key={feature.title} className="flex items-start gap-4">
                    <div className="mt-0.5">
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">{feature.title}</h3>
                      <p className="mt-1 text-sm text-slate-400 leading-relaxed">{feature.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Login Card Section */}
            <section className="login-fade-200">
              <div className="login-card rounded-2xl px-8 py-10">
                <h2 className="font-display text-3xl font-semibold text-white">{isSignup ? t("login_create_account") : t("login_sign_in")}</h2>

                {error && (
                  <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                  </div>
                )}

                <form className="mt-8 space-y-5" onSubmit={handleLogin}>
                  {isSignup && (
                    <>
                      <div>
                        <label htmlFor="username" className="text-sm font-medium text-slate-300">
                          {t("login_username")}
                        </label>
                        <input
                          id="username"
                          name="username"
                          type="text"
                          autoComplete="name"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="mt-2 w-full rounded-lg border border-slate-600/60 bg-slate-800/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400/70 focus:outline-none focus:ring-1 focus:ring-sky-400/50"
                          placeholder="Your name"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-slate-300">
                          {t("login_profile_pic")}
                        </label>
                        <div className="mt-2 flex items-center gap-3">
                          <img
                            src={avatarPreview || "/placeholder.svg?height=40&width=40"}
                            alt="Profile preview"
                            className="h-12 w-12 rounded-full border border-slate-600 object-cover"
                          />
                          <label
                            htmlFor="avatar-upload"
                            className="cursor-pointer rounded-lg border border-slate-600/60 bg-slate-800/60 px-4 py-2 text-sm text-slate-200 transition hover:bg-slate-700/60"
                          >
                            {t("login_choose_photo")}
                          </label>
                          <input
                            id="avatar-upload"
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarChange}
                            className="hidden"
                          />
                          {avatarPreview && (
                            <button
                              type="button"
                              onClick={() => setAvatarPreview("")}
                              className="text-sm text-rose-300 hover:text-rose-200"
                            >
                              {t("login_remove")}
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">You can also change it later in your Profile.</p>
                      </div>
                    </>
                  )}
                  <div>
                    <label htmlFor="email" className="text-sm font-medium text-slate-300">
                      {t("login_email")}
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-slate-600/60 bg-slate-800/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400/70 focus:outline-none focus:ring-1 focus:ring-sky-400/50"
                      placeholder="your@email.com"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="password" className="text-sm font-medium text-slate-300">
                        {t("login_password")}
                      </label>
                    </div>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-slate-600/60 bg-slate-800/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400/70 focus:outline-none focus:ring-1 focus:ring-sky-400/50"
                      placeholder="••••••••"
                    />
                  </div>

                  <div className="flex items-center gap-2 text-sm text-slate-300">
                    <input
                      id="remember-me"
                      name="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-sky-400"
                    />
                    <label htmlFor="remember-me">{t("login_remember_me")}</label>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full rounded-lg bg-slate-600 hover:bg-slate-500 px-4 py-3 text-sm font-semibold text-white transition disabled:opacity-60"
                  >
                    {isLoading ? "Please wait..." : isSignup ? t("login_create_account") : t("login_sign_in")}
                  </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-400">
                  {isSignup ? t("login_have_account") + " " : t("login_no_account") + " "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignup((v) => !v)
                      setError("")
                    }}
                    className="text-sky-400 hover:text-sky-300"
                  >
                    {isSignup ? t("login_sign_in") : t("login_sign_up")}
                  </button>
                </p>

              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
