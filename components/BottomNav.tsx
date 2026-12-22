"use client";

import { Home, MessageCircle, Users, Search, User } from "lucide-react";

export type NavTab = "feed" | "chats" | "friends" | "search" | "profile";

interface BottomNavProps {
  active: NavTab;
  onChange: (tab: NavTab) => void;
  unreadChats?: number;
}

const ITEMS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: "feed", label: "الصفحة", icon: Home },
  { id: "chats", label: "محادثات", icon: MessageCircle },
  { id: "friends", label: "أصدقاء", icon: Users },
  { id: "search", label: "بحث", icon: Search },
  { id: "profile", label: "ملفي", icon: User },
];

export default function BottomNav({
  active,
  onChange,
  unreadChats = 0,
}: BottomNavProps) {
  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`relative flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
                isActive
                  ? "text-violet-400"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              <span
                className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                  isActive
                    ? "bg-gradient-to-r from-purple-600 to-violet-700 text-white shadow-md shadow-violet-900/40"
                    : ""
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span>{label}</span>
              {id === "chats" && unreadChats > 0 && (
                <span className="absolute top-1 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-600 px-1 text-[10px] font-bold text-white">
                  {unreadChats > 99 ? "99+" : unreadChats}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
