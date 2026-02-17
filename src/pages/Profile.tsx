import React, { useEffect, useState } from "react"
import { updateEmail, updateProfile } from "firebase/auth"
import { Save, User, Mail } from "lucide-react"
import { getFirebaseAuth } from "../firebase/client"
import { useAppContext } from "../context/AppContext"
import LoadingSpinner from "../components/LoadingSpinner"

export default function Profile() {
  const { user, refreshUserFromAuth } = useAppContext()
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    setDisplayName(user?.name ?? "")
    setEmail(user?.email ?? "")
  }, [user])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    setIsSaving(true)

    try {
      const auth = getFirebaseAuth()
      const currentUser = auth.currentUser

      if (!currentUser) {
        setError("No authenticated user found.")
        setIsSaving(false)
        return
      }

      if (displayName !== currentUser.displayName) {
        await updateProfile(currentUser, { displayName })
      }

      if (email !== currentUser.email && email.trim()) {
        await updateEmail(currentUser, email)
      }

      await currentUser.reload()
      refreshUserFromAuth()
      setSuccess("Profile updated successfully.")
    } catch (err: any) {
      setError(err?.message ?? "Failed to update profile.")
    } finally {
      setIsSaving(false)
    }
  }

  if (!user) {
    return <LoadingSpinner fullScreen type="dots" />
  }

  return (
    <div className="p-4 md:p-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold mb-6">Update Profile</h1>

        <div className="flex items-center gap-4 mb-6">
          <img
            src={user.avatar || "/placeholder.svg?height=96&width=96"}
            alt={user.name}
            className="w-20 h-20 rounded-full border"
          />
          <div>
            <div className="text-lg font-medium">{user.name}</div>
            <div className="text-sm text-gray-500">{user.email}</div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 bg-white p-6 rounded-xl shadow-sm">
          <div>
            <label className="block text-sm font-medium text-gray-700">Full name</label>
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
            <label className="block text-sm font-medium text-gray-700">Email</label>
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
              Updating email may require re-authentication depending on your Firebase settings.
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
            Save changes
          </button>
        </form>
      </div>
    </div>
  )
}
