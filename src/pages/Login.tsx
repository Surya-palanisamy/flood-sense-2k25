"use client"

import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  AlertCircle,
  Moon,
  Settings,
  Wrench,
  ThumbsUp,
  Sparkles,
} from "lucide-react"
import { useAppContext } from "../context/AppContext"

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

  const { login, loginWithGoogle } = useAppContext()
  const navigate = useNavigate()

  useEffect(() => {
    const savedEmail = localStorage.getItem("floodSenseEmail")
    if (savedEmail) {
      setEmail(savedEmail)
      setRememberMe(true)
    }
  }, [])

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

      const success = await login(email, password)
      if (success) {
        navigate("/")
      } else {
        setError("Invalid email or password")
      }
    } catch (err) {
      setError("An error occurred during login")
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError("")
    setIsLoading(true)

    try {
      const success = await loginWithGoogle()
      if (success) {
        navigate("/")
      } else {
        setError("Google login failed")
      }
    } catch (err) {
      setError("An error occurred during login")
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

        {/* Dark mode toggle */}
        <button className="absolute right-6 top-6 z-20 p-2 text-slate-400 hover:text-white transition">
          <Moon className="h-5 w-5" />
        </button>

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
                <h2 className="font-display text-3xl font-semibold text-white">Sign in</h2>

                {error && (
                  <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                  </div>
                )}

                <form className="mt-8 space-y-5" onSubmit={handleLogin}>
                  <div>
                    <label htmlFor="email" className="text-sm font-medium text-slate-300">
                      Email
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
                        Password
                      </label>
                      <a href="#" className="text-sm text-sky-400 hover:text-sky-300">
                        Forgot your password?
                      </a>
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
                    <label htmlFor="remember-me">Remember me</label>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full rounded-lg bg-slate-600 hover:bg-slate-500 px-4 py-3 text-sm font-semibold text-white transition disabled:opacity-60"
                  >
                    {isLoading ? "Signing in..." : "Sign in"}
                  </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-400">
                  Don&apos;t have an account?{" "}
                  <a href="#" className="text-sky-400 hover:text-sky-300">
                    Sign up
                  </a>
                </p>

                <div className="mt-6 flex items-center gap-3 text-xs text-slate-500">
                  <div className="h-px flex-1 bg-slate-700/60"></div>
                  or
                  <div className="h-px flex-1 bg-slate-700/60"></div>
                </div>

                <button
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                  className="mt-6 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-600/60 bg-slate-800/60 px-4 py-3 text-sm font-medium text-slate-200 transition hover:border-slate-500/70 hover:bg-slate-700/60 hover:text-white disabled:opacity-60"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  Sign in with Google
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
