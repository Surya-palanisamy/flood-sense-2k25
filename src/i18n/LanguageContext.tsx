"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { Globe } from "lucide-react"
import { translations, type Lang } from "./translations"

interface LanguageContextType {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: string) => string
  locale: string
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("floodLang") as Lang | null
    return saved === "ta" || saved === "hi" || saved === "en" ? saved : "en"
  })

  useEffect(() => {
    localStorage.setItem("floodLang", lang)
    document.documentElement.lang = lang === "ta" ? "ta" : lang === "hi" ? "hi" : "en"
  }, [lang])

  const t = (key: string) => translations[lang][key] ?? translations.en[key] ?? key

  const locale = lang === "ta" ? "ta-IN" : lang === "hi" ? "hi-IN" : "en-IN"
  return <LanguageContext.Provider value={{ lang, setLang, t, locale }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error("useLanguage must be used within a LanguageProvider")
  return ctx
}

// Display-time localization for notifications stored earlier in English:
// maps known titles/messages to the selected language, leaves anything else unchanged.
export function localizeAlertText(
  title: string,
  message: string,
  t: (key: string) => string
): { title: string; message: string } {
  const titleKeys: Record<string, string> = {
    "Safe Route Calculated": "sr_route_calculated_title",
    "Location Not Found": "sr_location_not_found_title",
    "Missing Information": "sr_missing_info_title",
    "Route Calculated (offline estimate)": "sr_route_fallback_title",
    "Notification Sent": "sr_notif_sent_title",
    "Notification Failed": "sr_notif_failed_title",
    "Emergency Broadcast": "notif_broadcast_title",
    "Welcome to Flood Sense": "notif_welcome_title",
    "Alert sent for verification": "notif_sent_verification_title",
    "New Emergency Case": "notif_new_case_title",
  }
  let outTitle = titleKeys[title] ? t(titleKeys[title]) : title
  if (title.startsWith("Alert approval needed: "))
    outTitle = t("notif_approval_needed").replace("{title}", title.slice("Alert approval needed: ".length))
  else if (title.startsWith("Alert not approved: "))
    outTitle = t("notif_not_approved").replace("{title}", title.slice("Alert not approved: ".length))

  let outMessage = message
  const exactMessages: Record<string, string> = {
    "Your account is ready. Flood alerts and safety updates will appear here.": "notif_welcome_msg",
    "Please enter both starting point and destination": "sr_missing_info_desc",
    "One or both locations could not be found. Try using district names in Tamil Nadu.": "sr_location_not_found_desc",
    "There was an error sending your notification. Please try again.": "sr_notif_failed_desc",
  }
  if (exactMessages[message]) {
    outMessage = t(exactMessages[message])
  } else {
    const live = message.match(
      /^Live route (.+) to (.+): ([\d.]+) km, ~(\d+) min, flood risk (\w+) \(checked against current flood zones\)\.$/
    )
    const fallback = message.match(/^Live routing unavailable\. Showing district-graph route from (.+) to (.+)\.$/)
    const sent = message.match(/^Your emergency notification has been sent to (.+)$/)
    const verification = message.match(/^"(.+)" was sent to the admin\. It will be broadcast to all users once verified\.$/)
    if (live) {
      outMessage = t("sr_route_calculated_msg")
        .replace("{from}", live[1])
        .replace("{to}", live[2])
        .replace("{km}", live[3])
        .replace("{min}", live[4])
        .replace("{risk}", live[5])
    } else if (fallback) {
      outMessage = t("sr_route_fallback_desc").replace("{from}", fallback[1]).replace("{to}", fallback[2])
    } else if (sent) {
      outMessage = t("sr_notif_sent_desc").replace("{recipients}", sent[1])
    } else if (verification) {
      outMessage = t("notif_sent_verification_msg").replace("{title}", verification[1])
    }
  }
  return { title: outTitle, message: outMessage }
}

export function LanguageSwitcher() {
  const { lang, setLang } = useLanguage()
  return (
    <span className="flex items-center gap-1">
      <Globe size={16} className="text-gray-500 dark:text-gray-300 hidden min-[380px]:block shrink-0" />
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="rounded-lg border px-2 py-1 text-sm w-[84px] sm:w-auto truncate bg-white dark:bg-white/10 dark:text-gray-100 dark:border-white/20"
        title="Language / மொழி / भाषा"
        aria-label="Language"
      >
        <option value="en">English</option>
        <option value="ta">தமிழ்</option>
        <option value="hi">हिन्दी</option>
      </select>
    </span>
  )
}
