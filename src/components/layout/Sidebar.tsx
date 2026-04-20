"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  ListTodo,
  BarChart2,
  Download,
  Settings,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  TrendingUp,
  Tag,
  Clock,
  Calendar,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/uiStore";
import { useState } from "react";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    label: "Library",
    href: "/library",
    icon: Library,
  },
  {
    label: "Backlog",
    href: "/backlog",
    icon: ListTodo,
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart2,
    children: [
      { label: "Playtime", href: "/analytics/playtime", icon: Clock },
      { label: "Genres", href: "/analytics/genres", icon: Tag },
      { label: "Ratings", href: "/analytics/ratings", icon: Star },
      { label: "Timeline", href: "/analytics/timeline", icon: TrendingUp },
      { label: "Year in Review", href: "/analytics/year-in-review", icon: Calendar },
    ],
  },
  {
    label: "Import",
    href: "/import",
    icon: Download,
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
  },
] as const;

export default function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  const [analyticsOpen, setAnalyticsOpen] = useState(
    pathname.startsWith("/analytics")
  );

  function isActive(href: string, exact = false) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <aside
      className={cn(
        "flex flex-col h-screen bg-sidebar border-r border-sidebar-border transition-all duration-200 shrink-0",
        sidebarCollapsed ? "w-16" : "w-60"
      )}
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-sidebar-border shrink-0">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <Gamepad2 className="w-4 h-4 text-primary-foreground" />
        </div>
        {!sidebarCollapsed && (
          <span className="font-bold text-base text-sidebar-foreground truncate">
            GameVault
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, "exact" in item ? item.exact : false);
            const hasChildren = "children" in item && item.children;

            if (hasChildren) {
              const childActive = item.children.some((c) =>
                isActive(c.href)
              );
              return (
                <li key={item.href}>
                  <button
                    onClick={() =>
                      sidebarCollapsed
                        ? null
                        : setAnalyticsOpen((o) => !o)
                    }
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                      childActive || active
                        ? "bg-sidebar-accent text-sidebar-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && (
                      <>
                        <span className="flex-1 text-left">{item.label}</span>
                        <ChevronRight
                          className={cn(
                            "w-3 h-3 transition-transform",
                            analyticsOpen && "rotate-90"
                          )}
                        />
                      </>
                    )}
                  </button>
                  {!sidebarCollapsed && analyticsOpen && (
                    <ul className="mt-0.5 ml-3 space-y-0.5 border-l border-sidebar-border pl-3">
                      {item.children.map((child) => {
                        const ChildIcon = child.icon;
                        return (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              className={cn(
                                "flex items-center gap-3 px-3 py-1.5 rounded-md text-sm transition-colors",
                                isActive(child.href)
                                  ? "text-primary font-medium"
                                  : "text-muted-foreground hover:text-sidebar-foreground"
                              )}
                            >
                              <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                              {child.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                    active
                      ? "bg-primary/15 text-primary font-medium"
                      : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Collapse toggle */}
      <div className="shrink-0 p-2 border-t border-sidebar-border">
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
