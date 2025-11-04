"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import { 
  Home, 
  Users, 
  Trophy, 
  BarChart3, 
  Settings,
  User,
  TrendingUp,
  Award
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navigationItems = [
  {
    title: 'Home',
    href: '/',
    icon: Home,
    description: 'Main dashboard and match scoring'
  },
  {
    title: 'Players',
    href: '/players',
    icon: Users,
    description: 'Player profiles and career analytics',
    children: [
      {
        title: 'All Players',
        href: '/players',
        icon: Users,
        description: 'Browse all player profiles'
      },
      {
        title: 'Career Analytics',
        href: '/players/analytics',
        icon: BarChart3,
        description: 'Advanced performance analytics'
      },
      {
        title: 'Achievements',
        href: '/players/achievements',
        icon: Award,
        description: 'Player achievements and milestones'
      }
    ]
  }
];

export function NavigationMenuComponent() {
  const pathname = usePathname();

  return (
    <NavigationMenu className="hidden md:flex">
      <NavigationMenuList>
        {navigationItems.map((item) => (
          <NavigationMenuItem key={item.href}>
            {item.children ? (
              <>
                <NavigationMenuTrigger className="flex items-center space-x-2">
                  <item.icon className="h-4 w-4" />
                  <span>{item.title}</span>
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-[400px] gap-3 p-4 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
                    {item.children.map((child) => (
                      <li key={child.href}>
                        <NavigationMenuLink asChild>
                          <Link
                            href={child.href}
                            className={cn(
                              "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                              pathname === child.href && "bg-accent text-accent-foreground"
                            )}
                          >
                            <div className="flex items-center space-x-2">
                              <child.icon className="h-4 w-4" />
                              <div className="text-sm font-medium leading-none">
                                {child.title}
                              </div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              {child.description}
                            </p>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </>
            ) : (
              <NavigationMenuLink asChild>
                <Link
                  href={item.href}
                  className={cn(
                    "group inline-flex h-10 w-max items-center justify-center rounded-md bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active]:bg-accent/50 data-[state=open]:bg-accent/50",
                    pathname === item.href && "bg-accent text-accent-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4 mr-2" />
                  {item.title}
                </Link>
              </NavigationMenuLink>
            )}
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

// Mobile navigation component
export function MobileNavigation() {
  const pathname = usePathname();

  return (
    <div className="md:hidden flex items-center space-x-2">
      <Link href="/">
        <Button 
          variant={pathname === '/' ? 'default' : 'ghost'} 
          size="sm"
          className="flex items-center space-x-1"
        >
          <Home className="h-4 w-4" />
          <span className="hidden sm:inline">Home</span>
        </Button>
      </Link>
      
      <Link href="/players">
        <Button 
          variant={pathname.startsWith('/players') ? 'default' : 'ghost'} 
          size="sm"
          className="flex items-center space-x-1"
        >
          <Users className="h-4 w-4" />
          <span className="hidden sm:inline">Players</span>
        </Button>
      </Link>
    </div>
  );
}

// Quick stats component for navigation
export function QuickStatsNav() {
  return (
    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
      <div className="flex items-center space-x-1">
        <Users className="h-4 w-4" />
        <span>Players</span>
        <Badge variant="secondary" className="ml-1">
          Active
        </Badge>
      </div>
      
      <div className="flex items-center space-x-1">
        <Trophy className="h-4 w-4" />
        <span>Tournaments</span>
      </div>
      
      <div className="flex items-center space-x-1">
        <TrendingUp className="h-4 w-4" />
        <span>Analytics</span>
      </div>
    </div>
  );
}