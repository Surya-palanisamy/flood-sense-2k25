"use client"

import React from "react"
import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { ShoppingBag, Droplet, Home } from "lucide-react"
import {
  authApi,
  clearToken,
  getToken,
  alertRequestsApi,
  notificationsApi,
  setToken,
  type ApiNotification,
  type ApiUser,
} from "../services/api"
import { tamilNaduDistricts, floodProneAreas, generateMockAlerts } from "../services/mapService"

// Define types for our data
export interface Volunteer {
  id: string
  name: string
  location: string
  status: "Active" | "Inactive"
  skills: string[]
  avatar: string
  coordinates?: { lat: number; lng: number }
}

export interface Team {
  id: string
  name: string
  location: string
  status: "Active" | "On Call" | "Off Duty"
  members: string[]
  coordinates?: { lat: number; lng: number }
}

export interface EmergencyCase {
  id: string
  location: string
  type: string
  priority: "High" | "Medium" | "Low"
  volunteersAssigned: number
  description?: string
  timestamp: string
  coordinates?: { lat: number; lng: number }
}

export interface HelpRequest {
  id: string
  location: string
  status: "Pending" | "In Progress" | "Completed" | "Rejected"
  description?: string
  timestamp: string
  coordinates?: { lat: number; lng: number }
}

export interface Shelter {
  id: string
  name: string
  location: string
  capacity: string
  status: "Available" | "Near Full" | "Full"
  resources: "Adequate" | "Low" | "Critical"
  contact: string
  contactId: string
  coordinates?: { lat: number; lng: number }
}

export interface Coordinator {
  id: string
  name: string
  role: string
  shelter: string
  avatar: string
  phone?: string
  email?: string
}

export interface Resource {
  id: string
  name: string
  percentage: number
  icon: React.ReactNode
}

export interface User {
  id: string
  name: string
  email: string
  role: string
  avatar: string
}

export interface Alert {
  id: string
  title: string
  message: string
  type: "info" | "warning" | "error" | "success"
  timestamp: string
  read: boolean
  location?: string
  district?: string
  severity?: "Low" | "Medium" | "High" | "Critical"
  coordinates?: [number, number]
}

export interface MapAlert {
  id: string
  type: string
  location: string
  district: string
  severity: "Low" | "Medium" | "High" | "Critical"
  time: string
  coordinates: [number, number]
  description: string
}

interface AppContextType {
  volunteers: Volunteer[]
  teams: Team[]
  emergencyCases: EmergencyCase[]
  helpRequests: HelpRequest[]
  shelters: Shelter[]
  coordinators: Coordinator[]
  resources: Resource[]
  alerts: Alert[]
  mapAlerts: MapAlert[]
  user: User | null
  isAuthenticated: boolean
  isAdmin: boolean
  isLoading: boolean
  userLocation: { lat: number; lng: number } | null
  login: (email: string, password: string) => Promise<boolean>
  signup: (email: string, password: string, name?: string, avatar?: string) => Promise<boolean>
  logout: () => void
  refreshData: () => Promise<void>
  addEmergencyCase: (emergencyCase: Omit<EmergencyCase, "id" | "timestamp">) => Promise<void>
  updateEmergencyCase: (id: string, updates: Partial<EmergencyCase>) => Promise<void>
  deleteEmergencyCase: (id: string) => Promise<void>
  updateHelpRequest: (id: string, status: HelpRequest["status"]) => Promise<void>
  assignTeam: (emergencyCaseId: string, teamId: string) => Promise<void>
  addAlert: (alert: Omit<Alert, "id" | "timestamp" | "read">) => void
  markAlertAsRead: (id: string) => void
  markAllAlertsAsRead: () => void
  deleteAlert: (id: string) => void
  clearAllAlerts: () => void
  refreshNotifications: () => Promise<void>
  submitAlertRequest: (alert: {
    title: string
    message: string
    type?: string
    location?: string
    district?: string
    severity?: string
    coordinates?: [number, number]
  }) => Promise<void>
  approveAlertRequest: (id: string) => Promise<void>
  rejectAlertRequest: (id: string) => Promise<void>
  sendEmergencyBroadcast: (message: string, district?: string) => Promise<void>
  getUserLocation: () => Promise<void>
  refreshUserFromAuth: () => Promise<void>
}

const AppContext = createContext<AppContextType | undefined>(undefined)

const toAppUser = (u: ApiUser): User => ({
  id: u.id,
  name: u.name || u.email || "User",
  email: u.email ?? "",
  role: u.role || "User",
  avatar: u.avatar || "/placeholder.svg?height=40&width=40",
})

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [volunteers, setVolunteers] = useState<Volunteer[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [emergencyCases, setEmergencyCases] = useState<EmergencyCase[]>([])
  const [helpRequests, setHelpRequests] = useState<HelpRequest[]>([])
  const [shelters, setShelters] = useState<Shelter[]>([])
  const [coordinators, setCoordinators] = useState<Coordinator[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [mapAlerts, setMapAlerts] = useState<MapAlert[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(true)
  const isLoading = authLoading || dataLoading
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)

  const toNotification = (n: ApiNotification): Alert => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    timestamp: n.timestamp,
    read: n.read,
    location: n.location || undefined,
    district: n.district || undefined,
    severity: n.severity ? (n.severity as Alert["severity"]) : undefined,
    coordinates: n.coordinates,
  })

  const refreshNotifications = async (): Promise<void> => {
    try {
      const { notifications } = await notificationsApi.list()
      setAlerts(notifications.map(toNotification))
    } catch (err) {
      console.error("Failed to load notifications:", err)
    }
  }

  useEffect(() => {
    ;(async () => {
      if (!getToken()) {
        setUser(null)
        setIsAuthenticated(false)
        setAuthLoading(false)
        return
      }
      try {
        const { user } = await authApi.me()
        setUser(toAppUser(user))
        setIsAuthenticated(true)
      } catch {
        clearToken()
        setUser(null)
        setIsAuthenticated(false)
      } finally {
        setAuthLoading(false)
      }
    })()
  }, [])

  // Load mock data on mount
  useEffect(() => {
    loadMockData()
  }, [])

  // Load backend notifications + location only once signed in (no geo prompt on the login page)
  useEffect(() => {
    if (!isAuthenticated) return
    void refreshNotifications()
    getUserLocation()
    const interval = setInterval(() => {
      void refreshNotifications()
    }, 30000)
    return () => clearInterval(interval)
  }, [isAuthenticated])

  const getUserLocation = async () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          })
        },
        (error) => {
          // No fake fallback location: routes must never start from a wrong city.
          // The user can pick a start point on the map instead (see MapView).
          console.error("Error getting location:", error)
          setUserLocation(null)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      )
    } else {
      console.error("Geolocation is not supported by this browser.")
      setUserLocation(null)
    }
  }

  const loadMockData = async () => {
    setDataLoading(true)

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 1000))

    // Generate Tamil Nadu based volunteers
    const tamilNaduVolunteers: Volunteer[] = tamilNaduDistricts.slice(0, 5).map((district, index) => {
      return {
        id: `V00${index + 1}`,
        name: ["Rajesh Kumar", "Priya Sharma", "Anand Singh", "Lakshmi Devi", "Karthik Rajan"][index],
        location: district.name,
        status: "Active",
        skills: ["Medical", "Rescue", "First Aid", "Communication", "Search"][index % 5].split(" "),
        avatar: "/placeholder.svg?height=40&width=40",
        coordinates: { lat: district.coordinates[0], lng: district.coordinates[1] },
      }
    })
    setVolunteers(tamilNaduVolunteers)

    // Generate Tamil Nadu based teams
    const tamilNaduTeams: Team[] = tamilNaduDistricts.slice(0, 4).map((district, index) => {
      return {
        id: `T-${1234 + index}`,
        name: ["Alpha Response", "Beta Search", "Delta Medical", "Gamma Rescue"][index],
        location: district.name,
        status: ["Active", "On Call", "Active", "Off Duty"][index] as "Active" | "On Call" | "Off Duty",
        members: Array.from({ length: index + 3 }, (_, i) => `V00${i + 1}`),
        coordinates: { lat: district.coordinates[0], lng: district.coordinates[1] },
      }
    })
    setTeams(tamilNaduTeams)

    // Generate Tamil Nadu based emergency cases
    const tamilNaduEmergencyCases: EmergencyCase[] = floodProneAreas.slice(0, 3).map((area, index) => {
      return {
        id: `EC00${index + 1}`,
        location: area.name,
        type: ["Medical", "Flood", "Search"][index % 3],
        priority:
          area.riskLevel === "Critical"
            ? "High"
            : area.riskLevel === "High"
              ? "Medium"
              : ("Low" as "High" | "Medium" | "Low"),
        volunteersAssigned: Math.floor(Math.random() * 6) + 2,
        description: `Emergency in ${area.name}, ${area.district} district requiring immediate assistance`,
        timestamp: new Date(Date.now() - 1000 * 60 * Math.floor(Math.random() * 60)).toISOString(),
        coordinates: { lat: area.coordinates[0], lng: area.coordinates[1] },
      }
    })
    setEmergencyCases(tamilNaduEmergencyCases)

    // Generate Tamil Nadu based help requests
    const tamilNaduHelpRequests: HelpRequest[] = floodProneAreas.slice(0, 4).map((area, index) => {
      return {
        id: `REQ00${index + 1}`,
        location: area.name,
        status: ["Pending", "In Progress", "Pending", "Pending"][index] as
          | "Pending"
          | "In Progress"
          | "Completed"
          | "Rejected",
        description: `Need assistance with ${["evacuation", "water damage", "supplies", "medical assistance"][index]} in ${area.name}`,
        timestamp: new Date(Date.now() - 1000 * 60 * Math.floor(Math.random() * 60)).toISOString(),
        coordinates: { lat: area.coordinates[0], lng: area.coordinates[1] },
      }
    })
    setHelpRequests(tamilNaduHelpRequests)

    // Generate Tamil Nadu based shelters
    const tamilNaduShelters: Shelter[] = tamilNaduDistricts.slice(0, 3).map((district, index) => {
      return {
        id: `S00${index + 1}`,
        name: [`${district.name} Community Center`, `${district.name} School`, `${district.name} Stadium`][index],
        location: district.name,
        capacity: [`${150 + index * 50}/${200 + index * 100}`, `${180}/${200}`, `${300}/${300}`][index],
        status: ["Available", "Near Full", "Full"][index] as "Available" | "Near Full" | "Full",
        resources: ["Adequate", "Low", "Critical"][index] as "Adequate" | "Low" | "Critical",
        contact: ["Sarah Johnson", "Mike Chen", "Lisa Wong"][index],
        contactId: ["sarah-johnson", "mike-chen", "lisa-wong"][index],
        coordinates: { lat: district.coordinates[0], lng: district.coordinates[1] },
      }
    })
    setShelters(tamilNaduShelters)

    // Mock data for coordinators
    setCoordinators([
      {
        id: "sarah-johnson",
        name: "Sarah Johnson",
        role: "Lead Coordinator",
        shelter: "Chennai Community Center",
        avatar: "/placeholder.svg?height=80&width=80",
        phone: "(555) 123-4567",
        email: "sarah.johnson@example.com",
      },
      {
        id: "mike-chen",
        name: "Mike Chen",
        role: "Assistant Coordinator",
        shelter: "Coimbatore School",
        avatar: "/placeholder.svg?height=80&width=80",
        phone: "(555) 234-5678",
        email: "mike.chen@example.com",
      },
      {
        id: "lisa-wong",
        name: "Lisa Wong",
        role: "Resource Manager",
        shelter: "Madurai Stadium",
        avatar: "/placeholder.svg?height=80&width=80",
        phone: "(555) 345-6789",
        email: "lisa.wong@example.com",
      },
    ])

    // Mock data for resources
    setResources([
      {
        id: "R001",
        name: "Food Supplies",
        percentage: 70,
        icon: <ShoppingBag className="text-blue-500" size={24} />,
      },
      {
        id: "R002",
        name: "Water Resources",
        percentage: 85,
        icon: <Droplet className="text-blue-500" size={24} />,
      },
      {
        id: "R003",
        name: "Medical Supplies",
        percentage: 45,
        icon: <Home className="text-blue-500" size={24} />,
      },
      {
        id: "R004",
        name: "Basic Amenities",
        percentage: 60,
        icon: <Home className="text-blue-500" size={24} />,
      },
    ]);

    // Generate map alerts
    const generatedMapAlerts = generateMockAlerts()
    setMapAlerts(generatedMapAlerts)


    setDataLoading(false)
  }

  const refreshData = async () => {
    await loadMockData()
  }

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const { token, user } = await authApi.login(email, password)
      setToken(token)
      setUser(toAppUser(user))
      setIsAuthenticated(true)
      return true
    } catch (err) {
      console.error("Login error:", err)
      throw err
    }
  }

  const signup = async (email: string, password: string, name?: string, avatar?: string): Promise<boolean> => {
    try {
      const { token, user } = await authApi.register(email, password, name, avatar)
      setToken(token)
      setUser(toAppUser(user))
      setIsAuthenticated(true)
      return true
    } catch (err) {
      console.error("Signup error:", err)
      throw err
    }
  }

  const logout = () => {
    clearToken()
    setUser(null)
    setIsAuthenticated(false)
  }

  const addEmergencyCase = async (emergencyCase: Omit<EmergencyCase, "id" | "timestamp">) => {

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    const newCase: EmergencyCase = {
      ...emergencyCase,
      id: `EC${String(emergencyCases.length + 1).padStart(3, "0")}`,
      timestamp: new Date().toISOString(),
    }

    setEmergencyCases((prev) => [newCase, ...prev])

    // Add an alert for the new emergency case
    addAlert({
      title: "New Emergency Case",
      message: `A ${emergencyCase.priority.toLowerCase()} priority ${emergencyCase.type.toLowerCase()} emergency has been reported in ${emergencyCase.location}.`,
      type: emergencyCase.priority === "High" ? "error" : emergencyCase.priority === "Medium" ? "warning" : "info",
    })

  }

  const updateEmergencyCase = async (id: string, updates: Partial<EmergencyCase>) => {

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    setEmergencyCases((prev) => prev.map((ec) => (ec.id === id ? { ...ec, ...updates } : ec)))

  }

  const deleteEmergencyCase = async (id: string) => {

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    setEmergencyCases((prev) => prev.filter((ec) => ec.id !== id))

  }

  const updateHelpRequest = async (id: string, status: HelpRequest["status"]) => {

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    setHelpRequests((prev) => prev.map((hr) => (hr.id === id ? { ...hr, status } : hr)))

    // Add an alert for the status update
    const request = helpRequests.find((hr) => hr.id === id)
    if (request) {
      addAlert({
        title: "Help Request Updated",
        message: `Request ${id} in ${request.location} has been marked as ${status}.`,
        type: status === "Completed" ? "success" : status === "Rejected" ? "error" : "info",
      })
    }

  }

  const assignTeam = async (emergencyCaseId: string, teamId: string) => {

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    // In a real app, this would update the emergency case with the assigned team
    // For now, we'll just update the volunteers assigned count
    setEmergencyCases((prev) =>
      prev.map((ec) => {
        if (ec.id === emergencyCaseId) {
          const team = teams.find((t) => t.id === teamId)
          return {
            ...ec,
            volunteersAssigned: team ? team.members.length : ec.volunteersAssigned,
          }
        }
        return ec
      }),
    )

    // Add an alert for the team assignment
    const emergencyCase = emergencyCases.find((ec) => ec.id === emergencyCaseId)
    const team = teams.find((t) => t.id === teamId)

    if (emergencyCase && team) {
      addAlert({
        title: "Team Assigned",
        message: `${team.name} has been assigned to the ${emergencyCase.type.toLowerCase()} emergency in ${emergencyCase.location}.`,
        type: "success",
      })
    }

  }

  const addAlert = (alert: Omit<Alert, "id" | "timestamp" | "read">) => {
    const newAlert: Alert = {
      ...alert,
      id: `A${String(alerts.length + 1).padStart(3, "0")}`,
      timestamp: new Date().toISOString(),
      read: false,
    }
    setAlerts((prev) => [newAlert, ...prev])
    notificationsApi
      .create(alert)
      .then(({ notifications }) => {
        const saved = notifications[0]
        if (saved) {
          setAlerts((prev) => prev.map((a) => (a.id === newAlert.id ? toNotification(saved) : a)))
        }
      })
      .catch((err) => console.error("Failed to save notification:", err))
  }

  const markAlertAsRead = (id: string) => {
    setAlerts((prev) => prev.map((alert) => (alert.id === id ? { ...alert, read: true } : alert)))
    notificationsApi.markRead(id).catch((err) => console.error("Failed to mark notification read:", err))
  }

  const markAllAlertsAsRead = () => {
    setAlerts((prev) => prev.map((alert) => ({ ...alert, read: true })))
    notificationsApi.markAllRead().catch((err) => console.error("Failed to mark all read:", err))
  }

  const deleteAlert = (id: string) => {
    setAlerts((prev) => prev.filter((alert) => alert.id !== id))
    notificationsApi.remove(id).catch((err) => console.error("Failed to delete notification:", err))
  }

  const clearAllAlerts = () => {
    setAlerts([])
    notificationsApi.clearAll().catch((err) => console.error("Failed to clear notifications:", err))
  }

  const submitAlertRequest = async (alert: {
    title: string
    message: string
    type?: string
    location?: string
    district?: string
    severity?: string
    coordinates?: [number, number]
  }): Promise<void> => {
    await alertRequestsApi.submit(alert)
    addAlert({
      title: "Alert sent for verification",
      message: `"${alert.title}" was sent to the admin. It will be broadcast to all users once verified.`,
      type: "info",
    })
  }

  const approveAlertRequest = async (id: string): Promise<void> => {
    await alertRequestsApi.approve(id)
    await refreshNotifications()
  }

  const rejectAlertRequest = async (id: string): Promise<void> => {
    await alertRequestsApi.reject(id)
  }

  const sendEmergencyBroadcast = async (message: string, district?: string) => {
    if (user?.role === "Admin") {
      try {
        await notificationsApi.create({
          title: "Emergency Broadcast",
          message: district ? `${message} (${district})` : message,
          type: "error",
          district,
          broadcast: true,
        })
        await refreshNotifications()
      } catch (err) {
        console.error("Broadcast error:", err)
        addAlert({ title: "Emergency Broadcast", message, type: "error", district })
      }
      return
    }
    // Normal users: the alert goes to the admin for verification first
    await submitAlertRequest({
      title: "Emergency Alert",
      message: district ? `${message} (${district})` : message,
      type: "error",
      district,
    })
  }

  const refreshUserFromAuth = async (): Promise<void> => {
    if (!getToken()) {
      setUser(null)
      setIsAuthenticated(false)
      return
    }
    try {
      const { user } = await authApi.me()
      setUser(toAppUser(user))
      setIsAuthenticated(true)
    } catch {
      clearToken()
      setUser(null)
      setIsAuthenticated(false)
    }
  }

  return (
    <AppContext.Provider
      value={{
        volunteers,
        teams,
        emergencyCases,
        helpRequests,
        shelters,
        coordinators,
        resources,
        alerts,
        mapAlerts,
        user,
        isAuthenticated,
        isAdmin: user?.role === "Admin",
        isLoading,
        userLocation,
        login,
        signup,
        logout,
        refreshData,
        addEmergencyCase,
        updateEmergencyCase,
        deleteEmergencyCase,
        updateHelpRequest,
        assignTeam,
        addAlert,
        markAlertAsRead,
        markAllAlertsAsRead,
        deleteAlert,
        clearAllAlerts,
        refreshNotifications,
        submitAlertRequest,
        approveAlertRequest,
        rejectAlertRequest,
        sendEmergencyBroadcast,
        getUserLocation,
        refreshUserFromAuth,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export const useAppContext = () => {
  const context = useContext(AppContext)
  if (context === undefined) {
    throw new Error("useAppContext must be used within an AppProvider")
  }
  return context
}

