"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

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

export function ThemePreview() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gradient-rainbow">Theme Gallery</h2>
        <p className="text-muted-foreground">Choose your perfect cricket scoring experience</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {themes.map((themeOption) => (
          <Card 
            key={themeOption.name}
            className={`cursor-pointer transition-all-smooth hover-lift card-glow-hover border-gradient ${
              theme === themeOption.name ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''
            }`}
            onClick={() => setTheme(themeOption.name)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded-full bg-gradient-to-br ${themeOption.gradient} border border-border/50 shadow-sm`} />
                  <span className="text-lg">{themeOption.icon}</span>
                  <CardTitle className="text-sm">{themeOption.label}</CardTitle>
                </div>
                {theme === themeOption.name && (
                  <Badge variant="secondary" className="text-xs bg-primary/20 text-primary border-primary/30 pulse-primary">
                    Active
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                {themeOption.description}
              </CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-3">
              {/* Mini UI Preview */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="h-2 bg-primary rounded-full flex-1" />
                  <div className="h-2 bg-secondary rounded-full w-8" />
                </div>
                <div className="flex gap-2">
                  <div className="h-2 bg-muted rounded-full w-12" />
                  <div className="h-2 bg-accent rounded-full flex-1" />
                </div>
                <Progress value={65} className="h-1" />
              </div>
              
              <div className="flex gap-1">
                <div className="w-3 h-3 rounded-full bg-chart-1" />
                <div className="w-3 h-3 rounded-full bg-chart-2" />
                <div className="w-3 h-3 rounded-full bg-chart-3" />
                <div className="w-3 h-3 rounded-full bg-chart-4" />
                <div className="w-3 h-3 rounded-full bg-chart-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}