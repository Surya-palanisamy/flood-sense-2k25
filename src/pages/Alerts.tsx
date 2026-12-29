"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Bell, AlertTriangle, Info, Trash2, Check, Send, Users, Bot, MessageSquare, RefreshCw } from "lucide-react"
import { useAppContext } from "../context/AppContext"
import { useLanguage } from "../i18n/LanguageContext"
import { alertRequestsApi, type AlertRequest } from "../services/api"
import LoadingSpinner from "../components/LoadingSpinner"

export default function Alerts() {
  const {
    isLoading,
    alerts,
    user,
    refreshData,
    refreshNotifications,
    sendEmergencyBroadcast,
    addAlert,
    markAlertAsRead,
    deleteAlert,
    approveAlertRequest,
    rejectAlertRequest,
  } = useAppContext()
  const { t } = useLanguage()
  const [messageTitle, setMessageTitle] = useState("")
  const [messageContent, setMessageContent] = useState("")
  const [notificationType, setNotificationType] = useState("SMS")
  const [refreshing, setRefreshing] = useState(false)
  const [selectedAlert, setSelectedAlert] = useState<string | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showNewAlertModal, setShowNewAlertModal] = useState(false)
  const [newAlertTitle, setNewAlertTitle] = useState("")
  const [newAlertMessage, setNewAlertMessage] = useState("")
  const [newAlertType, setNewAlertType] = useState("warning")
  const [sendingAlert, setSendingAlert] = useState(false)
  const isAdmin = user?.role === "Admin"
  const [pendingRequests, setPendingRequests] = useState<AlertRequest[]>([])
  const [myRequests, setMyRequests] = useState<AlertRequest[]>([])

  const loadAlertRequests = async () => {
    try {
      if (isAdmin) {
        const { requests } = await alertRequestsApi.listPending()
        setPendingRequests(requests)
      } else {
        const { requests } = await alertRequestsApi.listMine()
        setMyRequests(requests)
      }
    } catch (e) {
      console.error("Failed to load alert requests:", e)
    }
  }

  useEffect(() => {
    void loadAlertRequests()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin])

  const unreadCount = alerts.filter((a) => !a.read).length
  const alertStats = [
    { title: t("alerts_total"), value: String(alerts.length), icon: <Bell className="text-blue-500" size={20} /> },
    { title: t("alerts_unread"), value: String(unreadCount), icon: <MessageSquare className="text-orange-500" size={20} /> },
    { title: t("alerts_critical"), value: String(alerts.filter((a) => a.type === "error").length), icon: <AlertTriangle className="text-red-500" size={20} /> },
    { title: t("alerts_read"), value: String(alerts.length - unreadCount), icon: <Info className="text-green-500" size={20} /> },
  ]

  const aiSuggestions = [
    {
      id: "S001",
      severity: "Moderate",
      confidence: "89%",
      message: t("alerts_suggestion_1"),
    },
    {
      id: "S002",
      severity: "Low",
      confidence: "95%",
      message: t("alerts_suggestion_2"),
    },
  ]

  const responseData = [
    {
      id: "R001",
      title: "Severe Weather Warning",
      time: "10:45 AM",
      delivered: "12,458",
      responded: "9,468",
    },
    {
      id: "R002",
      title: "Road Closure Alert",
      time: "09:30 AM",
      delivered: "12,458",
      responded: "11,442",
    },
  ]

  const handleRefresh = async () => {
    setRefreshing(true)
    await Promise.all([refreshData(), refreshNotifications()])
    setTimeout(() => setRefreshing(false), 1000)
  }

  const handleSendAlert = async (e: FormEvent) => {
    e.preventDefault()
    if (messageTitle && messageContent) {
      setSendingAlert(true)
      try {
        await sendEmergencyBroadcast(`${messageTitle}: ${messageContent}`)
        setMessageTitle("")
        setMessageContent("")
      } catch (error) {
        console.error("Error sending alert:", error)
      } finally {
        setSendingAlert(false)
      }
    }
  }

  const handleApproveRequest = async (id: string) => {
    try {
      await approveAlertRequest(id)
      setPendingRequests((prev) => prev.filter((r) => r.id !== id))
    } catch (e) {
      console.error("Failed to approve alert:", e)
    }
  }

  const handleRejectRequest = async (id: string) => {
    try {
      await rejectAlertRequest(id)
      setPendingRequests((prev) => prev.filter((r) => r.id !== id))
    } catch (e) {
      console.error("Failed to reject alert:", e)
    }
  }

  const handleDeleteAlert = (id: string) => {
    setSelectedAlert(id)
    setShowDeleteModal(true)
  }

  const confirmDeleteAlert = () => {
    if (selectedAlert) deleteAlert(selectedAlert)
    setShowDeleteModal(false)
    setSelectedAlert(null)
  }

  const handleUseAiSuggestion = (suggestion: (typeof aiSuggestions)[number]) => {
    setMessageTitle(`AI Suggested: ${suggestion.severity} Alert`)
    setMessageContent(suggestion.message)
  }

  const handleCreateNewAlert = async (e: FormEvent) => {
    e.preventDefault()
    if (newAlertTitle && newAlertMessage) {
      setSendingAlert(true)
      try {
        await addAlert({
          title: newAlertTitle,
          message: newAlertMessage,
          type: newAlertType as "info" | "warning" | "error",
        })
        setNewAlertTitle("")
        setNewAlertMessage("")
        setShowNewAlertModal(false)
      } catch (error) {
        console.error("Error creating alert:", error)
      } finally {
        setSendingAlert(false)
      }
    }
  }

  if (isLoading) {
    return <LoadingSpinner fullScreen type="dots" />
  }

  return (
    <div className="p-4 md:p-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {alertStats.map((stat, index) => (
          <div key={index} className="bg-white rounded-xl p-4 md:p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">{stat.title}</p>
                <h3 className="text-2xl md:text-3xl font-bold mt-2">{stat.value}</h3>
              </div>
              <div className="bg-gray-50 p-3 rounded-full">{stat.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column */}
        <div className="space-y-8">
          {/* Active Alerts Table */}
          <div className="bg-white rounded-xl shadow-sm">
            <div className="flex justify-between items-center p-4 md:p-6 border-b">
              <h2 className="text-lg md:text-xl font-semibold">{t("alerts_notifications")}</h2>
              <div className="flex gap-2">
                <button
                  onClick={handleRefresh}
                  className={`p-2 rounded-full hover:bg-gray-100 ${refreshing ? "animate-spin" : ""}`}
                  disabled={refreshing}
                >
                  <RefreshCw size={20} />
                </button>
                <button
                  onClick={() => setShowNewAlertModal(true)}
                  className="flex items-center gap-2 bg-blue-500 text-white px-3 md:px-4 py-2 rounded-lg hover:bg-blue-600"
                >
                  <Bell size={18} />
                  <span className="hidden sm:inline">{t("alerts_issue_new")}</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t("alerts_status")}</th>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      {t("alerts_message_title")}
                    </th>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      {t("alerts_col_risk")}
                    </th>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      {t("alerts_col_time")}
                    </th>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      {t("alerts_status")}
                    </th>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t("alerts_col_actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {alerts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 md:px-6 py-8 text-center text-gray-500">
                        {t("alerts_empty")}
                      </td>
                    </tr>
                  ) : (
                    alerts.map((alert) => (
                      <tr key={alert.id} className={alert.read ? "" : "bg-blue-50"}>
                        <td className="px-4 md:px-6 py-4">
                          <div
                            className={`w-3 h-3 rounded-full ${
                              alert.type === "error"
                                ? "bg-red-500"
                                : alert.type === "warning"
                                  ? "bg-orange-500"
                                  : alert.type === "success"
                                    ? "bg-green-500"
                                    : "bg-blue-500"
                            }`}
                          ></div>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <div className="font-medium">{alert.title}</div>
                          <div className="text-sm text-gray-500">{alert.message}</div>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-700">
                            {alert.severity || alert.type}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-gray-500">
                          {new Date(alert.timestamp).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <span
                            className={`px-2 py-1 rounded-full text-xs ${
                              alert.read ? "bg-gray-100 text-gray-600" : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {alert.read ? t("alerts_read") : t("alerts_unread")}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <div className="flex gap-2">
                            {!alert.read && (
                              <button
                                className="text-blue-500 hover:text-blue-700"
                                onClick={() => markAlertAsRead(alert.id)}
                                aria-label="Mark as read"
                              >
                                <Check size={16} />
                              </button>
                            )}
                            <button
                              className="text-gray-400 hover:text-red-600"
                              onClick={() => handleDeleteAlert(alert.id)}
                              aria-label="Delete notification"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {isAdmin && pendingRequests.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 border-2 border-amber-300">
              <h2 className="text-lg md:text-xl font-semibold">{t("alerts_pending")} ({pendingRequests.length})</h2>
              <p className="text-sm text-gray-500 mt-1">
                {t("alerts_pending_intro")}
              </p>
              <div className="space-y-3 mt-4">
                {pendingRequests.map((r) => (
                  <div key={r.id} className="border rounded-lg p-4">
                    <div className="font-medium">{r.title}</div>
                    <div className="text-sm text-gray-600 mt-1">{r.message}</div>
                    <div className="text-xs text-gray-400 mt-1">
                      {t("alerts_from")} {r.userName} ({r.userEmail}) · {new Date(r.createdAt).toLocaleString()}
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleApproveRequest(r.id)}
                        className="bg-green-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-green-700"
                      >
                        {t("alerts_approve")}
                      </button>
                      <button
                        onClick={() => handleRejectRequest(r.id)}
                        className="bg-red-500 text-white px-3 py-1 rounded-lg text-sm hover:bg-red-600"
                      >
                        {t("alerts_reject")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isAdmin && myRequests.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold mb-4">{t("alerts_my_submitted")}</h2>
              <div className="space-y-3">
                {myRequests.map((r) => (
                  <div key={r.id} className="border rounded-lg p-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium">{r.title}</div>
                      <div className="text-sm text-gray-600 mt-1">{r.message}</div>
                      <div className="text-xs text-gray-400 mt-1">{new Date(r.createdAt).toLocaleString()}</div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-xs whitespace-nowrap ${
                        r.status === "approved"
                          ? "bg-green-100 text-green-700"
                          : r.status === "rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {r.status === "approved" ? t("alerts_status_approved") : r.status === "rejected" ? t("alerts_status_rejected") : t("alerts_status_pending")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Send Emergency Notification */}
          <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
            <h2 className="text-lg md:text-xl font-semibold mb-2">
              {isAdmin ? t("alerts_send_emergency") : t("alerts_send_admin")}
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              {isAdmin
                ? t("alerts_subtitle_admin")
                : t("alerts_subtitle_user")}
            </p>
            <form onSubmit={handleSendAlert} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_notif_type")}</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[t("alerts_type_sms"), t("alerts_type_app"), t("alerts_type_website")].map((type) => (
                    <button
                      type="button"
                      key={type}
                      onClick={() => setNotificationType(type)}
                      className={`p-3 rounded-lg text-center ${
                        notificationType === type
                          ? "bg-blue-50 text-blue-600 border-2 border-blue-200"
                          : "bg-gray-50 text-gray-600 border-2 border-transparent"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_message_title")}</label>
                <input
                  type="text"
                  value={messageTitle}
                  onChange={(e) => setMessageTitle(e.target.value)}
                  placeholder={t("alerts_message_title_ph")}
                  className="w-full p-3 border rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_message_content")}</label>
                <textarea
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  placeholder={t("alerts_message_content_ph")}
                  rows={4}
                  className="w-full p-3 border rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_target_audience")}</label>
                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                  <Users size={20} className="text-gray-500" />
                  <span>{t("alerts_all_residents")} (12,458)</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!messageTitle || !messageContent || sendingAlert}
                className="w-full bg-red-500 text-white py-3 rounded-lg flex items-center justify-center gap-2 hover:bg-red-600 disabled:opacity-50 disabled:hover:bg-red-500"
              >
                {sendingAlert ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send size={20} />
                    <span>{isAdmin ? t("alerts_send_all_btn") : t("alerts_send_to_admin_btn")}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-8">
          {/* Response Monitoring */}
          <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
            <h2 className="text-lg md:text-xl font-semibold mb-6">{t("alerts_response_monitoring")}</h2>
            <div className="flex items-center justify-center mb-8">
              <div className="relative">
                <svg className="w-24 h-24 md:w-32 md:h-32">
                  <circle
                    className="text-gray-200"
                    strokeWidth="10"
                    stroke="currentColor"
                    fill="transparent"
                    r="56"
                    cx="64"
                    cy="64"
                  />
                  <circle
                    className="text-green-500"
                    strokeWidth="10"
                    strokeDasharray={76 * 3.14}
                    strokeDashoffset={((100 - 76) / 100) * 3.14 * 56}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="56"
                    cx="64"
                    cy="64"
                  />
                </svg>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-xl md:text-2xl font-bold">76%</div>
                  <div className="text-xs md:text-sm text-gray-500">{t("alerts_response_rate")}</div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {responseData.map((data) => (
                <div key={data.id} className="border-t pt-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-medium">{data.title}</h4>
                      <p className="text-sm text-gray-500">{data.time}</p>
                    </div>
                    <div className="bg-green-50 p-1 rounded">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    </div>
                  </div>
                  <div className="text-sm text-gray-600">
                    <span>{t("alerts_delivered")}: {data.delivered}</span>
                    <span className="mx-2">•</span>
                    <span>{t("alerts_responded")}: {data.responded}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI-Suggested Alerts */}
          <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
            <div className="flex items-center gap-2 mb-6">
              <Bot size={24} className="text-blue-500" />
              <h2 className="text-lg md:text-xl font-semibold">{t("alerts_ai_suggestions")}</h2>
            </div>
            <div className="space-y-4">
              {aiSuggestions.map((suggestion) => (
                <div key={suggestion.id} className="bg-blue-50 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        suggestion.severity === "Moderate"
                          ? "bg-orange-100 text-orange-600"
                          : "bg-blue-100 text-blue-600"
                      }`}
                    >
                      {suggestion.severity === "Moderate" ? t("alerts_severity_moderate") : t("alerts_severity_low")}
                    </span>
                    <span className="text-sm text-gray-500">{t("alerts_confidence")}: {suggestion.confidence}</span>
                  </div>
                  <p className="text-gray-700 mb-3">{suggestion.message}</p>
                  <button
                    className="text-blue-600 text-sm font-medium"
                    onClick={() => handleUseAiSuggestion(suggestion)}
                  >
                    {t("alerts_use_this")}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Alert Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-semibold mb-4">{t("alerts_delete_title")}</h3>
            <p className="mb-6">{t("alerts_delete_text")}</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowDeleteModal(false)} className="px-4 py-2 border rounded-lg">
                {t("alerts_cancel")}
              </button>
              <button onClick={confirmDeleteAlert} className="px-4 py-2 bg-red-500 text-white rounded-lg">
                {t("alerts_delete_btn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Alert Modal */}
      {showNewAlertModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-semibold mb-4">{t("alerts_create_modal_title")}</h3>
            <form onSubmit={handleCreateNewAlert}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_message_title")}</label>
                  <input
                    type="text"
                    value={newAlertTitle}
                    onChange={(e) => setNewAlertTitle(e.target.value)}
                    placeholder={t("alerts_message_title_ph")}
                    className="w-full p-3 border rounded-lg"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_message_content")}</label>
                  <textarea
                    value={newAlertMessage}
                    onChange={(e) => setNewAlertMessage(e.target.value)}
                    placeholder={t("alerts_message_content_ph")}
                    rows={4}
                    className="w-full p-3 border rounded-lg"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t("alerts_alert_type")}</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewAlertType("info")}
                      className={`p-2 rounded-lg flex items-center justify-center gap-1 ${
                        newAlertType === "info" ? "bg-blue-100 text-blue-600 border border-blue-300" : "bg-gray-50"
                      }`}
                    >
                      <Info size={16} />
                      <span>{t("alerts_type_info")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAlertType("warning")}
                      className={`p-2 rounded-lg flex items-center justify-center gap-1 ${
                        newAlertType === "warning"
                          ? "bg-yellow-100 text-yellow-600 border border-yellow-300"
                          : "bg-gray-50"
                      }`}
                    >
                      <AlertTriangle size={16} />
                      <span>{t("alerts_type_warning")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAlertType("error")}
                      className={`p-2 rounded-lg flex items-center justify-center gap-1 ${
                        newAlertType === "error" ? "bg-red-100 text-red-600 border border-red-300" : "bg-gray-50"
                      }`}
                    >
                      <AlertTriangle size={16} />
                      <span>{t("alerts_type_error")}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setShowNewAlertModal(false)}
                  className="px-4 py-2 border rounded-lg"
                >
                  {t("alerts_cancel")}
                </button>
                <button
                  type="submit"
                  disabled={!newAlertTitle || !newAlertMessage || sendingAlert}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg disabled:opacity-50 flex items-center gap-2"
                >
                  {sendingAlert ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <span>{t("alerts_create_btn")}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

