"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"

const themes = [
  {
    name: "light",
    label: "Light",
    icon: "☀️",
    description: "Clean and bright",
    gradient: "from-blue-50 to-indigo-100"
  },
  {
    name: "dark", 
    label: "Dark",
    icon: "🌙",
    description: "Easy on the eyes",
    gradient: "from-slate-900 to-slate-800"
  },
  {
    name: "cricket-green",
    label: "Cricket Green",
    icon: "🏏",
    description: "Classic cricket field",
    gradient: "from-green-50 to-emerald-100"
  },
  {
    name: "stadium-blue",
    label: "Stadium Blue", 
    icon: "🏟️",
    description: "Modern stadium vibes",
    gradient: "from-blue-50 to-sky-100"
  },
  {
    name: "sunset-orange",
    label: "Sunset Orange",
    icon: "🌅",
    description: "Warm evening match",
    gradient: "from-orange-50 to-amber-100"
  },
  {
    name: "royal-purple",
    label: "Royal Purple",
    icon: "👑",
    description: "Premium tournament",
    gradient: "from-purple-50 to-violet-100"
  },
  {
    name: "night-mode",
    label: "Night Mode",
    icon: "🌃",
    description: "Deep dark theme",
    gradient: "from-gray-900 to-black"
  },
  {
    name: "ocean-teal",
    label: "Ocean Teal",
    icon: "🌊",
    description: "Refreshing ocean breeze",
    gradient: "from-teal-50 to-cyan-100"
  },
  {
    name: "cherry-blossom",
    label: "Cherry Blossom",
    icon: "🌸",
    description: "Soft pink elegance",
    gradient: "from-pink-50 to-rose-100"
  },
  {
    name: "forest-dark",
    label: "Forest Dark",
    icon: "🌲",
    description: "Deep forest vibes",
    gradient: "from-green-900 to-emerald-800"
  },
  {
    name: "midnight-blue",
    label: "Midnight Blue",
    icon: "🌌",
    description: "Starry night sky",
    gradient: "from-blue-900 to-indigo-900"
  },
  {
    name: "golden-hour",
    label: "Golden Hour",
    icon: "✨",
    description: "Warm golden glow",
    gradient: "from-yellow-50 to-orange-100"
  },
  {
    name: "neon-cyber",
    label: "Neon Cyber",
    icon: "⚡",
    description: "Futuristic neon vibes",
    gradient: "from-slate-900 to-purple-900"
  },
  {
    name: "autumn-leaves",
    label: "Autumn Leaves",
    icon: "🍂",
    description: "Warm autumn colors",
    gradient: "from-amber-50 to-red-100"
  },
  {
    name: "arctic-ice",
    label: "Arctic Ice",
    icon: "❄️",
    description: "Cool arctic theme",
    gradient: "from-blue-50 to-slate-100"
  }
]

export function ThemeSwitcher() {
  const [mounted, setMounted] = React.useState(false)
  const { theme, setTheme } = useTheme()

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return null
  }

  const currentTheme = themes.find(t => t.name === theme) || themes[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="outline" 
          size="sm"
          className="gap-2 min-w-[140px] justify-start hover-lift border-gradient transition-all-smooth"
        >
          <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${currentTheme.gradient} border border-border/50 shadow-sm animate-pulse`} />
          <span className="text-lg">{currentTheme.icon}</span>
          <span className="hidden sm:inline font-medium">{currentTheme.label}</span>
          <span className="sm:hidden font-medium">Theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-2 glass border-gradient">
        <div className="grid gap-1 max-h-96 overflow-y-auto">
          {themes.map((themeOption) => (
            <DropdownMenuItem
              key={themeOption.name}
              onClick={() => setTheme(themeOption.name)}
              className="flex items-center justify-between cursor-pointer p-3 rounded-lg hover:bg-gradient-to-r hover:from-primary/10 hover:to-primary/5 transition-all duration-300 hover-lift group"
            >
              <div className="flex items-center gap-3">
                <div className={`w-5 h-5 rounded-full bg-gradient-to-br ${themeOption.gradient} border-2 border-border/50 shadow-md group-hover:shadow-lg transition-all duration-200`} />
                <span className="text-lg group-hover:scale-110 transition-transform duration-200">{themeOption.icon}</span>
                <div className="flex flex-col">
                  <span className="font-medium text-sm">{themeOption.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {themeOption.description}
                  </span>
                </div>
              </div>
              {theme === themeOption.name && (
                <Badge variant="secondary" className="text-xs bg-primary/20 text-primary border-primary/30 animate-pulse">
                  ✓ Active
                </Badge>
              )}
            </DropdownMenuItem>
          ))}
        </div>
        <div className="mt-2 pt-2 border-t border-border/50">
          <p className="text-xs text-muted-foreground text-center">
            Choose your perfect cricket scoring theme
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}