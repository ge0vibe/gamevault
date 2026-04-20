"use client";

import { usePathname } from "next/navigation";
import { LogOut, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { signOut } from "@/app/(auth)/actions";

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/library": "Library",
  "/backlog": "Backlog",
  "/analytics": "Analytics",
  "/analytics/playtime": "Playtime",
  "/analytics/genres": "Genres",
  "/analytics/ratings": "Ratings",
  "/analytics/timeline": "Timeline",
  "/analytics/year-in-review": "Year in Review",
  "/collections": "Collections",
  "/import": "Import",
  "/settings": "Settings",
};

function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith("/games/")) return "Game Details";
  if (pathname.startsWith("/collections/")) return "Collection";
  return "GameVault";
}

interface HeaderProps {
  userEmail?: string | null;
  username?: string | null;
}

export default function Header({ userEmail, username }: HeaderProps) {
  const pathname = usePathname();
  const title = getPageTitle(pathname);
  const displayName = username || userEmail?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <header className="h-16 border-b border-border flex items-center justify-between px-6 shrink-0 bg-background">
      <h1 className="text-lg font-semibold text-foreground">{title}</h1>

      <DropdownMenu>
        <DropdownMenuTrigger className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-primary/20 text-primary text-xs font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <div className="px-2 py-1.5">
            <p className="text-sm font-medium truncate">{displayName}</p>
            {userEmail && (
              <p className="text-xs text-muted-foreground truncate">
                {userEmail}
              </p>
            )}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => (window.location.href = "/settings")}>
            <User className="mr-2 h-4 w-4" />
            Profile
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive cursor-pointer"
            onClick={async () => {
              await signOut();
            }}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
