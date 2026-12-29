"use client"
import { useState, useEffect, useRef } from "react"
import { Bell, X, Check, AlertTriangle, Info, CheckCircle, ChevronsUp, MapPin, Trash2 } from "lucide-react"
import { useAppContext } from "../context/AppContext"
import { useLanguage } from "../i18n/LanguageContext"
import { useNavigate } from "react-router-dom"
import { createPortal } from "react-dom"

export default function Notifications() {
  const { alerts, markAlertAsRead, markAllAlertsAsRead, deleteAlert, clearAllAlerts } = useAppContext()
  const { t } = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const seenIdsRef = useRef<Set<string> | null>(null)
  const [toast, setToast] = useState<(typeof alerts)[number] | null>(null)
  const navigate = useNavigate()

  const unreadCount = alerts.filter((alert) => !alert.read).length

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        buttonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  // Toast + optional desktop notification only for genuinely NEW alerts (not on first load)
  useEffect(() => {
    const ids = new Set(alerts.map((a) => a.id))
    if (seenIdsRef.current) {
      const fresh = alerts.find((a) => !seenIdsRef.current!.has(a.id))
      if (fresh && buttonRef.current?.getClientRects().length) {
        setToast(fresh)
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification(fresh.title, { body: fresh.message })
          } catch (e) { console.error("Desktop notification failed:", e) }
        }
      }
    }
    seenIdsRef.current = ids
  }, [alerts])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(t)
  }, [toast])

  const getAlertIcon = (type: string) => {
    switch (type) {
      case "error":
        return <AlertTriangle className="text-red-500" size={20} />
      case "warning":
        return <AlertTriangle className="text-amber-500" size={20} />
      case "success":
        return <CheckCircle className="text-green-500" size={20} />
      default:
        return <Info className="text-blue-500" size={20} />
    }
  }

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.round(diffMs / 60000)

    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins} min${diffMins === 1 ? "" : "s"} ago`

    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`

    const diffDays = Math.floor(diffHours / 24)
    return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`
  }

  const handleNavigateToAlert = (alert: (typeof alerts)[number]) => {
    markAlertAsRead(alert.id)
    setIsOpen(false)
    setToast(null)
    if (alert.coordinates) {
      localStorage.setItem(
        "mapNavigationTarget",
        JSON.stringify({
          coordinates: alert.coordinates,
          zoom: 15,
          title: alert.title,
          message: alert.message,
        }),
      )
      navigate("/map")
    }
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        id="notifications-button"
        className="relative p-2 rounded-full hover:bg-gray-100"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && createPortal(
        <div
          ref={dropdownRef}
          id="notifications-dropdown"
          className="fixed bg-white rounded-lg shadow-lg overflow-hidden"
          style={{
            width: "min(360px, calc(100vw - 2rem))",
            right: "1rem",
            top: "5rem",
            zIndex: 10000,
            maxHeight: isExpanded ? "calc(100dvh - 6rem)" : "min(600px, calc(100dvh - 6rem))",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div className="flex flex-wrap justify-between items-center gap-3 p-4 border-b sticky top-0 bg-white z-10">
            <h3 className="font-medium">{t("notif_title")}</h3>
            <div className="flex gap-2">
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="text-gray-500 hover:text-gray-700"
                title={isExpanded ? "Collapse" : "Expand"}
              >
                <ChevronsUp
                  className={`transform ${isExpanded ? "rotate-180" : ""} transition-transform duration-300`}
                  size={16}
                />
              </button>
              <button
                onClick={() => markAllAlertsAsRead()}
                className="text-sm text-gray-500 hover:text-gray-700"
                disabled={alerts.every((a) => a.read)}
              >
                {t("notif_mark_all")}
              </button>
              <button
                onClick={() => clearAllAlerts()}
                className="text-sm text-gray-500 hover:text-gray-700"
                disabled={alerts.length === 0}
              >
                {t("notif_clear_all")}
              </button>
              <button onClick={() => setIsOpen(false)}>
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto flex-1">
            {alerts.length === 0 ? (
              <div className="p-4 text-center text-gray-500">{t("notif_none")}</div>
            ) : (
              alerts.map((alert) => (
                <div key={alert.id} className={`p-4 border-b hover:bg-gray-50 ${!alert.read ? "bg-blue-50" : ""}`}>
                  <div className="flex gap-3">
                    <div className="flex-shrink-0 mt-1">{getAlertIcon(alert.type)}</div>
                    <div className="flex-grow min-w-0 break-words">
                      <div className="flex justify-between items-start">
                        <h4 className="font-medium">{alert.title}</h4>
                        <div className="flex gap-2 shrink-0">
                          {!alert.read && (
                            <button
                              onClick={() => markAlertAsRead(alert.id)}
                              className="text-blue-500 hover:text-blue-700"
                              aria-label="Mark as read"
                            >
                              <Check size={16} />
                            </button>
                          )}
                          <button
                            onClick={() => deleteAlert(alert.id)}
                            className="text-gray-400 hover:text-red-600"
                            aria-label="Delete notification"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{alert.message}</p>
                      <div className="flex justify-between items-center mt-2">
                        <p className="text-xs text-gray-400">{formatTime(alert.timestamp)}</p>
                        {alert.coordinates && (
                          <button
                            onClick={() => handleNavigateToAlert(alert)}
                            className="flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700"
                          >
                            <MapPin size={12} />
                            <span>View on map</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="p-3 border-t">
            <button
              onClick={() => {
                navigate("/alerts")
                setIsOpen(false)
              }}
              className="w-full text-sm text-blue-600 hover:text-blue-800"
            >
              {t("notif_view_all")}
            </button>
          </div>
        </div>,
        document.body
      )}

      {toast && createPortal(
        <div className="fixed rounded-lg border bg-white p-4 shadow-xl"
          style={{ bottom: "1rem", right: "1rem", width: "min(360px, calc(100vw - 2rem))", zIndex: 10001, boxSizing: "border-box" }}>
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 mt-1">{getAlertIcon(toast.type)}</div>
            <div className="flex-grow min-w-0 break-words">
              <h4 className="text-sm font-medium">{toast.title}</h4>
              <p className="mt-1 text-sm text-gray-600">{toast.message}</p>
              <div className="mt-2 flex flex-wrap gap-3">
                <button
                  onClick={() => handleNavigateToAlert(toast)}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  {t("common_view")}
                </button>
                {typeof Notification !== "undefined" && Notification.permission === "default" && (
                  <button
                    onClick={() => {
                      void Notification.requestPermission()
                    }}
                    className="text-xs text-gray-500 hover:text-gray-700"
                  >
                    {t("notif_enable_desktop")}
                  </button>
                )}
              </div>
            </div>
            <button className="shrink-0 p-1" onClick={() => setToast(null)} aria-label="Dismiss notification">
              <X size={16} />
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
