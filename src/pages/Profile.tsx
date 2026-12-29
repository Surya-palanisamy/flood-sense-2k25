import React, { useEffect, useState } from "react"
import { Save, User, Mail } from "lucide-react"
import { authApi, fileToAvatarDataUrl } from "../services/api"
import { useAppContext } from "../context/AppContext"
import { useLanguage } from "../i18n/LanguageContext"
import LoadingSpinner from "../components/LoadingSpinner"

export default function Profile() {
  const { user, refreshUserFromAuth } = useAppContext()
  const { t } = useLanguage()
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [avatar, setAvatar] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [pwError, setPwError] = useState("")
  const [pwSuccess, setPwSuccess] = useState("")
  const [pwSaving, setPwSaving] = useState(false)

  useEffect(() => {
    setDisplayName(user?.name ?? "")
    setEmail(user?.email ?? "")
    setAvatar(user?.avatar?.startsWith("data:image") ? user.avatar : "")
  }, [user])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setAvatar(await fileToAvatarDataUrl(file))
    } catch {
      setError("Could not read that image. Try a JPG or PNG.")
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    setIsSaving(true)

    try {
      if (!user) {
        setError("No authenticated user found.")
        setIsSaving(false)
        return
      }
      await authApi.updateProfile(displayName, email, avatar || undefined)
      await refreshUserFromAuth()
      setSuccess("Profile updated successfully.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwError("")
    setPwSuccess("")
    if (newPassword.length < 6) {
      setPwError("New password must be at least 6 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.")
      return
    }
    setPwSaving(true)
    try {
      await authApi.changePassword(currentPassword, newPassword)
      setPwSuccess("Password changed successfully. Use it the next time you sign in.")
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Failed to change password.")
    } finally {
      setPwSaving(false)
    }
  }

  if (!user) {
    return <LoadingSpinner fullScreen type="dots" />
  }

  return (
    <div className="p-4 md:p-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold mb-6">{t("profile_title")}</h1>

        <div className="flex items-center gap-4 mb-6">
          <img
            src={avatar || user.avatar || "/placeholder.svg?height=96&width=96"}
            alt={user.name}
            className="w-20 h-20 rounded-full border object-cover"
          />
          <div>
            <div className="text-lg font-medium">{user.name}</div>
            <div className="text-sm text-gray-500">{user.email}</div>
            <div className="text-xs font-medium text-blue-600 mt-1">{user.role === "Admin" ? t("role_admin") : t("role_user")}</div>
            <div className="mt-2">
              <label
                htmlFor="profile-photo"
                className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
              >
                Change photo
              </label>
              <input
                id="profile-photo"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 bg-white p-6 rounded-xl shadow-sm">
          <div>
            <label className="block text-sm font-medium text-gray-700">{t("profile_full_name")}</label>
            <div className="mt-1 flex items-center gap-2 rounded-lg border px-3 py-2">
              <User size={16} className="text-gray-400" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full outline-none text-sm"
                placeholder="Your name"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">{t("profile_email")}</label>
            <div className="mt-1 flex items-center gap-2 rounded-lg border px-3 py-2">
              <Mail size={16} className="text-gray-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full outline-none text-sm"
                placeholder="you@example.com"
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              This email is used to sign in to Flood Sense.
            </p>
          </div>

          {error && <div className="text-sm text-red-600">{error}</div>}
          {success && <div className="text-sm text-green-600">{success}</div>}

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {isSaving ? <LoadingSpinner size="sm" color="white" /> : <Save size={16} />}
            {t("profile_save")}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="mt-6 space-y-4 bg-white p-6 rounded-xl shadow-sm">
          <h2 className="text-xl font-bold">{t("profile_change_password")}</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700">{t("profile_current_password")}</label>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2 outline-none"
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">{t("profile_new_password")}</label>
            <input
              type="password"
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2 outline-none"
              placeholder="At least 6 characters"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">{t("profile_confirm_password")}</label>
            <input
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2 outline-none"
              placeholder="••••••••"
            />
          </div>
          {pwError && <div className="text-sm text-red-600">{pwError}</div>}
          {pwSuccess && <div className="text-sm text-green-600">{pwSuccess}</div>}
          <button
            type="submit"
            disabled={pwSaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {pwSaving ? "Changing..." : t("profile_change_btn")}
          </button>
        </form>
      </div>
    </div>
  )
}
